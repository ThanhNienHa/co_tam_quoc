const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const actorRoot = path.join(projectRoot, 'recovered-runtime', 'Actor');
const outputRoot = path.join(projectRoot, 'temp', 'monster-candidate-inspection');
const config = JSON.parse(fs.readFileSync(path.join(actorRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

// A small, visually distinct first pass for selection. These are extracted to
// temp only; they are not added to the release until a monster is approved.
const candidates = [
  { key: 'ao-qin', label: '敖钦 · Hỏa long', sourcePath: 'BOSS/敖钦/不导出/敖钦' },
  { key: 'ao-shun', label: '敖顺 · Băng long', sourcePath: 'BOSS/敖顺/不导出/敖顺' },
  { key: 'ghostfire-qilin', label: '幽火麒麟 · Kỳ lân u hỏa', sourcePath: 'BOSS/幽火麒麟/不导出/幽火麒麟' },
  { key: 'ice-armor-crab', label: '冰甲蟹 · Cua giáp băng', sourcePath: 'BOSS/冰甲蟹/不导出/冰甲蟹' },
  { key: 'shrimp-general', label: '虾兵 · Tôm binh', sourcePath: 'BOSS/虾兵/不导出/虾兵' },
  { key: 'snowman', label: '雪人 · Người tuyết', sourcePath: 'BOSS/雪人/不导出/雪人' },
];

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
  throw new Error(`No import pack contains asset index ${index}`);
}

function decompressUuid(value) {
  const keys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const hex = '0123456789abcdef';
  let compressed = value.split('@')[0];
  if (compressed.length === 23) compressed = compressed.slice(5);
  let raw = compressed.slice(0, 2);
  for (let index = 2; index < 22; index += 2) {
    const left = keys.indexOf(compressed[index]);
    const right = keys.indexOf(compressed[index + 1]);
    raw += hex[left >> 2] + hex[((left & 3) << 2) | (right >> 4)] + hex[right & 15];
  }
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}`;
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

function inspect(candidate) {
  const skeletonRecord = findPathRecord(candidate.sourcePath, 'sp.SkeletonData');
  const imageRecord = findPathRecord(candidate.sourcePath, 'cc.ImageAsset');
  const packed = findPack(skeletonRecord.index);
  const packPath = path.join(actorRoot, 'import', packed.packId.slice(0, 2), `${packed.packId}.json`);
  const pack = JSON.parse(fs.readFileSync(packPath, 'utf8'));
  const imported = pack[5][packed.position];
  const skeleton = findObject(imported, (value) => value && !Array.isArray(value)
    && value.skeleton && value.bones && value.animations);
  if (!skeleton) throw new Error(`Incomplete Spine data: ${candidate.key}`);
  const imageUuid = decompressUuid(imageRecord.uuid);
  const source = path.join(actorRoot, 'native', imageUuid.slice(0, 2), `${imageUuid}.astc`);
  fs.mkdirSync(outputRoot, { recursive: true });
  const pngPath = path.join(outputRoot, `${candidate.key}.png`);
  execFileSync(astcenc, ['-dl', source, pngPath], { stdio: 'pipe' });
  return {
    ...candidate,
    sourceUuid: skeletonRecord.uuid,
    width: skeleton.skeleton.width,
    height: skeleton.skeleton.height,
    animations: Object.keys(skeleton.animations),
    pngPath,
  };
}

process.stdout.write(`${JSON.stringify(candidates.map(inspect), null, 2)}\n`);
