const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const nativeRoot = path.join(projectRoot, 'recovered-runtime', 'Audio', 'native');
const outputRoot = path.join(projectRoot, 'assets', 'resources', 'audio');

const clips = [
  {
    key: 'battle-bgm',
    uuid: '315f7733-8612-4b5c-9e71-e75149982772',
    fileName: 'battle-bgm.mp3',
    sourcePath: 'BGM/PVE battle stereo',
  },
  {
    key: 'ability-impact',
    uuid: '36fb8a02-3974-4776-8735-412b5136db33',
    fileName: 'ability-impact.mp3',
    sourcePath: 'Battle/Interaction/Bomb explosion',
  },
  {
    key: 'unit-move',
    uuid: '4394abf6-cfa9-4dc5-8696-b96e05d31e88',
    fileName: 'unit-move.mp3',
    sourcePath: 'Battle/Interaction/Move hero',
  },
  {
    key: 'donate-reward',
    uuid: '2c190268-0ac9-45ad-b709-33bd7081e2bd',
    fileName: 'donate-reward.mp3',
    sourcePath: 'UI/Reward received',
  },
];

fs.mkdirSync(outputRoot, { recursive: true });
const manifest = clips.map((clip) => {
  const source = path.join(nativeRoot, clip.uuid.slice(0, 2), `${clip.uuid}.mp3`);
  if (!fs.existsSync(source)) throw new Error(`Missing recovered audio: ${source}`);
  const target = path.join(outputRoot, clip.fileName);
  fs.copyFileSync(source, target);
  return {
    ...clip,
    file: path.relative(projectRoot, target),
    bytes: fs.statSync(target).size,
  };
});

const manifestPath = path.join(outputRoot, 'recovered-audio.json');
fs.writeFileSync(manifestPath, `${JSON.stringify({ clips: manifest }, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ manifestPath, clips: manifest }, null, 2));
