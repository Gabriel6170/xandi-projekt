import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, 'dist');
const INDEX_FILE = path.join(DIST_DIR, 'index.html');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ico': 'image/x-icon',
};

const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

function getCacheControl(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.html' || ext === '.webmanifest') {
    return 'no-cache';
  }
  const rel = path.relative(DIST_DIR, filePath);
  if (rel.startsWith(`assets${path.sep}`)) {
    return 'public, max-age=31536000, immutable';
  }
  return 'public, max-age=86400';
}

function sendFile(req, res, filePath, statusCode = 200) {
  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, {
        ...BASE_HEADERS,
        'Content-Type': 'text/plain; charset=utf-8',
      });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers = {
      ...BASE_HEADERS,
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': getCacheControl(filePath),
    };

    res.writeHead(statusCode, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, {
          ...BASE_HEADERS,
          'Content-Type': 'text/plain; charset=utf-8',
        });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });
}

function resolveSafePath(rawUrl) {
  const qIndex = rawUrl.indexOf('?');
  const pathOnly = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
  let decoded;
  try {
    decoded = decodeURIComponent(pathOnly);
  } catch {
    return null;
  }

  if (decoded.includes('\0')) {
    return null;
  }

  const normalized = path.posix.normalize(decoded);
  const relativePath = normalized.replace(/^\/+/, '');
  const resolved = path.resolve(DIST_DIR, relativePath);

  if (resolved !== DIST_DIR && !resolved.startsWith(DIST_DIR + path.sep)) {
    return null;
  }

  return { decoded, resolved };
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  if (pathname === '/healthz') {
    res.writeHead(200, {
      ...BASE_HEADERS,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : 'ok');
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, {
      ...BASE_HEADERS,
      Allow: 'GET, HEAD',
      'Content-Type': 'text/plain; charset=utf-8',
    });
    res.end('Method Not Allowed');
    return;
  }

  const safe = resolveSafePath(rawUrl);
  if (!safe) {
    res.writeHead(400, {
      ...BASE_HEADERS,
      'Content-Type': 'text/plain; charset=utf-8',
    });
    res.end('Bad Request');
    return;
  }

  const candidate = safe.resolved === DIST_DIR ? INDEX_FILE : safe.resolved;

  fs.stat(candidate, (err, stats) => {
    if (!err && stats.isFile()) {
      sendFile(req, res, candidate, 200);
      return;
    }

    if (!err && stats.isDirectory()) {
      const dirIndex = path.join(candidate, 'index.html');
      fs.stat(dirIndex, (dirErr, dirStats) => {
        if (!dirErr && dirStats.isFile()) {
          sendFile(req, res, dirIndex, 200);
        } else {
          sendFile(req, res, INDEX_FILE, 200);
        }
      });
      return;
    }

    // SPA fallback to dist/index.html
    sendFile(req, res, INDEX_FILE, 200);
  });
});

const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

server.listen(port, host, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
