const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const actorRoot = path.join(projectRoot, 'recovered-runtime', 'Actor');
const outputRoot = path.join(projectRoot, 'assets', 'resources', 'skill-overlays');
const config = JSON.parse(fs.readFileSync(path.join(actorRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const overlays = [
  { key: 'fighter-sword', sourcePath: '\u82f1\u96c4/\u5170\u9675\u738b/\u4e0d\u5bfc\u51fa/\u5170\u9675\u738b_\u5251\u6c14', fileName: 'FighterSword' },
  { key: 'fighter-sword-sun-ce', sourcePath: '\u82f1\u96c4/\u5b59\u7b56/\u4e0d\u5bfc\u51fa/\u5b59\u7b56_\u5251\u6c14', fileName: 'FighterSwordSunCe' },
  { key: 'marksman-burst', sourcePath: '\u82f1\u96c4/\u540e\u7fbf/\u4e0d\u5bfc\u51fa/\u540e\u7fbf_\u653b\u51fb', fileName: 'MarksmanBurst' },
  { key: 'marksman-trail', sourcePath: '\u82f1\u96c4/\u865e\u59ec_\u5929\u542f\u5ba1\u5224/\u4e0d\u5bfc\u51fa/\u865e\u59ec_\u5929\u542f\u5ba1\u5224_\u84dd\u8272\u62d6\u5c3e', fileName: 'MarksmanTrail' },
  { key: 'mage-wave', sourcePath: '\u82f1\u96c4/\u59dc\u5b50\u7259/\u4e0d\u5bfc\u51fa/\u59dc\u5b50\u7259_\u6ce2', fileName: 'MageWave' },
  { key: 'mage-projectile', sourcePath: '\u82f1\u96c4/\u59b2\u5df1/\u4e0d\u5bfc\u51fa/\u59b2\u5df1_\u5b50\u5f39', fileName: 'MageProjectile' },
  { key: 'support-shield', sourcePath: '\u82f1\u96c4/\u5927\u4e54/\u4e0d\u5bfc\u51fa/\u5927\u4e54_\u62a4\u76fe', fileName: 'SupportShield' },
  { key: 'tank-shield', sourcePath: '\u82f1\u96c4/\u592a\u4e59\u771f\u4eba/\u4e0d\u5bfc\u51fa/\u592a\u4e59\u771f\u4eba_\u514d\u6b7b\u62a4\u76fe', fileName: 'TankShield' },
  { key: 'tank-ground', sourcePath: '\u82f1\u96c4/\u592a\u4e59\u771f\u4eba/\u4e0d\u5bfc\u51fa/\u592a\u4e59\u771f\u4eba_\u653b\u51fb\u7279\u6548_\u5730\u9762', fileName: 'TankGround' },
  { key: 'mage-fireball', sourcePath: '\u82f1\u96c4/\u5468\u745c/\u4e0d\u5bfc\u51fa/\u5468\u745c_\u706b\u7403', fileName: 'MageFireball' },
  { key: 'mage-fireball-zhang-liang', sourcePath: '\u82f1\u96c4/\u5f20\u826f/\u4e0d\u5bfc\u51fa/\u5f20\u826f_\u706b\u7403', fileName: 'MageFireballZhangLiang' },
  { key: 'mage-lightning', sourcePath: '\u82f1\u96c4/\u5f20\u89d2/\u4e0d\u5bfc\u51fa/\u5f20\u89d2_\u96f7\u7535', fileName: 'MageLightning' },
  { key: 'mage-ice-spike', sourcePath: '\u82f1\u96c4/\u7504\u6d1b/\u4e0d\u5bfc\u51fa/\u7504\u6d1b_\u51b0\u9525', fileName: 'MageIceSpike' },
  { key: 'mage-ultimate-burst', sourcePath: '\u82f1\u96c4/\u5e9e\u7edf/\u4e0d\u5bfc\u51fa/\u5e9e\u7edf_\u7edd\u6280_\u7206\u70b8', fileName: 'MageUltimateBurst' },
  { key: 'mage-ultimate-ground', sourcePath: '\u82f1\u96c4/\u5e9e\u7edf/\u4e0d\u5bfc\u51fa/\u5e9e\u7edf_\u7edd\u6280_\u7206\u70b8\u4e0b\u5c42', fileName: 'MageUltimateGround' },
  { key: 'support-bubble', sourcePath: '\u82f1\u96c4/\u5e84\u5468/\u4e0d\u5bfc\u51fa/\u5e84\u5468_\u62a4\u76fe', fileName: 'SupportBubble' },
  { key: 'tank-barrier', sourcePath: '\u82f1\u96c4/\u66f9\u64cd/\u4e0d\u5bfc\u51fa/\u66f9\u64cd_\u6280\u80fd1\u62a4\u76fe', fileName: 'TankBarrier' },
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
    const packPath = path.join(actorRoot, 'import', packedLocation.packId.slice(0, 2), `${packedLocation.packId}.json`);
    const pack = JSON.parse(fs.readFileSync(packPath, 'utf8'));
    return pack[5][packedLocation.position];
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

function recover(overlay) {
  const skeletonRecord = findPathRecord(overlay.sourcePath, 'sp.SkeletonData');
  const atlasRecord = findPathRecord(overlay.sourcePath, 'cc.Asset');
  const imageRecord = findPathRecord(overlay.sourcePath, 'cc.ImageAsset');
  const imported = loadImportedAsset(skeletonRecord);
  const skeleton = findObject(imported, (value) => value && !Array.isArray(value) && value.skeleton && value.bones && value.animations);
  const atlas = findObject(imported, (value) => typeof value === 'string' && value.includes('.png') && value.includes('\nsize:'));
  if (!skeleton || !atlas) throw new Error(`Incomplete Spine overlay: ${overlay.key}`);

  const imageUuid = decompressUuid(imageRecord.uuid);
  const astcPath = path.join(actorRoot, 'native', imageUuid.slice(0, 2), `${imageUuid}.astc`);
  const outputDir = path.join(outputRoot, overlay.key);
  fs.mkdirSync(outputDir, { recursive: true });
  const jsonPath = path.join(outputDir, `${overlay.fileName}.json`);
  const atlasPath = path.join(outputDir, `${overlay.fileName}.atlas`);
  const pngPath = path.join(outputDir, `${overlay.fileName}.png`);
  fs.writeFileSync(jsonPath, `${JSON.stringify(skeleton)}\n`, 'utf8');
  fs.writeFileSync(atlasPath, normalizeAtlas(atlas, `${overlay.fileName}.png`), 'utf8');
  execFileSync(astcenc, ['-dl', astcPath, pngPath], { stdio: 'pipe' });

  return {
    key: overlay.key,
    sourcePath: overlay.sourcePath,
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
const recovered = overlays.map(recover);
const manifestPath = path.join(outputRoot, 'recovered-skill-overlays.json');
fs.writeFileSync(manifestPath, `${JSON.stringify({ overlays: recovered }, null, 2)}\n`, 'utf8');
process.stdout.write(`${JSON.stringify({ manifestPath, overlays: recovered }, null, 2)}\n`);
