import { setVapidDetails, sendNotification } from 'web-push';
import { waitUntil } from '@vercel/functions';
import { all, run } from './db.js';

export function pushConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY || '';
  const subject = process.env.VAPID_SUBJECT || '';
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

async function deliver(userId, notice) {
  const config = pushConfig();
  if (!config) return;
  setVapidDetails(config.subject, config.publicKey, config.privateKey);
  const subscriptions = await all('SELECT id,endpoint,p256dh,auth FROM push_subscriptions WHERE user_id=?', userId);
  const payload = JSON.stringify({ title: notice.title, body: notice.body, url: '/' });
  await Promise.allSettled(subscriptions.map(async sub => {
    try {
      await sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 120, urgency: 'normal', timeout: 5000 });
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) await run('DELETE FROM push_subscriptions WHERE id=?', sub.id);
      else console.error('LuvLoop push delivery failed:', error.statusCode || error.code || error.name);
    }
  }));
}

export async function notifyUser(userId, notice) {
  if (!userId) return;
  await run('INSERT INTO user_notifications (user_id,title,body,created) VALUES (?,?,?,?)', userId, notice.title, notice.body, Date.now());
  if (!pushConfig()) return;
  const task = deliver(userId, notice).catch(error => console.error('LuvLoop push delivery failed:', error.code || error.name));
  if (process.env.VERCEL) waitUntil(task);
  else void task;
}
