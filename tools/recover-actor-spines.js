const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const actorRoot = path.join(projectRoot, 'recovered-runtime', 'Actor');
const outputRoot = path.join(projectRoot, 'assets', 'resources', 'spine');
const config = JSON.parse(fs.readFileSync(path.join(actorRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const actors = [
  { key: 'liu-bei', sourceName: '\u5218\u5907', fileName: 'LiuBei', displayName: 'L\u01b0u B\u1ecb' },
  { key: 'guan-yu', sourceName: '\u5173\u7fbd', fileName: 'GuanYu', displayName: 'Quan V\u0169' },
  { key: 'zhang-fei', sourceName: '\u5f20\u98de', fileName: 'ZhangFei', displayName: 'Tr\u01b0\u01a1ng Phi' },
  { key: 'cao-cao', sourceName: '\u66f9\u64cd', fileName: 'CaoCao', displayName: 'T\u00e0o Th\u00e1o' },
  { key: 'lu-bu', sourceName: '\u5415\u5e03', fileName: 'LuBu', displayName: 'L\u1eef B\u1ed1' },
  { key: 'sun-shang-xiang', sourceName: '\u5b59\u5c1a\u9999', fileName: 'SunShangXiang', displayName: 'T\u00f4n Th\u01b0\u1ee3ng H\u01b0\u01a1ng' },
  { key: 'zhao-yun', sourceName: '\u8d75\u4e91', fileName: 'ZhaoYun', displayName: 'Tri\u1ec7u V\u00e2n' },
  { key: 'zhuge-liang', sourceName: '\u8bf8\u845b\u4eae', fileName: 'ZhugeLiang', displayName: 'Gia C\u00e1t L\u01b0\u1ee3ng' },
  { key: 'hua-tuo', sourceName: '\u534e\u4f57', fileName: 'HuaTuo', displayName: 'Hoa \u0110\u00e0' },
  { key: 'diao-chan', sourceName: '\u8c82\u8749', fileName: 'DiaoChan', displayName: '\u0110i\u00eau Thuy\u1ec1n' },
  { key: 'sun-ce', sourceName: '\u5b59\u7b56', fileName: 'SunCe', displayName: 'T\u00f4n S\u00e1ch' },
  { key: 'zhou-yu', sourceName: '\u5468\u745c', fileName: 'ZhouYu', displayName: 'Chu Du' },
  {
    key: 'neutral-boss',
    sourceName: '\u6556\u5149',
    sourcePath: 'BOSS/\u6556\u5149/\u4e0d\u5bfc\u51fa/\u6556\u5149',
    fileName: 'AoGuang',
    displayName: 'Long Vương Trung Lập',
  },
  {
    key: 'giant-beast',
    sourceName: '\u5e74\u517d',
    sourcePath: 'BOSS/\u5e74\u517d/\u4e0d\u5bfc\u51fa/\u5e74\u517d',
    fileName: 'NianShou',
    displayName: 'Niên Thú Khổng Lồ',
  },
  {
    key: 'ao-shun',
    sourceName: '\u6556\u987a',
    sourcePath: 'BOSS/\u6556\u987a/\u4e0d\u5bfc\u51fa/\u6556\u987a',
    fileName: 'AoShun',
    displayName: 'Long Băng Ao Thuận',
  },
  {
    key: 'ghostfire-qilin',
    sourceName: '\u5e7d\u706b\u9e92\u9e9f',
    sourcePath: 'BOSS/\u5e7d\u706b\u9e92\u9e9f/\u4e0d\u5bfc\u51fa/\u5e7d\u706b\u9e92\u9e9f',
    fileName: 'GhostfireQilin',
    displayName: 'Kỳ Lân U Hỏa',
  },
  {
    key: 'ao-qin',
    sourceName: '\u6556\u94a6',
    sourcePath: 'BOSS/\u6556\u94a6/\u4e0d\u5bfc\u51fa/\u6556\u94a6',
    fileName: 'AoQin',
    displayName: 'Hỏa Long Ao Khâm',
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
    raw += hex[left >> 2];
    raw += hex[((left & 3) << 2) | (right >> 4)];
    raw += hex[right & 15];
  }
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}`;
}

function findPathRecord(assetPath, typeName) {
  for (const [indexText, record] of Object.entries(config.paths)) {
    if (record[0] === assetPath && config.types[record[1]] === typeName) {
      const index = Number(indexText);
      return { index, uuid: config.uuids[index], assetPath };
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

function findSkeletonObject(value) {
  if (!value || typeof value !== 'object') return null;
  if (!Array.isArray(value) && value.skeleton && value.bones && value.slots && value.animations) return value;
  const children = Array.isArray(value) ? value : Object.values(value);
  for (const child of children) {
    const found = findSkeletonObject(child);
    if (found) return found;
  }
  return null;
}

function findAtlasText(value) {
  if (typeof value === 'string' && value.includes('.png') && value.includes('\nsize:') && value.includes('\nformat:')) {
    return value;
  }
  if (!value || typeof value !== 'object') return null;
  const children = Array.isArray(value) ? value : Object.values(value);
  for (const child of children) {
    const found = findAtlasText(child);
    if (found) return found;
  }
  return null;
}

function normalizeAtlas(text, pageName) {
  const lines = text.replace(/^\uFEFF?(?:\r?\n)*/, '').split(/\r?\n/);
  const firstPage = lines.findIndex((line) => line.trim().toLowerCase().endsWith('.png'));
  if (firstPage < 0) throw new Error('Atlas page name was not found.');
  lines[firstPage] = pageName;
  return `${lines.join('\n').trimEnd()}\n`;
}

function recoverActor(actor) {
  const sourceBase = actor.sourcePath ?? `\u82f1\u96c4/${actor.sourceName}/\u4e0d\u5bfc\u51fa/${actor.sourceName}`;
  const skeletonRecord = findPathRecord(sourceBase, 'sp.SkeletonData');
  const atlasRecord = findPathRecord(sourceBase, 'cc.Asset');
  const imageRecord = findPathRecord(sourceBase, 'cc.ImageAsset');
  const { packId, position } = findPack(skeletonRecord.index);
  const packPath = path.join(actorRoot, 'import', packId.slice(0, 2), `${packId}.json`);
  const pack = JSON.parse(fs.readFileSync(packPath, 'utf8'));
  const packedAsset = pack[5][position];
  const skeleton = findSkeletonObject(packedAsset);
  const atlasText = findAtlasText(packedAsset);
  if (!skeleton || !atlasText) throw new Error(`Incomplete packed Spine data for ${actor.key}`);

  const imageUuid = decompressUuid(imageRecord.uuid);
  const astcPath = path.join(actorRoot, 'native', imageUuid.slice(0, 2), `${imageUuid}.astc`);
  if (!fs.existsSync(astcPath)) throw new Error(`Missing ASTC texture: ${astcPath}`);

  const outputDir = path.join(outputRoot, actor.key);
  fs.mkdirSync(outputDir, { recursive: true });
  const jsonPath = path.join(outputDir, `${actor.fileName}.json`);
  const atlasPath = path.join(outputDir, `${actor.fileName}.atlas`);
  const pngPath = path.join(outputDir, `${actor.fileName}.png`);
  fs.writeFileSync(jsonPath, `${JSON.stringify(skeleton)}\n`, 'utf8');
  fs.writeFileSync(atlasPath, normalizeAtlas(atlasText, `${actor.fileName}.png`), 'utf8');
  execFileSync(astcenc, ['-dl', astcPath, pngPath], { stdio: 'pipe' });

  return {
    key: actor.key,
    displayName: actor.displayName,
    fileName: actor.fileName,
    sourcePath: sourceBase,
    sourceUuids: {
      skeleton: skeletonRecord.uuid,
      atlas: atlasRecord.uuid,
      image: imageRecord.uuid,
    },
    skeleton: {
      spineVersion: skeleton.skeleton.spine,
      width: skeleton.skeleton.width,
      height: skeleton.skeleton.height,
      animations: Object.keys(skeleton.animations),
    },
    files: {
      json: path.relative(projectRoot, jsonPath),
      atlas: path.relative(projectRoot, atlasPath),
      png: path.relative(projectRoot, pngPath),
    },
  };
}

const manifest = actors.map(recoverActor);
const manifestPath = path.join(outputRoot, 'recovered-actors.json');
fs.writeFileSync(manifestPath, `${JSON.stringify({ generatedAt: new Date().toISOString(), actors: manifest }, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ manifestPath, actors: manifest }, null, 2));
