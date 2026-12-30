import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.LUVLOOP_DATA_DIR || path.join(root, 'data');
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'luvloop.sqlite'));
db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS couples (id INTEGER PRIMARY KEY, invite TEXT UNIQUE);
  CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, password TEXT, couple_id INTEGER REFERENCES couples(id), demo INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id), expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS activities (id INTEGER PRIMARY KEY, couple_id INTEGER REFERENCES couples(id), name TEXT NOT NULL, points INTEGER NOT NULL, category TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS activity_overrides (couple_id INTEGER NOT NULL REFERENCES couples(id), activity_id INTEGER NOT NULL REFERENCES activities(id), name TEXT NOT NULL, points INTEGER NOT NULL, category TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(couple_id,activity_id));
  CREATE TABLE IF NOT EXISTS awards (id INTEGER PRIMARY KEY, couple_id INTEGER NOT NULL REFERENCES couples(id), giver_id INTEGER NOT NULL REFERENCES users(id), receiver_id INTEGER NOT NULL REFERENCES users(id), activity TEXT NOT NULL, category TEXT NOT NULL, points INTEGER NOT NULL, note TEXT NOT NULL, created TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS rewards (id INTEGER PRIMARY KEY, couple_id INTEGER NOT NULL REFERENCES couples(id), month TEXT NOT NULL, proposer_id INTEGER NOT NULL REFERENCES users(id), text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending');
`);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const one = (sql, ...args) => db.prepare(sql).get(...args);
const all = (sql, ...args) => db.prepare(sql).all(...args);
const token = () => randomBytes(24).toString('hex');
const month = () => new Date().toISOString().slice(0, 7);
if (!one('SELECT id FROM activities WHERE couple_id IS NULL LIMIT 1')) {
  for (const line of readFileSync(path.join(root, 'activities.csv'), 'utf8').trim().split(/\r?\n/).slice(1)) {
    const [id, name, points, category] = line.split(',');
    run('INSERT INTO activities (id,name,points,category) VALUES (?,?,?,?)', Number(id), name, Number(points), category);
  }
}
function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
function matches(password, stored) {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
function session(res, id) {
  const value = token();
  run('INSERT INTO sessions VALUES (?,?,?)', value, id, Date.now() + 30 * 86400000);
  res.setHeader('Set-Cookie', 'luvloop=' + value + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000' + (process.env.COOKIE_SECURE === '1' ? '; Secure' : ''));
}
function current(req) {
  const value = (req.headers.cookie || '').split('; ').find(x => x.startsWith('luvloop='))?.slice(8);
  return value && one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?', value, Date.now());
}
function fail(message, status = 400) { throw Object.assign(new Error(message), { status }); }
function clean(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail('Enter a valid ' + label + '.');
  return value.trim();
}
function state(user) {
  if (!user) return { user: null };
  const couple = user.couple_id && one('SELECT * FROM couples WHERE id=?', user.couple_id);
  const partners = couple ? all('SELECT id,name,demo FROM users WHERE couple_id=? ORDER BY id', couple.id) : [];
  const awards = couple ? all('SELECT a.*, g.name giver, r.name receiver FROM awards a JOIN users g ON g.id=a.giver_id JOIN users r ON r.id=a.receiver_id WHERE a.couple_id=? ORDER BY a.created DESC,a.id DESC', couple.id) : [];
  const activities = all('SELECT a.id,coalesce(o.name,a.name) name,coalesce(o.points,a.points) points,coalesce(o.category,a.category) category FROM activities a LEFT JOIN activity_overrides o ON o.activity_id=a.id AND o.couple_id=? WHERE (a.couple_id IS NULL OR a.couple_id=?) AND coalesce(o.hidden,0)=0 ORDER BY a.id', user.couple_id || -1, user.couple_id || -1);
  const rewards = couple ? all('SELECT * FROM rewards WHERE couple_id=? ORDER BY id DESC', couple.id) : [];
  return { user: { id: user.id, name: user.name, demo: !!user.demo }, partners, invite: partners.length < 2 ? couple?.invite : null, activities, awards, rewards, month: month() };
}
async function body(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 12000) fail('Request too large.', 413); }
  try { return JSON.parse(raw || '{}'); } catch { fail('Invalid request.'); }
}
function paired(user) {
  if (!user) fail('Please sign in.', 401);
  const partner = one('SELECT * FROM users WHERE couple_id=? AND id<>?', user.couple_id, user.id);
  if (!partner) fail('Connect your partner first.');
  return partner;
}
async function api(req, res, url) {
  const user = current(req);
  const route = url.pathname;
  if (route === '/api/state' && req.method === 'GET') return state(user);
  if (req.method !== 'POST') fail('Not found.', 404);
  const data = await body(req);
  if (route === '/api/register') {
    const name = clean(data.name, 40, 'name');
    const email = clean(data.email, 254, 'email').toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter a valid email.');
    if (typeof data.password !== 'string' || data.password.length < 8 || data.password.length > 128) fail('Use a password of 8–128 characters.');
    if (one('SELECT id FROM users WHERE email=?', email)) fail('This email is already registered.');
    let coupleId;
    if (data.invite?.trim()) {
      const c = one('SELECT id FROM couples WHERE invite=?', data.invite.trim().toUpperCase());
      if (!c || one('SELECT count(*) n FROM users WHERE couple_id=?', c.id).n !== 1) fail('Invite code is invalid or already used.');
      coupleId = c.id;
      run('UPDATE couples SET invite=NULL WHERE id=?', c.id);
    } else {
      coupleId = Number(run('INSERT INTO couples (invite) VALUES (?)', token().slice(0, 12).toUpperCase()).lastInsertRowid);
    }
    const id = Number(run('INSERT INTO users (name,email,password,couple_id) VALUES (?,?,?,?)', name, email, hashPassword(data.password), coupleId).lastInsertRowid);
    session(res, id);
    return state(one('SELECT * FROM users WHERE id=?', id));
  }
  if (route === '/api/login') {
    const email = clean(data.email, 254, 'email').toLowerCase();
    const u = one('SELECT * FROM users WHERE email=? AND demo=0', email);
    if (typeof data.password !== 'string' || data.password.length > 128 || !u || !matches(data.password, u.password)) fail('Email or password is incorrect.', 401);
    session(res, u.id);
    return state(u);
  }
  if (route === '/api/demo') {
    const cid = Number(run('INSERT INTO couples (invite) VALUES (?)', token()).lastInsertRowid);
    const a = Number(run('INSERT INTO users (name,couple_id,demo) VALUES (?,?,1)', 'You', cid).lastInsertRowid);
    const b = Number(run('INSERT INTO users (name,couple_id,demo) VALUES (?,?,1)', 'Partner', cid).lastInsertRowid);
    const samples = [[b,a,'Plan a creative date','Date',40,'Picked a lovely place for our afternoon.'],[a,b,'Make a handmade gift','Creative',60,'Made something just for me.'],[b,a,'Send a thoughtful message','Thoughtful',10,'A sweet message to start the day.'],[a,b,'Plan a simple date','Date',30,'Planned our coffee date.']];
    for (const [g,r,n,c,p,note] of samples) run('INSERT INTO awards (couple_id,giver_id,receiver_id,activity,category,points,note,created) VALUES (?,?,?,?,?,?,?,?)', cid,g,r,n,c,p,note,new Date().toISOString());
    session(res,a);
    return state(one('SELECT * FROM users WHERE id=?', a));
  }
  if (route === '/api/logout') {
    const value = (req.headers.cookie || '').split('; ').find(x => x.startsWith('luvloop='))?.slice(8);
    if (value) run('DELETE FROM sessions WHERE token=?', value);
    res.setHeader('Set-Cookie', 'luvloop=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    return { user: null };
  }
  if (!user) fail('Please sign in.', 401);
  if (route === '/api/demo-switch') {
    if (!user.demo) fail('Demo only.', 403);
    const partner = paired(user);
    session(res, partner.id);
    return state(partner);
  }
  if (route === '/api/award') {
    const partner = paired(user);
    const name = clean(data.activity, 160, 'activity');
    const category = clean(data.category, 40, 'category');
    const note = clean(data.note, 500, 'activity detail');
    const points = Number(data.points);
    if (!Number.isInteger(points) || points < 2 || points > 60) fail('Points must be between 2 and 60.');
    run('INSERT INTO awards (couple_id,giver_id,receiver_id,activity,category,points,note,created) VALUES (?,?,?,?,?,?,?,?)', user.couple_id,user.id,partner.id,name,category,points,note,new Date().toISOString());
  } else if (route === '/api/activity') {
    if (!user.couple_id) fail('Create a couple first.');
    const name = clean(data.name, 160, 'activity name');
    const category = clean(data.category, 40, 'category');
    const points = Number(data.points);
    if (!Number.isInteger(points) || points < 2 || points > 60) fail('Points must be between 2 and 60.');
    run('INSERT INTO activities (couple_id,name,points,category) VALUES (?,?,?,?)', user.couple_id,name,points,category);
  } else if (route === '/api/activity-update') {
    const item = one('SELECT * FROM activities WHERE id=? AND (couple_id IS NULL OR couple_id=?)', Number(data.id), user.couple_id);
    if (!item || !user.couple_id) fail('Activity unavailable.');
    const name = clean(data.name, 160, 'activity name');
    const category = clean(data.category, 40, 'category');
    const points = Number(data.points);
    if (!Number.isInteger(points) || points < 2 || points > 60) fail('Points must be between 2 and 60.');
    run('INSERT INTO activity_overrides (couple_id,activity_id,name,points,category,hidden) VALUES (?,?,?,?,?,?) ON CONFLICT(couple_id,activity_id) DO UPDATE SET name=excluded.name,points=excluded.points,category=excluded.category,hidden=excluded.hidden', user.couple_id,item.id,name,points,category,data.hidden ? 1 : 0);
  } else if (route === '/api/reward') {
    paired(user);
    const selectedMonth = clean(data.month, 7, 'month');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) || selectedMonth >= month()) fail('Rewards are available for completed months.');
    const scores = all('SELECT receiver_id,sum(points) total FROM awards WHERE couple_id=? AND substr(created,1,7)=? GROUP BY receiver_id', user.couple_id, selectedMonth);
    const mine = scores.find(s => s.receiver_id === user.id)?.total || 0;
    if (!mine || scores.some(s => s.total > mine)) fail('Only a monthly winner can suggest a reward.');
    if (one('SELECT id FROM rewards WHERE couple_id=? AND month=? AND proposer_id=?', user.couple_id,selectedMonth,user.id)) fail('You already suggested a reward for this month.');
    run('INSERT INTO rewards (couple_id,month,proposer_id,text) VALUES (?,?,?,?)', user.couple_id,selectedMonth,user.id,clean(data.text,300,'reward'));
  } else if (route === '/api/reward-response') {
    const reward = one('SELECT * FROM rewards WHERE id=? AND couple_id=?', Number(data.id), user.couple_id);
    if (!reward || reward.proposer_id === user.id || reward.status !== 'pending') fail('Reward unavailable.');
    if (!['accepted','declined'].includes(data.status)) fail('Invalid response.');
    run('UPDATE rewards SET status=? WHERE id=?', data.status, reward.id);
  } else fail('Not found.', 404);
  return state(user);
}
const files = { '/': ['index.html','text/html; charset=utf-8'], '/app.js': ['app.js','text/javascript; charset=utf-8'], '/style.css': ['style.css','text/css; charset=utf-8'] };
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      const result = await api(req,res,url);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(result));
    } else {
      const file = files[url.pathname];
      if (!file) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': file[1] });
      res.end(readFileSync(path.join(root,file[0])));
    }
  } catch (error) {
    res.writeHead(error.status || 500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: error.status ? error.message : 'Something went wrong.' }));
    if (!error.status) console.error(error);
  }
});
const initialPort = Number(process.env.PORT || 3000);
let port = initialPort;
const host = process.env.HOST || '127.0.0.1';
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && !process.env.PORT && port < initialPort + 10) {
    console.log('Port ' + port + ' is busy. Trying ' + (port + 1) + '...');
    port++;
    server.listen(port, host);
    return;
  }
  console.error('Could not start LuvLoop:', error.message);
  process.exitCode = 1;
});
server.listen(port, host, () => console.log('LuvLoop running at http://127.0.0.1:' + port));
