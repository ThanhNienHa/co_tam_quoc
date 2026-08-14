const fs = require('fs');
const path = require('path');

const CHECKPOINT_VERSION = 1;
const MAX_CHECKPOINT_BYTES = 524_288;
const MAX_AUDIT_RECORD_BYTES = 4_096;
const MAX_AUDIT_FILE_BYTES = 8 * 1024 * 1024;

class FileRoomStore {
  constructor(dataDirectory, roomId) {
    if (typeof dataDirectory !== 'string' || !dataDirectory.trim()) throw new Error('dataDirectory is required');
    if (typeof roomId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(roomId)) throw new Error('roomId is invalid');
    this.dataDirectory = path.resolve(dataDirectory);
    fs.mkdirSync(this.dataDirectory, { recursive: true });
    this.checkpointPath = this.resolveInside(`${roomId}.checkpoint.json`);
    this.auditPath = this.resolveInside(`${roomId}.audit.jsonl`);
    this.rotatedAuditPath = this.resolveInside(`${roomId}.audit.1.jsonl`);
  }

  loadCheckpoint() {
    if (!fs.existsSync(this.checkpointPath)) return null;
    try {
      const stat = fs.statSync(this.checkpointPath);
      if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_CHECKPOINT_BYTES) throw new Error('checkpoint size is invalid');
      const payload = JSON.parse(fs.readFileSync(this.checkpointPath, 'utf8'));
      if (!payload || payload.checkpointVersion !== CHECKPOINT_VERSION || !payload.snapshot) throw new Error('checkpoint schema is invalid');
      return payload;
    } catch (error) {
      const corruptPath = this.resolveInside(`${path.basename(this.checkpointPath)}.corrupt-${Date.now()}`);
      try { fs.renameSync(this.checkpointPath, corruptPath); } catch {}
      return { corrupt: true, error: String(error && error.message || error), corruptPath };
    }
  }

  saveCheckpoint(snapshot, savedAtMs) {
    const payload = JSON.stringify({ checkpointVersion: CHECKPOINT_VERSION, savedAtMs, snapshot });
    const bytes = Buffer.byteLength(payload);
    if (bytes <= 0 || bytes > MAX_CHECKPOINT_BYTES) throw new Error(`checkpoint exceeds ${MAX_CHECKPOINT_BYTES} bytes`);
    const temporaryPath = this.resolveInside(`${path.basename(this.checkpointPath)}.${process.pid}.tmp`);
    fs.writeFileSync(temporaryPath, payload, { encoding: 'utf8', flag: 'w' });
    fs.renameSync(temporaryPath, this.checkpointPath);
  }

  appendAudit(record) {
    const line = `${JSON.stringify(record)}\n`;
    if (Buffer.byteLength(line) > MAX_AUDIT_RECORD_BYTES) throw new Error(`audit record exceeds ${MAX_AUDIT_RECORD_BYTES} bytes`);
    this.rotateAuditIfNeeded(Buffer.byteLength(line));
    fs.appendFileSync(this.auditPath, line, 'utf8');
  }

  readAudit(limit = 100) {
    if (!fs.existsSync(this.auditPath)) return [];
    const safeLimit = Math.max(0, Math.min(1000, Math.floor(limit)));
    return fs.readFileSync(this.auditPath, 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .slice(-safeLimit)
      .map((line) => JSON.parse(line));
  }

  rotateAuditIfNeeded(incomingBytes) {
    const currentBytes = fs.existsSync(this.auditPath) ? fs.statSync(this.auditPath).size : 0;
    if (currentBytes + incomingBytes <= MAX_AUDIT_FILE_BYTES) return;
    if (fs.existsSync(this.rotatedAuditPath)) fs.rmSync(this.rotatedAuditPath, { force: true });
    if (fs.existsSync(this.auditPath)) fs.renameSync(this.auditPath, this.rotatedAuditPath);
  }

  resolveInside(fileName) {
    const resolved = path.resolve(this.dataDirectory, fileName);
    if (path.dirname(resolved) !== this.dataDirectory) throw new Error('resolved persistence path escaped dataDirectory');
    return resolved;
  }
}

module.exports = {
  CHECKPOINT_VERSION,
  MAX_AUDIT_FILE_BYTES,
  MAX_AUDIT_RECORD_BYTES,
  MAX_CHECKPOINT_BYTES,
  FileRoomStore,
};
