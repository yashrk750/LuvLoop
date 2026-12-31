import { mkdirSync, copyFileSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || 'localhost:3000';
const protocol = host.startsWith('localhost') ? 'http' : 'https';
const origin = protocol + '://' + host.replace(/^https?:\/\//, '');
const html = (await import('node:fs')).readFileSync('index.html','utf8').replaceAll('__LUVLOOP_ORIGIN__',origin);
(await import('node:fs')).writeFileSync('dist/index.html',html);
for (const file of ['app.js', 'style.css', 'logo.png', 'link-preview.png', 'sw.js', 'android-release.json']) copyFileSync(file, 'dist/' + file);
