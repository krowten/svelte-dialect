/**
 * Serves the adapter-static build the way GitHub Pages does: `/ru/setup` from `ru/setup.html` or
 * `ru/setup/index.html`, and `404.html` with a 404 status for anything else. `vite preview` can't
 * stand in for it: it serves whatever SvelteKit built last, which here is the server build.
 *
 * Usage: node static-server.mjs <dir> <port>
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const [root, port] = [path.resolve(process.argv[2]), Number(process.argv[3])];
const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.svg': 'image/svg+xml'
};

const isFile = (file) =>
	stat(file).then(
		(s) => s.isFile(),
		() => false
	);

createServer(async (req, res) => {
	const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
	const base = path.join(root, path.normalize(pathname));
	// never serve anything outside the build directory
	if (!base.startsWith(root)) return void res.writeHead(403).end();
	for (const file of [base, `${base}.html`, path.join(base, 'index.html')]) {
		if (await isFile(file)) {
			res.writeHead(200, {
				'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream'
			});
			return void res.end(await readFile(file));
		}
	}
	res.writeHead(404, { 'content-type': TYPES['.html'] });
	res.end(await readFile(path.join(root, '404.html')));
}).listen(port, '127.0.0.1');
