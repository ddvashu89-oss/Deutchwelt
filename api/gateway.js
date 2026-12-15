// Keep cookies on the website origin. Only this fixed HTTPS backend may receive them.
import https from 'node:https';
import { pipeline } from 'node:stream/promises';

const host = 'deutschwelt-api.vecosis.shop';
// Reuse live sockets, but negotiate a fresh session on each new TLS connection.
const agent = new https.Agent({ keepAlive: true, maxCachedSessions: 0, maxFreeSockets: 4 });
const passHeaders = [
  'accept', 'accept-language', 'authorization', 'content-length', 'content-type',
  'cookie', 'if-match', 'if-none-match', 'if-modified-since', 'if-range', 'origin',
  'range', 'user-agent', 'x-requested-with', 'access-control-request-method',
  'access-control-request-headers'
];
const hopByHop = new Set(['transfer-encoding', 'connection', 'keep-alive', 'upgrade', 'server']);

function connect(options) {
  return new Promise((resolve, reject) => {
    const upstream = https.request(options);
    const timeout = setTimeout(() => upstream.destroy(new Error('TLS timed out')), 7000);
    upstream.once('error', error => {
      clearTimeout(timeout);
      reject(error);
    });
    upstream.on('socket', socket => {
      const ready = () => {
        clearTimeout(timeout);
        upstream.setTimeout(30000, () => upstream.destroy(new Error('Origin timed out')));
        resolve(upstream);
      };
      if (upstream.reusedSocket) ready();
      else socket.once('secureConnect', ready);
    });
  });
}

export default async function gateway(req, res) {
  const url = new URL(req.url, 'https://deutchwelt.vercel.app');
  if (!/^\/(api|uploads)(\/|$)/.test(url.pathname)) {
    res.statusCode = 404;
    return res.end();
  }
  const headers = {};
  for (const key of passHeaders) {
    if (req.headers[key] !== undefined) headers[key] = req.headers[key];
  }
  headers['x-forwarded-proto'] = 'https';
  headers['x-forwarded-for'] = req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress;
  const options = { hostname: host, agent, method: req.method, path: url.pathname + url.search, headers };
  res.setHeader('Cache-Control', 'private, no-store');
  let stage = 'connect';
  try {
    // No HTTP bytes are sent until TLS succeeds. Never replay a submitted form.
    const upstream = await connect(options).catch(async () => {
      await new Promise(resolve => setTimeout(resolve, 300));
      return connect(options);
    });
    stage = 'request';
    const response = new Promise((resolve, reject) => {
      upstream.once('response', resolve);
      upstream.once('error', reject);
      req.once('aborted', () => upstream.destroy(new Error('Client disconnected')));
      req.pipe(upstream);
    });
    const incoming = await response;
    res.statusCode = incoming.statusCode;
    for (const [name, value] of Object.entries(incoming.headers)) {
      if (!hopByHop.has(name) && name !== 'cache-control' && value !== undefined) res.setHeader(name, value);
    }
    await pipeline(incoming, res);
  } catch (error) {
    console.error('API connection failed', stage, error.code || error.name);
    if (res.headersSent) return res.destroy();
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ success: false, error: 'Could not reach the API. Please try again.' }));
  }
}
