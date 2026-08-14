const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const actorRoot = path.join(projectRoot, 'recovered-runtime', 'Actor');
const outputRoot = path.join(projectRoot, 'temp', 'basic-projectile-inspection');
const config = JSON.parse(fs.readFileSync(path.join(actorRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const candidates = [
  { key: 'marksman-houyi', sourcePath: '\u82f1\u96c4/\u540e\u7fbf/\u4e0d\u5bfc\u51fa/\u540e\u7fbf_\u5b50\u5f39' },
  { key: 'marksman-yuji-blue', sourcePath: '\u82f1\u96c4/\u865e\u59ec_\u5929\u542f\u5ba1\u5224/\u4e0d\u5bfc\u51fa/\u865e\u59ec_\u5929\u542f\u5ba1\u5224_\u84dd\u8272\u5b50\u5f39' },
  { key: 'mage-daji', sourcePath: '\u82f1\u96c4/\u59b2\u5df1/\u4e0d\u5bfc\u51fa/\u59b2\u5df1_\u5b50\u5f39' },
  { key: 'mage-wangzhaojun', sourcePath: '\u82f1\u96c4/\u738b\u662d\u541b/\u4e0d\u5bfc\u51fa/\u738b\u662d\u541b_\u5b50\u5f39' },
  { key: 'support-daqiao', sourcePath: '\u82f1\u96c4/\u5927\u4e54/\u4e0d\u5bfc\u51fa/\u5927\u4e54_\u5b50\u5f39' },
  { key: 'support-caiwenji-wave', sourcePath: '\u82f1\u96c4/\u8521\u6587\u59ec/\u4e0d\u5bfc\u51fa/\u8521\u6587\u59ec_\u97f3\u6ce2' },
];

const base64Keys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const hex = '0123456789abcdef';

function decompressUuid(value) {
  let compressed = value.split('@')[0];
  if (compressed.length === 23) compressed = compressed.slice(5);
  let raw = compressed.slice(0, 2);
  for (let index = 2; index < 22; index += 2) {
    const left = base64Keys.indexOf(compressed[index]);
    const right = base64Keys.indexOf(compressed[index + 1]);
    raw += hex[left >> 2] + hex[((left & 3) << 2) | (right >> 4)] + hex[right & 15];
  }
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}`;
}

function findPathRecord(assetPath, typeName) {
  for (const [indexText, record] of Object.entries(config.paths)) {
    if (record[0] === assetPath && config.types[record[1]] === typeName) {
      const index = Number(indexText);
      return { index, uuid: config.uuids[index] };
    }
  }
  throw new Error(`Missing ${typeName}: ${assetPath}`);
}

function findPack(index) {
  for (const [packId, entries] of Object.entries(config.packs)) {
    const position = entries.indexOf(index);
    if (position >= 0) return { packId, position };
  }
  return null;
}

function loadImportedAsset(record) {
  const packed = findPack(record.index);
  if (packed) {
    const pack = JSON.parse(fs.readFileSync(path.join(actorRoot, 'import', packed.packId.slice(0, 2), `${packed.packId}.json`), 'utf8'));
    return pack[5][packed.position];
  }
  const uuid = decompressUuid(record.uuid);
  return JSON.parse(fs.readFileSync(path.join(actorRoot, 'import', uuid.slice(0, 2), `${uuid}.json`), 'utf8'));
}

function findObject(value, predicate) {
  if (predicate(value)) return value;
  if (!value || typeof value !== 'object') return null;
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    const found = findObject(child, predicate);
    if (found) return found;
  }
  return null;
}

fs.mkdirSync(outputRoot, { recursive: true });
const results = candidates.map((candidate) => {
  const skeletonRecord = findPathRecord(candidate.sourcePath, 'sp.SkeletonData');
  const imageRecord = findPathRecord(candidate.sourcePath, 'cc.ImageAsset');
  const imported = loadImportedAsset(skeletonRecord);
  const skeleton = findObject(imported, (value) => value && !Array.isArray(value) && value.skeleton && value.bones && value.animations);
  if (!skeleton) throw new Error(`Incomplete candidate: ${candidate.key}`);
  const imageUuid = decompressUuid(imageRecord.uuid);
  const source = path.join(actorRoot, 'native', imageUuid.slice(0, 2), `${imageUuid}.astc`);
  const pngPath = path.join(outputRoot, `${candidate.key}.png`);
  execFileSync(astcenc, ['-dl', source, pngPath], { stdio: 'pipe' });
  return {
    ...candidate,
    spineVersion: skeleton.skeleton.spine,
    width: skeleton.skeleton.width,
    height: skeleton.skeleton.height,
    animations: Object.keys(skeleton.animations),
    pngPath,
  };
});

process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
