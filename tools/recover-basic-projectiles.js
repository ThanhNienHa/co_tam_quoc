const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const actorRoot = path.join(projectRoot, 'recovered-runtime', 'Actor');
const outputRoot = path.join(projectRoot, 'assets', 'resources', 'basic-projectiles');
const config = JSON.parse(fs.readFileSync(path.join(actorRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const projectiles = [
  {
    key: 'marksman-arrow',
    sourcePath: '\u82f1\u96c4/\u540e\u7fbf/\u4e0d\u5bfc\u51fa/\u540e\u7fbf_\u5b50\u5f39',
    fileName: 'MarksmanArrow',
  },
  {
    key: 'mage-orb',
    sourcePath: '\u82f1\u96c4/\u738b\u662d\u541b/\u4e0d\u5bfc\u51fa/\u738b\u662d\u541b_\u5b50\u5f39',
    fileName: 'MageOrb',
  },
  {
    key: 'support-wave',
    sourcePath: '\u82f1\u96c4/\u8521\u6587\u59ec/\u4e0d\u5bfc\u51fa/\u8521\u6587\u59ec_\u97f3\u6ce2',
    fileName: 'SupportWave',
  },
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
    const packPath = path.join(actorRoot, 'import', packed.packId.slice(0, 2), `${packed.packId}.json`);
    const pack = JSON.parse(fs.readFileSync(packPath, 'utf8'));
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

function normalizeAtlas(text, pageName) {
  const lines = text.replace(/^\uFEFF?(?:\r?\n)*/, '').split(/\r?\n/);
  const page = lines.findIndex((line) => line.trim().toLowerCase().endsWith('.png'));
  if (page < 0) throw new Error('Atlas page missing');
  lines[page] = pageName;
  return `${lines.join('\n').trimEnd()}\n`;
}

function recover(projectile) {
  const skeletonRecord = findPathRecord(projectile.sourcePath, 'sp.SkeletonData');
  const atlasRecord = findPathRecord(projectile.sourcePath, 'cc.Asset');
  const imageRecord = findPathRecord(projectile.sourcePath, 'cc.ImageAsset');
  const imported = loadImportedAsset(skeletonRecord);
  const skeleton = findObject(imported, (value) => value && !Array.isArray(value) && value.skeleton && value.bones && value.animations);
  const atlas = findObject(imported, (value) => typeof value === 'string' && value.includes('.png') && value.includes('\nsize:'));
  if (!skeleton || !atlas) throw new Error(`Incomplete projectile: ${projectile.key}`);

  const imageUuid = decompressUuid(imageRecord.uuid);
  const astcPath = path.join(actorRoot, 'native', imageUuid.slice(0, 2), `${imageUuid}.astc`);
  const outputDir = path.join(outputRoot, projectile.key);
  fs.mkdirSync(outputDir, { recursive: true });
  const jsonPath = path.join(outputDir, `${projectile.fileName}.json`);
  const atlasPath = path.join(outputDir, `${projectile.fileName}.atlas`);
  const pngPath = path.join(outputDir, `${projectile.fileName}.png`);
  fs.writeFileSync(jsonPath, `${JSON.stringify(skeleton)}\n`, 'utf8');
  fs.writeFileSync(atlasPath, normalizeAtlas(atlas, `${projectile.fileName}.png`), 'utf8');
  execFileSync(astcenc, ['-dl', astcPath, pngPath], { stdio: 'pipe' });

  return {
    key: projectile.key,
    sourcePath: projectile.sourcePath,
    sourceUuids: {
      skeleton: skeletonRecord.uuid,
      atlas: atlasRecord.uuid,
      image: imageRecord.uuid,
    },
    spineVersion: skeleton.skeleton.spine,
    width: skeleton.skeleton.width,
    height: skeleton.skeleton.height,
    animations: Object.keys(skeleton.animations),
    files: [jsonPath, atlasPath, pngPath].map((file) => path.relative(projectRoot, file)),
  };
}

fs.mkdirSync(outputRoot, { recursive: true });
const recovered = projectiles.map(recover);
const manifestPath = path.join(outputRoot, 'recovered-basic-projectiles.json');
fs.writeFileSync(manifestPath, `${JSON.stringify({ projectiles: recovered }, null, 2)}\n`, 'utf8');
process.stdout.write(`${JSON.stringify({ manifestPath, projectiles: recovered }, null, 2)}\n`);
