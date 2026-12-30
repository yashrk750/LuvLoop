import { api } from './api.js';
export async function handleApi(req, res, url) {
  try {
    const result = await api(req, res, url);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(result));
  } catch (error) {
    if (!error.status) console.error('LuvLoop API:', error.code || error.name);
    res.writeHead(error.status || 500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: error.status ? error.message : 'Database or server request failed.' }));
  }
}
