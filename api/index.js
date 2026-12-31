import { handleApi } from '../lib/handler.js';
export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const route = url.searchParams.get('route');
  const pathname = route ? '/api/' + route : url.pathname;
  const target = new URL(pathname, 'http://localhost');
  for (const [key, value] of url.searchParams) if (key !== 'route') target.searchParams.append(key, value);
  return handleApi(req, res, target);
}
