import { api, themeImage } from './api.js';
export async function handleApi(req, res, url) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  try {
    const imageRoute = url.pathname.match(/^\/api\/theme-image\/(page|hero)(?:\/\d+)?$/);
    if (imageRoute && req.method === 'GET') {
      const image = await themeImage(req, imageRoute[1]);
      if (!image) {
        res.writeHead(404, { 'Cache-Control': 'no-store' });
        res.end();
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, max-age=300',
        'Content-Length': image.buffer.length
      });
      res.end(image.buffer);
      return;
    }
    const result = await api(req, res, url);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(result));
  } catch (error) {
    if (!error.status) console.error('LuvLoop API:', error.code || error.name, error.message);
    if (error.retryAfter) res.setHeader('Retry-After', String(error.retryAfter));
    res.writeHead(error.status || 500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: error.status ? error.message : 'Database or server request failed.' }));
  }
}
