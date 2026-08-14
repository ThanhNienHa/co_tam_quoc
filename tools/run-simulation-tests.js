const assert = require('assert/strict');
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

const { parseCommentCommand } = fromScripts('core/CommentParser.ts');
const { actorKeyForTeamRole, createUnitState, ROLE_STATS } = fromScripts('config/RosterConfig.ts');
const { beginOvertime, createMatchState, determineWinner, finishMatch, isCombatPhase, tickPreBattlePhase } = fromScripts('simulation/MatchState.ts');
const { applyDamage, updateBaseHealth, updateCapturePoints } = fromScripts('simulation/BattleSystems.ts');
const { resolveAbility } = fromScripts('simulation/AbilitySystem.ts');
const { resolveDonate } = fromScripts('simulation/DonateSystem.ts');
const { planBotOrders } = fromScripts('simulation/BotSystem.ts');
const { isBotAbilityControlled, planBotAbility } = fromScripts('simulation/BotAbilitySystem.ts');
const { CommandQueue } = fromScripts('application/CommandQueue.ts');
const { assignPlayer, createRecruitmentState, promoteNextWaitlisted, removePlayer, teamCount } = fromScripts('simulation/RecruitmentSystem.ts');
const { isDeploymentCell, planAutomaticDeployment } = fromScripts('simulation/DeploymentSystem.ts');
const { routePhaseCommand } = fromScripts('application/PhaseCommandRouter.ts');
const { liveEventToCommand, normalizeLiveEnvelope, normalizeLiveEvent } = fromScripts('application/LiveEvent.ts');
const { CommandAdmission } = fromScripts('application/CommandAdmission.ts');
const { changeRoleWhileDead } = fromScripts('simulation/RoleChangeSystem.ts');
const { selectCombatTarget, threatScore } = fromScripts('simulation/TargetingSystem.ts');
const { addContribution } = fromScripts('simulation/ProgressionSystem.ts');
const { DonateBudgetTracker } = fromScripts('simulation/DonateBudgetSystem.ts');
const { canPlaceStructure, damageStructure, findAttackableStructure, placeStructure, updateStructures } = fromScripts('simulation/StructureSystem.ts');
const { beginCombatLeash, clearCombatLeash, decideChase } = fromScripts('simulation/ChaseSystem.ts');
const { basicAttackDamageMultiplier, basicAttackSpeedMultiplier, movementSpeedMultiplier, recordBasicAttack, updateRolePassiveState } = fromScripts('simulation/PassiveSystem.ts');
const { applyHostAction, parseHostCommand } = fromScripts('application/HostControlSystem.ts');
const { REINFORCEMENTS, reinforcementForLaneCell } = fromScripts('config/ReinforcementCatalog.ts');
const { REINFORCEMENT_EDGE_BAND_CELLS, REINFORCEMENT_EDGE_INSETS, REINFORCEMENT_SCALE_MULTIPLIERS, reinforcementScaleMultiplier } = fromScripts('config/PresentationScaleConfig.ts');
const { addSupply, castSupplyVote, createSupplyState, tickSupply } = fromScripts('simulation/SupplySystem.ts');
const { contributeSoul, createSoulState, selectSoulTeam } = fromScripts('simulation/SoulSystem.ts');
const { applyNeutralHostCommand, parseNeutralHostCommand } = fromScripts('application/NeutralEventController.ts');
const { captureSpeedMultiplier, createNeutralEventState, startNeutralEvent, tickNeutralEvent, tryTraversePortal } = fromScripts('simulation/NeutralEventSystem.ts');
const { applyGiantBeastCallImpact, applyGiantKillReward, createGiantBeastState, giantControlDuration, requestGiantBeast, resolveGiantRoar, resolveGiantStomp, tickGiantBeasts } = fromScripts('simulation/GiantBeastSystem.ts');
const {
  GIANT_BEAST_KILL_CONTRIBUTION,
  GIANT_BEAST_KILL_ENERGY,
  GIANT_BEAST_KILL_SPEED_SECONDS,
  GIANT_BEAST_ROAR_MAX_TARGETS,
  GIANT_BEAST_STOMP_DAMAGE_RATIO,
} = fromScripts('config/GiantBeastConfig.ts');
const { activeStatusCodes, buildUnitHudModel } = fromScripts('presentation/UnitHudModel.ts');
const { createComebackState, energyRecoveryMultiplier, lastStandBaseReduction, lastStandMoveMultiplier, tickComebackState, updateUnderdogBalance } = fromScripts('simulation/ComebackSystem.ts');
const { banPlayer, createHostModerationState, isDonateEnabled, isPlayerBanned, moderationSummary, parseHostModerationCommand, setDonateEnabled, setDonateMultiplier, unbanPlayer } = fromScripts('application/HostModerationSystem.ts');
const { parseHostMapCommand, selectHostMap } = fromScripts('application/HostMapSystem.ts');
const { MAPS } = fromScripts('config/MapCatalog.ts');
const { ACTOR_ANIMATIONS, actorAnimation } = fromScripts('config/ActorAnimationCatalog.ts');
const { ACTOR_ABILITY_CATALOG, ACTOR_ABILITY_KEYS, actorAbilitySpec, expectedRoleForActor } = fromScripts('config/ActorAbilityCatalog.ts');
const { EFFECT_ASSETS } = fromScripts('config/EffectCatalog.ts');
const { COMBAT_RENDER_BUDGET } = fromScripts('config/PerformanceBudget.ts');
const { ADAPTIVE_VFX_BUDGET } = fromScripts('config/PerformanceBudget.ts');
const { PerformanceGovernor } = fromScripts('presentation/PerformanceGovernor.ts');
const { RuntimeFrameProbe } = fromScripts('presentation/RuntimeFrameProbe.ts');
const { abilityOverlayPriority, oldestLowestPriorityIndex } = fromScripts('presentation/SkillOverlayPriority.ts');
const { crowdedNameplateIds, resolveActorCrowdOffsets, resolveNameplateCrowdLevels, resolveNameplateOffsets, resolveNameplatePlacements } = fromScripts('presentation/NameplateLayout.ts');
const { buildMatchResultModel } = fromScripts('presentation/MatchResultModel.ts');
const { buildPhaseRailModel, PHASE_RAIL_LABELS } = fromScripts('presentation/PhaseRailModel.ts');
const { newlyReadyAbilities, shouldPlayUltimateReadyAura } = fromScripts('presentation/SkillReadinessFeedback.ts');
const { AudioBurstLimiter } = fromScripts('presentation/AudioBurstLimiter.ts');
const { BoundedFeedbackScheduler } = fromScripts('presentation/BoundedFeedbackScheduler.ts');
const { VisualCellReservationTracker } = fromScripts('presentation/VisualCellReservationTracker.ts');
const { GIANT_CALL_FEEDBACK_LIMITS, selectGiantCallFeedbackTargets } = fromScripts('presentation/GiantBeastFeedbackPolicy.ts');
const { DEFAULT_SKILL_ENERGY_COST, skillEnergyCost, skillReadinessMask } = fromScripts('config/SkillEnergyConfig.ts');
const { ABILITY_CINEMATICS, abilityCinematic } = fromScripts('config/AbilityCinematicConfig.ts');
const { CameraFeedbackGate } = fromScripts('presentation/CameraFeedbackGate.ts');
const { PHONE_VIEWPORT, PHONE_DESIGN, PHONE_RENDER, PHONE_RENDER_SCALE, phoneAspectRatioError, phoneWindowSizeForDevicePixelRatio } = fromScripts('config/PhoneViewportConfig.ts');
const { recoverSkillEnergy } = fromScripts('simulation/SkillEnergySystem.ts');
const { ROLE_SKILL_IMPACTS, skillImpact, skillImpactEffect } = fromScripts('config/SkillImpactCatalog.ts');
const { skillReceiveFeedback } = fromScripts('config/SkillReceiveFeedbackCatalog.ts');
const { SKILL_TELEGRAPH, skillTelegraphCells, skillTelegraphDuration } = fromScripts('config/SkillTelegraphConfig.ts');
const { UI_TEXTURE_ASSETS } = fromScripts('config/UiTextureCatalog.ts');
const { ACTOR_SKILL_OVERLAYS, ROLE_SKILL_OVERLAYS, SKILL_OVERLAY_ASSETS, skillOverlayCues } = fromScripts('config/SkillOverlayCatalog.ts');
const { BASIC_PROJECTILES, RANGED_BASIC_ATTACK_ROLES, basicProjectileForRole, isRangedBasicAttackRole, projectileTravelDuration } = fromScripts('config/BasicProjectileCatalog.ts');
const { BASIC_ATTACK_FEEDBACK, basicAttackFeedback } = fromScripts('config/BasicAttackFeedbackConfig.ts');
const { abilityCastMotion, basicAttackMotion } = fromScripts('config/CombatMotionConfig.ts');
const { ULTIMATE_CAST_FEEDBACK, ultimateCastFeedback } = fromScripts('config/UltimateCastFeedbackConfig.ts');
const { isCurrentMatchGeneration } = fromScripts('application/MatchGeneration.ts');
const { COMBAT_TEXT_PRIORITY, selectCombatTextSlot } = fromScripts('presentation/CombatTextPriority.ts');
const { buildCombatAssetReadiness, formatCombatAssetReadiness } = fromScripts('presentation/CombatAssetReadiness.ts');
const { shouldCoalesceOverlay, skillOverlayCueSignature } = fromScripts('presentation/OverlayCoalescing.ts');
const { findNearestFreeCell, planUnitPath, resolveLivingCellOverlaps } = fromScripts('simulation/MovementSystem.ts');
const { markDisconnected, markReconnected, parseHostConnectionCommand, tickDisconnectedPlayers } = fromScripts('application/PlayerConnectionSystem.ts');
const { createAuthorityCommand, createAuthoritySnapshot, normalizeAuthoritySnapshot, restoreAuthoritySnapshot } = fromScripts('application/AuthorityProtocol.ts');
const { resolveAuthorityGatewayUrl } = fromScripts('infrastructure/AuthorityGateway.ts');
const { HeadlessMatchRoom } = fromScripts('application/HeadlessMatchRoom.ts');
const { findGridPath } = fromScripts('core/GridPathfinder.ts');
const { BOARD_CELLS, BOARD_CELL_HEIGHT, BOARD_CELL_SIZE, BOARD_COLS, BOARD_ROWS, BLUE_BASE_CELL, CONTROL_CELLS, RED_BASE_CELL, cellOf, gridDistance } = fromScripts('core/BoardConfig.ts');
const { FileRoomStore } = require(path.join(projectRoot, 'server', 'FileRoomStore.js'));
const { abilitySfx } = fromScripts('config/SkillAudioCatalog.ts');

let passed = 0;
function test(name, body) {
  body();
  passed += 1;
  process.stdout.write(`PASS ${name}\n`);
}

test('phase rail maps the full match lifecycle and keeps overtime inside combat', () => {
  const phases = ['lobby', 'recruitment', 'deployment', 'battle', 'overtime', 'result'];
  assert.deepEqual(phases.map((phase) => buildPhaseRailModel(phase, false).activeIndex), [0, 1, 2, 3, 3, 4]);
  assert.deepEqual([...PHASE_RAIL_LABELS], ['SẢNH', 'TUYỂN', 'TRIỂN KHAI', 'CHIẾN', 'KẾT QUẢ']);
  assert.deepEqual(buildPhaseRailModel('result', false).steps.map((step) => step.state), [
    'complete', 'complete', 'complete', 'complete', 'active',
  ]);
  assert.equal(buildPhaseRailModel('overtime', false).steps[3].displayLabel, 'CHIẾN\nHIỆP PHỤ');
  assert.equal(buildPhaseRailModel('overtime', false).statusTone, 'overtime');
  assert.equal(buildPhaseRailModel('overtime', false).statusLabel, 'HIỆP PHỤ  •  LÁ CHẮN NHÀ CHÍNH ĐÃ TẮT');
  const paused = buildPhaseRailModel('battle', true);
  assert.equal(paused.paused, true);
  assert.equal(paused.steps[3].displayLabel, 'CHIẾN\nTẠM DỪNG');
  assert.equal(paused.statusTone, 'paused');
  assert.equal(paused.statusLabel, 'TẠM DỪNG  •  HOST ĐANG GIỮ TRẬN');
  assert.equal(buildPhaseRailModel('lobby', false).statusLabel, 'HOST: MỞ TUYỂN ĐỂ BẮT ĐẦU');
  assert.equal(buildPhaseRailModel('recruitment', false).statusLabel, 'HOST: KHÓA TUYỂN  •  ĐANG XẾP ĐỘI');
  assert.equal(buildPhaseRailModel('deployment', false).statusLabel, 'HOST: BẮT ĐẦU  •  ĐỘI HÌNH ĐÃ SẴN SÀNG');
  assert.equal(buildPhaseRailModel('battle', false).statusLabel, 'TRẬN ĐẤU ĐANG DIỄN RA');
  assert.equal(buildPhaseRailModel('result', false).statusLabel, 'BẤM HOST ĐỂ MỞ TRẬN MỚI');
  assert.equal(buildPhaseRailModel('deployment', true).paused, false);
});

test('tactical board exposes exactly one hundred valid cells with symmetric headquarters', () => {
  assert.equal(BOARD_COLS, 10);
  assert.equal(BOARD_ROWS, 10);
  assert.equal(BOARD_CELLS, 100);
  assert.ok(BOARD_CELL_HEIGHT > BOARD_CELL_SIZE);
  assert.equal(BLUE_BASE_CELL, cellOf(5, 0));
  assert.equal(RED_BASE_CELL, cellOf(5, 9));
  assert.deepEqual([...CONTROL_CELLS], [cellOf(2, 2), cellOf(5, 5), cellOf(8, 8)]);
  assert.deepEqual([...CONTROL_CELLS], [23, 56, 89], 'objectives stay on the blue-to-red diagonal');
});

test('skill readiness feedback fires once per crossed threshold and reserves the recovered aura for R', () => {
  assert.deepEqual(newlyReadyAbilities(0, 1), ['Q']);
  assert.deepEqual(newlyReadyAbilities(1, 3), ['E']);
  assert.deepEqual(newlyReadyAbilities(3, 7), ['R']);
  assert.deepEqual(newlyReadyAbilities(7, 3), []);
  assert.deepEqual(newlyReadyAbilities(0, 7), ['Q', 'E', 'R']);
  assert.equal(shouldPlayUltimateReadyAura(['Q', 'E'], false), false);
  assert.equal(shouldPlayUltimateReadyAura(['R'], false), true);
  assert.equal(shouldPlayUltimateReadyAura(['R'], true), false);
});

test('local skill cinematics scale from Q to E to R within safe board feedback bounds', () => {
  const q = abilityCinematic('Q');
  const e = abilityCinematic('E');
  const r = abilityCinematic('R');
  assert.deepEqual(Object.keys(ABILITY_CINEMATICS), ['Q', 'E', 'R']);
  assert.ok(q.focusIntensity < e.focusIntensity && e.focusIntensity < r.focusIntensity);
  assert.ok(q.impactIntensity < e.impactIntensity && e.impactIntensity < r.impactIntensity);
  for (const spec of [q, e, r]) {
    assert.ok(spec.focusIntensity >= 0.5 && spec.focusIntensity <= 1.25);
    assert.ok(spec.impactIntensity >= 0.5 && spec.impactIntensity <= 1.5);
  }
});

test('camera feedback gate rejects weaker overlap but admits stronger impact and recovers', () => {
  const gate = new CameraFeedbackGate();
  assert.equal(gate.admit(0.74, 0.39), true);
  assert.equal(gate.admit(0.62, 0.18), false);
  assert.equal(gate.admit(1.3, 0.18), true);
  assert.equal(gate.acceptedCount, 2);
  assert.equal(gate.rejectedCount, 1);
  gate.tick(0.20);
  assert.equal(gate.activePriority, 0);
  assert.equal(gate.admit(0.54, 0.39), true);
  gate.reset();
  assert.equal(gate.activePriority, 0);
});

test('phone viewport stays locked to the standard portrait frame for web and Windows builds', () => {
  assert.deepEqual(PHONE_VIEWPORT, { width: 390, height: 844 });
  assert.deepEqual(PHONE_DESIGN, { width: 720, height: 1558 });
  assert.equal(PHONE_RENDER_SCALE, 2);
  assert.deepEqual(PHONE_RENDER, { width: 780, height: 1688 });
  assert.deepEqual(phoneWindowSizeForDevicePixelRatio(1), { width: 390, height: 844 });
  assert.deepEqual(phoneWindowSizeForDevicePixelRatio(2), { width: 780, height: 1688 });
  assert.deepEqual(phoneWindowSizeForDevicePixelRatio(3), { width: 780, height: 1688 });
  assert.deepEqual(phoneWindowSizeForDevicePixelRatio(Number.NaN), { width: 390, height: 844 });
  assert.ok(phoneAspectRatioError() < 0.0002);
  const projectSettings = JSON.parse(fs.readFileSync(path.join(projectRoot, 'settings', 'project.json'), 'utf8'));
  assert.equal(projectSettings['design-resolution-width'], PHONE_DESIGN.width);
  assert.equal(projectSettings['design-resolution-height'], PHONE_DESIGN.height);
  assert.equal(projectSettings['simulator-resolution'].width, PHONE_VIEWPORT.width);
  assert.equal(projectSettings['simulator-resolution'].height, PHONE_VIEWPORT.height);
  const webBuild = JSON.parse(fs.readFileSync(path.join(projectRoot, 'tools', 'web-build-config.json'), 'utf8'));
  assert.equal(webBuild.packages['web-desktop'].resolution.designWidth, PHONE_DESIGN.width);
  assert.equal(webBuild.packages['web-desktop'].resolution.designHeight, PHONE_DESIGN.height);
  const template = fs.readFileSync(path.join(projectRoot, 'build-templates', 'web-desktop', 'index.html'), 'utf8');
  assert.match(template, /canvas id="GameCanvas" width="780" height="1688"/);
  const nativeGame = fs.readFileSync(path.join(projectRoot, 'native', 'engine', 'common', 'Classes', 'Game.cpp'), 'utf8');
  assert.match(nativeGame, /_windowInfo\.width\s*=\s*390/);
  assert.match(nativeGame, /_windowInfo\.height\s*=\s*844/);
});

test('basic attack impact feedback is role-specific and stays inside safe visual bounds', () => {
  assert.deepEqual(Object.keys(BASIC_ATTACK_FEEDBACK).sort(), ['fighter', 'mage', 'marksman', 'support', 'tank']);
  for (const role of Object.keys(BASIC_ATTACK_FEEDBACK)) {
    const feedback = basicAttackFeedback(role);
    assert.ok(feedback.impactScale >= 0.7 && feedback.impactScale <= 1.2);
    assert.ok(feedback.impactDuration >= 0.3 && feedback.impactDuration <= 0.5);
    assert.ok(feedback.reactionStrength >= 0.7 && feedback.reactionStrength <= 1.3);
  }
  assert.ok(basicAttackFeedback('tank').reactionStrength > basicAttackFeedback('marksman').reactionStrength);
  assert.ok(basicAttackFeedback('mage').impactScale > basicAttackFeedback('support').impactScale);
});

test('combat motion tuning keeps melee force and ranged release distinct', () => {
  const roles = ['tank', 'fighter', 'marksman', 'mage', 'support'];
  roles.forEach((role) => {
    const basic = basicAttackMotion(role);
    assert.ok(basic.releaseDistance >= 2 && basic.releaseDistance <= 10);
    assert.ok(basic.releaseScale >= 1.02 && basic.releaseScale <= 1.12);
    assert.ok(basic.releaseScaleY >= 0.93 && basic.releaseScaleY <= 0.98);
    assert.ok(basic.returnDuration >= 0.12 && basic.returnDuration <= 0.16);
    const q = abilityCastMotion(role, 'Q');
    const r = abilityCastMotion(role, 'R');
    assert.ok(q.windupDuration >= 0.07 && q.windupDuration <= 0.15);
    assert.ok(q.recoverDuration >= 0.17 && q.recoverDuration <= 0.30);
    assert.ok(r.castScale > q.castScale);
    assert.ok(r.leadDistance >= q.leadDistance);
  });
  assert.ok(basicAttackMotion('fighter').releaseDistance > basicAttackMotion('marksman').releaseDistance);
  assert.ok(basicAttackMotion('tank').releaseDistance > basicAttackMotion('support').releaseDistance);
});

test('ultimate wind-up feedback reuses bounded recovered effects for every role', () => {
  assert.deepEqual(Object.keys(ULTIMATE_CAST_FEEDBACK).sort(), ['fighter', 'mage', 'marksman', 'support', 'tank']);
  for (const role of Object.keys(ULTIMATE_CAST_FEEDBACK)) {
    const feedback = ultimateCastFeedback(role);
    assert.ok(EFFECT_ASSETS[feedback.effect], `${role} ultimate effect must exist in recovered effect catalog`);
    assert.ok(feedback.duration >= 0.45 && feedback.duration <= 0.7);
    assert.ok(feedback.scale >= 0.8 && feedback.scale <= 1.05);
  }
});

test('delayed combat feedback invalidates stale callbacks after reset', () => {
  assert.equal(isCurrentMatchGeneration(4, 4), true);
  assert.equal(isCurrentMatchGeneration(4, 5), false);
  assert.equal(isCurrentMatchGeneration(Number.NaN, 4), false);
});

test('combat text pool preserves kill and status labels under damage spam', () => {
  const full = [
    { active: true, priority: COMBAT_TEXT_PRIORITY.kill, sequence: 1 },
    { active: true, priority: COMBAT_TEXT_PRIORITY.status, sequence: 2 },
    { active: true, priority: COMBAT_TEXT_PRIORITY.damage, sequence: 3 },
  ];
  assert.equal(selectCombatTextSlot(full, COMBAT_TEXT_PRIORITY.damage, 3), 2);
  assert.equal(selectCombatTextSlot(full.slice(0, 2), COMBAT_TEXT_PRIORITY.damage, 2), -1);
  assert.equal(selectCombatTextSlot(full.slice(0, 2), COMBAT_TEXT_PRIORITY.kill, 2), 1);
  assert.equal(selectCombatTextSlot([{ active: false, priority: 0, sequence: 0 }], COMBAT_TEXT_PRIORITY.damage, 1), 0);
  assert.equal(selectCombatTextSlot(full, COMBAT_TEXT_PRIORITY.kill, 2), 1, 'oldest lowest-priority important label yields to kill');
});

test('combat asset readiness aggregates bounded warm-up progress before battle', () => {
  assert.deepEqual(buildCombatAssetReadiness([
    { loaded: 12, total: 12 },
    { loaded: 5, total: 11 },
    { loaded: 15, total: 15 },
    { loaded: 3, total: 3 },
  ]), { loaded: 35, total: 41, progress: 35 / 41, ready: false });
  assert.equal(buildCombatAssetReadiness([{ loaded: 99, total: 12 }]).ready, true);
  assert.equal(buildCombatAssetReadiness([{ loaded: 0, total: 0 }]).ready, false);
  assert.equal(formatCombatAssetReadiness([
    { loaded: 12, total: 12 }, { loaded: 5, total: 11 }, { loaded: 15, total: 15 }, { loaded: 3, total: 3 },
  ]), 'TƯỚNG 12/12 · FX 5/11 · OVERLAY 15/15 · ĐẠN 3/3');
});

test('identical skill overlays coalesce only at the same impact area', () => {
  assert.equal(shouldCoalesceOverlay('mage-fireball', 'mage-fireball', 100, 100, 114, 110), true);
  assert.equal(shouldCoalesceOverlay('mage-fireball', 'mage-lightning', 100, 100, 100, 100), false);
  assert.equal(shouldCoalesceOverlay('mage-fireball', 'mage-fireball', 100, 100, 140, 100), false);
  assert.equal(shouldCoalesceOverlay(undefined, 'mage-fireball', 100, 100, 100, 100), false);
  assert.equal(
    skillOverlayCueSignature({ key: 'marksman-burst', anchor: 'target', animation: 'animation1' }),
    skillOverlayCueSignature({ key: 'marksman-burst', anchor: 'target', animation: 'animation1', delay: 0.48 }),
  );
  assert.notEqual(
    skillOverlayCueSignature({ key: 'marksman-burst', anchor: 'target', animation: 'animation1' }),
    skillOverlayCueSignature({ key: 'marksman-burst', anchor: 'target', animation: 'animation6' }),
  );
});

test('adaptive VFX quality ignores one frame spike and degrades only under sustained pressure', () => {
  const governor = new PerformanceGovernor();
  for (let index = 0; index < 60; index += 1) governor.update(index === 20 ? 0.08 : 1 / 60);
  assert.equal(governor.tier, 'high');
  for (let index = 0; index < 45; index += 1) governor.update(0.05);
  assert.equal(governor.tier, 'balanced');
  for (let index = 0; index < 45; index += 1) governor.update(0.05);
  assert.equal(governor.tier, 'low');
});

test('adaptive VFX quality recovers gradually and always retains primary visuals', () => {
  const governor = new PerformanceGovernor();
  for (let index = 0; index < 90; index += 1) governor.update(0.05);
  assert.equal(governor.tier, 'low');
  for (let index = 0; index < 360; index += 1) governor.update(1 / 60);
  assert.equal(governor.tier, 'balanced');
  for (let index = 0; index < 360; index += 1) governor.update(1 / 60);
  assert.equal(governor.tier, 'high');
  for (const budget of Object.values(ADAPTIVE_VFX_BUDGET)) {
    assert.ok(budget.attachedEffects >= 1 && budget.attachedEffects <= COMBAT_RENDER_BUDGET.attachedEffects);
    assert.ok(budget.skillOverlays >= 1 && budget.skillOverlays <= COMBAT_RENDER_BUDGET.skillOverlays);
    assert.ok(budget.pendingSkillOverlays >= budget.skillOverlays && budget.pendingSkillOverlays <= COMBAT_RENDER_BUDGET.pendingSkillOverlays);
    assert.ok(budget.basicProjectiles >= 1 && budget.basicProjectiles <= COMBAT_RENDER_BUDGET.basicProjectiles);
    assert.ok(budget.proceduralEffects >= 1 && budget.proceduralEffects <= COMBAT_RENDER_BUDGET.proceduralEffects);
    assert.ok(budget.combatTexts >= 1 && budget.combatTexts <= COMBAT_RENDER_BUDGET.combatTexts);
    assert.ok(budget.feedbackCallbacks >= 1 && budget.feedbackCallbacks <= COMBAT_RENDER_BUDGET.feedbackCallbacks);
    assert.ok(budget.simulationRefreshSeconds >= COMBAT_RENDER_BUDGET.simulationRefreshSeconds && budget.simulationRefreshSeconds <= 1 / 20);
    assert.ok(budget.ambientRefreshSeconds >= COMBAT_RENDER_BUDGET.ambientRefreshSeconds && budget.ambientRefreshSeconds <= 1 / 12);
  }
});

test('runtime frame probe stays bounded and reports a rolling performance window', () => {
  const probe = new RuntimeFrameProbe({ capacity: 30 });
  for (let index = 0; index < 90; index += 1) probe.update(index % 10 === 0 ? 0.05 : 1 / 60);
  const diagnostics = probe.diagnostics;
  assert.equal(diagnostics.samples, 30);
  assert.equal(diagnostics.capacity, 30);
  assert.ok(diagnostics.averageFrameMs > 0);
  assert.ok(diagnostics.worstFrameMs >= diagnostics.averageFrameMs);
  assert.ok(diagnostics.averageFps > 0);
  assert.ok(diagnostics.slowFrameRatio > 0);
  probe.reset();
  assert.equal(probe.diagnostics.samples, 0);
  assert.equal(probe.diagnostics.averageFps, 0);
});

test('delayed combat feedback stays bounded and preserves higher-priority callbacks', () => {
  const scheduler = new BoundedFeedbackScheduler(2);
  const calls = [];
  scheduler.schedule(() => calls.push('audio'), 0.20, 1);
  scheduler.schedule(() => calls.push('impact'), 0.20, 2);
  assert.equal(scheduler.schedule(() => calls.push('dropped'), 0.20, 0), false);
  assert.equal(scheduler.schedule(() => calls.push('ultimate'), 0.20, 3), true);
  assert.deepEqual(scheduler.diagnostics, {
    pending: 2,
    capacity: 2,
    peakPending: 2,
    executed: 0,
    dropped: 1,
    evicted: 1,
  });
  scheduler.update(0.19);
  assert.deepEqual(calls, []);
  scheduler.update(0.01);
  assert.deepEqual(calls, ['impact', 'ultimate']);
  assert.equal(scheduler.diagnostics.pending, 0);
  scheduler.schedule(() => calls.push('stale'), 1, 1);
  scheduler.clear();
  scheduler.update(1);
  assert.deepEqual(calls, ['impact', 'ultimate']);
});

test('visual cell reservations expire without allowing a later unit to overlap', () => {
  const reservations = new VisualCellReservationTracker(100);
  assert.equal(reservations.reserve(42, 'first', 0.50), true);
  assert.equal(reservations.isReserved(42), true);
  assert.equal(reservations.isReserved(42, 'first'), false);
  assert.equal(reservations.reserve(42, 'second', 0.50), false);
  assert.equal(reservations.reserve(42, 'first', 0.10), true);
  assert.equal(reservations.size, 1);
  reservations.update(0.49);
  assert.equal(reservations.isReserved(42), true);
  reservations.update(0.02);
  assert.equal(reservations.isReserved(42), false);
  assert.equal(reservations.reserve(0, 'invalid', 1), false);
  assert.equal(reservations.reserve(101, 'invalid', 1), false);
  reservations.reserve(7, 'clear-me', 1);
  reservations.clear();
  assert.equal(reservations.size, 0);
});

test('audio burst limiter bounds overlapping voices and recovers after its short window', () => {
  const limiter = new AudioBurstLimiter();
  assert.deepEqual([0, 10, 20, 30].map((at) => limiter.allow(at)), [true, true, true, true]);
  assert.equal(limiter.allow(40), false);
  assert.equal(limiter.allow(40, true), true);
  assert.equal(limiter.allow(50, true), true);
  assert.equal(limiter.allow(60, true), false);
  assert.equal(limiter.recentStarts, 6);
  assert.equal(limiter.allow(321), true);
  assert.equal(limiter.recentStarts, 4);
  assert.equal(limiter.allow(100), true, 'clock rollback resets stale limiter history');
  assert.equal(limiter.recentStarts, 1);
});

function unit(id, team, role, cell, local = false) {
  return createUnitState({ id, displayName: id, actorKey: 'test', team, role, cell, isLocalPlayer: local });
}

test('comment parser normalizes movement, skill and donate commands', () => {
  assert.deepEqual(parseCommentCommand(' Q32 '), { kind: 'ability', ability: 'Q', cell: 32 });
  assert.deepEqual(parseCommentCommand('summon giữa'), { kind: 'donate', effect: 'summon', cell: CONTROL_CELLS[1] });
  assert.deepEqual(parseCommentCommand('100'), { kind: 'move', cell: 100 });
  assert.deepEqual(parseCommentCommand('R100'), { kind: 'ability', ability: 'R', cell: 100 });
  assert.equal(parseCommentCommand('101').kind, 'invalid');
  assert.deepEqual(parseCommentCommand('đỏ pháp sư'), { kind: 'recruit', team: 'red', role: 'mage' });
  assert.deepEqual(parseCommentCommand('doi ho tro'), { kind: 'change-role', role: 'support' });
  assert.deepEqual(parseCommentCommand('co 32'), { kind: 'donate', effect: 'flag', cell: 32 });
  assert.deepEqual(parseCommentCommand('tram 53'), { kind: 'donate', effect: 'station', cell: 53 });
  assert.deepEqual(parseCommentCommand('vote speed'), { kind: 'supply-vote', choice: 'speed' });
  assert.deepEqual(parseCommentCommand('+'), { kind: 'soul-contribution', team: undefined });
  assert.deepEqual(parseCommentCommand('xanh+'), { kind: 'soul-contribution', team: 'blue' });
  assert.deepEqual(parseCommentCommand('do +'), { kind: 'soul-contribution', team: 'red' });
  assert.deepEqual(parseCommentCommand('boss giua'), { kind: 'donate', effect: 'giant', cell: CONTROL_CELLS[1] });
});

test('combat ranges keep tanks and fighters melee while every backline role stops at three cells', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(ROLE_STATS).map(([role, stats]) => [role, stats.attackRange])),
    { tank: 1, fighter: 1, marksman: 3, mage: 3, support: 3 },
  );

  for (const role of ['tank', 'fighter']) {
    const attacker = unit(`${role}-range`, 'blue', role, cellOf(3, 3));
    const adjacent = unit(`${role}-near`, 'red', 'support', cellOf(3, 4));
    const twoCellsAway = unit(`${role}-far`, 'red', 'support', cellOf(3, 5));
    assert.equal(selectCombatTarget([attacker, adjacent], attacker, attacker.attackRange)?.id, adjacent.id);
    assert.equal(selectCombatTarget([attacker, twoCellsAway], attacker, attacker.attackRange), undefined);
  }

  for (const role of ['marksman', 'mage', 'support']) {
    const attacker = unit(`${role}-range`, 'blue', role, cellOf(3, 3));
    const threeCellsAway = unit(`${role}-near`, 'red', 'support', cellOf(3, 6));
    const fourCellsAway = unit(`${role}-far`, 'red', 'support', cellOf(3, 7));
    assert.equal(selectCombatTarget([attacker, threeCellsAway], attacker, attacker.attackRange)?.id, threeCellsAway.id);
    assert.equal(selectCombatTarget([attacker, fourCellsAway], attacker, attacker.attackRange), undefined);
  }
});

test('every ranged basic attack role maps to a recovered projectile while melee roles do not', () => {
  const manifest = JSON.parse(fs.readFileSync(
    path.join(projectRoot, 'assets', 'resources', 'basic-projectiles', 'recovered-basic-projectiles.json'),
    'utf8',
  ));
  const recovered = new Map(manifest.projectiles.map((projectile) => [projectile.key, projectile]));
  assert.deepEqual([...RANGED_BASIC_ATTACK_ROLES], ['marksman', 'mage', 'support']);
  for (const role of RANGED_BASIC_ATTACK_ROLES) {
    assert.equal(isRangedBasicAttackRole(role), true);
    const spec = basicProjectileForRole(role);
    const projectile = recovered.get(spec.key);
    assert.ok(projectile, `missing recovered basic projectile for ${role}`);
    assert.ok(projectile.animations.includes(spec.animation), `${role} animation ${spec.animation} is absent`);
    assert.ok(spec.speed >= 700 && spec.speed <= 1000, `${role} projectile speed is outside the phone VFX budget`);
    assert.ok(spec.trailLength >= 24 && spec.trailLength <= 40, `${role} projectile trail is outside the phone readability budget`);
    assert.ok(spec.trailWidth >= 3 && spec.trailWidth <= 6, `${role} projectile trail width is outside the phone readability budget`);
    assert.equal(spec.trailColor.length, 3);
    for (const file of projectile.files) assert.ok(fs.existsSync(path.join(projectRoot, file)), `missing projectile file ${file}`);
  }
  assert.equal(basicProjectileForRole('tank'), undefined);
  assert.equal(basicProjectileForRole('fighter'), undefined);
  assert.equal(isRangedBasicAttackRole('tank'), false);
  assert.equal(isRangedBasicAttackRole('fighter'), false);
  assert.equal(Object.keys(BASIC_PROJECTILES).length, 3);
});

test('recovered basic projectiles keep bounded distance timing and role motion identity', () => {
  assert.equal(projectileTravelDuration(0, 900), 0.14);
  assert.equal(projectileTravelDuration(0, 900, 1), 0.34);
  assert.equal(projectileTravelDuration(9999, 900), 0.34);
  assert.ok(projectileTravelDuration(180, 900) < projectileTravelDuration(270, 900));
  assert.ok(BASIC_PROJECTILES.marksman.arcHeight < BASIC_PROJECTILES.mage.arcHeight);
  assert.ok(BASIC_PROJECTILES.mage.arcHeight < BASIC_PROJECTILES.support.arcHeight);
  for (const role of RANGED_BASIC_ATTACK_ROLES) {
    const spec = BASIC_PROJECTILES[role];
    assert.ok(spec.arrivalScale >= 1 && spec.arrivalScale <= 1.25);
    assert.ok(spec.minDuration >= 0.14 && spec.minDuration <= 0.34);
  }
  assert.ok(BASIC_PROJECTILES.support.startTime >= 0.16 && BASIC_PROJECTILES.support.startTime <= 0.20);
});

test('actor-specific Q E R animation mappings exist in recovered Spine data', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(projectRoot, 'assets', 'resources', 'spine', 'recovered-actors.json'), 'utf8'));
  const availableByActor = new Map(manifest.actors.map((actor) => [actor.key, new Set(actor.skeleton.animations)]));
  for (const [actorKey, mapping] of Object.entries(ACTOR_ANIMATIONS)) {
    const available = availableByActor.get(actorKey);
    assert.ok(available, `missing recovered actor ${actorKey}`);
    for (const [intent, animation] of Object.entries(mapping)) {
      assert.ok(available.has(animation), `${actorKey} ${intent} -> ${animation} is absent`);
    }
  }
  assert.equal(actorAnimation('hua-tuo', 'AbilityR'), 'Skill3');
  assert.equal(actorAnimation('cao-cao', 'AbilityQ'), 'Skill1');
  const heroKeys = new Set([
    'liu-bei', 'guan-yu', 'zhang-fei', 'cao-cao', 'lu-bu', 'sun-shang-xiang',
    'zhao-yun', 'zhuge-liang', 'hua-tuo', 'diao-chan', 'sun-ce', 'zhou-yu',
  ]);
  for (const actor of manifest.actors.filter((entry) => heroKeys.has(entry.key))) {
    assert.equal(actorAnimation(actor.key, 'Attack'), 'Attack', `${actor.key} must use its recovered basic attack`);
    assert.equal(actorAnimation(actor.key, 'Die'), 'Die', `${actor.key} must use its recovered death animation`);
  }
  assert.equal(actorAnimation('ao-shun', 'AbilityR'), 'Skill19');
  assert.equal(actorAnimation('ghostfire-qilin', 'Attack'), 'Skill1');
  assert.equal(actorAnimation('ao-qin', 'AbilityR'), 'Skill32');
  for (const actorKey of ['ao-shun', 'ghostfire-qilin', 'ao-qin']) {
    const actor = manifest.actors.find((entry) => entry.key === actorKey);
    assert.ok(actor, `missing extracted boss variant ${actorKey}`);
    for (const file of Object.values(actor.files)) {
      assert.ok(fs.existsSync(path.join(projectRoot, file)), `missing extracted file ${file}`);
    }
  }
});

test('all twelve actors own unique data-driven Q E R gameplay kits', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(projectRoot, 'assets', 'resources', 'spine', 'recovered-actors.json'), 'utf8'));
  const availableByActor = new Map(manifest.actors.map((actor) => [actor.key, new Set(actor.skeleton.animations)]));
  const ids = new Set();
  assert.equal(ACTOR_ABILITY_KEYS.length, 12);
  for (const actorKey of ACTOR_ABILITY_KEYS) {
    const role = expectedRoleForActor(actorKey);
    assert.ok(role, `missing role for ${actorKey}`);
    const available = availableByActor.get(actorKey);
    assert.ok(available, `missing Spine actor ${actorKey}`);
    for (const ability of ['Q', 'E', 'R']) {
      const spec = actorAbilitySpec(actorKey, ability);
      assert.ok(spec, `missing ${actorKey} ${ability}`);
      assert.equal(ids.has(spec.id), false, `duplicate ability id ${spec.id}`);
      ids.add(spec.id);
      assert.ok(spec.name.length >= 4, `${actorKey} ${ability} has no readable name`);
      assert.ok(available.has(spec.animation), `${actorKey} ${ability} animation ${spec.animation} is absent`);
      assert.ok(spec.effects.length > 0, `${actorKey} ${ability} has no gameplay effect`);
      const caster = createUnitState({ id: actorKey, displayName: actorKey, actorKey, team: 'blue', role, cell: 32 });
      caster.energy = 100;
      caster.abilityCooldowns = { Q: 0, E: 0 };
      const ally = createUnitState({ id: `${actorKey}-ally`, displayName: 'ally', actorKey: 'test', team: 'blue', role: 'fighter', cell: 31 });
      ally.hp = ally.maxHp * 0.5;
      const enemy = createUnitState({ id: `${actorKey}-enemy`, displayName: 'enemy', actorKey: 'test', team: 'red', role: 'fighter', cell: 33 });
      const result = resolveAbility(ability, caster, [caster, ally, enemy], 33);
      assert.equal(result.accepted, true, `${actorKey} ${ability} was rejected`);
      assert.equal(result.animation, spec.animation, `${actorKey} ${ability} must carry its recovered Spine timeline`);
      assert.ok(
        result.damage.length + result.healing.length + result.shields.length + result.statuses.length > 0 || result.movement,
        `${actorKey} ${ability} resolved no outcome`,
      );
    }
  }
  assert.equal(ids.size, 36);
  assert.equal(Object.keys(ACTOR_ABILITY_CATALOG).length, 12);
});

test('all actor skills resolve to bounded recovered semantic audio families', () => {
  const allowed = new Set([
    'skill-melee-heavy', 'skill-melee-slash', 'skill-ranged', 'skill-magic',
    'skill-support', 'skill-control', 'skill-ultimate',
  ]);
  for (const cue of allowed) {
    assert.ok(fs.existsSync(path.join(projectRoot, 'assets', 'resources', 'audio', `${cue}.mp3`)), `missing ${cue}`);
  }
  for (const actorKey of ACTOR_ABILITY_KEYS) {
    const role = expectedRoleForActor(actorKey);
    for (const ability of ['Q', 'E', 'R']) assert.ok(allowed.has(abilitySfx(actorKey, role, ability)));
    assert.equal(abilitySfx(actorKey, role, 'R'), 'skill-ultimate');
  }
  assert.equal(abilitySfx('guan-yu', 'fighter', 'Q'), 'skill-melee-slash');
  assert.equal(abilitySfx('zhang-fei', 'tank', 'Q'), 'skill-melee-heavy');
  assert.equal(abilitySfx('liu-bei', 'marksman', 'Q'), 'skill-ranged');
  assert.equal(abilitySfx('zhuge-liang', 'mage', 'Q'), 'skill-magic');
  assert.equal(abilitySfx('hua-tuo', 'support', 'Q'), 'skill-support');
});

test('all three skills use bounded energy costs and passive recovery is time based', () => {
  assert.deepEqual(DEFAULT_SKILL_ENERGY_COST, { Q: 35, E: 60, R: 100 });
  const hero = unit('energy-hero', 'blue', 'mage', 32);
  hero.energy = 0;
  assert.equal(recoverSkillEnergy(hero, 1), 8);
  assert.equal(recoverSkillEnergy(hero, 2, 1.25), 20);
  assert.equal(hero.energy, 28);
  assert.equal(skillReadinessMask(hero.actorKey, hero.role, hero.energy), 0);
  recoverSkillEnergy(hero, 1);
  assert.equal(skillReadinessMask(hero.actorKey, hero.role, hero.energy), 1);
  hero.controller = 'summon';
  assert.equal(recoverSkillEnergy(hero, 10), 0);
  assert.equal(skillEnergyCost(hero.actorKey, hero.role, 'E'), 60);
});

test('active effect catalog references recovered Spine effect assets', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(projectRoot, 'assets', 'resources', 'effects', 'recovered-effects.json'), 'utf8'));
  const recovered = new Set(manifest.effects.map((effect) => effect.key));
  for (const key of Object.keys(EFFECT_ASSETS)) assert.ok(recovered.has(key), `missing recovered effect ${key}`);
  assert.ok(recovered.has('stun'));
  assert.ok(recovered.has('freeze'));
  assert.ok(recovered.has('attack-buff'));
  assert.ok(recovered.has('immunity'));
  assert.ok(recovered.has('level-up'));
  for (const spec of Object.values(EFFECT_ASSETS)) {
    assert.ok(Number.isFinite(spec.attachOffsetY));
    assert.ok(spec.attachOffsetY >= -12 && spec.attachOffsetY <= 32, `${spec.key} attach offset is outside unit bounds`);
    assert.ok(Number.isInteger(spec.priority) && spec.priority >= 1 && spec.priority <= 4, `${spec.key} priority is outside VFX budget policy`);
  }
  assert.ok(EFFECT_ASSETS.stun.attachOffsetY > 20, 'stun feedback must sit above the character head');
  assert.ok(EFFECT_ASSETS.freeze.attachOffsetY < 0, 'freeze feedback must remain at the character feet');
  assert.ok(EFFECT_ASSETS.death.priority > EFFECT_ASSETS.attack.priority, 'death feedback must outrank basic impacts');
  assert.ok(EFFECT_ASSETS.shield.priority > EFFECT_ASSETS.attack.priority, 'persistent shield must outrank basic impacts');
});

test('combat render budgets cap simultaneous expensive feedback without removing any effect catalog', () => {
  assert.deepEqual(COMBAT_RENDER_BUDGET, {
    attachedEffects: 12,
    skillOverlays: 12,
    pendingSkillOverlays: 16,
    basicProjectiles: 10,
    proceduralEffects: 12,
    combatTexts: 8,
    feedbackCallbacks: 96,
    hudRefreshSeconds: 0.10,
    ambientRefreshSeconds: 1 / 24,
    simulationRefreshSeconds: 1 / 30,
    maxSimulationCatchupSeconds: 0.10,
  });
  assert.equal(Object.keys(EFFECT_ASSETS).length, 11);
  assert.ok(COMBAT_RENDER_BUDGET.skillOverlays >= 12);
});

test('crowded skill VFX preserve ultimates before E and Q overlays', () => {
  assert.deepEqual(['Q', 'E', 'R'].map(abilityOverlayPriority), [1, 2, 3]);
  assert.equal(oldestLowestPriorityIndex([{ priority: 3 }, { priority: 1 }, { priority: 1 }, { priority: 2 }]), 1);
  assert.equal(oldestLowestPriorityIndex([{ priority: 3 }, { priority: 3 }]), 0);
  assert.equal(oldestLowestPriorityIndex([]), -1);
});

test('mobile nameplates keep the local hero stable and offset a colliding neighbor', () => {
  const offsets = resolveNameplateOffsets([
    { id: 'local', x: 0, y: 0, priority: 2 },
    { id: 'neighbor', x: 8, y: 4, priority: 0 },
    { id: 'far', x: 100, y: 0, priority: 0 },
  ]);
  assert.equal(offsets.local, 0);
  assert.equal(offsets.neighbor, 48);
  assert.equal(offsets.far, 0);
  const crowded = crowdedNameplateIds([
    { id: 'a', x: 0, y: 0, priority: 0 },
    { id: 'b', x: 70, y: 0, priority: 0 },
    { id: 'c', x: 0, y: 70, priority: 0 },
    { id: 'far', x: 400, y: 400, priority: 0 },
  ]);
  assert.deepEqual([...crowded].sort(), ['a', 'b', 'c']);
});

test('dense phone clusters get a fourth safe nameplate slot without moving the local hero', () => {
  const offsets = resolveNameplateOffsets([
    { id: 'local', x: 0, y: 0, priority: 2 },
    { id: 'ally-a', x: 0, y: 0, priority: 0 },
    { id: 'ally-b', x: 0, y: 0, priority: 0 },
    { id: 'ally-c', x: 0, y: 0, priority: 0 },
  ]);
  assert.equal(offsets.local, 0);
  assert.deepEqual(
    new Set([offsets['ally-a'], offsets['ally-b'], offsets['ally-c']]),
    new Set([48, 96, -48]),
  );
});

test('very dense phone clusters fan secondary plates sideways while preserving the local anchor', () => {
  const placements = resolveNameplatePlacements([
    { id: 'local', x: 0, y: 0, priority: 2 },
    { id: 'ally-a', x: 0, y: 0, priority: 0 },
    { id: 'ally-b', x: 0, y: 0, priority: 0 },
    { id: 'ally-c', x: 0, y: 0, priority: 0 },
    { id: 'ally-d', x: 0, y: 0, priority: 0 },
    { id: 'ally-e', x: 0, y: 0, priority: 0 },
    { id: 'ally-f', x: 0, y: 0, priority: 0 },
    { id: 'ally-g', x: 0, y: 0, priority: 0 },
    { id: 'ally-h', x: 0, y: 0, priority: 0 },
  ]);
  assert.deepEqual(placements.local, { x: 0, y: 0 });
  const secondary = Object.entries(placements)
    .filter(([id]) => id !== 'local')
    .map(([, placement]) => placement);
  assert.ok(secondary.some((placement) => placement.x !== 0));
  assert.equal(new Set(secondary.map((placement) => `${placement.x}:${placement.y}`)).size, secondary.length);
});

test('dense phone clusters expose bounded crowd tiers for secondary chrome', () => {
  const levels = resolveNameplateCrowdLevels([
    { id: 'local', x: 0, y: 0, priority: 2 },
    { id: 'a', x: 20, y: 0, priority: 0 },
    { id: 'b', x: -20, y: 0, priority: 0 },
    { id: 'c', x: 0, y: 20, priority: 0 },
    { id: 'd', x: 0, y: -20, priority: 0 },
    { id: 'far', x: 500, y: 500, priority: 0 },
  ]);
  assert.equal(levels.local, 2);
  assert.equal(levels.a, 2);
  assert.equal(levels.d, 2);
  assert.equal(levels.far, 0);
});

test('dense actor silhouettes fan without moving the local or target anchor', () => {
  const offsets = resolveActorCrowdOffsets([
    { id: 'local', x: 0, y: 0, priority: 2 },
    { id: 'target', x: 68, y: 0, priority: 3 },
    { id: 'ally-a', x: 0, y: 0, priority: 0 },
    { id: 'ally-b', x: 68, y: 0, priority: 0 },
    { id: 'ally-c', x: 34, y: 68, priority: 0 },
    { id: 'far', x: 500, y: 500, priority: 0 },
  ]);
  assert.deepEqual(offsets.local, { x: 0, y: 0 });
  assert.deepEqual(offsets.target, { x: 0, y: 0 });
  assert.deepEqual(offsets.far, { x: 0, y: 0 });
  const secondary = ['ally-a', 'ally-b', 'ally-c'].map((id) => offsets[id]);
  assert.ok(secondary.some((offset) => Math.abs(offset.x) > 0 || Math.abs(offset.y) > 0));
  secondary.forEach((offset) => {
    assert.ok(Math.hypot(offset.x, offset.y) <= 24.001);
  });
  assert.ok(new Set(secondary.map((offset) => `${offset.x}:${offset.y}`)).size >= 2);
});

test('skill receive impacts use bounded recovered effects and role timing', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(projectRoot, 'assets', 'resources', 'effects', 'recovered-effects.json'), 'utf8'));
  const recovered = new Set(manifest.effects.map((effect) => effect.key));
  for (const [role, mapping] of Object.entries(ROLE_SKILL_IMPACTS)) {
    for (const ability of ['Q', 'E', 'R']) {
      const spec = mapping[ability];
      assert.ok(spec, `missing ${role} ${ability} receive impact`);
      assert.ok(recovered.has(spec.effect), `${role} ${ability} uses a non-recovered effect`);
      assert.ok(spec.delay >= 0 && spec.delay <= 0.55, `${role} ${ability} impact delay is outside combat timing`);
      assert.ok(spec.duration >= 0.3 && spec.duration <= 0.6, `${role} ${ability} impact duration is outside phone VFX budget`);
      assert.ok(spec.scale >= 0.7 && spec.scale <= 1.2, `${role} ${ability} impact scale is outside phone readability budget`);
      assert.ok(spec.reaction >= 0.8 && spec.reaction <= 1.4, `${role} ${ability} reaction strength is outside readable motion`);
      assert.equal(skillImpact(role, ability), spec);
    }
  }
  for (const [actorKey, kit] of Object.entries(ACTOR_ABILITY_CATALOG)) {
    const role = expectedRoleForActor(actorKey);
    assert.ok(role, `missing role for ${actorKey}`);
    for (const ability of ['Q', 'E', 'R']) {
      const statuses = kit[ability].effects.map((effect) => effect.status?.kind).filter(Boolean);
      const expected = statuses.includes('stun') ? 'stun' : statuses.includes('slow') ? 'freeze' : 'attack';
      assert.equal(skillImpactEffect(actorKey, role, ability), expected, `${actorKey} ${ability} impact mismatch`);
    }
  }
});

test('skill receive target cues stay data-driven by role and ability', () => {
  const roles = ['tank', 'fighter', 'marksman', 'mage', 'support'];
  const cues = new Set();
  for (const role of roles) {
    const q = skillReceiveFeedback(role, 'Q');
    const e = skillReceiveFeedback(role, 'E');
    const r = skillReceiveFeedback(role, 'R');
    assert.ok(['shockwave', 'rune', 'bloom'].includes(q));
    assert.ok(['shockwave', 'rune', 'bloom'].includes(e));
    assert.equal(r, 'ultimate');
    cues.add(q);
    cues.add(e);
  }
  assert.deepEqual(cues, new Set(['shockwave', 'rune', 'bloom']));
});

test('skill telegraphs remain bounded and preserve the selected target cell', () => {
  assert.deepEqual(Object.keys(SKILL_TELEGRAPH), ['Q', 'E', 'R']);
  assert.equal(skillTelegraphDuration('Q', 0), 0.18);
  assert.equal(skillTelegraphDuration('R', 9), 0.65);
  assert.deepEqual(skillTelegraphCells('Q', 12, [12, 13, 14, 15, 16]), [12, 13, 14, 15]);
  assert.deepEqual(skillTelegraphCells('R', 22, [21, 22, 23]), [22, 21, 23]);
});

test('role skill overlays map every Q E R to recovered unused-character Spine assets', () => {
  const manifest = JSON.parse(fs.readFileSync(
    path.join(projectRoot, 'assets', 'resources', 'skill-overlays', 'recovered-skill-overlays.json'),
    'utf8',
  ));
  const recovered = new Map(manifest.overlays.map((overlay) => [overlay.key, overlay]));
  for (const [key, spec] of Object.entries(SKILL_OVERLAY_ASSETS)) {
    const overlay = recovered.get(key);
    assert.ok(overlay, `missing recovered skill overlay ${key}`);
    assert.ok(overlay.animations.includes(spec.animation), `${key} default animation ${spec.animation} is absent`);
    for (const file of overlay.files) assert.ok(fs.existsSync(path.join(projectRoot, file)), `missing skill overlay file ${file}`);
  }
  for (const [role, mapping] of Object.entries(ROLE_SKILL_OVERLAYS)) {
    for (const ability of ['Q', 'E', 'R']) {
      const cues = skillOverlayCues(role, ability);
      assert.ok(cues.length > 0, `${role} ${ability} has no recovered overlay`);
      for (const cue of cues) {
        const overlay = recovered.get(cue.key);
        assert.ok(overlay, `${role} ${ability} references missing ${cue.key}`);
        assert.ok(overlay.animations.includes(cue.animation ?? SKILL_OVERLAY_ASSETS[cue.key].animation));
      }
    }
  }
  assert.equal(skillOverlayCues('marksman', 'R').length, 3);
  assert.equal(skillOverlayCues('support', 'R').length, 3);
  assert.equal(SKILL_OVERLAY_ASSETS['mage-ultimate-burst'].animation, 'Die2');
  assert.equal(SKILL_OVERLAY_ASSETS['mage-ultimate-ground'].animation, 'Die2');
  assert.equal(SKILL_OVERLAY_ASSETS['mage-ultimate-burst'].realtime, true);
  assert.equal(SKILL_OVERLAY_ASSETS['mage-ultimate-ground'].realtime, true);
  assert.equal(SKILL_OVERLAY_ASSETS['mage-ice-spike'].realtime, true);
  assert.equal(SKILL_OVERLAY_ASSETS['tank-ground'].realtime, true);
  assert.equal(SKILL_OVERLAY_ASSETS['tank-ground'].startTime, 0.90);
  assert.equal(SKILL_OVERLAY_ASSETS['marksman-burst'].startTime, 0.13);
  assert.equal(SKILL_OVERLAY_ASSETS['marksman-trail'].startTime, 0.50);
  for (const [key, spec] of Object.entries(SKILL_OVERLAY_ASSETS)) {
    if (spec.startTime > 0) assert.equal(spec.realtime, true, `${key} delayed timeline must use realtime Spine`);
  }
  for (const actorKey of ['zhuge-liang', 'cao-cao', 'zhou-yu']) {
    const cues = skillOverlayCues('mage', 'R', actorKey);
    assert.ok(cues.some((cue) => cue.key === 'mage-ultimate-burst'), `${actorKey} R must use Pang Tong burst`);
    assert.ok(cues.some((cue) => cue.key === 'mage-ultimate-ground'), `${actorKey} R must use Pang Tong ground`);
  }
});

test('all twelve actors select their own recovered Spine overlay kits', () => {
  const manifest = JSON.parse(fs.readFileSync(
    path.join(projectRoot, 'assets', 'resources', 'skill-overlays', 'recovered-skill-overlays.json'),
    'utf8',
  ));
  const recovered = new Map(manifest.overlays.map((overlay) => [overlay.key, overlay]));
  const signatures = new Set();
  assert.equal(Object.keys(ACTOR_SKILL_OVERLAYS).length, 12);
  for (const actorKey of ACTOR_ABILITY_KEYS) {
    const role = expectedRoleForActor(actorKey);
    const kit = ACTOR_SKILL_OVERLAYS[actorKey];
    assert.ok(kit, `missing overlay kit for ${actorKey}`);
    const signature = JSON.stringify(kit);
    assert.equal(signatures.has(signature), false, `${actorKey} duplicates another complete overlay kit`);
    signatures.add(signature);
    for (const ability of ['Q', 'E', 'R']) {
      const cues = skillOverlayCues(role, ability, actorKey);
      assert.equal(cues, kit[ability]);
      assert.ok(cues.length > 0 && cues.length <= 3, `${actorKey} ${ability} has an invalid overlay count`);
      for (const cue of cues) {
        const spec = SKILL_OVERLAY_ASSETS[cue.key];
        assert.ok(spec, `${actorKey} ${ability} references missing overlay ${cue.key}`);
        const overlay = recovered.get(cue.key);
        assert.ok(overlay.animations.includes(cue.animation ?? spec.animation));
      }
    }
  }
});

test('combat UI catalog references recovered APK textures', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(projectRoot, 'assets', 'resources', 'ui', 'recovered', 'recovered-ui.json'), 'utf8'));
  const recovered = new Map(manifest.textures.map((texture) => [texture.key, texture]));
  assert.equal(UI_TEXTURE_ASSETS.backdrop.sourcePath, recovered.get('battle-backdrop').sourcePath);
  assert.equal(UI_TEXTURE_ASSETS['versus-board'].sourcePath, recovered.get('battle-versus').sourcePath);
  for (const texture of recovered.values()) {
    assert.ok(fs.existsSync(path.join(projectRoot, texture.file)), `missing recovered UI texture ${texture.file}`);
  }
  const board = JSON.parse(fs.readFileSync(path.join(projectRoot, 'assets', 'resources', 'ui', 'battle-board-source.json'), 'utf8'));
  assert.equal(UI_TEXTURE_ASSETS['phone-board'].sourcePath, 'derived:BattleBackdrop+BattleVersus');
  assert.deepEqual([board.width, board.height], [630, 810]);
  assert.ok(fs.existsSync(path.join(projectRoot, board.file)), 'missing portrait board texture');
  for (const source of board.sources) assert.ok(fs.existsSync(path.join(projectRoot, source)), `missing board source ${source}`);
});

test('damage consumes shield before HP and reports a kill once', () => {
  const target = unit('target', 'red', 'tank', 32);
  target.shield = 10;
  const first = applyDamage(target, 15);
  assert.equal(first.absorbed, 10);
  assert.equal(first.hpDamage, 5);
  assert.equal(first.killed, false);
  const second = applyDamage(target, 999);
  assert.equal(second.killed, true);
  assert.equal(applyDamage(target, 1).killed, false);
});

test('capture requires an uncontested local advantage', () => {
  const match = createMatchState();
  const middleControl = CONTROL_CELLS[1];
  const blue = unit('blue', 'blue', 'tank', middleControl);
  const red = unit('red', 'red', 'tank', cellOf(5, 8));
  updateCapturePoints(match, [blue, red], 3.1);
  assert.equal(match.capturePoints.get(middleControl).owner, 'blue');
  assert.equal(match.capturePoints.get(middleControl).lockRemaining, 8);
  red.cell = middleControl;
  blue.cell = cellOf(5, 4);
  updateCapturePoints(match, [blue, red], 4);
  assert.equal(match.capturePoints.get(middleControl).owner, 'blue');
  assert.equal(match.controlTimeSeconds.blue, 4);
});

test('Q resolves enemy damage without touching allies', () => {
  const match = createMatchState();
  const caster = unit('caster', 'blue', 'marksman', cellOf(3, 3), true);
  const ally = unit('ally', 'blue', 'fighter', cellOf(3, 4));
  const enemy = unit('enemy', 'red', 'fighter', cellOf(3, 5));
  const result = resolveAbility('Q', caster, [caster, ally, enemy], enemy.cell);
  assert.equal(result.accepted, true);
  assert.deepEqual(result.damage.map((entry) => entry.target.id), ['enemy']);
  assert.equal(result.energyCost, 35);
});

test('ability messages sanitize malformed target adapters instead of leaking object strings', () => {
  const caster = unit('message-caster', 'blue', 'marksman', cellOf(3, 3), true);
  caster.energy = 60;
  const malformedTarget = resolveAbility('E', caster, [caster], new Set([32]));
  assert.equal(malformedTarget.accepted, true);
  assert.match(malformedTarget.message, /tại ô \d+\.$/);
  assert.equal(malformedTarget.message.includes('[object'), false);
});

test('ability boundaries use energy and ignore legacy cooldown fields', () => {
  const match = createMatchState();
  const caster = unit('caster', 'blue', 'marksman', 30, true);
  caster.energy = 34;
  assert.equal(resolveAbility('Q', caster, [caster], 32).accepted, false);
  caster.abilityCooldowns.E = 99;
  caster.energy = 60;
  assert.equal(resolveAbility('E', caster, [caster], 32).accepted, true);
  caster.energy = 99;
  assert.equal(resolveAbility('R', caster, [caster], 32).accepted, false);
});

test('role ability catalog resolves tank, fighter, mage and support mechanics', () => {
  const tank = unit('tank-caster', 'blue', 'tank', 31, true);
  const fighter = unit('fighter-caster', 'blue', 'fighter', 31, true);
  const mage = unit('mage-caster', 'blue', 'mage', 31, true);
  const support = unit('support-caster', 'blue', 'support', 31, true);
  const ally = unit('hurt-ally', 'blue', 'fighter', 32);
  const enemy = unit('role-enemy', 'red', 'marksman', 32);
  ally.hp = 10;
  [tank, fighter, mage, support].forEach((caster) => { caster.energy = 100; });

  const tankQ = resolveAbility('Q', tank, [tank, enemy], 32);
  assert.equal(tankQ.energyCost, 35);
  assert.equal(tankQ.statuses[0].kind, 'stun');
  assert.equal(tankQ.movement.maxSteps, 1);

  const fighterE = resolveAbility('E', fighter, [fighter], 32);
  assert.equal(fighterE.statuses[0].kind, 'frenzy');
  assert.equal(fighterE.energyCost, 60);

  const mageE = resolveAbility('E', mage, [mage, enemy], 32);
  assert.equal(mageE.statuses[0].kind, 'slow');
  assert.equal(mageE.energyCost, 60);

  const supportQ = resolveAbility('Q', support, [support, ally], 32);
  assert.equal(supportQ.healing[0].target.id, 'hurt-ally');
  const supportR = resolveAbility('R', support, [support, ally], 32);
  assert.equal(supportR.statuses.some((status) => status.kind === 'sanctuary'), true);
  assert.equal(supportR.energyCost, 100);
});

test('damage reduction and sanctuary prevention alter authoritative damage', () => {
  const target = unit('protected', 'blue', 'tank', 32);
  target.damageReduction = 0.5;
  assert.equal(applyDamage(target, 20).hpDamage, 10);
  target.hp = 5;
  target.damageReduction = 0;
  target.sanctuaryRemaining = 5;
  target.sanctuarySaveAvailable = true;
  const saved = applyDamage(target, 100);
  assert.equal(saved.killed, false);
  assert.equal(target.hp, 1);
  assert.equal(target.sanctuarySaveAvailable, false);
});

test('donate effects are bounded by team, range and caps', () => {
  const local = unit('local', 'blue', 'marksman', cellOf(3, 3), true);
  const ally = unit('ally', 'blue', 'tank', cellOf(3, 4));
  const enemy = unit('enemy', 'red', 'tank', cellOf(3, 5));
  local.hp = 1;
  ally.hp = 1;
  enemy.hp = 1;
  const result = resolveDonate([local, ally, enemy], local, 'heal', ally.cell);
  assert.deepEqual(result.affected.map((entry) => entry.id).sort(), ['ally', 'local']);
  assert.equal(enemy.hp, 1);
  assert.ok(local.hp <= local.maxHp);
});

test('bots prefer a nearby enemy and ignore local-player control', () => {
  const match = createMatchState();
  const local = unit('local', 'blue', 'marksman', cellOf(3, 3), true);
  const bot = unit('bot', 'blue', 'fighter', cellOf(3, 4));
  const viewer = unit('viewer', 'blue', 'mage', cellOf(3, 3));
  viewer.controller = 'viewer';
  const enemy = unit('enemy', 'red', 'fighter', cellOf(3, 5));
  const orders = planBotOrders([local, bot, viewer, enemy], match);
  assert.equal(orders.some((order) => order.unit.id === 'local'), false);
  assert.equal(orders.some((order) => order.unit.id === 'viewer'), false);
  assert.equal(orders.find((order) => order.unit.id === 'bot').destination, enemy.cell);
});

test('bot skill planner makes a melee hero use a useful close-range actor skill', () => {
  const fighter = createUnitState({ id: 'bot-guan-yu', displayName: 'Guan Yu', actorKey: 'guan-yu', team: 'blue', role: 'fighter', cell: cellOf(3, 3) });
  const enemy = unit('bot-melee-target', 'red', 'tank', cellOf(3, 4));
  fighter.botAbilityThinkCooldown = 0;
  const order = planBotAbility(fighter, [fighter, enemy]);
  assert.equal(order.ability, 'Q');
  assert.equal(order.cell, enemy.cell);
  assert.ok(order.score >= 38);
});

test('bot melee heroes never deal dash-skill damage from beyond their reachable distance', () => {
  const fighter = createUnitState({ id: 'bot-melee-range', displayName: 'Guan Yu', actorKey: 'guan-yu', team: 'blue', role: 'fighter', cell: cellOf(3, 2) });
  const farEnemy = unit('bot-far-melee-target', 'red', 'tank', cellOf(3, 7));
  fighter.botAbilityThinkCooldown = 0;
  const order = planBotAbility(fighter, [fighter, farEnemy]);
  assert.notEqual(order?.ability, 'Q');
});

test('bot mage spends ultimate on a clustered enemy group', () => {
  const mage = createUnitState({ id: 'bot-zhuge', displayName: 'Zhuge Liang', actorKey: 'zhuge-liang', team: 'blue', role: 'mage', cell: cellOf(3, 3) });
  const enemyA = unit('bot-cluster-a', 'red', 'fighter', cellOf(3, 6));
  const enemyB = unit('bot-cluster-b', 'red', 'fighter', cellOf(3, 7));
  mage.energy = 100;
  mage.botAbilityThinkCooldown = 0;
  const order = planBotAbility(mage, [mage, enemyA, enemyB]);
  assert.equal(order.ability, 'R');
  assert.ok([enemyA.cell, enemyB.cell].includes(order.cell));
  assert.ok(order.score >= 140);
});

test('bot support heals the lowest ally instead of wasting a defensive cast', () => {
  const support = createUnitState({ id: 'bot-hua-tuo', displayName: 'Hua Tuo', actorKey: 'hua-tuo', team: 'blue', role: 'support', cell: cellOf(3, 3) });
  const wounded = unit('bot-wounded-ally', 'blue', 'tank', cellOf(3, 4));
  const enemy = unit('bot-support-enemy', 'red', 'fighter', cellOf(3, 7));
  wounded.hp = 10;
  support.botAbilityThinkCooldown = 0;
  const order = planBotAbility(support, [support, wounded, enemy]);
  assert.equal(order.ability, 'Q');
  const resolution = resolveAbility(order.ability, support, [support, wounded, enemy], order.cell);
  assert.equal(resolution.healing[0].target, wounded);
});

test('bot skill planner respects energy, ownership and deterministic ties', () => {
  const mage = createUnitState({ id: 'bot-cao-cao', displayName: 'Cao Cao', actorKey: 'cao-cao', team: 'blue', role: 'mage', cell: cellOf(3, 3) });
  const enemy = unit('bot-rule-enemy', 'red', 'fighter', cellOf(3, 6));
  mage.botAbilityThinkCooldown = 0;
  mage.abilityCooldowns = { Q: 4, E: 4 };
  mage.energy = 34;
  assert.equal(planBotAbility(mage, [mage, enemy]), undefined);
  mage.energy = 35;
  const first = planBotAbility(mage, [mage, enemy]);
  const second = planBotAbility(mage, [mage, enemy]);
  assert.deepEqual(
    { ability: first.ability, cell: first.cell, score: first.score },
    { ability: second.ability, cell: second.cell, score: second.score },
  );
  mage.controller = 'viewer';
  mage.isOnline = true;
  assert.equal(isBotAbilityControlled(mage), false);
  mage.isOnline = false;
  assert.equal(isBotAbilityControlled(mage), true);
  mage.controller = 'summon';
  assert.equal(isBotAbilityControlled(mage), false);
});

test('disconnected viewers receive AI takeover, grace expiry and reconnect recovery', () => {
  const viewer = unit('offline-viewer', 'blue', 'fighter', 30);
  viewer.controller = 'viewer';
  const enemy = unit('offline-enemy', 'red', 'fighter', 32);
  const match = createMatchState();
  assert.deepEqual(parseHostConnectionCommand('host offline offline-viewer'), { kind: 'offline', playerId: 'offline-viewer' });
  assert.equal(markDisconnected(viewer), true);
  assert.equal(viewer.isOnline, false);
  assert.equal(planBotOrders([viewer, enemy], match).some((order) => order.unit === viewer), true);
  assert.deepEqual(tickDisconnectedPlayers([viewer], 14), []);
  assert.equal(markReconnected(viewer), true);
  assert.equal(viewer.disconnectRemaining, 0);
  markDisconnected(viewer);
  assert.deepEqual(tickDisconnectedPlayers([viewer], 15), [viewer]);
  assert.equal(activeStatusCodes(viewer)[0], 'OFF');
});

test('match phases advance deterministically and ignore negative time', () => {
  const match = createMatchState();
  assert.equal(match.phase, 'lobby');
  assert.equal(tickPreBattlePhase(match, 999), null);
  assert.equal(applyHostAction(match, 'open-recruitment').accepted, true);
  const before = match.phaseTimeRemaining;
  tickPreBattlePhase(match, -5);
  assert.equal(match.phaseTimeRemaining, before);
  assert.equal(tickPreBattlePhase(match, 50).to, 'deployment');
  assert.equal(tickPreBattlePhase(match, 20).to, 'battle');
  finishMatch(match);
  assert.equal(match.phase, 'result');
  assert.equal(match.ended, true);
});

test('command queue is bounded, deduplicated and drained in order', () => {
  const queue = new CommandQueue(2, 4);
  const first = { id: '1', playerId: 'p', raw: '32', source: 'local', receivedAtMs: 1 };
  const second = { id: '2', playerId: 'p', raw: 'Q32', source: 'local', receivedAtMs: 2 };
  assert.equal(queue.enqueue(first).accepted, true);
  assert.equal(queue.enqueue(first).accepted, false);
  assert.equal(queue.enqueue(second).accepted, true);
  assert.equal(queue.enqueue({ ...second, id: '3' }).reason, 'overflow');
  assert.deepEqual(queue.drain(2).map((entry) => entry.id), ['1', '2']);
});

test('recruitment assigns teams immutably and enforces balance', () => {
  const state = createRecruitmentState([
    { playerId: 'b1', displayName: 'B1', team: 'blue', role: 'tank' },
    { playerId: 'r1', displayName: 'R1', team: 'red', role: 'mage' },
  ], 5);
  const joined = assignPlayer(state, 'p2', 'P2', 'support', 'blue');
  assert.equal(joined.accepted, true);
  assert.equal(teamCount(state, 'blue'), 1);
  assert.equal(teamCount(joined.state, 'blue'), 2);
  const third = assignPlayer(joined.state, 'p3', 'P3', 'fighter', 'blue');
  assert.equal(third.accepted, true);
  const rejected = assignPlayer(third.state, 'p4', 'P4', 'fighter', 'blue');
  assert.equal(rejected.reason, 'team-imbalance');
});

test('full teams use a bounded deduplicated waitlist and promote into vacancies', () => {
  const full = createRecruitmentState([
    { playerId: 'blue-full', displayName: 'Blue', team: 'blue', role: 'tank' },
    { playerId: 'red-full', displayName: 'Red', team: 'red', role: 'tank' },
  ], 1, 2);
  const first = assignPlayer(full, 'wait-1', 'Wait 1', 'support', 'blue');
  assert.equal(first.reason, 'waitlisted');
  assert.equal(first.state.waitlist.length, 1);
  const deduped = assignPlayer(first.state, 'wait-1', 'Wait 1B', 'mage', 'blue');
  assert.equal(deduped.state.waitlist.length, 1);
  const second = assignPlayer(deduped.state, 'wait-2', 'Wait 2', 'fighter', 'red');
  const third = assignPlayer(second.state, 'wait-3', 'Wait 3', 'marksman', 'blue');
  assert.deepEqual(third.state.waitlist.map((entry) => entry.playerId), ['wait-2', 'wait-3']);
  const vacancy = removePlayer(third.state, 'blue-full');
  const promoted = promoteNextWaitlisted(vacancy, 'blue');
  assert.equal(promoted.player.playerId, 'wait-3');
  assert.equal(promoted.player.team, 'blue');
  assert.deepEqual(promoted.state.waitlist.map((entry) => entry.playerId), ['wait-2']);
});

test('a player is redirected when the preferred team alone is full', () => {
  const state = createRecruitmentState([
    { playerId: 'only-blue', displayName: 'Blue', team: 'blue', role: 'tank' },
  ], 1);
  const result = assignPlayer(state, 'redirected', 'Redirected', 'mage', 'blue');
  assert.equal(result.accepted, true);
  assert.equal(result.player.team, 'red');
});

test('deployment accepts only the two starting columns of each team', () => {
  assert.equal(isDeploymentCell('blue', cellOf(3, 1)), true);
  assert.equal(isDeploymentCell('blue', cellOf(3, 4)), false);
  assert.equal(isDeploymentCell('red', cellOf(3, 8)), true);
  assert.equal(isDeploymentCell('red', cellOf(3, 5)), false);
});

test('automatic deployment keeps chosen cells and spreads roles without overlap', () => {
  const chosen = unit('chosen', 'blue', 'marksman', cellOf(5, 1), true);
  chosen.deploymentChosen = true;
  const tank = unit('auto-tank', 'blue', 'tank', 1);
  const mage = unit('auto-mage', 'blue', 'mage', 2);
  const redSupport = unit('auto-support', 'red', 'support', cellOf(9, 9));
  const orders = planAutomaticDeployment([chosen, tank, mage, redSupport]);
  const cells = orders.map((order) => order.cell);
  assert.equal(cells.includes(chosen.cell), false);
  assert.equal(new Set(cells).size, cells.length);
  assert.equal(orders.every((order) => isDeploymentCell(order.unit.team, order.cell)), true);
  assert.equal(orders.find((order) => order.unit.id === 'auto-tank').cell, cellOf(5, 0));
});

test('overtime lasts 90 seconds and removes base damage reduction', () => {
  const normal = createMatchState();
  normal.phase = 'battle';
  const attacker = unit('attacker', 'blue', 'fighter', RED_BASE_CELL);
  updateBaseHealth(normal, [attacker], 1);
  const normalDamage = 100 - normal.baseHp.red;

  const overtime = createMatchState();
  beginOvertime(overtime);
  assert.equal(overtime.timeRemaining, 90);
  assert.equal(isCombatPhase(overtime), true);
  updateBaseHealth(overtime, [attacker], 1);
  const overtimeDamage = 100 - overtime.baseHp.red;
  assert.ok(overtimeDamage > normalDamage);
});

test('result tie-breakers follow base health, control time, base damage and kills', () => {
  const match = createMatchState();
  match.baseHp.blue = 80;
  match.baseHp.red = 70;
  assert.equal(determineWinner(match), 'blue');
  match.baseHp.red = 80;
  match.controlTimeSeconds.red = 1;
  assert.equal(determineWinner(match), 'red');
  match.controlTimeSeconds.blue = 1;
  match.baseDamageDealt.blue = 5;
  assert.equal(determineWinner(match), 'blue');
  match.baseDamageDealt.red = 5;
  match.kills.red = 2;
  assert.equal(determineWinner(match), 'red');
  match.kills.blue = 2;
  assert.equal(determineWinner(match), null);
});

test('match result model exposes winner team stats and deterministic MVP', () => {
  const match = createMatchState();
  match.baseHp.blue = 72.4;
  match.baseHp.red = 28.1;
  match.kills.blue = 7;
  match.kills.red = 4;
  match.controlTimeSeconds.blue = 33.8;
  match.capturePoints.get(CONTROL_CELLS[0]).owner = 'blue';
  const blue = unit('mvp-blue', 'blue', 'fighter', 24);
  blue.displayName = 'Người Chơi MVP Rất Dài';
  blue.contribution = 240.4;
  blue.level = 4;
  blue.deaths = 2;
  const red = unit('runner-up', 'red', 'mage', 31);
  red.contribution = 220;
  const model = buildMatchResultModel(match, [red, blue]);
  assert.equal(model.winner, 'blue');
  assert.equal(model.title, 'PHE XANH CHIẾN THẮNG');
  assert.deepEqual(model.blue, { team: 'blue', baseHp: 73, kills: 7, controlPoints: 1, controlSeconds: 33 });
  assert.equal(model.mvp.team, 'blue');
  assert.equal(model.mvp.contribution, 240);
  assert.ok(model.mvp.displayName.endsWith('…'));
});

test('phase command router separates recruitment, deployment and battle actions', () => {
  const match = createMatchState();
  applyHostAction(match, 'open-recruitment');
  const recruitment = createRecruitmentState([], 12);
  const recruit = routePhaseCommand(match, recruitment, 'blue', {
    id: 'r1', playerId: 'viewer', displayName: 'Viewer', raw: 'xanh tank', source: 'tiktok', receivedAtMs: 1,
  });
  assert.equal(recruit.kind, 'recruited');
  match.phase = 'deployment';
  assert.equal(routePhaseCommand(match, recruit.recruitment, 'blue', {
    id: 'd1', playerId: 'viewer', raw: String(cellOf(3, 1)), source: 'local', receivedAtMs: 2,
  }).kind, 'deployed');
  assert.equal(routePhaseCommand(match, recruit.recruitment, 'blue', {
    id: 'd2', playerId: 'viewer', raw: String(cellOf(3, 5)), source: 'local', receivedAtMs: 3,
  }).kind, 'rejected');
  match.phase = 'battle';
  assert.equal(routePhaseCommand(match, recruit.recruitment, 'blue', {
    id: 'b1', playerId: 'viewer', raw: 'Q32', source: 'local', receivedAtMs: 4,
  }).kind, 'battle-command');
  const lateJoin = routePhaseCommand(match, recruit.recruitment, 'blue', {
    id: 'b2', playerId: 'late-viewer', displayName: 'Late Viewer', raw: 'đỏ pháp sư', source: 'tiktok', receivedAtMs: 5,
  });
  assert.equal(lateJoin.kind, 'recruited');
  assert.equal(lateJoin.player.team, 'red');
  assert.equal(lateJoin.player.role, 'mage');
  const autoJoin = routePhaseCommand(match, recruitment, 'blue', {
    id: 'b3', playerId: 'auto-viewer', displayName: 'Auto Viewer', raw: '42', source: 'tiktok', receivedAtMs: 6,
  });
  assert.equal(autoJoin.kind, 'recruited');
  assert.equal(autoJoin.player.role, 'marksman');
  assert.equal(autoJoin.followUpRaw, '42');
});

test('one-tap host start commits a lobby directly to combat', () => {
  const match = createMatchState();
  assert.equal(parseHostCommand('host bat dau nhanh'), 'start-match');
  const result = applyHostAction(match, 'start-match');
  assert.equal(result.accepted, true);
  assert.equal(result.from, 'lobby');
  assert.equal(result.to, 'battle');
  assert.equal(match.timeRemaining, 480);
  assert.equal(match.phaseTimeRemaining, 0);
});

test('host controls enforce lobby flow, pause and privileged text commands', () => {
  const match = createMatchState();
  assert.equal(parseHostCommand('host mở tuyển'), 'open-recruitment');
  assert.equal(parseHostCommand('host hiep phu'), 'start-overtime');
  assert.equal(parseHostCommand('host trận mới'), 'new-match');
  assert.equal(applyHostAction(match, 'start-battle').accepted, false);
  assert.equal(applyHostAction(match, 'open-recruitment').to, 'recruitment');
  assert.equal(applyHostAction(match, 'start-deployment').to, 'deployment');
  assert.equal(applyHostAction(match, 'start-battle').to, 'battle');
  assert.equal(applyHostAction(match, 'toggle-pause').accepted, true);
  assert.equal(match.paused, true);
  assert.equal(applyHostAction(match, 'toggle-pause').accepted, true);
  assert.equal(match.paused, false);
  assert.equal(applyHostAction(match, 'start-overtime').to, 'overtime');
  assert.equal(applyHostAction(match, 'finish').to, 'result');
  match.baseHp.blue = 1;
  assert.equal(applyHostAction(match, 'new-match').to, 'lobby');
  assert.equal(match.baseHp.blue, 100);
});

test('live gateway payloads are validated, bounded and normalized', () => {
  const events = normalizeLiveEnvelope({ events: [
    { type: 'comment', id: 'evt-1', user: { id: 'viewer-1', name: 'Viewer' }, text: 'Q32' },
    { type: 'gift', eventId: 'evt-2', playerId: 'viewer-2', giftId: 'rose', repeatCount: 5000 },
    { type: 'comment', id: 'missing-player', text: '32' },
  ] }, 1234);
  assert.equal(events.length, 2);
  assert.deepEqual(events[0], {
    kind: 'comment', eventId: 'evt-1', playerId: 'viewer-1', displayName: 'Viewer', timestampMs: 1234, text: 'Q32',
  });
  assert.equal(events[1].repeatCount, 999);
  assert.equal(normalizeLiveEvent({ type: 'comment', id: 'x', user: { id: 'p' }, text: 'x'.repeat(97) }, 1), null);
});

test('live comments and mapped gifts enter the shared deduplicated queue', () => {
  const queue = new CommandQueue(4, 8);
  const comment = liveEventToCommand({
    kind: 'comment', eventId: 'c1', playerId: 'p1', displayName: 'P1', timestampMs: 10, text: '32',
  });
  const gift = liveEventToCommand({
    kind: 'gift', eventId: 'g1', playerId: 'p2', timestampMs: 11, giftId: 'rose', giftName: 'Rose', repeatCount: 1,
  });
  const dragonGift = liveEventToCommand({
    kind: 'gift', eventId: 'g2', playerId: 'p3', timestampMs: 12, giftId: 'dragon', giftName: 'Gọi rồng', repeatCount: 1,
  });
  assert.equal(comment.raw, '32');
  assert.equal(gift.raw, 'heal');
  assert.equal(dragonGift.raw, 'boss giua');
  assert.equal(queue.enqueue(comment).accepted, true);
  assert.equal(queue.enqueue(comment).reason, 'duplicate');
  assert.equal(queue.enqueue(gift).accepted, true);
  assert.equal(queue.enqueue(dragonGift).accepted, true);
  assert.deepEqual(queue.drain(4).map((entry) => entry.source), ['tiktok', 'tiktok', 'tiktok']);
});

test('command admission drops stale or rapid moves and coalesces queued destinations', () => {
  const admission = new CommandAdmission(4000, 1000, 8);
  const queue = new CommandQueue(4, 8);
  const make = (id, raw, receivedAtMs) => ({ id, playerId: 'viewer', raw, source: 'tiktok', receivedAtMs });
  assert.equal(admission.admit(make('stale', '32', 0), 5000).reason, 'stale');
  const first = admission.admit(make('m1', '32', 5000), 5000);
  assert.equal(first.accepted, true);
  assert.equal(queue.enqueue(first.command).accepted, true);
  assert.equal(admission.admit(make('m2', '33', 5500), 5500).reason, 'move-rate-limit');
  const skill = admission.admit(make('q1', 'Q32', 5500), 5500);
  assert.equal(skill.accepted, true);
  assert.equal(queue.enqueue(skill.command).accepted, true);
  const latest = admission.admit(make('m3', '34', 6100), 6100);
  assert.equal(queue.enqueue(latest.command).accepted, true);
  assert.equal(queue.size, 2);
  assert.deepEqual(queue.drain(2).map((entry) => entry.raw), ['34', 'Q32']);
});

test('respawn protection blocks damage and dead players can change role once', () => {
  const player = unit('player-role', 'blue', 'fighter', 30, true);
  player.spawnProtectionRemaining = 2;
  const before = player.hp;
  assert.equal(applyDamage(player, 50).hpDamage, 0);
  assert.equal(player.hp, before);
  player.spawnProtectionRemaining = 0;
  player.hp = 0;
  player.respawnRemaining = 5;
  assert.equal(changeRoleWhileDead(player, 'support').accepted, true);
  assert.equal(player.role, 'support');
  assert.equal(player.actorKey, 'hua-tuo');
  assert.equal(player.energy, 0);
  assert.equal(changeRoleWhileDead(player, 'tank').reason, 'used');
});

test('role recruitment keeps actor identity aligned with the requested role', () => {
  assert.equal(actorKeyForTeamRole('blue', 'tank'), 'zhang-fei');
  assert.equal(actorKeyForTeamRole('blue', 'marksman'), 'liu-bei');
  assert.equal(actorKeyForTeamRole('red', 'support'), 'diao-chan');
  assert.equal(actorKeyForTeamRole('red', 'mage', 1), 'zhou-yu');
});

test('summoned reinforcements cannot capture points or damage bases', () => {
  const match = createMatchState();
  match.phase = 'battle';
  const summon = unit('summon', 'blue', 'tank', CONTROL_CELLS[1]);
  summon.controller = 'summon';
  updateCapturePoints(match, [summon], 5);
  assert.equal(match.capturePoints.get(CONTROL_CELLS[1]).owner, null);
  summon.cell = RED_BASE_CELL;
  updateBaseHealth(match, [summon], 1);
  assert.equal(match.baseHp.red, 100);
});

test('threat targeting prioritizes tanks and locks the selected target', () => {
  const attacker = unit('attacker-threat', 'blue', 'marksman', 32);
  const tank = unit('tank-threat', 'red', 'tank', 35);
  const marksman = unit('marksman-threat', 'red', 'marksman', 33);
  assert.ok(threatScore(attacker, tank, 4) > threatScore(attacker, marksman, 4));
  const selected = selectCombatTarget([attacker, tank, marksman], attacker, 4);
  assert.equal(selected.id, 'tank-threat');
  assert.equal(attacker.targetId, 'tank-threat');
  assert.equal(attacker.targetLockRemaining, 2);
  tank.hp = 0;
  assert.equal(selectCombatTarget([attacker, tank, marksman], attacker, 4).id, 'marksman-threat');
});

test('combat chase stays within five cells then returns to the prior order', () => {
  const chaser = unit('chaser', 'blue', 'fighter', cellOf(3, 3));
  const target = unit('chase-target', 'red', 'fighter', cellOf(3, 5));
  chaser.destination = cellOf(1, 1);
  beginCombatLeash(chaser);
  assert.deepEqual(decideChase(chaser, target), { kind: 'chase', destination: target.cell });
  target.cell = cellOf(9, 9);
  assert.deepEqual(decideChase(chaser, target), { kind: 'return', destination: cellOf(1, 1) });
  clearCombatLeash(chaser);
  assert.equal(chaser.combatOriginCell, undefined);
  assert.deepEqual(decideChase(chaser, target), { kind: 'none' });
});

test('role passives reward tank protection, fighter focus, marksman spacing and support movement', () => {
  const tank = unit('passive-tank', 'blue', 'tank', 31);
  const backline = unit('passive-backline', 'blue', 'marksman', 32);
  const enemy = unit('passive-enemy', 'red', 'fighter', 35);
  updateRolePassiveState(tank, [tank, backline, enemy], 0.1);
  assert.equal(tank.passiveDamageReduction, 0.10);

  const fighter = unit('passive-fighter', 'blue', 'fighter', 31);
  recordBasicAttack(fighter, enemy);
  recordBasicAttack(fighter, enemy);
  assert.equal(fighter.fighterComboStacks, 2);
  assert.equal(basicAttackSpeedMultiplier(fighter), 1.16);

  assert.equal(basicAttackDamageMultiplier(backline, [backline, enemy]), 1.15);
  enemy.cell = 33;
  assert.equal(basicAttackDamageMultiplier(backline, [backline, enemy]), 1);

  const support = unit('passive-support', 'blue', 'support', cellOf(3, 0));
  backline.hp = 1;
  assert.equal(movementSpeedMultiplier(support, [support, backline]), 1.15);
});

test('contribution levels cap at five and apply four-percent stat growth', () => {
  const player = unit('progress', 'blue', 'fighter', 30, true);
  player.isLocalPlayer = false;
  player.maxHp = 120;
  player.hp = 120;
  player.attackDamage = 14;
  const first = addContribution(player, 100);
  assert.equal(first.level, 2);
  assert.equal(player.maxHp, 120 * 1.04);
  assert.equal(player.attackDamage, 14 * 1.04);
  addContribution(player, 1000);
  assert.equal(player.level, 5);
  assert.equal(player.maxHp, 120 * (1.04 ** 4));
});

test('donate budgets enforce rolling caps, spam decay and summon cooldowns', () => {
  const budget = new DonateBudgetTracker();
  const donor = unit('donor', 'blue', 'support', 30, true);
  donor.hp = 1;
  const first = resolveDonate([donor], donor, 'heal', 30, { budget, nowMs: 0 });
  assert.equal(first.totalApplied, donor.maxHp * 0.1);
  const second = resolveDonate([donor], donor, 'heal', 30, { budget, nowMs: 1000 });
  assert.equal(second.accepted, false);
  const third = resolveDonate([donor], donor, 'heal', 30, { budget, nowMs: 11000 });
  assert.ok(third.totalApplied > 0 && third.totalApplied < first.totalApplied);
  const summon = resolveDonate([donor], donor, 'summon', 32, { budget, nowMs: 20000 });
  assert.equal(summon.accepted, true);
  assert.equal(resolveDonate([donor], donor, 'summon', 32, { budget, nowMs: 21000 }).accepted, false);
  assert.equal(resolveDonate([donor], donor, 'summon', 32, { budget, nowMs: 81000 }).accepted, true);
});

test('donate structures apply bounded flag auras and station healing', () => {
  const ally = unit('structure-ally', 'blue', 'fighter', CONTROL_CELLS[1]);
  ally.hp = 50;
  assert.equal(canPlaceStructure(BLUE_BASE_CELL), false);
  assert.equal(canPlaceStructure(CONTROL_CELLS[1]), true);
  let structures = placeStructure([], 'flag-1', 'flag', 'blue', CONTROL_CELLS[1]);
  structures = placeStructure(structures, 'station-1', 'station', 'blue', CONTROL_CELLS[1]);
  const tick = updateStructures(structures, [ally], 1);
  assert.equal(tick.structures.length, 2);
  assert.equal(ally.auraDamageBuff, 0.06);
  assert.equal(ally.auraDamageReduction, 0.06);
  assert.ok(ally.hp > 50);
  const replacement = placeStructure(tick.structures, 'flag-2', 'flag', 'blue', CONTROL_CELLS[2]);
  assert.equal(replacement.filter((entry) => entry.type === 'flag' && entry.team === 'blue').length, 1);
  const donateFlag = resolveDonate([ally], ally, 'flag', CONTROL_CELLS[1]);
  assert.equal(donateFlag.structureType, 'flag');
  ally.stunRemaining = 2;
  ally.slowRemaining = 2;
  resolveDonate([ally], ally, 'cleanse', CONTROL_CELLS[1]);
  assert.equal(ally.stunRemaining, 1);
  assert.equal(ally.slowRemaining, 0);
});

test('enemy units can target and destroy donate structures', () => {
  const attacker = unit('structure-attacker', 'red', 'fighter', 31);
  const friendly = unit('structure-friendly', 'blue', 'support', 32);
  const structures = placeStructure([], 'flag-target', 'flag', 'blue', 32);
  assert.equal(findAttackableStructure(structures, friendly), undefined);
  assert.equal(findAttackableStructure(structures, attacker).id, 'flag-target');
  const first = damageStructure(structures, 'flag-target', 14);
  assert.equal(first.structures[0].hp, 31);
  assert.equal(first.destroyed, undefined);
  const final = damageStructure(first.structures, 'flag-target', 99);
  assert.equal(final.structures.length, 0);
  assert.equal(final.destroyed.id, 'flag-target');
});

test('medium donate structures use bounded team cooldowns', () => {
  const budget = new DonateBudgetTracker();
  const donor = unit('structure-donor', 'blue', 'support', 32);
  assert.equal(resolveDonate([donor], donor, 'flag', 32, { budget, nowMs: 1000 }).accepted, true);
  budget.recordStructure('blue', 'flag', 1000);
  const blocked = resolveDonate([donor], donor, 'flag', 32, { budget, nowMs: 2000 });
  assert.equal(blocked.accepted, false);
  assert.match(blocked.message, /24/);
  assert.equal(resolveDonate([donor], donor, 'flag', 32, { budget, nowMs: 26000 }).accepted, true);
  assert.equal(resolveDonate([donor], donor, 'station', 32, { budget, nowMs: 2000 }).accepted, true);
});

test('lane summons select distinct data-driven reinforcement behaviors', () => {
  assert.equal(reinforcementForLaneCell(CONTROL_CELLS[0]), 'war-wolf');
  assert.equal(reinforcementForLaneCell(CONTROL_CELLS[1]), 'stone-guardian');
  assert.equal(reinforcementForLaneCell(CONTROL_CELLS[2]), 'healing-spirit');
  assert.equal(REINFORCEMENTS['war-wolf'].durationSeconds, 15);
  assert.equal(REINFORCEMENTS['war-wolf'].actorByTeam.blue, 'ghostfire-qilin');
  assert.equal(REINFORCEMENTS['stone-guardian'].actorByTeam.red, 'ao-shun');
  assert.equal(REINFORCEMENTS['healing-spirit'].actorByTeam.blue, 'ao-qin');
  for (const type of ['war-wolf', 'stone-guardian', 'healing-spirit']) {
    assert.equal(REINFORCEMENTS[type].deployAtTarget, true);
    assert.equal(REINFORCEMENTS[type].spawnAnimation, 'Spawn');
    assert.ok(reinforcementScaleMultiplier(type) > 1);
  }
  assert.ok(REINFORCEMENT_SCALE_MULTIPLIERS['giant-beast'] > REINFORCEMENT_SCALE_MULTIPLIERS['stone-guardian']);
  assert.ok(REINFORCEMENT_SCALE_MULTIPLIERS['giant-beast'] <= 1.6);
  assert.ok(REINFORCEMENT_EDGE_INSETS['giant-beast'] > REINFORCEMENT_EDGE_INSETS['stone-guardian']);
  assert.ok(REINFORCEMENT_EDGE_BAND_CELLS['giant-beast'] > 1.5);
  const donor = unit('summon-donor', 'blue', 'support', 30, true);
  assert.equal(resolveDonate([donor], donor, 'summon', CONTROL_CELLS[0]).reinforcementType, 'war-wolf');
  assert.equal(resolveDonate([donor], donor, 'summon', CONTROL_CELLS[2]).reinforcementType, 'healing-spirit');

  const match = createMatchState();
  const wolf = unit('wolf', 'blue', 'fighter', 31);
  wolf.controller = 'summon';
  wolf.reinforcementType = 'war-wolf';
  const nearTank = unit('near-tank', 'red', 'tank', 32);
  const mage = unit('far-mage', 'red', 'mage', 35);
  const order = planBotOrders([wolf, nearTank, mage], match).find((entry) => entry.unit.id === 'wolf');
  assert.equal(order.destination, 35);
});

test('team supply opens a five-second one-vote-per-player team activation', () => {
  const supply = createSupplyState();
  const ally = unit('supply-ally', 'blue', 'fighter', 32);
  assert.equal(addSupply(supply, 'blue', 60), false);
  assert.equal(addSupply(supply, 'blue', 40), true);
  assert.equal(supply.blue.voteRemaining, 5);
  assert.equal(castSupplyVote(supply, 'blue', 'p1', 'heal'), true);
  assert.equal(castSupplyVote(supply, 'blue', 'p1', 'speed'), true);
  assert.equal(castSupplyVote(supply, 'blue', 'p2', 'speed'), true);
  const activations = tickSupply(supply, [ally], 5);
  assert.equal(activations[0].choice, 'speed');
  assert.equal(ally.supplySpeedRemaining, 6);
  assert.equal(supply.blue.meter, 0);
  assert.equal(castSupplyVote(supply, 'blue', 'late', 'heal'), false);
});

test('support soul accepts only characterless viewers and enforces the ten-second account cooldown', () => {
  const soul = createSoulState();
  const hero = unit('hero-owner', 'blue', 'support', 30);
  assert.equal(contributeSoul(soul, [hero], 'hero-owner', 'blue', 1_000).reason, 'has-character');
  assert.equal(contributeSoul(soul, [hero], 'spectator', 'blue', 1_000).accepted, true);
  const tooSoon = contributeSoul(soul, [hero], 'spectator', 'blue', 10_999);
  assert.equal(tooSoon.accepted, false);
  assert.equal(tooSoon.reason, 'cooldown');
  assert.equal(contributeSoul(soul, [hero], 'spectator', 'blue', 11_000).accepted, true);
  assert.equal(soul.blue.meter, 2);
});

test('support soul remembers explicit teams and uses a deterministic balance fallback', () => {
  const soul = createSoulState();
  const blue = unit('blue-hero', 'blue', 'fighter', 30);
  const red = unit('red-hero', 'red', 'fighter', 34);
  assert.equal(selectSoulTeam(soul, [blue, red], 'explicit', 'red'), 'red');
  contributeSoul(soul, [blue, red], 'explicit', 'red', 0);
  assert.equal(selectSoulTeam(soul, [blue, red], 'explicit'), 'red');
  soul.red.meter = 5;
  assert.equal(selectSoulTeam(soul, [blue, red], 'new-viewer'), 'blue');
});

test('support soul activation resets at 100 and buffs living non-summon heroes only', () => {
  const soul = createSoulState();
  const ally = unit('ally-soul', 'blue', 'fighter', 30);
  const dead = unit('dead-soul', 'blue', 'mage', 31);
  dead.hp = 0;
  const summon = unit('summon-soul', 'blue', 'fighter', 32);
  summon.controller = 'summon';
  let activation = null;
  for (let index = 0; index < 100; index += 1) {
    activation = contributeSoul(soul, [ally, dead, summon], `soul-${index}`, 'blue', 1_000).activation;
  }
  assert.equal(activation.team, 'blue');
  assert.deepEqual(activation.affected.map((entry) => entry.id), ['ally-soul']);
  assert.equal(soul.blue.meter, 0);
  assert.equal(ally.shield, ally.maxHp * 0.05);
  assert.equal(ally.soulSpeedRemaining, 5);
  assert.equal(dead.shield, 0);
  assert.equal(summon.shield, 0);
});

test('support soul player tracking stays bounded during comment bursts', () => {
  const soul = createSoulState();
  for (let index = 0; index < 600; index += 1) contributeSoul(soul, [], `viewer-${index}`, 'blue', index * 10_000);
  assert.equal(soul.lastContributionAtMs.size, 512);
  assert.equal(soul.teamByPlayer.size, 512);
  assert.equal(soul.lastContributionAtMs.has('viewer-0'), false);
});

test('neutral host commands are normalized, validated and restricted to combat', () => {
  assert.deepEqual(parseNeutralHostCommand('host sự kiện boss'), { kind: 'boss' });
  assert.deepEqual(parseNeutralHostCommand('host boss'), { kind: 'boss' });
  assert.deepEqual(parseNeutralHostCommand('host boss qilin'), { kind: 'boss', actorKey: 'ghostfire-qilin' });
  assert.deepEqual(parseNeutralHostCommand('host su kien boss ao-shun'), { kind: 'boss', actorKey: 'ao-shun' });
  assert.equal(parseNeutralHostCommand('host boss unknown-monster'), null);
  assert.deepEqual(parseNeutralHostCommand('host su kien mua'), { kind: 'healing-rain' });
  assert.deepEqual(parseNeutralHostCommand('host su kien nguy hiem hang 5'), { kind: 'hazard', axis: 'row', index: 4 });
  assert.deepEqual(parseNeutralHostCommand('host su kien cong 23 89'), { kind: 'portal', cells: [23, 89] });
  assert.deepEqual(parseNeutralHostCommand('host cong 23 89'), { kind: 'portal', cells: [23, 89] });
  const match = createMatchState();
  assert.equal(applyNeutralHostCommand(match, { kind: 'boss' }).accepted, false);
  match.phase = 'battle';
  assert.equal(applyNeutralHostCommand(match, { kind: 'boss' }).accepted, true);
  assert.equal(match.neutral.boss.actorKey, 'neutral-boss');
  assert.equal(applyNeutralHostCommand(match, { kind: 'healing-rain' }).accepted, false);
});

test('neutral boss variants keep the selected recovered actor in authoritative state', () => {
  const state = createNeutralEventState();
  assert.equal(startNeutralEvent(state, { kind: 'boss', actorKey: 'ghostfire-qilin' }).accepted, true);
  assert.equal(state.boss.actorKey, 'ghostfire-qilin');
  assert.equal(startNeutralEvent(state, { kind: 'boss', actorKey: 'ao-qin' }).accepted, false);
});

test('neutral boss prioritizes frontliners and rewards the defeating team', () => {
  const state = createNeutralEventState();
  startNeutralEvent(state, { kind: 'boss' });
  const mage = unit('boss-mage', 'red', 'mage', cellOf(5, 4));
  const tank = unit('boss-tank', 'red', 'tank', cellOf(5, 6));
  mage.attackDamage = 0;
  tank.attackDamage = 0;
  const attackTick = tickNeutralEvent(state, [mage, tank], 1.5);
  assert.equal(attackTick.bossAttack.target.id, 'boss-tank');
  const finisher = unit('boss-finisher', 'blue', 'fighter', CONTROL_CELLS[1]);
  finisher.attackDamage = 2_000;
  const defeatTick = tickNeutralEvent(state, [finisher, mage, tank], 1);
  assert.equal(defeatTick.bossDefeated.team, 'blue');
  assert.equal(finisher.shield, finisher.maxHp * 0.05);
  assert.equal(captureSpeedMultiplier(state, 'blue'), 1.25);
  assert.equal(state.captureSpeedRemaining.blue, 20);

  const match = createMatchState();
  match.neutral.captureSpeedRemaining.blue = 20;
  const capturer = unit('fast-capture', 'blue', 'fighter', CONTROL_CELLS[1]);
  updateCapturePoints(match, [capturer], 2.4);
  assert.equal(match.capturePoints.get(CONTROL_CELLS[1]).owner, 'blue');
});

test('healing rain pulses only around the three neutral objectives', () => {
  const state = createNeutralEventState();
  startNeutralEvent(state, { kind: 'healing-rain' });
  const near = unit('rain-near', 'blue', 'fighter', CONTROL_CELLS[0]);
  const far = unit('rain-far', 'red', 'fighter', cellOf(0, 9));
  near.hp = near.maxHp / 2;
  far.hp = far.maxHp / 2;
  const tick = tickNeutralEvent(state, [near, far], 1);
  assert.deepEqual(tick.healed.map((entry) => entry.id), ['rain-near']);
  assert.ok(Math.abs(near.hp - near.maxHp * 0.515) < 1e-9);
  assert.equal(far.hp, far.maxHp / 2);
});

test('hazard warns for five seconds before applying bounded lane damage', () => {
  const state = createNeutralEventState();
  assert.equal(startNeutralEvent(state, { kind: 'hazard', axis: 'row', index: 4 }).accepted, true);
  const exposed = unit('hazard-unit', 'blue', 'tank', cellOf(4, 3));
  assert.equal(tickNeutralEvent(state, [exposed], 4.9).hazardDamage.length, 0);
  const active = tickNeutralEvent(state, [exposed], 0.2);
  assert.equal(active.hazardDamage.length, 1);
  assert.ok(active.hazardDamage[0].amount > 0);
  assert.ok(active.hazardDamage[0].amount < exposed.maxHp * 0.01);
});

test('portals connect neutral cells with occupancy and per-unit cooldown safety', () => {
  const state = createNeutralEventState();
  assert.equal(startNeutralEvent(state, { kind: 'portal', cells: [CONTROL_CELLS[0], CONTROL_CELLS[2]] }).accepted, true);
  const traveler = unit('portal-unit', 'blue', 'fighter', CONTROL_CELLS[0]);
  assert.equal(tryTraversePortal(state, traveler, new Set()), CONTROL_CELLS[2]);
  assert.equal(tryTraversePortal(state, traveler, new Set()), null);
  tickNeutralEvent(state, [traveler], 2);
  assert.equal(tryTraversePortal(state, traveler, new Set([CONTROL_CELLS[2]])), null);
  assert.equal(startNeutralEvent(createNeutralEventState(), { kind: 'portal', cells: [1, CONTROL_CELLS[2]] }).accepted, false);
});

test('giant beast requests warn for five seconds and enforce one-per-team cooldowns', () => {
  const state = createGiantBeastState();
  assert.equal(requestGiantBeast(state, [], 'blue', CONTROL_CELLS[1]).accepted, true);
  assert.equal(requestGiantBeast(state, [], 'blue', CONTROL_CELLS[0]).accepted, false);
  assert.equal(tickGiantBeasts(state, 4.9).length, 0);
  assert.deepEqual(tickGiantBeasts(state, 0.1), [{ team: 'blue', laneCell: CONTROL_CELLS[1] }]);
  assert.equal(requestGiantBeast(state, [], 'blue', CONTROL_CELLS[2]).accepted, false);
  tickGiantBeasts(state, 115);
  assert.equal(requestGiantBeast(state, [], 'blue', CONTROL_CELLS[2]).accepted, true);
  assert.equal(requestGiantBeast(createGiantBeastState(), [], 'red', cellOf(1, 5)).accepted, false);

  const simultaneous = createGiantBeastState();
  assert.equal(requestGiantBeast(simultaneous, [], 'blue', CONTROL_CELLS[0]).accepted, true);
  assert.equal(requestGiantBeast(simultaneous, [], 'red', CONTROL_CELLS[2]).accepted, true);
  assert.deepEqual(tickGiantBeasts(simultaneous, 5), [
    { team: 'blue', laneCell: CONTROL_CELLS[0] },
    { team: 'red', laneCell: CONTROL_CELLS[2] },
  ]);
});

test('giant beast stomp pushes, roar shields once and control duration is halved', () => {
  const giant = unit('giant-test', 'blue', 'tank', 31);
  giant.controller = 'summon';
  giant.reinforcementType = 'giant-beast';
  giant.maxHp = 270;
  giant.hp = 120;
  const enemy = unit('stomp-target', 'red', 'fighter', 32);
  const hits = resolveGiantStomp(giant, [giant, enemy], new Set([31, 32]));
  assert.equal(hits.length, 1);
  assert.equal(hits[0].amount, enemy.maxHp * GIANT_BEAST_STOMP_DAMAGE_RATIO);
  assert.notEqual(hits[0].pushedCell, null);
  const allies = [0, 1, 2, 3].map((index) => unit(`roar-${index}`, 'blue', 'fighter', 30 + index));
  const firstRoar = resolveGiantRoar(giant, [giant, ...allies]);
  assert.equal(firstRoar.length, GIANT_BEAST_ROAR_MAX_TARGETS);
  assert.equal(resolveGiantRoar(giant, [giant, ...allies]).length, 0);
  assert.equal(giantControlDuration(giant, 4), 2);
  assert.equal(giantControlDuration(enemy, 4), 4);
});

test('team dragon call swings energy, shields, damage and lane control for one side', () => {
  assert.equal(REINFORCEMENTS['giant-beast'].actorByTeam.red, 'neutral-boss');
  assert.equal(REINFORCEMENTS['giant-beast'].actorByTeam.blue, 'giant-beast');
  assert.equal(REINFORCEMENTS['giant-beast'].deployAtTarget, true);
  assert.equal(actorAnimation('neutral-boss', REINFORCEMENTS['giant-beast'].spawnAnimation), 'Birth');
  assert.equal(actorAnimation('giant-beast', REINFORCEMENTS['giant-beast'].spawnAnimation), 'Birth');
  const ally = unit('dragon-ally', 'blue', 'fighter', 12);
  const enemy = unit('dragon-enemy', 'red', 'mage', CONTROL_CELLS[1]);
  const impact = applyGiantBeastCallImpact([ally, enemy], 'blue', CONTROL_CELLS[1]);
  assert.deepEqual(impact.affected.map((candidate) => candidate.id), ['dragon-ally']);
  assert.deepEqual(impact.disrupted.map((candidate) => candidate.id), ['dragon-enemy']);
  assert.ok(ally.energy > 0);
  assert.ok(ally.shield > 0);
  assert.ok(ally.buffDamage > 0);
  assert.ok(ally.supplySpeedRemaining > 0);
  assert.ok(enemy.stunRemaining > 0);
  assert.ok(enemy.slowRemaining > 0);
});

test('simultaneous dragon calls bound attached feedback while prioritizing the local hero', () => {
  const allies = [0, 1, 2, 3, 4].map((index) => unit(`dragon-fx-ally-${index}`, 'blue', 'fighter', 20 + index));
  allies[4].isLocalPlayer = true;
  allies[4].hp = allies[4].maxHp;
  allies[0].hp = 1;
  const enemies = [0, 1, 2].map((index) => unit(`dragon-fx-enemy-${index}`, 'red', 'mage', 70 + index));
  const selected = selectGiantCallFeedbackTargets(allies, enemies);
  assert.equal(selected.allies.length, GIANT_CALL_FEEDBACK_LIMITS.allies);
  assert.equal(selected.enemies.length, GIANT_CALL_FEEDBACK_LIMITS.enemies);
  assert.equal(selected.allies[0].isLocalPlayer, true);
  assert.ok(selected.allies.includes(allies[0]), 'weakest ally should retain readable shield feedback');
});

test('defeating a giant rewards living heroes without buffing summons', () => {
  const hero = unit('reward-hero', 'red', 'mage', 34);
  hero.energy = 20;
  const summon = unit('reward-summon', 'red', 'fighter', 35);
  summon.controller = 'summon';
  summon.energy = 0;
  const affected = applyGiantKillReward([hero, summon], 'red');
  assert.deepEqual(affected.map((entry) => entry.id), ['reward-hero']);
  assert.equal(hero.energy, 20 + GIANT_BEAST_KILL_ENERGY);
  assert.equal(hero.contribution, GIANT_BEAST_KILL_CONTRIBUTION);
  assert.equal(hero.supplySpeedRemaining, GIANT_BEAST_KILL_SPEED_SECONDS);
  assert.equal(summon.energy, 0);
});

test('unit HUD model exposes compact role, energy, death and prioritized status data', () => {
  const hero = unit('hud-hero', 'blue', 'support', 32);
  hero.displayName = 'Tên TikTok Rất Dài';
  hero.energy = 65;
  hero.deaths = 3;
  hero.spawnProtectionRemaining = 1;
  hero.stunRemaining = 1;
  hero.shield = 5;
  hero.slowRemaining = 1;
  const model = buildUnitHudModel(hero);
  assert.equal(Array.from(model.shortName).length, 10);
  assert.equal(model.roleSymbol, 'S');
  assert.equal(model.energyRatio, 0.65);
  assert.equal(model.deathsText, 'D3');
  assert.deepEqual(model.statusCodes, ['PRO', 'STN', 'SHD']);
  assert.deepEqual(model.skillReady, [true, true, false]);
  assert.deepEqual(model.skillProgress, [1, 1, 0.65]);
  assert.deepEqual(activeStatusCodes(hero), ['PRO', 'STN', 'SHD', 'SLW']);

  const summon = unit('hud-summon', 'red', 'tank', 35);
  summon.controller = 'summon';
  summon.reinforcementType = 'giant-beast';
  assert.equal(buildUnitHudModel(summon).roleSymbol, 'B');
  assert.equal(buildUnitHudModel(summon).showEnergy, false);
});

test('underdog balance grants health and energy recovery only to the smaller hero team', () => {
  const state = createComebackState();
  const blue = unit('underdog-blue', 'blue', 'fighter', 29);
  const reds = [0, 1, 2, 3, 4].map((index) => unit(`underdog-red-${index}`, 'red', 'fighter', 35 + index));
  const summon = unit('underdog-summon', 'blue', 'fighter', 30);
  summon.controller = 'summon';
  updateUnderdogBalance(state, [blue, summon, ...reds]);
  assert.equal(state.missingSlots.blue, 4);
  assert.equal(state.underdogBonus.blue, 0.12);
  assert.equal(state.underdogBonus.red, 0);
  assert.equal(blue.maxHp, 120 * 1.12);
  assert.equal(blue.attackDamage, 14);
  assert.equal(summon.maxHp, 120);
  assert.equal(energyRecoveryMultiplier(state, 'blue'), 1.12);
  addContribution(blue, 100);
  assert.ok(Math.abs(blue.maxHp - 120 * 1.04 * 1.12) < 1e-9);
});

test('last stand activates once below 25 percent and buffs only the respawn area for 15 seconds', () => {
  const state = createComebackState();
  const activated = tickComebackState(state, { blue: 24, red: 100 }, 1);
  assert.deepEqual(activated, ['blue']);
  assert.equal(state.lastStand.blue.remaining, 15);
  const nearBase = unit('last-near', 'blue', 'tank', BLUE_BASE_CELL);
  const farAway = unit('last-far', 'blue', 'tank', cellOf(0, 9));
  assert.equal(lastStandMoveMultiplier(state, nearBase), 1.15);
  assert.equal(lastStandMoveMultiplier(state, farAway), 1);
  assert.equal(lastStandBaseReduction(state, 'blue'), 0.10);
  tickComebackState(state, { blue: 24, red: 100 }, 15);
  assert.equal(state.lastStand.blue.remaining, 0);
  assert.deepEqual(tickComebackState(state, { blue: 10, red: 100 }, 1), []);
});

test('last stand lightly reduces base damage without restoring overtime shields', () => {
  const attacker = unit('last-attacker', 'blue', 'fighter', RED_BASE_CELL);
  const normal = createMatchState();
  normal.phase = 'battle';
  updateBaseHealth(normal, [attacker], 1);
  const normalDamage = 100 - normal.baseHp.red;
  const defended = createMatchState();
  defended.phase = 'battle';
  defended.comeback.lastStand.red.remaining = 15;
  updateBaseHealth(defended, [attacker], 1);
  assert.ok(100 - defended.baseHp.red < normalDamage);
  const overtime = createMatchState();
  overtime.phase = 'overtime';
  overtime.comeback.lastStand.red.remaining = 15;
  updateBaseHealth(overtime, [attacker], 1);
  assert.ok(Math.abs((100 - overtime.baseHp.red) - 2.2) < 1e-9);
});

test('host moderation parses player actions, donate toggles and bounded multipliers', () => {
  assert.deepEqual(parseHostModerationCommand('host kick troll-1'), { kind: 'kick', playerId: 'troll-1' });
  assert.deepEqual(parseHostModerationCommand('host qua tat tram'), { kind: 'set-donate-enabled', effect: 'station', enabled: false });
  assert.deepEqual(parseHostModerationCommand('host qua bat boss'), { kind: 'set-donate-enabled', effect: 'giant', enabled: true });
  assert.deepEqual(parseHostModerationCommand('host donate 80'), { kind: 'set-donate-multiplier', multiplier: 0.8 });
  const state = createHostModerationState();
  setDonateEnabled(state, 'heal', false);
  assert.equal(isDonateEnabled(state, 'heal'), false);
  setDonateEnabled(state, 'heal', true);
  assert.equal(isDonateEnabled(state, 'heal'), true);
  assert.equal(setDonateMultiplier(state, 0.1), 0.5);
  assert.equal(setDonateMultiplier(state, 9), 1.5);
  assert.match(moderationSummary(state), /DONATE 150%/);
});

test('host bans stay bounded and kick cleanup removes recruitment and queued commands', () => {
  const state = createHostModerationState();
  for (let index = 0; index < 300; index += 1) banPlayer(state, `banned-${index}`);
  assert.equal(state.bannedPlayerIds.size, 256);
  assert.equal(isPlayerBanned(state, 'banned-0'), false);
  assert.equal(isPlayerBanned(state, 'banned-299'), true);
  assert.equal(unbanPlayer(state, 'banned-299'), true);

  const recruitment = createRecruitmentState([{ playerId: 'kick-me', displayName: 'Kick', team: 'blue', role: 'tank' }]);
  assert.equal(removePlayer(recruitment, 'kick-me').players['kick-me'], undefined);
  assert.notEqual(removePlayer(recruitment, 'missing'), undefined);
  const queue = new CommandQueue(4, 8);
  queue.enqueue({ id: 'kick-1', playerId: 'kick-me', raw: '32', source: 'tiktok', receivedAtMs: 0 });
  queue.enqueue({ id: 'keep-1', playerId: 'keep-me', raw: '31', source: 'tiktok', receivedAtMs: 0 });
  assert.equal(queue.removePlayer('kick-me'), 1);
  assert.deepEqual(queue.drain(4).map((entry) => entry.playerId), ['keep-me']);
});

test('host selects one of three data-driven maps only from the lobby', () => {
  const match = createMatchState();
  assert.equal(parseHostMapCommand('host map song'), 'river');
  assert.equal(parseHostMapCommand('host bản đồ pháo đài'), 'fortress');
  assert.equal(parseHostMapCommand('host map unknown'), null);
  assert.equal(selectHostMap(match, 'river').accepted, true);
  assert.equal(match.mapId, 'river');
  match.phase = 'battle';
  assert.equal(selectHostMap(match, 'classic').accepted, false);
  assert.equal(match.mapId, 'river');
});

test('map terrain is bounded and pathfinding routes around blocked cells', () => {
  const mover = unit('map-mover', 'blue', 'fighter', cellOf(0, 3));
  const path = planUnitPath(mover, cellOf(0, 5), [mover], MAPS.river.blockedCells);
  assert.ok(path.length > 2);
  assert.equal(path.includes(cellOf(0, 4)), false);
  assert.equal(MAPS.classic.blockedCells.length, 0);
  assert.equal(MAPS.fortress.blockedCells.includes(CONTROL_CELLS[1]), false);
});

test('spawn and respawn placement selects a deterministic unoccupied cell', () => {
  const respawning = unit('respawn', 'blue', 'tank', BLUE_BASE_CELL);
  respawning.hp = 0;
  const occupants = [
    respawning,
    unit('base', 'blue', 'fighter', BLUE_BASE_CELL),
    unit('upper', 'blue', 'mage', cellOf(4, 0)),
    unit('lower', 'blue', 'support', cellOf(6, 0)),
  ];
  const free = findNearestFreeCell(BLUE_BASE_CELL, occupants, respawning, []);
  assert.equal(free, cellOf(5, 1));
  occupants.push(unit('right', 'blue', 'marksman', cellOf(5, 1)));
  assert.equal(findNearestFreeCell(BLUE_BASE_CELL, occupants, respawning, []), cellOf(3, 0));
});

test('living-cell overlap repair relocates only the later duplicate deterministically', () => {
  const first = unit('overlap-first', 'blue', 'tank', cellOf(3, 0));
  const duplicate = unit('overlap-duplicate', 'red', 'mage', cellOf(3, 0));
  const neighbor = unit('overlap-neighbor', 'blue', 'support', cellOf(3, 1));
  const dead = unit('overlap-dead', 'red', 'fighter', cellOf(3, 0));
  dead.hp = 0;
  const corrections = resolveLivingCellOverlaps([first, duplicate, neighbor, dead]);
  assert.deepEqual(corrections.map(({ from, to, unit: corrected }) => ({ id: corrected.id, from, to })), [
    { id: duplicate.id, from: cellOf(3, 0), to: cellOf(2, 0) },
  ]);
  assert.equal(first.cell, cellOf(3, 0));
  assert.equal(neighbor.cell, cellOf(3, 1));
  assert.equal(dead.cell, cellOf(3, 0), 'dead actors do not block respawn placement');
  assert.equal(new Set([first.cell, duplicate.cell, neighbor.cell]).size, 3);
  assert.deepEqual(duplicate.path, []);
});

test('pathfinding terminates on sealed or occupied goals and returns the closest reachable cell', () => {
  assert.deepEqual(findGridPath(cellOf(0, 0), cellOf(0, 2), new Set([cellOf(0, 1), cellOf(1, 0)])), []);
  const occupiedGoal = findGridPath(cellOf(2, 9), cellOf(3, 1), new Set([cellOf(3, 1)]));
  assert.equal(occupiedGoal.includes(cellOf(3, 1)), false);
  assert.ok(occupiedGoal.length > 0);
  assert.equal(gridDistance(occupiedGoal.at(-1), cellOf(3, 1)), 1);
});

test('authority snapshots round-trip JSON-safe match, roster, units and structures', () => {
  const match = createMatchState();
  match.phase = 'battle';
  match.mapId = 'river';
  match.baseHp.blue = 73;
  match.capturePoints.get(CONTROL_CELLS[1]).owner = 'blue';
  match.soul.blue.meter = 41;
  const hero = unit('authority-hero', 'blue', 'mage', 30, true);
  hero.energy = 77;
  const recruitment = createRecruitmentState([
    { playerId: hero.id, displayName: hero.displayName, team: hero.team, role: hero.role },
  ]);
  const structures = placeStructure([], 'authority-flag', 'flag', 'blue', CONTROL_CELLS[1]);
  const wire = createAuthoritySnapshot('match-1', 12, 1000, match, recruitment, [hero], structures);
  const normalized = normalizeAuthoritySnapshot(JSON.parse(JSON.stringify(wire)));
  assert.ok(normalized);
  const restored = restoreAuthoritySnapshot(normalized);
  assert.equal(restored.match.mapId, 'river');
  assert.equal(restored.match.baseHp.blue, 73);
  assert.equal(restored.match.capturePoints.get(CONTROL_CELLS[1]).owner, 'blue');
  assert.equal(restored.match.soul.blue.meter, 41);
  assert.equal(restored.units[0].energy, 77);
  assert.equal(restored.structures[0].id, 'authority-flag');
});

test('authority snapshot round-trips every neutral hazard axis and index on the board', () => {
  const recruitment = createRecruitmentState([]);
  for (const axis of ['row', 'column']) {
    for (let index = 0; index < BOARD_ROWS; index += 1) {
      const match = createMatchState();
      match.phase = 'battle';
      const start = startNeutralEvent(match.neutral, { kind: 'hazard', axis, index });
      assert.equal(start.accepted, true);
      const wire = createAuthoritySnapshot('hazard-wire', 1, 1000, match, recruitment, [], []);
      assert.ok(normalizeAuthoritySnapshot(JSON.parse(JSON.stringify(wire))),
        `hazard ${axis} ${index} must round-trip through the authority protocol`);
    }
  }
});

test('authority protocol rejects stale-shaped data and bounds outgoing commands', () => {
  const match = createMatchState();
  const hero = unit('authority-safe', 'blue', 'fighter', 30, true);
  const recruitment = createRecruitmentState([]);
  const valid = createAuthoritySnapshot('safe', 1, 10, match, recruitment, [hero], []);
  assert.equal(normalizeAuthoritySnapshot({ ...valid, schemaVersion: 99 }), null);
  assert.equal(normalizeAuthoritySnapshot({ ...valid, units: [{ ...hero, cell: 999 }] }), null);
  assert.equal(normalizeAuthoritySnapshot({
    ...valid,
    units: [hero, { ...unit('authority-overlap', 'red', 'tank', hero.cell), id: 'authority-overlap' }],
  }), null);
  assert.equal(normalizeAuthoritySnapshot({ ...valid, units: Array.from({ length: 65 }, () => hero) }), null);
  const validLane = JSON.parse(JSON.stringify(valid));
  validLane.match.giantBeasts.pending.blue = { team: 'blue', laneCell: CONTROL_CELLS[0], warningRemaining: 3 };
  assert.ok(normalizeAuthoritySnapshot(validLane));
  const staleLane = JSON.parse(JSON.stringify(validLane));
  staleLane.match.giantBeasts.pending.blue.laneCell = 11;
  assert.equal(normalizeAuthoritySnapshot(staleLane), null);
  assert.ok(createAuthorityCommand('cmd-1', 'player', 'Q32', 100));
  assert.equal(createAuthorityCommand('cmd-2', 'player', 'x'.repeat(97), 100), null);
  assert.equal(resolveAuthorityGatewayUrl('https://game.test/?authorityGateway=wss%3A%2F%2Fserver.test%2Froom'), 'wss://server.test/room');
  assert.equal(resolveAuthorityGatewayUrl('https://game.test/?authorityGateway=https%3A%2F%2Fserver.test'), null);
});

test('headless authority room owns host lifecycle, clock, commands and snapshots', () => {
  const room = new HeadlessMatchRoom('headless-1', {
    hostPlayerIds: ['host'],
    initialRoster: [{ id: 'player', displayName: 'Player', actorKey: 'liu-bei', team: 'blue', role: 'marksman', cell: cellOf(5, 1), isLocalPlayer: true }],
  });
  const send = (id, playerId, raw, at) => {
    const command = createAuthorityCommand(id, playerId, raw, at);
    assert.ok(command);
    assert.equal(room.enqueue(command, at).accepted, true);
    room.tick(0, at);
  };
  send('unauthorized', 'viewer', 'host mo', 1000);
  assert.equal(room.match.phase, 'lobby');
  assert.match(room.notices.at(-1), /trái phép/);
  send('map', 'host', 'host map song', 1100);
  assert.equal(room.match.mapId, 'river');
  send('open', 'host', 'host mo', 1200);
  send('deploy', 'host', 'host khoa', 1300);
  send('battle', 'host', 'host bat dau', 1400);
  assert.equal(room.match.phase, 'battle');
  const before = room.match.timeRemaining;
  send('move', 'player', '32', 2500);
  assert.equal(room.units.find((entry) => entry.id === 'player').destination, 32);
  room.tick(0.1, 2600);
  assert.ok(room.match.timeRemaining < before);
  const first = room.snapshot(2600);
  const second = room.snapshot(2700);
  assert.equal(first.sequence, 0);
  assert.equal(second.sequence, 1);
  assert.ok(normalizeAuthoritySnapshot(JSON.parse(JSON.stringify(second))));
  send('finish', 'host', 'host ket thuc', 2800);
  send('new-match', 'host', 'host tran moi', 2900);
  assert.equal(room.match.phase, 'lobby');
  assert.equal(room.match.baseHp.blue, 100);
});

test('headless battle routes autonomous bot skills through the shared ability rules', () => {
  const room = new HeadlessMatchRoom('bot-skill-integration', { initialRoster: [
    { id: 'auto-guan-yu', displayName: 'Guan Yu', actorKey: 'guan-yu', team: 'blue', role: 'fighter', cell: cellOf(3, 0) },
    { id: 'auto-target', displayName: 'Target', actorKey: 'sun-ce', team: 'red', role: 'tank', cell: cellOf(3, 1) },
  ] });
  room.match.phase = 'battle';
  room.match.phaseTimeRemaining = 0;
  const caster = room.units.find((entry) => entry.id === 'auto-guan-yu');
  const target = room.units.find((entry) => entry.id === 'auto-target');
  caster.botAbilityThinkCooldown = 0;
  target.botAbilityThinkCooldown = 10;
  const hpBefore = target.hp;
  room.tick(0.1, 100);
  assert.ok(caster.energy < 35);
  assert.ok(target.hp < hpBefore);
  assert.ok(caster.botAbilityThinkCooldown > 0);
});

test('headless authority room rejects future and stale ingress before simulation', () => {
  const room = new HeadlessMatchRoom('headless-ingress');
  const future = createAuthorityCommand('future', 'player', '32', 10_000);
  assert.equal(room.enqueue(future, 0).reason, 'future');
  const stale = createAuthorityCommand('stale', 'player', '32', 0);
  assert.equal(room.enqueue(stale, 5000).reason, 'stale');
  assert.equal(room.match.phase, 'lobby');
});

test('headless authority room lets a live viewer join without driving another hero', () => {
  const room = new HeadlessMatchRoom('headless-ownership', {
    hostPlayerIds: ['host'],
    initialRoster: [
      { id: 'player', displayName: 'Player', actorKey: 'liu-bei', team: 'blue', role: 'marksman', cell: cellOf(5, 1), isLocalPlayer: true },
    ],
  });
  let at = 1000;
  const send = (playerId, raw) => {
    const command = createAuthorityCommand(`own-${at}-${playerId}`, playerId, raw, at);
    assert.ok(command);
    room.enqueue(command, at);
    room.tick(0, at);
    at += 1200;
  };
  send('host', 'host mo');
  send('host', 'host khoa');
  send('host', 'host bat dau');
  assert.equal(room.match.phase, 'battle');

  const victim = room.units.find((entry) => entry.id === 'player');
  const originCell = victim.cell;
  send('stranger', String(originCell === 42 ? 43 : 42));
  assert.equal(room.units.some((entry) => entry.id === 'stranger'), true);
  assert.equal(victim.destination, originCell);
  assert.equal(victim.path.length, 0);

  // A characterless viewer keeps the support path that the GDD grants them.
  const soulBefore = room.match.soul.blue.meter;
  send('soul-stranger', 'xanh+');
  assert.ok(room.match.soul.blue.meter > soulBefore);
});

test('headless authority room restores a checkpoint without resetting sequence or match state', () => {
  const room = new HeadlessMatchRoom('restore-room', { hostPlayerIds: ['player'] });
  const send = (id, raw, at) => {
    const command = createAuthorityCommand(id, 'player', raw, at);
    room.enqueue(command, at);
    room.tick(0, at);
  };
  send('restore-map', 'host map phao dai', 1000);
  send('restore-open', 'host mo', 1100);
  send('restore-deploy', 'host khoa', 1200);
  send('restore-battle', 'host bat dau', 1300);
  room.tick(0.1, 1400);
  const checkpoint = room.snapshot(1400);
  const restored = new HeadlessMatchRoom(checkpoint.matchId, { initialSnapshot: checkpoint });
  assert.equal(restored.match.phase, 'battle');
  assert.equal(restored.match.mapId, 'fortress');
  assert.equal(restored.match.timeRemaining, checkpoint.match.timeRemaining);
  assert.equal(restored.units.length, checkpoint.units.length);
  assert.equal(restored.snapshot(1500).sequence, checkpoint.sequence + 1);
  assert.match(restored.notices[0], /khôi phục/);
});

test('file room store atomically replaces checkpoints, audits commands and quarantines corruption', () => {
  const testDirectory = path.join(projectRoot, 'temp', `room-store-test-${process.pid}`);
  fs.rmSync(testDirectory, { recursive: true, force: true });
  try {
    const store = new FileRoomStore(testDirectory, 'room-a');
    const room = new HeadlessMatchRoom('persisted-room');
    const first = room.snapshot(1000);
    const second = room.snapshot(2000);
    store.saveCheckpoint(first, 1000);
    store.saveCheckpoint(second, 2000);
    assert.equal(store.loadCheckpoint().snapshot.sequence, second.sequence);
    store.appendAudit({ type: 'command', atMs: 2000, commandId: 'audit-1', accepted: true });
    assert.deepEqual(store.readAudit(10).map((entry) => entry.commandId), ['audit-1']);
    fs.writeFileSync(store.checkpointPath, '{broken-json', 'utf8');
    const corrupt = store.loadCheckpoint();
    assert.equal(corrupt.corrupt, true);
    assert.equal(fs.existsSync(corrupt.corruptPath), true);
    assert.equal(store.loadCheckpoint(), null);
  } finally {
    fs.rmSync(testDirectory, { recursive: true, force: true });
  }
});

process.stdout.write(`Simulation tests passed: ${passed}\n`);
