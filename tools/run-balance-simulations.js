const fs = require('fs');
const Module = require('module');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const creatorRoot = process.env.COCOS_CREATOR_ROOT || 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8';
const typescriptPath = path.join(creatorRoot, 'resources', 'app.asar.unpacked', 'node_modules', 'typescript');
if (!fs.existsSync(typescriptPath)) throw new Error(`Cocos TypeScript runtime not found: ${typescriptPath}`);
const ts = require(typescriptPath);

Module._extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: filename,
  }).outputText;
  module._compile(output, filename);
};

const fromScripts = (relativePath) => require(path.join(projectRoot, 'assets', 'scripts', relativePath));
const { HeadlessMatchRoom } = fromScripts('application/HeadlessMatchRoom.ts');
const { determineWinner } = fromScripts('simulation/MatchState.ts');
const { ACTOR_ABILITY_KEYS, expectedRoleForActor } = fromScripts('config/ActorAbilityCatalog.ts');
const { TEAM_STARTING_CELLS } = fromScripts('config/RosterConfig.ts');
const FIXED_ROLE_PAIRS = [
  ['zhang-fei', 'sun-ce'],
  ['liu-bei', 'sun-shang-xiang'],
  ['hua-tuo', 'diao-chan'],
];
const FIGHTERS = ['guan-yu', 'zhao-yun', 'lu-bu'];
const MAGES = ['zhuge-liang', 'cao-cao', 'zhou-yu'];
const MATCH_SECONDS = 120;
const MAX_SECONDS = MATCH_SECONDS + 95;
const STEP_SECONDS = 0.1;
const DRAFT_COUNT = 72;
const SLOT_ROTATIONS = 6;
const FIGHTER_PAIRS = [[0, 1], [0, 2], [1, 2]];

function rotate(values, offset) {
  return values.map((_, index) => values[(index + offset) % values.length]);
}

function draft(seed) {
  const blue = [];
  const red = [];
  const pairMask = Math.floor(seed / 9);
  FIXED_ROLE_PAIRS.forEach((pair, index) => {
    const swap = (pairMask >> index) & 1;
    blue.push(pair[swap]);
    red.push(pair[1 - swap]);
  });
  const combatDraft = seed % 9;
  const blueFighterIndexes = FIGHTER_PAIRS[Math.floor(combatDraft / 3)];
  const blueMageIndex = combatDraft % 3;
  blue.push(...blueFighterIndexes.map((index) => FIGHTERS[index]), MAGES[blueMageIndex]);
  red.push(
    ...FIGHTERS.filter((_, index) => !blueFighterIndexes.includes(index)),
    ...MAGES.filter((_, index) => index !== blueMageIndex),
  );
  return { blue, red };
}

function rosterFor(blueActors, redActors, slotRotation) {
  const rotatedBlue = rotate(blueActors, slotRotation);
  const rotatedRed = rotate(redActors, slotRotation);
  return [
    ...rotatedBlue.map((actorKey, index) => spawnSpec(actorKey, 'blue', TEAM_STARTING_CELLS.blue[index])),
    ...rotatedRed.map((actorKey, index) => spawnSpec(actorKey, 'red', TEAM_STARTING_CELLS.red[index])),
  ];
}

function spawnSpec(actorKey, team, cell) {
  return {
    id: `${team}-${actorKey}`,
    displayName: actorKey,
    actorKey,
    team,
    role: expectedRoleForActor(actorKey),
    cell,
  };
}

function runMatch(seed, mirror, slotRotation) {
  const lineup = draft(seed);
  const blue = mirror ? lineup.red : lineup.blue;
  const red = mirror ? lineup.blue : lineup.red;
  const room = new HeadlessMatchRoom(`balance-${seed}-${slotRotation}-${mirror ? 'mirror' : 'base'}`, {
    initialRoster: rosterFor(blue, red, slotRotation),
  });
  room.match.phase = 'battle';
  room.match.timeRemaining = MATCH_SECONDS;
  room.match.aiCooldown = 0;
  let elapsed = 0;
  while (!room.match.ended && elapsed < MAX_SECONDS) {
    room.tick(STEP_SECONDS, Math.round(elapsed * 1000));
    elapsed += STEP_SECONDS;
  }
  const winner = determineWinner(room.match);
  return {
    seed,
    mirror,
    slotRotation,
    winner,
    duration: elapsed,
    baseHp: { ...room.match.baseHp },
    kills: { ...room.match.kills },
    units: room.units.filter((unit) => unit.controller !== 'summon').map((unit) => ({
      actorKey: unit.actorKey,
      role: unit.role,
      team: unit.team,
      contribution: unit.contribution,
      deaths: unit.deaths,
      hpRatio: unit.hp / unit.maxHp,
    })),
  };
}

function aggregate(matches) {
  const actors = new Map(ACTOR_ABILITY_KEYS.map((actorKey) => [actorKey, {
    actorKey,
    role: expectedRoleForActor(actorKey),
    matches: 0,
    wins: 0,
    draws: 0,
    contribution: 0,
    deaths: 0,
    hpRatio: 0,
  }]));
  matches.forEach((match) => match.units.forEach((unit) => {
    const stats = actors.get(unit.actorKey);
    stats.matches += 1;
    stats.wins += match.winner === unit.team ? 1 : 0;
    stats.draws += match.winner ? 0 : 1;
    stats.contribution += unit.contribution;
    stats.deaths += unit.deaths;
    stats.hpRatio += unit.hpRatio;
  }));
  return [...actors.values()].map((stats) => ({
    actorKey: stats.actorKey,
    role: stats.role,
    matches: stats.matches,
    winRate: (stats.wins + stats.draws * 0.5) / stats.matches,
    averageContribution: stats.contribution / stats.matches,
    averageDeaths: stats.deaths / stats.matches,
    averageHpRatio: stats.hpRatio / stats.matches,
  })).sort((a, b) => b.winRate - a.winRate || b.averageContribution - a.averageContribution);
}

const matches = [];
for (let seed = 0; seed < DRAFT_COUNT; seed += 1) {
  for (let slotRotation = 0; slotRotation < SLOT_ROTATIONS; slotRotation += 1) {
    matches.push(runMatch(seed, false, slotRotation));
    matches.push(runMatch(seed, true, slotRotation));
  }
}
const actors = aggregate(matches);
const outliers = actors.filter((actor) => actor.winRate < 0.40 || actor.winRate > 0.60);
const result = {
  version: 1,
  deterministicMatches: matches.length,
  matchSeconds: MATCH_SECONDS,
  actors,
  outliers: outliers.map((actor) => actor.actorKey),
  verdict: outliers.length === 0 ? 'PASS' : 'CONCERNS',
};

if (process.argv.includes('--json')) {
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
} else {
  process.stdout.write(`Balance simulations: ${result.deterministicMatches} mirrored matches\n`);
  actors.forEach((actor) => process.stdout.write(
    `${actor.actorKey.padEnd(18)} ${actor.role.padEnd(8)} win ${(actor.winRate * 100).toFixed(1).padStart(5)}%  `
    + `contrib ${actor.averageContribution.toFixed(1).padStart(7)}  deaths ${actor.averageDeaths.toFixed(2)}\n`,
  ));
  process.stdout.write(`Verdict: ${result.verdict}${outliers.length ? ` (${result.outliers.join(', ')})` : ''}\n`);
}

if (process.argv.includes('--strict') && outliers.length > 0) process.exitCode = 1;
