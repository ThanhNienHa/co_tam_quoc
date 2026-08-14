const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const bundleRoot = path.join(projectRoot, 'recovered-runtime', 'UI');
const outputRoot = path.join(projectRoot, 'assets', 'resources', 'ui', 'recovered');
const config = JSON.parse(fs.readFileSync(path.join(bundleRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const textures = [
  {
    key: 'battle-backdrop',
    sourcePath: '\u5927\u4e71\u6597_\u80cc\u666f_atlas0',
    fileName: 'BattleBackdrop',
  },
  {
    key: 'battle-versus',
    sourcePath: '\u6218\u6597VS_atlas1',
    fileName: 'BattleVersus',
  },
];

const base64Keys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const hex = '0123456789abcdef';

function decompressUuid(value) {
  const compressed = value.split('@')[0];
  let raw = compressed.slice(0, 2);
  for (let index = 2; index < 22; index += 2) {
    const left = base64Keys.indexOf(compressed[index]);
    const right = base64Keys.indexOf(compressed[index + 1]);
    raw += hex[left >> 2] + hex[((left & 3) << 2) | (right >> 4)] + hex[right & 15];
  }
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}`;
}

function findImageUuid(sourcePath) {
  for (const [indexText, record] of Object.entries(config.paths)) {
    if (record[0] === sourcePath && config.types[record[1]] === 'cc.ImageAsset') {
      return config.uuids[Number(indexText)];
    }
  }
  throw new Error(`Missing UI image: ${sourcePath}`);
}

fs.mkdirSync(outputRoot, { recursive: true });
const recovered = textures.map((texture) => {
  const uuid = decompressUuid(findImageUuid(texture.sourcePath));
  const source = path.join(bundleRoot, 'native', uuid.slice(0, 2), `${uuid}.astc`);
  const output = path.join(outputRoot, `${texture.fileName}.png`);
  execFileSync(astcenc, ['-dl', source, output], { stdio: 'pipe' });
  return {
    key: texture.key,
    sourcePath: texture.sourcePath,
    file: path.relative(projectRoot, output),
  };
});

fs.writeFileSync(
  path.join(outputRoot, 'recovered-ui.json'),
  `${JSON.stringify({ textures: recovered }, null, 2)}\n`,
  'utf8',
);

process.stdout.write(`${JSON.stringify(recovered, null, 2)}\n`);
