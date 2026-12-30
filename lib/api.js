import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { run, one, all, initDatabase } from './db.js';
const token = () => randomBytes(24).toString('hex');
const month = () => new Date().toISOString().slice(0, 7);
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
async function session(res, id) {
  const value = token();
  await run('INSERT INTO sessions VALUES (?,?,?)', value, id, Date.now() + 30 * 86400000);
  res.setHeader('Set-Cookie', 'luvloop=' + value + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000' + (process.env.COOKIE_SECURE === '1' || process.env.VERCEL ? '; Secure' : ''));
}
async function current(req) {
  const value = (req.headers.cookie || '').split('; ').find(x => x.startsWith('luvloop='))?.slice(8);
  return value && await one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?', value, Date.now());
}
function fail(message, status = 400) { throw Object.assign(new Error(message), { status }); }
function clean(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail('Enter a valid ' + label + '.');
  return value.trim();
}
async function state(user) {
  if (!user) return { user: null };
  const couple = user.couple_id && await one('SELECT * FROM couples WHERE id=?', user.couple_id);
  const partners = couple ? await all('SELECT id,name,demo FROM users WHERE couple_id=? ORDER BY id', couple.id) : [];
  const awards = couple ? await all('SELECT a.*, g.name giver, r.name receiver FROM awards a JOIN users g ON g.id=a.giver_id JOIN users r ON r.id=a.receiver_id WHERE a.couple_id=? ORDER BY a.created DESC,a.id DESC', couple.id) : [];
  const activities = await all('SELECT a.id,coalesce(o.name,a.name) name,coalesce(o.points,a.points) points,coalesce(o.category,a.category) category FROM activities a LEFT JOIN activity_overrides o ON o.activity_id=a.id AND o.couple_id=? WHERE (a.couple_id IS NULL OR a.couple_id=?) AND coalesce(o.hidden,0)=0 ORDER BY a.id', user.couple_id || -1, user.couple_id || -1);
  const rewards = couple ? await all('SELECT * FROM rewards WHERE couple_id=? ORDER BY id DESC', couple.id) : [];
  return { user: { id: user.id, name: user.name, demo: !!user.demo }, partners, invite: partners.length < 2 ? couple?.invite : null, activities, awards, rewards, month: month() };
}
async function body(req) {
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (raw.length > 12000) fail('Request too large.', 413);
    try { return JSON.parse(raw || '{}'); } catch { fail('Invalid request.'); }
  }
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 12000) fail('Request too large.', 413); }
  try { return JSON.parse(raw || '{}'); } catch { fail('Invalid request.'); }
}
async function paired(user) {
  if (!user) fail('Please sign in.', 401);
  const partner = await one('SELECT * FROM users WHERE couple_id=? AND id<>?', user.couple_id, user.id);
  if (!partner) fail('Connect your partner first.');
  return partner;
}
export async function api(req, res, url) {
  await initDatabase();
  const user = await current(req);
  const route = url.pathname;
  if (route === '/api/state' && req.method === 'GET') return await state(user);
  if (req.method !== 'POST') fail('Not found.', 404);
  const data = await body(req);
  if (route === '/api/register') {
    const name = clean(data.name, 40, 'name');
    const email = clean(data.email, 254, 'email').toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter a valid email.');
    if (typeof data.password !== 'string' || data.password.length < 8 || data.password.length > 128) fail('Use a password of 8–128 characters.');
    if (await one('SELECT id FROM users WHERE email=?', email)) fail('This email is already registered.');
    let coupleId;
    if (data.invite?.trim()) {
      const c = await one('UPDATE couples SET invite=NULL WHERE invite=? RETURNING id', data.invite.trim().toUpperCase());
      if (!c) fail('Invite code is invalid or already used.');
      coupleId = c.id;
    } else {
      coupleId = Number((await run('INSERT INTO couples (invite) VALUES (?)', token().slice(0, 12).toUpperCase())).lastInsertRowid);
    }
    const id = Number((await run('INSERT INTO users (name,email,password,couple_id) VALUES (?,?,?,?)', name, email, hashPassword(data.password), coupleId)).lastInsertRowid);
    await session(res, id);
    return await state(await one('SELECT * FROM users WHERE id=?', id));
  }
  if (route === '/api/login') {
    const email = clean(data.email, 254, 'email').toLowerCase();
    const u = await one('SELECT * FROM users WHERE email=? AND demo=0', email);
    if (typeof data.password !== 'string' || data.password.length > 128 || !u || !matches(data.password, u.password)) fail('Email or password is incorrect.', 401);
    await session(res, u.id);
    return await state(u);
  }
  if (route === '/api/demo') {
    const cid = Number((await run('INSERT INTO couples (invite) VALUES (?)', token())).lastInsertRowid);
    const a = Number((await run('INSERT INTO users (name,couple_id,demo) VALUES (?,?,1)', 'You', cid)).lastInsertRowid);
    const b = Number((await run('INSERT INTO users (name,couple_id,demo) VALUES (?,?,1)', 'Partner', cid)).lastInsertRowid);
    const samples = [[b,a,'Plan a creative date','Date',40,'Picked a lovely place for our afternoon.'],[a,b,'Make a handmade gift','Creative',60,'Made something just for me.'],[b,a,'Send a thoughtful message','Thoughtful',10,'A sweet message to start the day.'],[a,b,'Plan a simple date','Date',30,'Planned our coffee date.']];
    for (const [g,r,n,c,p,note] of samples) await run('INSERT INTO awards (couple_id,giver_id,receiver_id,activity,category,points,note,created) VALUES (?,?,?,?,?,?,?,?)', cid,g,r,n,c,p,note,new Date().toISOString());
    await session(res,a);
    return await state(await one('SELECT * FROM users WHERE id=?', a));
  }
  if (route === '/api/logout') {
    const value = (req.headers.cookie || '').split('; ').find(x => x.startsWith('luvloop='))?.slice(8);
    if (value) await run('DELETE FROM sessions WHERE token=?', value);
    res.setHeader('Set-Cookie', 'luvloop=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    return { user: null };
  }
  if (!user) fail('Please sign in.', 401);
  if (route === '/api/demo-switch') {
    if (!user.demo) fail('Demo only.', 403);
    const partner = await paired(user);
    await session(res, partner.id);
    return await state(partner);
  }
  if (route === '/api/award') {
    const partner = await paired(user);
    const name = clean(data.activity, 160, 'activity');
    const category = clean(data.category, 40, 'category');
    const note = clean(data.note, 500, 'activity detail');
    const points = Number(data.points);
    if (!Number.isInteger(points) || points < 2 || points > 60) fail('Points must be between 2 and 60.');
    await run('INSERT INTO awards (couple_id,giver_id,receiver_id,activity,category,points,note,created) VALUES (?,?,?,?,?,?,?,?)', user.couple_id,user.id,partner.id,name,category,points,note,new Date().toISOString());
  } else if (route === '/api/activity') {
    if (!user.couple_id) fail('Create a couple first.');
    const name = clean(data.name, 160, 'activity name');
    const category = clean(data.category, 40, 'category');
    const points = Number(data.points);
    if (!Number.isInteger(points) || points < 2 || points > 60) fail('Points must be between 2 and 60.');
    await run('INSERT INTO activities (couple_id,name,points,category) VALUES (?,?,?,?)', user.couple_id,name,points,category);
  } else if (route === '/api/activity-update') {
    const item = await one('SELECT * FROM activities WHERE id=? AND (couple_id IS NULL OR couple_id=?)', Number(data.id), user.couple_id);
    if (!item || !user.couple_id) fail('Activity unavailable.');
    const name = clean(data.name, 160, 'activity name');
    const category = clean(data.category, 40, 'category');
    const points = Number(data.points);
    if (!Number.isInteger(points) || points < 2 || points > 60) fail('Points must be between 2 and 60.');
    await run('INSERT INTO activity_overrides (couple_id,activity_id,name,points,category,hidden) VALUES (?,?,?,?,?,?) ON CONFLICT(couple_id,activity_id) DO UPDATE SET name=excluded.name,points=excluded.points,category=excluded.category,hidden=excluded.hidden', user.couple_id,item.id,name,points,category,data.hidden ? 1 : 0);
  } else if (route === '/api/reward') {
    await paired(user);
    const selectedMonth = clean(data.month, 7, 'month');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) || selectedMonth >= month()) fail('Rewards are available for completed months.');
    const scores = await all('SELECT receiver_id,sum(points) total FROM awards WHERE couple_id=? AND substr(created,1,7)=? GROUP BY receiver_id', user.couple_id, selectedMonth);
    const mine = Number(scores.find(s => s.receiver_id === user.id)?.total || 0);
    if (!mine || scores.some(s => Number(s.total) > mine)) fail('Only a monthly winner can suggest a reward.');
    if (await one('SELECT id FROM rewards WHERE couple_id=? AND month=? AND proposer_id=?', user.couple_id,selectedMonth,user.id)) fail('You already suggested a reward for this month.');
    await run('INSERT INTO rewards (couple_id,month,proposer_id,text) VALUES (?,?,?,?)', user.couple_id,selectedMonth,user.id,clean(data.text,300,'reward'));
  } else if (route === '/api/reward-response') {
    const reward = await one('SELECT * FROM rewards WHERE id=? AND couple_id=?', Number(data.id), user.couple_id);
    if (!reward || reward.proposer_id === user.id || reward.status !== 'pending') fail('Reward unavailable.');
    if (!['accepted','declined'].includes(data.status)) fail('Invalid response.');
    await run('UPDATE rewards SET status=? WHERE id=?', data.status, reward.id);
  } else fail('Not found.', 404);
  return await state(user);
}
