const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const actorRoot = path.join(projectRoot, 'recovered-runtime', 'Actor');
const config = JSON.parse(fs.readFileSync(path.join(actorRoot, 'cc.config.json'), 'utf8'));
const outputPath = path.join(projectRoot, 'docs', 'recovered-actor-catalog.json');

const HERO_ROOT = '\u82f1\u96c4';
const BOSS_ROOT = 'BOSS';
const NOT_EXPORTED = '\u4e0d\u5bfc\u51fa';

function findPathRecord(assetPath, typeName) {
  for (const [indexText, record] of Object.entries(config.paths)) {
    if (record[0] === assetPath && config.types[record[1]] === typeName) {
      const index = Number(indexText);
      return { index, uuid: config.uuids[index] };
    }
  }
  return null;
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
  throw new Error(`Unpacked actor asset is not supported: ${record.uuid}`);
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

function relativeActiveFiles(sourcePath) {
  const fileName = sourcePath.split('/').at(-1);
  const family = sourcePath.split('/').at(-2);
  const activeFolder = family === 'neutral-boss' || family === 'giant-beast'
    ? family
    : sourcePath.startsWith(`${BOSS_ROOT}/`) ? `catalog-${family}` : null;
  if (!activeFolder) return null;
  const folder = path.join(projectRoot, 'assets', 'resources', 'spine', activeFolder);
  const json = path.join(folder, `${fileName}.json`);
  const atlas = path.join(folder, `${fileName}.atlas`);
  const png = path.join(folder, `${fileName}.png`);
  if (![json, atlas, png].every(fs.existsSync)) return null;
  return {
    json: path.relative(projectRoot, json),
    atlas: path.relative(projectRoot, atlas),
    png: path.relative(projectRoot, png),
  };
}

const recoveredManifestPath = path.join(projectRoot, 'assets', 'resources', 'spine', 'recovered-actors.json');
const recoveredManifest = fs.existsSync(recoveredManifestPath)
  ? JSON.parse(fs.readFileSync(recoveredManifestPath, 'utf8'))
  : { actors: [] };
const activeBySourcePath = new Map((recoveredManifest.actors ?? []).map((entry) => [entry.sourcePath, entry.files]));

function buildEntry(sourcePath, scope) {
  const skeletonRecord = findPathRecord(sourcePath, 'sp.SkeletonData');
  if (!skeletonRecord) return null;
  const packed = loadImportedAsset(skeletonRecord);
  const skeleton = findObject(packed, (value) => value && !Array.isArray(value)
    && value.skeleton && value.bones && value.slots && value.animations);
  if (!skeleton) return null;
  const atlas = findPathRecord(sourcePath, 'cc.Asset');
  const image = findPathRecord(sourcePath, 'cc.ImageAsset');
  return {
    scope,
    family: sourcePath.split('/')[1],
    sourcePath,
    sourceUuids: {
      skeleton: skeletonRecord.uuid,
      atlas: atlas?.uuid ?? null,
      image: image?.uuid ?? null,
    },
    spineVersion: skeleton.skeleton.spine ?? null,
    width: skeleton.skeleton.width ?? 0,
    height: skeleton.skeleton.height ?? 0,
    animations: Object.keys(skeleton.animations ?? {}),
    activeFiles: activeBySourcePath.get(sourcePath) ?? relativeActiveFiles(sourcePath),
  };
}

function isMainActorPath(sourcePath, root) {
  const parts = sourcePath.split('/');
  return parts.length === 4
    && parts[0] === root
    && parts[2] === NOT_EXPORTED
    && parts[1] === parts[3]
    && !parts[1].includes('\u754c\u9762');
}

const candidates = Object.values(config.paths)
  .map((record) => record[0])
  .filter((sourcePath, index, paths) => paths.indexOf(sourcePath) === index)
  .flatMap((sourcePath) => {
    if (isMainActorPath(sourcePath, HERO_ROOT)) return [buildEntry(sourcePath, 'hero')];
    if (isMainActorPath(sourcePath, BOSS_ROOT)) return [buildEntry(sourcePath, 'boss')];
    return [];
  })
  .filter(Boolean)
  .sort((a, b) => `${a.scope}:${a.family}`.localeCompare(`${b.scope}:${b.family}`));

const catalog = {
  generatedAt: new Date().toISOString(),
  source: 'recovered-runtime/Actor',
  sourceFileCount: fs.readdirSync(path.join(actorRoot, 'import')).length,
  counts: {
    total: candidates.length,
    heroes: candidates.filter((entry) => entry.scope === 'hero').length,
    bosses: candidates.filter((entry) => entry.scope === 'boss').length,
    alreadyExtracted: candidates.filter((entry) => entry.activeFiles).length,
  },
  actors: candidates,
};

fs.writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
process.stdout.write(JSON.stringify({ outputPath, counts: catalog.counts, bosses: candidates.filter((entry) => entry.scope === 'boss').map((entry) => ({ family: entry.family, animations: entry.animations, sourcePath: entry.sourcePath })) }, null, 2));
