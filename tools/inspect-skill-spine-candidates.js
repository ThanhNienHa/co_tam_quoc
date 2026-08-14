const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const actorRoot = path.join(projectRoot, 'recovered-runtime', 'Actor');
const outputRoot = path.join(projectRoot, 'temp', 'skill-candidate-inspection');
const config = JSON.parse(fs.readFileSync(path.join(actorRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const candidates = [
  { key: 'fighter-sword', sourcePath: '\u82f1\u96c4/\u5170\u9675\u738b/\u4e0d\u5bfc\u51fa/\u5170\u9675\u738b_\u5251\u6c14' },
  { key: 'marksman-burst', sourcePath: '\u82f1\u96c4/\u540e\u7fbf/\u4e0d\u5bfc\u51fa/\u540e\u7fbf_\u653b\u51fb' },
  { key: 'marksman-trail', sourcePath: '\u82f1\u96c4/\u865e\u59ec_\u5929\u542f\u5ba1\u5224/\u4e0d\u5bfc\u51fa/\u865e\u59ec_\u5929\u542f\u5ba1\u5224_\u84dd\u8272\u62d6\u5c3e' },
  { key: 'mage-wave', sourcePath: '\u82f1\u96c4/\u59dc\u5b50\u7259/\u4e0d\u5bfc\u51fa/\u59dc\u5b50\u7259_\u6ce2' },
  { key: 'mage-projectile', sourcePath: '\u82f1\u96c4/\u59b2\u5df1/\u4e0d\u5bfc\u51fa/\u59b2\u5df1_\u5b50\u5f39' },
  { key: 'support-shield', sourcePath: '\u82f1\u96c4/\u5927\u4e54/\u4e0d\u5bfc\u51fa/\u5927\u4e54_\u62a4\u76fe' },
  { key: 'tank-shield', sourcePath: '\u82f1\u96c4/\u592a\u4e59\u771f\u4eba/\u4e0d\u5bfc\u51fa/\u592a\u4e59\u771f\u4eba_\u514d\u6b7b\u62a4\u76fe' },
  { key: 'tank-ground', sourcePath: '\u82f1\u96c4/\u592a\u4e59\u771f\u4eba/\u4e0d\u5bfc\u51fa/\u592a\u4e59\u771f\u4eba_\u653b\u51fb\u7279\u6548_\u5730\u9762' },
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
