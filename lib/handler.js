import { api, themeImage } from './api.js';
export async function handleApi(req, res, url) {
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
    if (!error.status) console.error('LuvLoop API:', error.code || error.name);
    res.writeHead(error.status || 500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: error.status ? error.message : 'Database or server request failed.' }));
  }
}
