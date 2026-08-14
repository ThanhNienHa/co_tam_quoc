const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const Module = require('module');
const path = require('path');
const { TextDecoder } = require('util');

const projectRoot = path.resolve(__dirname, '..');
const creatorRoot = process.env.COCOS_CREATOR_ROOT || 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8';
const typescriptPath = path.join(creatorRoot, 'resources', 'app.asar.unpacked', 'node_modules', 'typescript');
if (!fs.existsSync(typescriptPath)) throw new Error(`Cocos TypeScript runtime not found: ${typescriptPath}`);
const ts = require(typescriptPath);

Module._extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText;
  module._compile(output, filename);
};

function fromScripts(relativePath) {
  return require(path.join(projectRoot, 'assets', 'scripts', relativePath));
}

const { HeadlessMatchRoom } = fromScripts('application/HeadlessMatchRoom.ts');
const { normalizeAuthorityCommand, normalizeAuthoritySnapshot } = fromScripts('application/AuthorityProtocol.ts');
const { FileRoomStore } = require(path.join(projectRoot, 'server', 'FileRoomStore.js'));

const bindHost = process.env.SONG_PHE_AUTHORITY_HOST || '127.0.0.1';
const configuredPort = Number(process.env.SONG_PHE_AUTHORITY_PORT || 8790);
const bindPort = Number.isInteger(configuredPort) && configuredPort >= 0 && configuredPort <= 65535 ? configuredPort : 8790;
const roomId = process.env.SONG_PHE_AUTHORITY_ROOM_ID || 'local-room';
if (!/^[a-zA-Z0-9_-]{1,64}$/.test(roomId)) throw new Error('SONG_PHE_AUTHORITY_ROOM_ID is invalid');
const dataDirectory = process.env.SONG_PHE_AUTHORITY_DATA_DIR || '';
const MAX_CONNECTIONS = 16;
const MAX_FRAME_BYTES = 262_144;
const SNAPSHOT_INTERVAL_TICKS = 2;
const TICK_MS = 50;
const utf8 = new TextDecoder('utf-8', { fatal: true });
const store = dataDirectory ? new FileRoomStore(dataDirectory, roomId) : null;
const loadedCheckpoint = store?.loadCheckpoint() ?? null;
const recoveredSnapshot = loadedCheckpoint && !loadedCheckpoint.corrupt
  ? normalizeAuthoritySnapshot(loadedCheckpoint.snapshot)
  : null;
const room = new HeadlessMatchRoom(recoveredSnapshot?.matchId ?? `${roomId}-${Date.now()}`, {
  hostPlayerIds: ['player'],
  initialSnapshot: recoveredSnapshot ?? undefined,
});
const clients = new Set();
let tickCount = 0;
persistAudit({ type: 'server-start', atMs: Date.now(), roomId, recovered: !!recoveredSnapshot, corruptCheckpoint: !!loadedCheckpoint?.corrupt });

const server = http.createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/health') {
    const body = JSON.stringify({
      ok: true,
      matchId: room.matchId,
      phase: room.match.phase,
      clients: clients.size,
      persistence: !!store,
      recovered: !!recoveredSnapshot,
    });
    response.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
    response.end(body);
    return;
  }
  response.writeHead(404, { 'content-type': 'text/plain' });
  response.end('Not found');
});

server.on('upgrade', (request, socket) => {
  if (request.url !== '/room' || clients.size >= MAX_CONNECTIONS) {
    socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const key = request.headers['sec-websocket-key'];
  const version = request.headers['sec-websocket-version'];
  if (typeof key !== 'string' || version !== '13') {
    socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const accept = crypto.createHash('sha1')
    .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest('base64');
  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '\r\n',
  ].join('\r\n'));
  const client = { socket, buffer: Buffer.alloc(0), closed: false };
  clients.add(client);
  socket.setNoDelay(true);
  socket.on('data', (chunk) => receive(client, chunk));
  socket.on('error', () => closeClient(client));
  socket.on('close', () => closeClient(client));
  sendJson(client, room.snapshot(Date.now()));
});

const ticker = setInterval(() => {
  const nowMs = Date.now();
  room.tick(TICK_MS / 1000, nowMs);
  tickCount += 1;
  if (tickCount % SNAPSHOT_INTERVAL_TICKS !== 0) return;
  const snapshot = room.snapshot(nowMs);
  const frame = encodeFrame(0x1, Buffer.from(JSON.stringify(snapshot), 'utf8'));
  for (const client of [...clients]) {
    if (client.closed || client.socket.destroyed || !client.socket.writable) closeClient(client);
    else client.socket.write(frame);
  }
  if (tickCount % 20 === 0) persistCheckpoint(snapshot, nowMs);
}, TICK_MS);

server.listen(bindPort, bindHost, () => {
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : bindPort;
  process.stdout.write(`${JSON.stringify({ type: 'ready', host: bindHost, port, roomPath: '/room', healthPath: '/health' })}\n`);
});

function receive(client, chunk) {
  if (client.closed) return;
  client.buffer = Buffer.concat([client.buffer, chunk]);
  if (client.buffer.length > MAX_FRAME_BYTES + 32) {
    closeWithCode(client, 1009);
    return;
  }
  while (!client.closed) {
    const frame = decodeFrame(client.buffer);
    if (!frame) return;
    client.buffer = client.buffer.subarray(frame.consumed);
    if (!frame.fin || !frame.masked) {
      closeWithCode(client, 1002);
      return;
    }
    if (frame.opcode === 0x8) {
      closeWithCode(client, 1000);
      return;
    }
    if (frame.opcode === 0x9) {
      client.socket.write(encodeFrame(0xA, frame.payload));
      continue;
    }
    if (frame.opcode !== 0x1) {
      closeWithCode(client, 1003);
      return;
    }
    let text;
    try {
      text = utf8.decode(frame.payload);
    } catch {
      closeWithCode(client, 1007);
      return;
    }
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      continue;
    }
    const command = normalizeAuthorityCommand(payload);
    if (!command) continue;
    const receivedAtMs = Date.now();
    const result = room.enqueue(command, receivedAtMs);
    persistAudit({
      type: 'command',
      atMs: receivedAtMs,
      commandId: command.commandId,
      playerHash: crypto.createHash('sha256').update(command.playerId).digest('hex').slice(0, 16),
      raw: command.raw,
      accepted: result.accepted,
      reason: result.reason ?? null,
    });
  }
}

function decodeFrame(buffer) {
  if (buffer.length < 2) return null;
  const first = buffer[0];
  const second = buffer[1];
  const fin = (first & 0x80) !== 0;
  const opcode = first & 0x0f;
  const masked = (second & 0x80) !== 0;
  let length = second & 0x7f;
  let offset = 2;
  if (length === 126) {
    if (buffer.length < 4) return null;
    length = buffer.readUInt16BE(2);
    offset = 4;
  } else if (length === 127) {
    if (buffer.length < 10) return null;
    const wide = buffer.readBigUInt64BE(2);
    if (wide > BigInt(MAX_FRAME_BYTES)) return { fin, opcode, masked, payload: Buffer.alloc(0), consumed: buffer.length };
    length = Number(wide);
    offset = 10;
  }
  if (length > MAX_FRAME_BYTES) return { fin, opcode: 0x2, masked, payload: Buffer.alloc(0), consumed: buffer.length };
  const maskBytes = masked ? 4 : 0;
  if (buffer.length < offset + maskBytes + length) return null;
  const mask = masked ? buffer.subarray(offset, offset + 4) : null;
  offset += maskBytes;
  const payload = Buffer.from(buffer.subarray(offset, offset + length));
  if (mask) for (let index = 0; index < payload.length; index += 1) payload[index] ^= mask[index % 4];
  return { fin, opcode, masked, payload, consumed: offset + length };
}

function encodeFrame(opcode, payload) {
  const length = payload.length;
  let header;
  if (length < 126) {
    header = Buffer.from([0x80 | opcode, length]);
  } else if (length <= 0xffff) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendJson(client, payload) {
  if (client.closed || !client.socket.writable) return;
  client.socket.write(encodeFrame(0x1, Buffer.from(JSON.stringify(payload), 'utf8')));
}

function closeWithCode(client, code) {
  if (!client.closed && client.socket.writable) {
    const payload = Buffer.alloc(2);
    payload.writeUInt16BE(code, 0);
    client.socket.write(encodeFrame(0x8, payload));
  }
  closeClient(client);
}

function closeClient(client) {
  if (client.closed) return;
  client.closed = true;
  clients.delete(client);
  client.socket.destroy();
}

function shutdown() {
  clearInterval(ticker);
  const nowMs = Date.now();
  persistCheckpoint(room.snapshot(nowMs), nowMs);
  persistAudit({ type: 'server-stop', atMs: nowMs, roomId });
  for (const client of [...clients]) closeWithCode(client, 1001);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}

function persistCheckpoint(snapshot, savedAtMs) {
  if (!store) return;
  try {
    store.saveCheckpoint(snapshot, savedAtMs);
  } catch (error) {
    process.stderr.write(`checkpoint-error ${String(error && error.message || error)}\n`);
  }
}

function persistAudit(record) {
  if (!store) return;
  try {
    store.appendAudit(record);
  } catch (error) {
    process.stderr.write(`audit-error ${String(error && error.message || error)}\n`);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
