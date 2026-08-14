const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const bundleRoot = path.join(projectRoot, 'recovered-runtime', 'UI');
const outputRoot = path.join(projectRoot, 'temp', 'ui-atlas-inspection');
const config = JSON.parse(fs.readFileSync(path.join(bundleRoot, 'cc.config.json'), 'utf8'));
const astcenc = 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8\\resources\\tools\\astc-encoder\\astcenc.exe';

const candidates = [
  { sourcePath: '\u6218\u6597_atlas0', outputName: 'battle-main.png' },
  { sourcePath: '\u6218\u6597_\u89d2\u8272\u4fe1\u606f_atlas0', outputName: 'battle-character-info.png' },
  { sourcePath: '\u6218\u6597_\u73a9\u5bb6_atlas0', outputName: 'battle-player.png' },
  { sourcePath: '\u6218\u6597_\u5012\u8ba1\u65f6_atlas0', outputName: 'battle-countdown.png' },
  { sourcePath: '\u6218\u6597_\u5bf9\u51b3_atlas0', outputName: 'battle-duel.png' },
  { sourcePath: '\u6218\u6597_\u6570\u636e_atlas0', outputName: 'battle-stats.png' },
  { sourcePath: '\u6218\u6597_\u6218\u6597\u5f00\u59cb_atlas0', outputName: 'battle-start.png' },
  { sourcePath: '\u6218\u6597VS_atlas0', outputName: 'battle-vs-0.png' },
  { sourcePath: '\u6218\u6597VS_atlas1', outputName: 'battle-vs-1.png' },
  { sourcePath: '\u5927\u4e71\u6597_\u80cc\u666f_atlas0', outputName: 'battle-background.png' },
  { sourcePath: '\u5916\u89c2_\u68cb\u76d8_\u4e3b\u754c\u9762_atlas0', outputName: 'board-skins.png' },
  { sourcePath: '\u4e3b\u754c\u9762\u5171\u7528_atlas0', outputName: 'main-shared.png' },
  { sourcePath: '\u82f1\u96c4_\u804c\u4e1a\u7f81\u7eca\u4ecb\u7ecd_atlas0', outputName: 'hero-role-guide.png' },
  { sourcePath: '\u6218\u6597_\u804c\u4e1a\u5854_atlas0', outputName: 'battle-role-tower.png' },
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
const outputs = candidates.map((candidate) => {
  const uuid = decompressUuid(findImageUuid(candidate.sourcePath));
  const source = path.join(bundleRoot, 'native', uuid.slice(0, 2), `${uuid}.astc`);
  const output = path.join(outputRoot, candidate.outputName);
  execFileSync(astcenc, ['-dl', source, output], { stdio: 'pipe' });
  return { sourcePath: candidate.sourcePath, output };
});

console.log(JSON.stringify(outputs, null, 2));
