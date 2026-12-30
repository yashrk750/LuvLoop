import { handleApi } from '../lib/handler.js';
export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const route = url.searchParams.get('route');
  const pathname = route ? '/api/' + route : url.pathname;
  return handleApi(req, res, new URL(pathname, 'http://localhost'));
}
