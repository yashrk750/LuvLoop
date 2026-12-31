import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { handleApi } from './lib/handler.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/logo.png': ['logo.png', 'image/png'],
  '/link-preview.png': ['link-preview.png', 'image/png']
};
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  const file = files[url.pathname];
  if (!file) { res.writeHead(404); res.end('Not found'); return; }
  try {
    res.writeHead(200, { 'Content-Type': file[1] });
    let content = readFileSync(path.join(root, file[0]));
    if (url.pathname === '/') {
      const hostname = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
      const protocol = req.headers['x-forwarded-proto'] || 'http';
      content = Buffer.from(content.toString('utf8').replaceAll('__LUVLOOP_ORIGIN__', protocol + '://' + hostname));
    }
    res.end(content);
  } catch {
    res.end();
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
