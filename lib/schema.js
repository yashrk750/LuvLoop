export const sqliteSchema = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS couples (id INTEGER PRIMARY KEY, invite TEXT UNIQUE, demo_expires BIGINT);
  CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, password TEXT, couple_id INTEGER REFERENCES couples(id), demo INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id), expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS activities (id INTEGER PRIMARY KEY, couple_id INTEGER REFERENCES couples(id), name TEXT NOT NULL, points INTEGER NOT NULL, category TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS activity_overrides (couple_id INTEGER NOT NULL REFERENCES couples(id), activity_id INTEGER NOT NULL REFERENCES activities(id), name TEXT NOT NULL, points INTEGER NOT NULL, category TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(couple_id,activity_id));
  CREATE TABLE IF NOT EXISTS awards (id INTEGER PRIMARY KEY, couple_id INTEGER NOT NULL REFERENCES couples(id), giver_id INTEGER NOT NULL REFERENCES users(id), receiver_id INTEGER NOT NULL REFERENCES users(id), activity TEXT NOT NULL, category TEXT NOT NULL, points INTEGER NOT NULL, note TEXT NOT NULL, created TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS rewards (id INTEGER PRIMARY KEY, couple_id INTEGER NOT NULL REFERENCES couples(id), month TEXT NOT NULL, proposer_id INTEGER NOT NULL REFERENCES users(id), text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending');
  CREATE TABLE IF NOT EXISTS categories (couple_id INTEGER NOT NULL REFERENCES couples(id), name TEXT NOT NULL, PRIMARY KEY(couple_id, name));
  CREATE TABLE IF NOT EXISTS themes (couple_id INTEGER NOT NULL REFERENCES couples(id), accent TEXT NOT NULL DEFAULT 'rose', page_image TEXT, hero_image TEXT, updated BIGINT NOT NULL DEFAULT 0, PRIMARY KEY (couple_id));
  CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start BIGINT NOT NULL);
  CREATE TABLE IF NOT EXISTS push_subscriptions (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created BIGINT NOT NULL);
  CREATE TABLE IF NOT EXISTS user_notifications (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), title TEXT NOT NULL, body TEXT NOT NULL, created BIGINT NOT NULL);
  CREATE INDEX IF NOT EXISTS user_notifications_user_idx ON user_notifications(user_id,id);
  CREATE INDEX IF NOT EXISTS awards_couple_created_idx ON awards(couple_id, created DESC, id DESC);
  CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires);
  CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions(user_id);
`;
