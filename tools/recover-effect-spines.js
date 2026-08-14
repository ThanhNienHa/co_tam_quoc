const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const effectRoot = path.join(projectRoot, 'recovered-runtime', 'Effect');
const outputRoot = path.join(projectRoot, 'assets', 'resources', 'effects');
const config = JSON.parse(fs.readFileSync(path.join(effectRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const effects = [
  { key: 'spawn', assetPath: '\u6218\u6597\u7279\u6548/\u6218\u6597_\u51fa\u751f/\u4e0d\u5bfc\u51fa/\u6218\u6597_\u51fa\u751f', fileName: 'BattleSpawn' },
  { key: 'death', assetPath: '\u6218\u6597\u7279\u6548/\u6218\u6597_\u6b7b\u4ea1/\u4e0d\u5bfc\u51fa/\u6218\u6597_\u6b7b\u4ea1', fileName: 'BattleDeath' },
  { key: 'attack', assetPath: '\u6218\u6597\u7279\u6548/\u666e\u653b/\u4e0d\u5bfc\u51fa/\u666e\u653b', fileName: 'BasicAttack' },
  { key: 'heal', assetPath: '\u6218\u6597\u7279\u6548/buff_\u56de\u590d/\u4e0d\u5bfc\u51fa/buff_\u56de\u590d', fileName: 'HealBuff' },
  { key: 'shield', assetPath: '\u6218\u6597\u7279\u6548/buff_\u62a4\u76fe\u5faa\u73af/\u4e0d\u5bfc\u51fa/buff_\u62a4\u76fe\u5faa\u73af', fileName: 'ShieldLoop' },
  { key: 'station', assetPath: '\u6218\u6597\u7279\u6548/buff_\u6301\u7eed\u56de\u590d/\u4e0d\u5bfc\u51fa/buff_\u6301\u7eed\u56de\u590d', fileName: 'HealingStation' },
  { key: 'stun', assetPath: '\u6218\u6597\u7279\u6548/\u7729\u6655/\u4e0d\u5bfc\u51fa/\u7729\u6655', fileName: 'StunStatus' },
  { key: 'freeze', assetPath: '\u6218\u6597\u7279\u6548/buff_\u51b0\u51bb\u5faa\u73af/\u4e0d\u5bfc\u51fa/buff_\u51b0\u51bb\u5faa\u73af', fileName: 'FreezeLoop' },
  { key: 'attack-buff', assetPath: '\u6218\u6597\u7279\u6548/buff_\u653b\u51fb\u5faa\u73af/\u4e0d\u5bfc\u51fa/buff_\u653b\u51fb\u5faa\u73af', fileName: 'AttackBuffLoop' },
  { key: 'immunity', assetPath: '\u6218\u6597\u7279\u6548/buff_\u514d\u6655/\u4e0d\u5bfc\u51fa/buff_\u514d\u6655', fileName: 'ControlImmunity' },
  { key: 'level-up', assetPath: '\u6218\u6597\u7279\u6548/\u6218\u6597_\u6ee1\u7ea7/\u4e0d\u5bfc\u51fa/\u6218\u6597_\u6ee1\u7ea7', fileName: 'LevelUp' },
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
  throw new Error(`No import pack for ${index}`);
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

function recover(effect) {
  const skeletonRecord = findPathRecord(effect.assetPath, 'sp.SkeletonData');
  const imageRecord = findPathRecord(effect.assetPath, 'cc.ImageAsset');
  const { packId, position } = findPack(skeletonRecord.index);
  const pack = JSON.parse(fs.readFileSync(path.join(effectRoot, 'import', packId.slice(0, 2), `${packId}.json`), 'utf8'));
  const packed = pack[5][position];
  const skeleton = findObject(packed, (value) => value && !Array.isArray(value) && value.skeleton && value.bones && value.animations);
  const atlas = findObject(packed, (value) => typeof value === 'string' && value.includes('.png') && value.includes('\nsize:'));
  if (!skeleton || !atlas) throw new Error(`Incomplete Spine effect: ${effect.key}`);

  const imageUuid = decompressUuid(imageRecord.uuid);
  const source = path.join(effectRoot, 'native', imageUuid.slice(0, 2), `${imageUuid}.astc`);
  const dir = path.join(outputRoot, effect.key);
  fs.mkdirSync(dir, { recursive: true });
  const jsonPath = path.join(dir, `${effect.fileName}.json`);
  const atlasPath = path.join(dir, `${effect.fileName}.atlas`);
  const pngPath = path.join(dir, `${effect.fileName}.png`);
  fs.writeFileSync(jsonPath, `${JSON.stringify(skeleton)}\n`, 'utf8');
  fs.writeFileSync(atlasPath, normalizeAtlas(atlas, `${effect.fileName}.png`), 'utf8');
  execFileSync(astcenc, ['-dl', source, pngPath], { stdio: 'pipe' });
  return {
    key: effect.key,
    sourcePath: effect.assetPath,
    spineVersion: skeleton.skeleton.spine,
    animations: Object.keys(skeleton.animations),
    files: [jsonPath, atlasPath, pngPath].map((file) => path.relative(projectRoot, file)),
  };
}

const manifest = effects.map(recover);
fs.mkdirSync(outputRoot, { recursive: true });
fs.writeFileSync(path.join(outputRoot, 'recovered-effects.json'), `${JSON.stringify({ effects: manifest }, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(manifest, null, 2));
