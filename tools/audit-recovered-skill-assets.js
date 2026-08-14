const fs = require('fs');
const path = require('path');
const Module = require('module');

const projectRoot = path.resolve(__dirname, '..');
const creatorRoot = process.env.COCOS_CREATOR_ROOT || 'C:\\ProgramData\\cocos\\editors\\Creator\\3.8.8';
const typescriptPath = path.join(creatorRoot, 'resources', 'app.asar.unpacked', 'node_modules', 'typescript');
if (!fs.existsSync(typescriptPath)) throw new Error(`Cocos TypeScript runtime not found: ${typescriptPath}`);
const ts = require(typescriptPath);

Module._extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText;
  module._compile(output, filename);
};

function fromScripts(relativePath) {
  return require(path.join(projectRoot, 'assets', 'scripts', relativePath));
}

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(projectRoot, relativePath), 'utf8'));
}

const { ACTOR_ABILITY_KEYS, actorAbilitySpec, expectedRoleForActor } = fromScripts('config/ActorAbilityCatalog.ts');
const { actorAnimation } = fromScripts('config/ActorAnimationCatalog.ts');
const { ACTOR_SKILL_OVERLAYS, SKILL_OVERLAY_ASSETS, skillOverlayCues } = fromScripts('config/SkillOverlayCatalog.ts');
const { BASIC_PROJECTILES, RANGED_BASIC_ATTACK_ROLES } = fromScripts('config/BasicProjectileCatalog.ts');

const actorManifest = readJson('assets/resources/spine/recovered-actors.json');
const overlayManifest = readJson('assets/resources/skill-overlays/recovered-skill-overlays.json');
const projectileManifest = readJson('assets/resources/basic-projectiles/recovered-basic-projectiles.json');
const actorsByKey = new Map(actorManifest.actors.map((actor) => [actor.key, actor]));
const overlaysByKey = new Map(overlayManifest.overlays.map((overlay) => [overlay.key, overlay]));
const projectilesByKey = new Map(projectileManifest.projectiles.map((projectile) => [projectile.key, projectile]));
const failures = [];
const rows = [];
const overlayKeys = new Set();

function requireFile(relativePath, label) {
  if (!fs.existsSync(path.join(projectRoot, relativePath))) failures.push(`${label}: missing ${relativePath}`);
}

for (const actorKey of ACTOR_ABILITY_KEYS) {
  const actor = actorsByKey.get(actorKey);
  const role = expectedRoleForActor(actorKey);
  if (!actor) {
    failures.push(`${actorKey}: missing recovered actor manifest entry`);
    continue;
  }
  if (!role) {
    failures.push(`${actorKey}: missing role mapping`);
    continue;
  }
  const animations = new Set(actor.skeleton.animations);
  for (const ability of ['Q', 'E', 'R']) {
    const spec = actorAbilitySpec(actorKey, ability);
    if (!spec) {
      failures.push(`${actorKey} ${ability}: missing gameplay kit`);
      continue;
    }
    if (!animations.has(spec.animation)) failures.push(`${actorKey} ${ability}: missing animation ${spec.animation}`);
    if (actorAnimation(actorKey, `Ability${ability}`) !== spec.animation) {
      failures.push(`${actorKey} ${ability}: presentation animation mapping drifted from gameplay kit`);
    }
    const cues = skillOverlayCues(role, ability, actorKey);
    if (cues.length === 0) failures.push(`${actorKey} ${ability}: no recovered overlay cue`);
    cues.forEach((cue) => {
      overlayKeys.add(cue.key);
      const asset = SKILL_OVERLAY_ASSETS[cue.key];
      const manifest = overlaysByKey.get(cue.key);
      if (!asset || !manifest) {
        failures.push(`${actorKey} ${ability}: missing recovered overlay ${cue.key}`);
        return;
      }
      const animation = cue.animation ?? asset.animation;
      if (!manifest.animations.includes(animation)) {
        failures.push(`${actorKey} ${ability}: ${cue.key} missing animation ${animation}`);
      }
      manifest.files.forEach((file) => requireFile(file, `${actorKey} ${ability} ${cue.key}`));
    });
    rows.push(`${actorKey.padEnd(18)} ${ability}=${spec.animation.padEnd(12)} overlays=${cues.map((cue) => cue.key).join(',')}`);
  }
}

for (const role of RANGED_BASIC_ATTACK_ROLES) {
  const spec = BASIC_PROJECTILES[role];
  const manifest = projectilesByKey.get(spec?.key);
  if (!spec || !manifest) {
    failures.push(`${role}: missing recovered basic projectile`);
    continue;
  }
  if (!manifest.animations.includes(spec.animation)) failures.push(`${role}: missing projectile animation ${spec.animation}`);
  manifest.files.forEach((file) => requireFile(file, `${role} projectile`));
}

if (failures.length > 0) {
  console.error('Recovered skill asset audit FAILED');
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log(`Recovered skill asset audit PASS: ${rows.length} actor skills, ${overlayKeys.size} overlay families, ${RANGED_BASIC_ATTACK_ROLES.length} ranged projectiles.`);
  rows.forEach((row) => console.log(row));
}
