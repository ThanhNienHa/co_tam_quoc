const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const actorRoot = path.join(projectRoot, 'recovered-runtime', 'Actor');
const outputRoot = path.join(projectRoot, 'temp', 'next-skill-candidate-inspection');
const config = JSON.parse(fs.readFileSync(path.join(actorRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const candidates = [
  { key: 'mage-fireball-zhou-yu', sourcePath: '\u82f1\u96c4/\u5468\u745c/\u4e0d\u5bfc\u51fa/\u5468\u745c_\u706b\u7403' },
  { key: 'mage-fireball-zhang-liang', sourcePath: '\u82f1\u96c4/\u5f20\u826f/\u4e0d\u5bfc\u51fa/\u5f20\u826f_\u706b\u7403' },
  { key: 'mage-lightning', sourcePath: '\u82f1\u96c4/\u5f20\u89d2/\u4e0d\u5bfc\u51fa/\u5f20\u89d2_\u96f7\u7535' },
  { key: 'mage-ice-spike', sourcePath: '\u82f1\u96c4/\u7504\u6d1b/\u4e0d\u5bfc\u51fa/\u7504\u6d1b_\u51b0\u9525' },
  { key: 'mage-ultimate', sourcePath: '\u82f1\u96c4/\u5e9e\u7edf/\u4e0d\u5bfc\u51fa/\u5e9e\u7edf_\u7edd\u6280_\u7206\u70b8' },
  { key: 'mage-ultimate-ground', sourcePath: '\u82f1\u96c4/\u5e9e\u7edf/\u4e0d\u5bfc\u51fa/\u5e9e\u7edf_\u7edd\u6280_\u7206\u70b8\u4e0b\u5c42' },
  { key: 'tank-shield-alt', sourcePath: '\u82f1\u96c4/\u66f9\u64cd/\u4e0d\u5bfc\u51fa/\u66f9\u64cd_\u6280\u80fd1\u62a4\u76fe' },
  { key: 'support-shield-alt', sourcePath: '\u82f1\u96c4/\u5e84\u5468/\u4e0d\u5bfc\u51fa/\u5e84\u5468_\u62a4\u76fe' },
  { key: 'fighter-sword-alt', sourcePath: '\u82f1\u96c4/\u5b59\u7b56/\u4e0d\u5bfc\u51fa/\u5b59\u7b56_\u5251\u6c14' },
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
  const packedLocation = findPack(record.index);
  if (packedLocation) {
    const pack = JSON.parse(fs.readFileSync(
      path.join(actorRoot, 'import', packedLocation.packId.slice(0, 2), `${packedLocation.packId}.json`),
      'utf8',
    ));
    return pack[5][packedLocation.position];
  }
  const uuid = decompressUuid(record.uuid);
  return JSON.parse(fs.readFileSync(
    path.join(actorRoot, 'import', uuid.slice(0, 2), `${uuid}.json`),
    'utf8',
  ));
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
  const packed = loadImportedAsset(skeletonRecord);
  const skeleton = findObject(packed, (value) => value && !Array.isArray(value) && value.skeleton && value.bones && value.animations);
  const atlas = findObject(packed, (value) => typeof value === 'string' && value.includes('.png') && value.includes('\nsize:'));
  if (!skeleton || !atlas) throw new Error(`Incomplete Spine candidate: ${candidate.key}`);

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
