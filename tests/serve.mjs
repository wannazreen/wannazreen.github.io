import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
};

export async function serve(port = 0, baseline) {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      if (pathname === '/__baseline' && baseline) {
        response.writeHead(200, { 'Content-Type': types['.html'] }).end(baseline);
        return;
      }
      if (/^\/(projects\/dbfm|portfolio-v[678])$/.test(pathname)) {
        response.writeHead(308, { Location: `${pathname}/${url.search}` }).end();
        return;
      }
      const file = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
      const publicPath = /^\/(?:[a-zA-Z0-9_/-]+[.][a-z]+)$/.test(file);
      const contentType = publicPath && types[extname(file)];
      if (!contentType) throw new Error('Unknown public path');
      const contents = await readFile(fileURLToPath(new URL(file.slice(1), root)));
      response.writeHead(200, { 'Content-Type': contentType }).end(contents);
    } catch {
      const contents = await readFile(new URL('404.html', root));
      response.writeHead(404, { 'Content-Type': types['.html'] }).end(contents);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await serve(Number(process.argv[2] ?? 4173));
  console.log(`Portfolio preview at http://127.0.0.1:${server.address().port}/`);
}
