import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { run, one, all, initDatabase, transaction, consumeRateLimit } from './db.js';
import { notifyUser, pushConfig } from './push.js';
const token = () => randomBytes(24).toString('hex');
const month = () => new Date().toISOString().slice(0, 7);
const accents = ['rose', 'magenta', 'plum', 'sunset'];
let lastMaintenance = 0;
const visibleSql = `SELECT a.id, coalesce(o.name,a.name) name, coalesce(o.points,a.points) points, coalesce(o.category,a.category) category
  FROM activities a LEFT JOIN activity_overrides o ON o.activity_id=a.id AND o.couple_id=?
  WHERE (a.couple_id IS NULL OR a.couple_id=?) AND coalesce(o.hidden,0)=0`;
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
function remembered(value) {
  return value !== false && value !== 'false' && value !== 0 && value !== '0';
}
async function session(res, id, remember = true, overrideSeconds = null) {
  const value = token();
  const seconds = overrideSeconds || (remember ? 30 * 86400 : 12 * 3600);
  await run('INSERT INTO sessions VALUES (?,?,?)', value, id, Date.now() + seconds * 1000);
  const persistent = remember ? '; Max-Age=' + seconds : '';
  res.setHeader('Set-Cookie', 'luvloop=' + value + '; HttpOnly; SameSite=Lax; Path=/' + persistent + (process.env.COOKIE_SECURE === '1' || process.env.VERCEL ? '; Secure' : ''));
}
async function current(req) {
  const value = (req.headers.cookie || '').split('; ').find(x => x.startsWith('luvloop='))?.slice(8);
  return value && await one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?', value, Date.now());
}
function requestAddress(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = req.headers['x-real-ip'] || (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') || req.socket?.remoteAddress || 'unknown';
  return createHash('sha256').update(String(raw).slice(0, 128)).digest('hex');
}
async function applyRateLimit(req, action, limit, windowMs) {
  const result = await consumeRateLimit(action + ':' + requestAddress(req), limit, windowMs);
  if (!result.allowed) fail('Too many attempts. Please wait and try again.', 429, { retryAfter: result.retryAfter });
}
async function maintenance() {
  const now = Date.now();
  if (now - lastMaintenance < 60 * 60 * 1000) return;
  lastMaintenance = now;
  await run('DELETE FROM sessions WHERE expires<=?', now);
  await transaction(async () => {
    const cutoff = now;
    const staleUsers = 'SELECT id FROM users WHERE couple_id IN (SELECT id FROM couples WHERE demo_expires IS NOT NULL AND demo_expires<=?)';
    const staleCouples = 'SELECT id FROM couples WHERE demo_expires IS NOT NULL AND demo_expires<=?';
    await run('DELETE FROM sessions WHERE user_id IN (' + staleUsers + ')', cutoff);
    await run('DELETE FROM awards WHERE couple_id IN (' + staleCouples + ')', cutoff);
    await run('DELETE FROM rewards WHERE couple_id IN (' + staleCouples + ')', cutoff);
    await run('DELETE FROM themes WHERE couple_id IN (' + staleCouples + ')', cutoff);
    await run('DELETE FROM categories WHERE couple_id IN (' + staleCouples + ')', cutoff);
    await run('DELETE FROM activity_overrides WHERE couple_id IN (' + staleCouples + ')', cutoff);
    await run('DELETE FROM activities WHERE couple_id IN (' + staleCouples + ')', cutoff);
    await run('DELETE FROM push_subscriptions WHERE user_id IN (' + staleUsers + ')', cutoff);
    await run('DELETE FROM user_notifications WHERE user_id IN (' + staleUsers + ')', cutoff);
    await run('DELETE FROM users WHERE couple_id IN (' + staleCouples + ')', cutoff);
    await run('DELETE FROM couples WHERE demo_expires IS NOT NULL AND demo_expires<=?', cutoff);
    await run('DELETE FROM rate_limits WHERE window_start<?', now - 24 * 60 * 60 * 1000);
  });
}
function fail(message, status = 400, extra = {}) { throw Object.assign(new Error(message), { status, ...extra }); }
function clean(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail('Enter a valid ' + label + '.');
  return value.trim();
}
function pointsOf(value) {
  const points = Number(value);
  if (!Number.isInteger(points) || points < 2 || points > 60) fail('Points must be between 2 and 60.');
  return points;
}
function photo(value) {
  if (typeof value !== 'string' || value.length < 32 || value.length > 1200000 || !value.startsWith('/9j/')) fail('Choose a smaller photo.');
  return value;
}
async function visible(user, id, category) {
  const params = [user.couple_id, user.couple_id];
  let sql = visibleSql;
  if (id != null) { sql += ' AND a.id=?'; params.push(Number(id)); }
  if (category != null) { sql += ' AND coalesce(o.category,a.category)=?'; params.push(category); }
  sql += ' ORDER BY a.id';
  return id == null ? all(sql, ...params) : one(sql, ...params);
}
async function categoryNames(user) {
  const activities = await visible(user);
  const extra = user.couple_id ? await all('SELECT name FROM categories WHERE couple_id=? ORDER BY name', user.couple_id) : [];
  return [...new Set([...activities.map(item => item.category), ...extra.map(item => item.name)])].sort((a, b) => a.localeCompare(b));
}
async function rememberCategory(coupleId, name) {
  await run('INSERT INTO categories (couple_id,name) VALUES (?,?) ON CONFLICT(couple_id,name) DO NOTHING', coupleId, name);
}
async function writeActivity(coupleId, item, fields) {
  await run('INSERT INTO activity_overrides (couple_id,activity_id,name,points,category,hidden) VALUES (?,?,?,?,?,?) ON CONFLICT(couple_id,activity_id) DO UPDATE SET name=excluded.name,points=excluded.points,category=excluded.category,hidden=excluded.hidden', coupleId, item.id, fields.name, fields.points, fields.category, fields.hidden ? 1 : 0);
}
async function state(user) {
  if (!user) return { user: null };
  const couple = user.couple_id && await one('SELECT * FROM couples WHERE id=?', user.couple_id);
  const partners = couple ? await all('SELECT id,name,demo FROM users WHERE couple_id=? ORDER BY id', couple.id) : [];
  const awards = couple ? await all('SELECT a.*, g.name giver, r.name receiver FROM awards a JOIN users g ON g.id=a.giver_id JOIN users r ON r.id=a.receiver_id WHERE a.couple_id=? ORDER BY a.created DESC,a.id DESC LIMIT 10', couple.id) : [];
  const scoreRows = couple ? await all('SELECT receiver_id, sum(points) AS lifetime_points, sum(CASE WHEN substr(created,1,7)=? THEN points ELSE 0 END) AS current_points FROM awards WHERE couple_id=? GROUP BY receiver_id', month(), couple.id) : [];
  const historyMonths = couple ? (await all('SELECT DISTINCT substr(created,1,7) AS month_key FROM awards WHERE couple_id=? ORDER BY month_key DESC', couple.id)).map(row => row.month_key) : [];
  const activities = await visible(user);
  const rewards = couple ? await all('SELECT * FROM rewards WHERE couple_id=? ORDER BY id DESC', couple.id) : [];
  const pushSubscribed = !!(await one('SELECT id FROM push_subscriptions WHERE user_id=? LIMIT 1', user.id));
  const categories = await categoryNames(user);
  const themeRow = couple && await one('SELECT accent, updated, CASE WHEN page_image IS NULL THEN 0 ELSE 1 END AS has_page, CASE WHEN hero_image IS NULL THEN 0 ELSE 1 END AS has_hero FROM themes WHERE couple_id=?', couple.id);
  const theme = {
    accent: accents.includes(themeRow?.accent) ? themeRow.accent : 'rose',
    page: !!Number(themeRow?.has_page),
    hero: !!Number(themeRow?.has_hero),
    updated: Number(themeRow?.updated || 0)
  };
  return { user: { id: user.id, name: user.name, demo: !!user.demo }, partners, invite: partners.length < 2 ? couple?.invite : null, activities, categories, awards, rewards, theme, month: month(), historyMonths, scores: scoreRows.map(row => ({ receiver_id: Number(row.receiver_id), lifetime: Number(row.lifetime_points), current: Number(row.current_points) })), push: { available: !!pushConfig(), publicKey: pushConfig()?.publicKey || '', subscribed: pushSubscribed } };
}
async function history(user, url) {
  if (!user) fail('Please sign in.', 401);
  const selectedMonth = url.searchParams.get('month') || month();
  const offset = Number(url.searchParams.get('offset') || 0);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) || !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) fail('Invalid history request.');
  const rows = await all(`SELECT a.*, g.name giver, r.name receiver FROM awards a
    JOIN users g ON g.id=a.giver_id JOIN users r ON r.id=a.receiver_id
    WHERE a.couple_id=? AND substr(a.created,1,7)=? ORDER BY a.created DESC,a.id DESC LIMIT 51 OFFSET ?`, user.couple_id, selectedMonth, offset);
  const totals = await all('SELECT receiver_id,sum(points) total FROM awards WHERE couple_id=? AND substr(created,1,7)=? GROUP BY receiver_id', user.couple_id, selectedMonth);
  return { items: rows.slice(0, 50), hasMore: rows.length > 50, totals: totals.map(row => ({ receiver_id: Number(row.receiver_id), total: Number(row.total) })) };
}
async function body(req, limit = 12000) {
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (raw.length > limit) fail('Request too large.', 413);
    try { return JSON.parse(raw || '{}'); } catch { fail('Invalid request.'); }
  }
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > limit) fail('Request too large.', 413); }
  try { return JSON.parse(raw || '{}'); } catch { fail('Invalid request.'); }
}
async function paired(user) {
  if (!user) fail('Please sign in.', 401);
  const partner = await one('SELECT * FROM users WHERE couple_id=? AND id<>?', user.couple_id, user.id);
  if (!partner) fail('Connect your partner first.');
  return partner;
}
function coupleReady(user) {
  if (!user?.couple_id) fail('Create a couple first.');
}
export async function themeImage(req, slot) {
  await initDatabase();
  const user = await current(req);
  if (!user?.couple_id || (slot !== 'page' && slot !== 'hero')) return null;
  const column = slot === 'page' ? 'page_image' : 'hero_image';
  const row = await one('SELECT ' + column + ' AS image FROM themes WHERE couple_id=?', user.couple_id);
  if (!row?.image) return null;
  return { buffer: Buffer.from(row.image, 'base64') };
}
export async function api(req, res, url) {
  await initDatabase();
  await maintenance();
  if (req.method === 'POST' && req.headers.origin) {
    const expectedHost = req.headers['x-forwarded-host'] || req.headers.host;
    let origin;
    try { origin = new URL(req.headers.origin); } catch { fail('Invalid request origin.', 403); }
    if (!expectedHost || origin.host.toLowerCase() !== String(expectedHost).toLowerCase()) fail('Cross-site requests are not allowed.', 403);
  }
  const user = await current(req);
  const route = url.pathname;
  if (route === '/api/state' && req.method === 'GET') return await state(user);
  if (route === '/api/widget-state' && req.method === 'GET') {
    if (!user) fail('Please sign in again to refresh the widget.', 401);
    const currentMonth = month();
    const partners = await all('SELECT id,name FROM users WHERE couple_id=? ORDER BY id', user.couple_id);
    const rows = await all('SELECT receiver_id,sum(points) AS total_points FROM awards WHERE couple_id=? AND substr(created,1,7)=? GROUP BY receiver_id', user.couple_id, currentMonth);
    const theme = await one('SELECT accent,updated,CASE WHEN page_image IS NOT NULL THEN 1 ELSE 0 END AS has_page,CASE WHEN hero_image IS NOT NULL THEN 1 ELSE 0 END AS has_hero FROM themes WHERE couple_id=?', user.couple_id);
    return { month: currentMonth, user: { id: user.id, name: user.name }, partners, scores: rows.map(row => ({ receiver_id: Number(row.receiver_id), current: Number(row.total_points) })), theme: { accent: accents.includes(theme?.accent) ? theme.accent : 'rose', updated: Number(theme?.updated || 0), photo: Number(theme?.has_page) ? 'page' : Number(theme?.has_hero) ? 'hero' : null } };
  }
  if (route === '/api/widget-notifications' && req.method === 'GET') {
    if (!user) fail('Please sign in again.', 401);
    const after = url.searchParams.get('after');
    if (after === null) {
      const latest = await one('SELECT max(id) AS latest FROM user_notifications WHERE user_id=?', user.id);
      return { latest: Number(latest?.latest || 0), items: [] };
    }
    const cursor = Number(after);
    if (!Number.isSafeInteger(cursor) || cursor < 0) fail('Invalid notification cursor.');
    const items = await all('SELECT id,title,body FROM user_notifications WHERE user_id=? AND id>? ORDER BY id ASC LIMIT 30', user.id, cursor);
    return { latest: items.length ? Number(items[items.length-1].id) : cursor, items };
  }
  if (route === '/api/history' && req.method === 'GET') return await history(user, url);
  if (req.method !== 'POST') fail('Not found.', 404);
  const data = await body(req, route === '/api/theme' ? 3500000 : 12000);
  if (route === '/api/register') {
    await applyRateLimit(req, 'register', 5, 60 * 60 * 1000);
    const name = clean(data.name, 40, 'name');
    const email = clean(data.email, 254, 'email').toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter a valid email.');
    if (typeof data.password !== 'string' || data.password.length < 8 || data.password.length > 128) fail('Use a password of 8–128 characters.');
    await applyRateLimit(req, 'register-email:' + createHash('sha256').update(email).digest('hex'), 5, 60 * 60 * 1000);
    try {
      const created = await transaction(async () => {
        if (await one('SELECT id FROM users WHERE email=?', email)) fail('This email is already registered.', 409);
        let coupleId, partnerId = null;
        if (data.invite?.trim()) {
          const c = await one('UPDATE couples SET invite=NULL WHERE invite=? RETURNING id', data.invite.trim().toUpperCase());
          if (!c) fail('Invite code is invalid or already used.');
          coupleId = c.id;
          partnerId = (await one('SELECT id FROM users WHERE couple_id=? LIMIT 1', coupleId))?.id || null;
        } else {
          coupleId = Number((await run('INSERT INTO couples (invite) VALUES (?)', token().slice(0, 12).toUpperCase())).lastInsertRowid);
        }
        const userId = Number((await run('INSERT INTO users (name,email,password,couple_id) VALUES (?,?,?,?)', name, email, hashPassword(data.password), coupleId)).lastInsertRowid);
        await session(res, userId, remembered(data.remember));
        return { userId, partnerId };
      });
      if (created.partnerId) await notifyUser(created.partnerId, { title: 'Your partner joined LuvLoop 💕', body: name + ' joined your shared space.' });
      return await state(await one('SELECT * FROM users WHERE id=?', created.userId));
    } catch (error) {
      if (error.code === '23505' || String(error.code || '').startsWith('SQLITE_CONSTRAINT')) fail('This email is already registered.', 409);
      throw error;
    }
  }
  if (route === '/api/login') {
    await applyRateLimit(req, 'login', 20, 15 * 60 * 1000);
    const email = clean(data.email, 254, 'email').toLowerCase();
    const u = await one('SELECT * FROM users WHERE email=? AND demo=0', email);
    if (typeof data.password !== 'string' || data.password.length > 128 || !u || !matches(data.password, u.password)) fail('Email or password is incorrect.', 401);
    await session(res, u.id, remembered(data.remember));
    return await state(u);
  }
  if (route === '/api/demo') {
    await applyRateLimit(req, 'demo', 5, 60 * 60 * 1000);
    const a = await transaction(async () => {
      const cid = Number((await run('INSERT INTO couples (invite,demo_expires) VALUES (?,?)', token(), Date.now() + 24 * 60 * 60 * 1000)).lastInsertRowid);
      const first = Number((await run('INSERT INTO users (name,couple_id,demo) VALUES (?,?,1)', 'You', cid)).lastInsertRowid);
      const second = Number((await run('INSERT INTO users (name,couple_id,demo) VALUES (?,?,1)', 'Partner', cid)).lastInsertRowid);
      const samples = [[second,first,'Plan a creative date','Date',40,'Picked a lovely place for our afternoon.'],[first,second,'Make a handmade gift','Creative',60,'Made something just for me.'],[second,first,'Send a thoughtful message','Thoughtful',10,'A sweet message to start the day.'],[first,second,'Plan a simple date','Date',30,'Planned our coffee date.']];
      for (const [g,r,n,c,p,note] of samples) await run('INSERT INTO awards (couple_id,giver_id,receiver_id,activity,category,points,note,created) VALUES (?,?,?,?,?,?,?,?)', cid,g,r,n,c,p,note,new Date().toISOString());
      await session(res, first, true, 24 * 60 * 60);
      return first;
    });
    return await state(await one('SELECT * FROM users WHERE id=?', a));
  }
  if (route === '/api/logout') {
    const value = (req.headers.cookie || '').split('; ').find(x => x.startsWith('luvloop='))?.slice(8);
    if (value) await run('DELETE FROM sessions WHERE token=?', value);
    if (user) await run('DELETE FROM push_subscriptions WHERE user_id=?', user.id);
    res.setHeader('Set-Cookie', 'luvloop=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    return { user: null };
  }
  if (!user) fail('Please sign in.', 401);
  if (route === '/api/push-subscribe') {
    if (!pushConfig()) fail('Phone notifications are not configured on the server yet.', 503);
    const endpoint = clean(data.endpoint, 2048, 'push endpoint');
    let validEndpoint = false;
    try { validEndpoint = new URL(endpoint).protocol === 'https:'; } catch {}
    if (!validEndpoint || !data.keys || typeof data.keys !== 'object') fail('Invalid push subscription.');
    const p256dh = clean(data.keys.p256dh, 256, 'push key');
    const auth = clean(data.keys.auth, 128, 'push key');
    await run('INSERT INTO push_subscriptions (user_id,endpoint,p256dh,auth,created) VALUES (?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth,created=excluded.created', user.id, endpoint, p256dh, auth, Date.now());
    return await state(user);
  } else if (route === '/api/push-unsubscribe') {
    const endpoint = clean(data.endpoint, 2048, 'push endpoint');
    await run('DELETE FROM push_subscriptions WHERE user_id=? AND endpoint=?', user.id, endpoint);
    return await state(user);
  } else if (route === '/api/demo-switch') {
    if (!user.demo) fail('Demo only.', 403);
    const partner = await paired(user);
    await session(res, partner.id, true);
    return await state(partner);
  }
  if (route === '/api/award') {
    const partner = await paired(user);
    const name = clean(data.activity, 160, 'activity');
    const category = clean(data.category, 40, 'category');
    const note = clean(data.note, 500, 'activity detail');
    const points = pointsOf(data.points);
    await run('INSERT INTO awards (couple_id,giver_id,receiver_id,activity,category,points,note,created) VALUES (?,?,?,?,?,?,?,?)', user.couple_id,user.id,partner.id,name,category,points,note,new Date().toISOString());
    await notifyUser(partner.id, { title: 'You got points! 💗', body: user.name + ' gave you ' + points + ' points for ' + name + '.' });
  } else if (route === '/api/award-update' || route === '/api/award-delete') {
    const award = await one('SELECT * FROM awards WHERE id=? AND couple_id=?', Number(data.id), user.couple_id);
    if (!award) fail('Award unavailable.');
    if (route === '/api/award-delete') await run('DELETE FROM awards WHERE id=?', award.id);
    else {
      await run('UPDATE awards SET activity=?, category=?, points=?, note=? WHERE id=?', clean(data.activity, 160, 'activity'), clean(data.category, 40, 'category'), pointsOf(data.points), clean(data.note, 500, 'activity detail'), award.id);
    }
  } else if (route === '/api/activity') {
    coupleReady(user);
    const name = clean(data.name, 160, 'activity name');
    const category = clean(data.category, 40, 'category');
    const points = pointsOf(data.points);
    await run('INSERT INTO activities (couple_id,name,points,category) VALUES (?,?,?,?)', user.couple_id,name,points,category);
    await rememberCategory(user.couple_id, category);
  } else if (route === '/api/activity-update' || route === '/api/activity-delete') {
    coupleReady(user);
    const item = await visible(user, Number(data.id));
    if (!item) fail('Activity unavailable.');
    if (route === '/api/activity-delete') await writeActivity(user.couple_id, item, { name: item.name, points: item.points, category: item.category, hidden: 1 });
    else {
      const name = clean(data.name, 160, 'activity name');
      const category = clean(data.category, 40, 'category');
      await writeActivity(user.couple_id, item, { name, points: pointsOf(data.points), category, hidden: 0 });
      await rememberCategory(user.couple_id, category);
    }
  } else if (route === '/api/category') {
    coupleReady(user);
    const name = clean(data.name, 40, 'category');
    if ((await categoryNames(user)).some(item => item.toLowerCase() === name.toLowerCase())) fail('That category is already in your list.');
    await rememberCategory(user.couple_id, name);
  } else if (route === '/api/category-rename' || route === '/api/category-delete') {
    coupleReady(user);
    const from = clean(data.category || data.from, 40, 'category');
    const names = await categoryNames(user);
    if (!names.some(item => item === from)) fail('Category unavailable.');
    const items = await visible(user, null, from);
    if (route === '/api/category-delete') {
      for (const item of items) await writeActivity(user.couple_id, item, { name: item.name, points: item.points, category: item.category, hidden: 1 });
      await run('DELETE FROM categories WHERE couple_id=? AND name=?', user.couple_id, from);
    } else {
      const to = clean(data.to, 40, 'category');
      if (to.toLowerCase() !== from.toLowerCase() && names.some(item => item.toLowerCase() === to.toLowerCase())) fail('That category is already in your list.');
      for (const item of items) await writeActivity(user.couple_id, item, { name: item.name, points: item.points, category: to, hidden: 0 });
      await run('DELETE FROM categories WHERE couple_id=? AND name=?', user.couple_id, from);
      await rememberCategory(user.couple_id, to);
    }
  } else if (route === '/api/theme') {
    coupleReady(user);
    const currentTheme = await one('SELECT * FROM themes WHERE couple_id=?', user.couple_id) || {};
    let accent = accents.includes(currentTheme.accent) ? currentTheme.accent : 'rose';
    if (data.accent != null) {
      if (!accents.includes(data.accent)) fail('Choose one of the saved color palettes.');
      accent = data.accent;
    }
    let pageImage = currentTheme.page_image || null;
    let heroImage = currentTheme.hero_image || null;
    if ('pageImage' in data) pageImage = data.pageImage ? photo(data.pageImage) : null;
    if ('heroImage' in data) heroImage = data.heroImage ? photo(data.heroImage) : null;
    await run('INSERT INTO themes (couple_id,accent,page_image,hero_image,updated) VALUES (?,?,?,?,?) ON CONFLICT(couple_id) DO UPDATE SET accent=excluded.accent, page_image=excluded.page_image, hero_image=excluded.hero_image, updated=excluded.updated', user.couple_id, accent, pageImage, heroImage, Date.now());
  } else if (route === '/api/reward') {
    const partner = await paired(user);
    const selectedMonth = clean(data.month, 7, 'month');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) || selectedMonth >= month()) fail('Rewards are available for completed months.');
    const scores = await all('SELECT receiver_id,sum(points) total FROM awards WHERE couple_id=? AND substr(created,1,7)=? GROUP BY receiver_id', user.couple_id, selectedMonth);
    const mine = Number(scores.find(s => s.receiver_id === user.id)?.total || 0);
    if (!mine || scores.some(s => Number(s.total) > mine)) fail('Only a monthly winner can suggest a reward.');
    if (await one('SELECT id FROM rewards WHERE couple_id=? AND month=? AND proposer_id=?', user.couple_id,selectedMonth,user.id)) fail('You already suggested a reward for this month.');
    await run('INSERT INTO rewards (couple_id,month,proposer_id,text) VALUES (?,?,?,?)', user.couple_id,selectedMonth,user.id,clean(data.text,300,'reward'));
    await notifyUser(partner.id, { title: 'A little reward idea 💝', body: user.name + ' suggested a reward for your month together.' });
  } else if (route === '/api/reward-response') {
    const reward = await one('SELECT * FROM rewards WHERE id=? AND couple_id=?', Number(data.id), user.couple_id);
    if (!reward || reward.proposer_id === user.id || reward.status !== 'pending') fail('Reward unavailable.');
    if (!['accepted','declined'].includes(data.status)) fail('Invalid response.');
    await run('UPDATE rewards SET status=? WHERE id=?', data.status, reward.id);
    await notifyUser(reward.proposer_id, { title: data.status === 'accepted' ? 'Your reward was accepted 💞' : 'Your reward got a response', body: user.name + (data.status === 'accepted' ? ' accepted' : ' declined') + ' the reward suggestion.' });
  } else fail('Not found.', 404);
  return await state(user);
}
