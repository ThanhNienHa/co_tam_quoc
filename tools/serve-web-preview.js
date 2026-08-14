const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', 'build', 'web-desktop', 'web-desktop');
const port = Number(process.env.SONG_PHE_WEB_PORT || 7457);
const mimeTypes = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
};

function safePath(urlPath) {
    const decoded = decodeURIComponent((urlPath || '/').split('?')[0]);
    const relative = decoded === '/' ? 'index.html' : decoded.replace(/^[/\\]+/, '');
    const candidate = path.resolve(root, relative);
    return candidate.startsWith(root + path.sep) || candidate === root ? candidate : null;
}

const server = http.createServer((request, response) => {
    const filePath = safePath(request.url);
    if (!filePath) {
        response.writeHead(403);
        response.end('Forbidden');
        return;
    }
    fs.stat(filePath, (statError, stat) => {
        const resolved = !statError && stat.isDirectory() ? path.join(filePath, 'index.html') : filePath;
        const stream = fs.createReadStream(resolved);
        stream.on('open', () => {
            response.setHeader('Content-Type', mimeTypes[path.extname(resolved).toLowerCase()] ?? 'application/octet-stream');
            stream.pipe(response);
        });
        stream.on('error', () => {
            response.writeHead(404);
            response.end('Not found');
        });
    });
});

server.listen(port, '127.0.0.1', () => {
    process.stdout.write(`SongPhe web preview: http://127.0.0.1:${port}/\\n`);
});
