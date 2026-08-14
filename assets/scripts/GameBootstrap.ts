import {
    _decorator,
    Color,
    Component,
    director,
    EventMouse,
    EventTouch,
    Graphics,
    Input,
    input,
    Label,
    Node,
    profiler,
    ResolutionPolicy,
    screen,
    Size,
    UITransform,
    Vec3,
    view,
} from 'cc';
import {
    BLUE_BASE_CELL,
    BOARD_CELLS,
    BOARD_CELL_SIZE,
    gridDistance,
    isValidCell,
    MVP_CONTROL_CELL,
    RED_BASE_CELL,
} from './core/BoardConfig';
import { parseCommentCommand } from './core/CommentParser';
import type { AbilityKey, DonateEffect, ReinforcementType, Team, UnitController, UnitState } from './core/GameTypes';
import {
    actorKeyForTeamRole,
    configureUnitRole,
    createUnitState,
    DEFAULT_ROSTER,
    ROLE_STATS,
    TEAM_STARTING_CELLS,
} from './config/RosterConfig';
import { REINFORCEMENTS } from './config/ReinforcementCatalog';
import { SUPPLY_GAIN_BY_EFFECT } from './config/SupplyConfig';
import { SOUL_SPEED_MULTIPLIER } from './config/SoulConfig';
import { skillImpact, skillImpactEffect } from './config/SkillImpactCatalog';
import { skillReceiveFeedback, type SkillReceiveFeedbackCue } from './config/SkillReceiveFeedbackCatalog';
import { actorAbilitySpec } from './config/ActorAbilityCatalog';
import { skillTelegraphCells } from './config/SkillTelegraphConfig';
import { MAPS } from './config/MapCatalog';
import { applyDamage, findNearestEnemy, updateBaseHealth, updateCapturePoints } from './simulation/BattleSystems';
import { beginOvertime, createMatchState, determineWinner, finishMatch, isCombatPhase, tickMatchTimers, tickPreBattlePhase, type MatchState } from './simulation/MatchState';
import { GameEventBus } from './simulation/GameEvents';
import { resolveDonate } from './simulation/DonateSystem';
import { DonateBudgetTracker } from './simulation/DonateBudgetSystem';
import { resolveAbility, type AbilityStatus } from './simulation/AbilitySystem';
import { changeRoleWhileDead } from './simulation/RoleChangeSystem';
import { selectCombatTarget } from './simulation/TargetingSystem';
import { addContribution } from './simulation/ProgressionSystem';
import { beginCombatLeash, clearCombatLeash, decideChase } from './simulation/ChaseSystem';
import {
    basicAttackDamageMultiplier,
    basicAttackSpeedMultiplier,
    movementSpeedMultiplier,
    recordBasicAttack,
    updateRolePassiveState,
} from './simulation/PassiveSystem';
import { damageStructure, findAttackableStructure, placeStructure, updateStructures, type StructureState } from './simulation/StructureSystem';
import { addSupply, castSupplyVote, tickSupply } from './simulation/SupplySystem';
import { contributeSoul, selectSoulTeam } from './simulation/SoulSystem';
import {
    findNearestFreeCell,
    occupiedCells,
    planUnitPath,
    refreshBlockedPath,
    resolveLivingCellOverlaps,
} from './simulation/MovementSystem';
import { planBotOrders } from './simulation/BotSystem';
import { planBotAbility } from './simulation/BotAbilitySystem';
import { CommandQueue, type QueuedCommand } from './application/CommandQueue';
import { CommandAdmission } from './application/CommandAdmission';
import { GameAudio, type GameSfx } from './presentation/GameAudio';
import { BoardView } from './presentation/BoardView';
import { createRecruitmentState, promoteNextWaitlisted, removePlayer, type RecruitmentState } from './simulation/RecruitmentSystem';
import { routePhaseCommand } from './application/PhaseCommandRouter';
import { planAutomaticDeployment } from './simulation/DeploymentSystem';
import { applyHostAction, type HostAction } from './application/HostControlSystem';
import {
    markDisconnected,
    markReconnected,
    tickDisconnectedPlayers,
} from './application/PlayerConnectionSystem';
import { HudView, roleDisplayName } from './presentation/HudView';
import { EffectView } from './presentation/EffectView';
import { UnitView } from './presentation/UnitView';
import { newlyReadyAbilities, shouldPlayUltimateReadyAura } from './presentation/SkillReadinessFeedback';
import { basicAttackFeedback } from './config/BasicAttackFeedbackConfig';
import { ultimateCastFeedback } from './config/UltimateCastFeedbackConfig';
import { abilityCinematic } from './config/AbilityCinematicConfig';
import { phoneWindowSizeForDevicePixelRatio, PHONE_DESIGN, PHONE_RENDER } from './config/PhoneViewportConfig';
import { isCurrentMatchGeneration } from './application/MatchGeneration';
import { buildCombatAssetReadiness, type AssetReadinessPart, type CombatAssetReadiness } from './presentation/CombatAssetReadiness';
import { liveEventToCommand, type LiveEvent } from './application/LiveEvent';
import { resolveTikTokGatewayUrl, TikTokGateway } from './infrastructure/TikTokGateway';
import { AuthorityGateway, resolveAuthorityGatewayUrl } from './infrastructure/AuthorityGateway';
import { restoreAuthoritySnapshot, type AuthoritySnapshot } from './application/AuthorityProtocol';
import { tickNeutralEvent, tryTraversePortal } from './simulation/NeutralEventSystem';
import { NeutralEventView } from './presentation/NeutralEventView';
import { CinematicFeedbackView } from './presentation/CinematicFeedbackView';
import { CombatFocusView } from './presentation/CombatFocusView';
import { CombatFxView } from './presentation/CombatFxView';
import { SkillOverlayView } from './presentation/SkillOverlayView';
import { BasicProjectileView } from './presentation/BasicProjectileView';
import { isRangedBasicAttackRole } from './config/BasicProjectileCatalog';
import { MatchResultView } from './presentation/MatchResultView';
import { buildMatchResultModel } from './presentation/MatchResultModel';
import { GIANT_BEAST_STOMP_INTERVAL_SECONDS } from './config/GiantBeastConfig';
import { UI_TEXTURE_ASSETS } from './config/UiTextureCatalog';
import { ASSET_WARMUP_SCHEDULE, COMBAT_RENDER_BUDGET, type CombatVfxDiagnostics } from './config/PerformanceBudget';
import { PerformanceGovernor, type VfxQualityTier } from './presentation/PerformanceGovernor';
import { RuntimeFrameProbe, type RuntimeFrameDiagnostics } from './presentation/RuntimeFrameProbe';
import { CombatVfxBudgetCoordinator } from './presentation/CombatVfxBudgetCoordinator';
import { BoundedFeedbackScheduler } from './presentation/BoundedFeedbackScheduler';
import { VisualCellReservationTracker } from './presentation/VisualCellReservationTracker';
import { selectGiantCallFeedbackTargets } from './presentation/GiantBeastFeedbackPolicy';
import { createRecoveredTexture } from './presentation/RecoveredUiTexture';
import {
    ENERGY_FROM_DAMAGE_DEALT,
    ENERGY_FROM_DAMAGE_TAKEN,
    ENERGY_FROM_SUPPORT_OUTPUT,
    skillReadinessMask,
} from './config/SkillEnergyConfig';
import { recoverSkillEnergy } from './simulation/SkillEnergySystem';
import {
    applyGiantBeastCallImpact,
    applyGiantKillReward,
    giantControlDuration,
    laneName,
    requestGiantBeast,
    resolveGiantRoar,
    resolveGiantStomp,
    tickGiantBeasts,
} from './simulation/GiantBeastSystem';
import {
    energyRecoveryMultiplier,
    lastStandMoveMultiplier,
    tickComebackState,
    updateUnderdogBalance,
} from './simulation/ComebackSystem';
import { createHostModerationState, isDonateEnabled, isPlayerBanned } from './application/HostModerationSystem';

const { ccclass } = _decorator;

const UNIT_MOVE_TWEEN_SECONDS = 0.26;
const PUSH_MOVE_TWEEN_SECONDS = 0.18;
const AUTHORITY_MOVE_TWEEN_SECONDS = 0.08;
const DEATH_CELL_OCCUPANCY_SECONDS = 0.76;

type SongPheDebugGlobal = typeof globalThis & {
    __SONG_PHE_DIAGNOSTICS__?: () => ReturnType<GameBootstrap['getPerformanceDiagnostics']>;
};

@ccclass('GameBootstrap')
export class GameBootstrap extends Component {
    private readonly cellSize = BOARD_CELL_SIZE;
    private readonly blue = new Color(42, 133, 255, 255);
    private readonly red = new Color(231, 76, 86, 255);
    private readonly gold = new Color(235, 181, 62, 255);
    private readonly ink = new Color(231, 237, 243, 255);
    private readonly muted = new Color(137, 151, 164, 255);

    private boardView!: BoardView;
    private hud!: HudView;
    private effects!: EffectView;
    private unitView!: UnitView;
    private neutralView!: NeutralEventView;
    private cinematicFeedback!: CinematicFeedbackView;
    private combatFocus!: CombatFocusView;
    private combatFx!: CombatFxView;
    private skillOverlays!: SkillOverlayView;
    private basicProjectiles!: BasicProjectileView;
    private resultView!: MatchResultView;
    private unitsNode!: Node;
    private hostButtonLabel!: Label;
    private hostButtonNode!: Node;
    private lastHostActivationAt = 0;

    private units: UnitState[] = [];
    private readonly unitById = new Map<string, UnitState>();
    private localPlayer?: UnitState;
    private audio!: GameAudio;
    private tiktok!: TikTokGateway;
    private authority?: AuthorityGateway;
    private readonly events = new GameEventBus();
    private readonly commandQueue = new CommandQueue();
    private readonly commandAdmission = new CommandAdmission();
    private readonly donateBudget = new DonateBudgetTracker();
    private commandSequence = 0;
    private recruitment: RecruitmentState = createRecruitmentState([]);
    private structures: StructureState[] = [];
    private structureSequence = 0;
    private readonly moderation = createHostModerationState();
    private hudRefreshElapsed = 0;
    private matchGeneration = 0;
    private simulationRefreshElapsed = 0;
    private simulationRefreshSeconds = COMBAT_RENDER_BUDGET.simulationRefreshSeconds;
    private readonly performanceGovernor = new PerformanceGovernor();
    private readonly frameProbe = new RuntimeFrameProbe();
    private debugDiagnostics?: () => ReturnType<GameBootstrap['getPerformanceDiagnostics']>;
    private debugTitleElapsed = 0;
    private debugOriginalTitle?: string;
    private readonly feedbackScheduler = new BoundedFeedbackScheduler(COMBAT_RENDER_BUDGET.feedbackCallbacks);
    private vfxBudget!: CombatVfxBudgetCoordinator;
    /**
     * A logical cell changes at the start of a step, but its Spine node still
     * animates out of the old cell for a few frames. Keep that old cell
     * reserved so another unit cannot visually walk through it.
     */
    private readonly visualCellReservations = new VisualCellReservationTracker(BOARD_CELLS);

    private match: MatchState = createMatchState();

    protected override start(): void {
        profiler.hideStats();
        view.resizeWithBrowserSize(false);
        // `screen.windowSize` is expressed in physical pixels by Cocos. Feed
        // it the CSS phone frame multiplied by the active DPR; otherwise a
        // DPR=2 browser renders the 390x844 frame at only 195x422 CSS pixels.
        // Keep the internal render target at the fixed 2x phone quality below.
        const phoneWindowSize = phoneWindowSizeForDevicePixelRatio(screen.devicePixelRatio || 1);
        screen.windowSize = new Size(phoneWindowSize.width, phoneWindowSize.height);
        view.setDesignResolutionSize(PHONE_DESIGN.width, PHONE_DESIGN.height, ResolutionPolicy.SHOW_ALL);
        director.root?.resize(PHONE_RENDER.width, PHONE_RENDER.height);
        this.node.getComponent(UITransform)?.setContentSize(PHONE_DESIGN.width, PHONE_DESIGN.height);
        this.buildInterface();
        this.installDebugDiagnostics();
        this.bindPresentationEvents();
        this.audio = new GameAudio(this.node);
        this.resetBattle();
        this.unitView.loadRecoveredActors();
        // Loading every Spine group in the same frame causes a visible first
        // second hitch on the portrait viewport. Keep the groups bounded and
        // staggered; the deployment button already waits for full readiness.
        this.scheduleOnce(() => this.effects.load(), ASSET_WARMUP_SCHEDULE.effects);
        this.scheduleOnce(() => this.skillOverlays.load(), ASSET_WARMUP_SCHEDULE.skillOverlays);
        this.scheduleOnce(() => this.basicProjectiles.load(), ASSET_WARMUP_SCHEDULE.basicProjectiles);
        this.scheduleOnce(() => this.audio.load(), ASSET_WARMUP_SCHEDULE.audio);
        const authorityUrl = resolveAuthorityGatewayUrl();
        this.authority = new AuthorityGateway(authorityUrl, {
            onSnapshot: (snapshot) => this.applyAuthoritySnapshot(snapshot),
            onStatus: (status) => {
                if (status === 'connected') this.announce('Đã kết nối máy chủ trận đấu; client chuyển sang chế độ chỉ đọc.');
                if (status === 'reconnecting') this.announce('Đang kết nối lại máy chủ trận đấu; lệnh mới được giữ trong hàng đợi an toàn.');
            },
        });
        this.authority.start();
        this.tiktok = new TikTokGateway(authorityUrl ? null : resolveTikTokGatewayUrl(), {
            onEvent: (event) => this.enqueueLiveEvent(event),
            onStatus: (status) => {
                if (status === 'connected') this.announce('TikTok LIVE đã kết nối.');
            },
        });
        this.tiktok.start();
        input.on(Input.EventType.MOUSE_UP, this.onGlobalPointerUp, this);
        input.on(Input.EventType.TOUCH_END, this.onGlobalPointerUp, this);
    }

    protected override onDestroy(): void {
        this.uninstallDebugDiagnostics();
        input.off(Input.EventType.MOUSE_UP, this.onGlobalPointerUp, this);
        input.off(Input.EventType.TOUCH_END, this.onGlobalPointerUp, this);
        this.tiktok.stop();
        this.authority?.stop();
        this.effects.clear();
        this.skillOverlays.clear();
        this.basicProjectiles.clear();
        this.combatFx.clear();
        this.cinematicFeedback.clear();
        this.combatFocus.clear();
        this.events.clear();
        this.visualCellReservations.clear();
        this.feedbackScheduler.clear();
    }

    private bindPresentationEvents(): void {
        this.events.on('notice', ({ message }) => {
            const promoted = this.cinematicFeedback.show(message);
            this.hud.setNotice(promoted ? '' : message);
        });
        this.events.on('unit-animation', ({ unitId, animation, loop }) => {
            this.unitView.playAnimation(unitId, animation, loop);
        });
    }

    protected override update(deltaTime: number): void {
        this.frameProbe.update(deltaTime);
        this.refreshDebugDiagnosticsTitle(deltaTime);
        const changedTier = this.performanceGovernor.update(deltaTime);
        if (changedTier) this.applyVfxQuality(changedTier);
        const frameDt = Math.min(deltaTime, 0.05);
        this.effects.update(frameDt);
        this.boardView.update(frameDt);
        this.unitView.update(frameDt);
        this.neutralView.update(frameDt);
        this.skillOverlays.update(frameDt);
        this.combatFocus.update(frameDt);
        this.feedbackScheduler.update(frameDt);
        this.visualCellReservations.update(frameDt);
        this.hud.update(frameDt);
        this.updateHudFrame(frameDt);
        if (this.authority?.enabled) return;
        this.simulationRefreshElapsed += frameDt;
        if (this.simulationRefreshElapsed < this.simulationRefreshSeconds) return;
        const dt = Math.min(this.simulationRefreshElapsed, COMBAT_RENDER_BUDGET.maxSimulationCatchupSeconds);
        this.simulationRefreshElapsed = 0;
        if (this.match.ended) return;
        const transition = tickPreBattlePhase(this.match, dt);
        if (transition?.to === 'deployment') this.announce('TRIỂN KHAI: đội hình đang vào vị trí xuất phát.');
        if (transition?.to === 'battle') {
            this.applyAutomaticDeployment();
            this.announce('TRẬN ĐẤU BẮT ĐẦU! Bình luận số ô để di chuyển.');
        }
        tickMatchTimers(this.match, dt);
        this.processCommandQueue();
        updateUnderdogBalance(this.match.comeback, this.units).forEach((unit) => this.unitView.redraw(unit));
        if (this.match.paused) {
            return;
        }
        if (!isCombatPhase(this.match)) {
            return;
        }
        tickDisconnectedPlayers(this.units, dt).forEach((unit) => this.replaceDisconnectedPlayer(unit));
        tickComebackState(this.match.comeback, this.match.baseHp, dt).forEach((team) => {
            this.effects.playAt('shield', this.cellPosition(team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL), 15);
            this.playSfx('reward');
            this.announce(`PHÒNG TUYẾN CUỐI CÙNG PHE ${team === 'blue' ? 'XANH' : 'ĐỎ'}: tăng tốc từ khu hồi sinh và gia cố nhà chính 15 giây!`);
        });

        const structureTick = updateStructures(this.structures, this.units, dt);
        this.structures = structureTick.structures;
        structureTick.healed.forEach((unit) => this.unitView.redraw(unit));
        tickSupply(this.match.supply, this.units, dt).forEach((activation) => {
            activation.affected.forEach((unit) => {
                this.unitView.redraw(unit);
                const node = this.unitView.getNode(unit.id);
                if (!node) return;
                if (activation.choice === 'heal') this.effects.playOn('heal', node);
                if (activation.choice === 'shield') this.effects.playOn('shield', node, 5);
                if (activation.choice === 'speed') this.effects.playOn('spawn', node, 1.2);
            });
            this.announce(`Phe ${activation.team === 'blue' ? 'XANH' : 'ĐỎ'} kích hoạt ${activation.choice.toUpperCase()} toàn đội!`);
        });
        const neutralTick = tickNeutralEvent(this.match.neutral, this.units, dt);
        neutralTick.healed.forEach((unit) => {
            this.unitView.redraw(unit);
            const node = this.unitView.getNode(unit.id);
            if (node) this.effects.playOn('heal', node);
        });
        neutralTick.hazardDamage.forEach(({ target, amount }) => this.damage(target, amount));
        if (neutralTick.bossAttack) {
            this.neutralView.playAttack();
            this.damage(neutralTick.bossAttack.target, neutralTick.bossAttack.amount);
        }
        if (neutralTick.bossDefeated) {
            this.neutralView.playDeath();
            this.effects.playAt('death', this.cellPosition(MVP_CONTROL_CELL));
            neutralTick.bossDefeated.affected.forEach((unit) => {
                this.unitView.redraw(unit);
                const node = this.unitView.getNode(unit.id);
                if (node) this.effects.playOn('shield', node, 5);
            });
            this.playSfx('reward');
            this.announce(`Phe ${neutralTick.bossDefeated.team === 'blue' ? 'XANH' : 'ĐỎ'} hạ Boss: nhận khiên và tăng tốc chiếm điểm 20 giây!`);
        } else if (neutralTick.endedKind) {
            const names = { 'healing-rain': 'Mưa Hồi Phục', hazard: 'Vùng Nguy Hiểm', portal: 'Cổng Dịch Chuyển', boss: 'Boss' };
            this.announce(`${names[neutralTick.endedKind]} đã kết thúc.`);
        }
        tickGiantBeasts(this.match.giantBeasts, dt).forEach(({ team, laneCell }) => {
            this.spawnGiantBeast(team, laneCell);
        });
        this.repairLivingCellOverlaps();

        for (const unit of this.units) {
            this.updateRespawn(unit, dt);
            if (unit.hp <= 0) continue;
            if (!this.updateSummonBehavior(unit, dt)) continue;
            updateRolePassiveState(unit, this.units, dt);
            this.updateUnitStatuses(unit, dt);
            unit.buffRemaining = Math.max(0, unit.buffRemaining - dt);
            if (unit.buffRemaining <= 0) unit.buffDamage = 0;
            const hadSpawnProtection = unit.spawnProtectionRemaining > 0;
            unit.spawnProtectionRemaining = Math.max(0, unit.spawnProtectionRemaining - dt);
            if (hadSpawnProtection && unit.spawnProtectionRemaining <= 0) this.unitView.redraw(unit);
            unit.abilityCooldowns.Q = Math.max(0, unit.abilityCooldowns.Q - dt);
            unit.abilityCooldowns.E = Math.max(0, unit.abilityCooldowns.E - dt);
            unit.botAbilityThinkCooldown = Math.max(0, unit.botAbilityThinkCooldown - dt);
            unit.targetLockRemaining = Math.max(0, unit.targetLockRemaining - dt);
            unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
            unit.moveCooldown = Math.max(0, unit.moveCooldown - dt);
            const energyMaskBefore = skillReadinessMask(unit.actorKey, unit.role, unit.energy);
            const energyBucketBefore = Math.floor(unit.energy / 2);
            recoverSkillEnergy(unit, dt, energyRecoveryMultiplier(this.match.comeback, unit.team));
            const energyMaskAfter = skillReadinessMask(unit.actorKey, unit.role, unit.energy);
            const newlyReady = newlyReadyAbilities(energyMaskBefore, energyMaskAfter);
            if (
                energyMaskBefore !== energyMaskAfter
                || energyBucketBefore !== Math.floor(unit.energy / 2)
            ) this.unitView.redraw(unit);
            if (shouldPlayUltimateReadyAura(newlyReady, unit.controller === 'summon')) {
                const unitNode = this.unitView.getNode(unit.id);
                if (unitNode) this.effects.playOn('level-up', unitNode, 0.9, 0.9);
            }
            const castByBot = this.updateBotAbility(unit);
            this.updateUnitMovement(unit);
            if (!castByBot) this.updateUnitCombat(unit);
        }

        this.updateBots(dt);
        this.updateControlPoint(dt);
        this.updateBases(dt);

        const baseDestroyed = this.match.baseHp.blue <= 0 || this.match.baseHp.red <= 0;
        if (!baseDestroyed && this.match.timeRemaining <= 0 && this.match.phase === 'battle') {
            beginOvertime(this.match);
            this.announce('HIỆP PHỤ 90 GIÂY: lá chắn hai nhà chính đã bị vô hiệu hóa!');
            this.updateHud();
            return;
        }
        if (baseDestroyed || (this.match.timeRemaining <= 0 && this.match.phase === 'overtime')) {
            finishMatch(this.match);
            const winner = determineWinner(this.match);
            const message = winner === 'blue'
                ? 'PHE XANH CHIẾN THẮNG!'
                : winner === 'red'
                    ? 'PHE ĐỎ CHIẾN THẮNG!'
                    : 'HAI PHE HÒA!';
            this.announce(message);
            this.updateHud();
        }
    }

    private applyVfxQuality(tier: VfxQualityTier): void {
        const timing = this.vfxBudget.apply(tier);
        this.simulationRefreshSeconds = timing.simulationRefreshSeconds;
    }

    private buildInterface(): void {
        const backdrop = this.createNode('Backdrop', this.node, PHONE_DESIGN.width, PHONE_DESIGN.height);
        const backdropGraphics = backdrop.addComponent(Graphics);
        backdropGraphics.fillColor = new Color(4, 10, 16, 255);
        backdropGraphics.roundRect(-PHONE_DESIGN.width / 2, -PHONE_DESIGN.height / 2, PHONE_DESIGN.width, PHONE_DESIGN.height, 0);
        backdropGraphics.fill();

        createRecoveredTexture(this.node, {
            name: 'GeneratedBattleBackdrop',
            texturePath: UI_TEXTURE_ASSETS['generated-backdrop'].texturePath,
            width: PHONE_DESIGN.width,
            height: PHONE_DESIGN.height,
            color: new Color(255, 255, 255, 224),
        });

        createRecoveredTexture(this.node, {
            name: 'RecoveredBattleBackdrop',
            texturePath: UI_TEXTURE_ASSETS.backdrop.texturePath,
            width: PHONE_DESIGN.width,
            height: PHONE_DESIGN.height,
            color: new Color(74, 118, 160, 30),
        });

        const ambience = this.createNode('BattleAmbience', this.node, PHONE_DESIGN.width, PHONE_DESIGN.height);
        const ambienceGraphics = ambience.addComponent(Graphics);
        ambienceGraphics.fillColor = new Color(32, 132, 228, 28);
        ambienceGraphics.circle(-310, 130, 420);
        ambienceGraphics.fill();
        ambienceGraphics.fillColor = new Color(225, 55, 78, 24);
        ambienceGraphics.circle(330, 130, 420);
        ambienceGraphics.fill();
        ambienceGraphics.strokeColor = new Color(235, 190, 91, 48);
        ambienceGraphics.lineWidth = 2;
        ambienceGraphics.roundRect(-346, -PHONE_DESIGN.height / 2 + 14, 692, PHONE_DESIGN.height - 28, 28);
        ambienceGraphics.stroke();

        createRecoveredTexture(this.node, {
            name: 'RecoveredVersusHeader',
            texturePath: UI_TEXTURE_ASSETS['versus-board'].texturePath,
            width: 720,
            height: 230,
            position: new Vec3(0, 610, 0),
            color: new Color(255, 255, 255, 52),
        });
        this.hud = new HudView(this.node);

        this.boardView = new BoardView(this.node, () => undefined);
        this.unitsNode = this.boardView.unitsNode;
        this.unitView = new UnitView(
            this.unitsNode,
            this.cellSize,
            { blue: this.blue, red: this.red, text: this.ink },
            (message) => this.announce(message),
        );
        this.effects = new EffectView(this.unitsNode);
        this.combatFx = new CombatFxView(this.unitsNode);
        this.skillOverlays = new SkillOverlayView(
            this.boardView.skillEffectsNode,
            this.boardView.skillEffectsFrontNode,
        );
        this.basicProjectiles = new BasicProjectileView(this.boardView.basicProjectilesNode);
        this.neutralView = new NeutralEventView(this.boardView.neutralActorsNode, (message) => this.announce(message));
        this.vfxBudget = new CombatVfxBudgetCoordinator({
            effects: this.effects,
            skillOverlays: this.skillOverlays,
            basicProjectiles: this.basicProjectiles,
            combatFx: this.combatFx,
            unitView: this.unitView,
            feedbackScheduler: this.feedbackScheduler,
        });

        this.hostButtonLabel = this.createButton('BẮT ĐẦU', 0, 520, 220, 46, new Color(38, 125, 96, 255), () => this.activateHostButton());
        this.hostButtonNode = this.hostButtonLabel.node.parent!;
        this.cinematicFeedback = new CinematicFeedbackView(this.node);
        this.combatFocus = new CombatFocusView(this.node);
        this.resultView = new MatchResultView(this.node);
        this.hud.bringAlertToFront();

    }

    private playSfx(key: GameSfx): void {
        this.audio.play(key);
    }

    private createButton(
        text: string,
        x: number,
        y: number,
        width: number,
        height: number,
        color: Color,
        callback: () => void,
    ): Label {
        const node = this.createNode(text, this.node, width, height);
        node.setPosition(x, y);
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = new Color(0, 0, 0, 105);
        graphics.roundRect(-width / 2, -height / 2 - 5, width, height, 14);
        graphics.fill();
        graphics.fillColor = color;
        graphics.roundRect(-width / 2, -height / 2, width, height, 14);
        graphics.fill();
        graphics.strokeColor = new Color(
            Math.min(255, color.r + 65),
            Math.min(255, color.g + 65),
            Math.min(255, color.b + 65),
            215,
        );
        graphics.lineWidth = 2;
        graphics.roundRect(-width / 2 + 1, -height / 2 + 1, width - 2, height - 2, 13);
        graphics.stroke();
        graphics.strokeColor = new Color(255, 255, 255, 72);
        graphics.lineWidth = 2;
        graphics.moveTo(-width / 2 + 18, height / 2 - 7);
        graphics.lineTo(width / 2 - 18, height / 2 - 7);
        graphics.stroke();
        const label = this.createLabel(text, node, height <= 48 ? 18 : 20, new Color(255, 255, 255, 255), width - 16, height - 8);
        label.enableOutline = true;
        label.outlineColor = new Color(3, 8, 12, 220);
        label.outlineWidth = 2;
        let lastActivationAt = 0;
        const activate = (): void => {
            const now = Date.now();
            if (now - lastActivationAt < 120) return;
            lastActivationAt = now;
            callback();
        };
        node.on(Node.EventType.TOUCH_END, activate, this);
        node.on(Node.EventType.MOUSE_UP, activate, this);
        return label;
    }

    private createNode(name: string, parent: Node, width: number, height: number): Node {
        const node = new Node(name);
        parent.addChild(node);
        node.layer = parent.layer;
        node.addComponent(UITransform).setContentSize(width, height);
        return node;
    }

    private createLabel(
        text: string,
        parent: Node,
        fontSize: number,
        color: Color,
        width: number,
        height: number,
    ): Label {
        const node = this.createNode(`Label-${text}`, parent, width, height);
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = Math.ceil(fontSize * 1.25);
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        return label;
    }

    private resetBattle(): void {
        this.matchGeneration += 1;
        this.frameProbe.reset();
        this.resultView.hide();
        this.effects.clear();
        this.skillOverlays.clear();
        this.basicProjectiles.clear();
        this.combatFx.clear();
        this.combatFocus.clear();
        this.unitView.clear();
        this.neutralView.reset();
        this.visualCellReservations.clear();
        this.feedbackScheduler.clear();
        this.units = [];
        this.unitById.clear();
        this.commandQueue.clear();
        this.commandAdmission.clear();
        this.donateBudget.clear();
        this.match = createMatchState();
        this.boardView.renderMap(MAPS[this.match.mapId]);
        this.structures = [];
        const roster = DEFAULT_ROSTER.filter((spec) => !isPlayerBanned(this.moderation, spec.id));
        this.recruitment = createRecruitmentState(roster.map((spec) => ({
            playerId: spec.id,
            displayName: spec.displayName,
            team: spec.team,
            role: spec.role,
        })));
        for (const spec of roster) {
            const unit = this.spawnUnit(
                spec.id,
                spec.displayName,
                spec.actorKey,
                spec.team,
                spec.role,
                spec.cell,
                spec.isLocalPlayer,
            );
            if (unit.isLocalPlayer) this.localPlayer = unit;
        }

        this.announce('SẢNH CHỜ: host bấm BẮT ĐẦU để vào trận ngay.');
        this.updateHud();
    }

    private applyAuthoritySnapshot(snapshot: AuthoritySnapshot): void {
        const restored = restoreAuthoritySnapshot(snapshot);
        const previousById = new Map(this.units.map((unit) => [unit.id, unit]));
        const nextIds = new Set(restored.units.map((unit) => unit.id));
        this.units.filter((unit) => !nextIds.has(unit.id)).forEach((unit) => this.unitView.remove(unit.id));
        this.units = restored.units;
        this.rebuildUnitIndex();
        this.match = restored.match;
        this.recruitment = restored.recruitment;
        this.structures = restored.structures;
        this.boardView.renderMap(MAPS[this.match.mapId]);
        this.units.forEach((unit) => {
            const previous = previousById.get(unit.id);
            if (!previous || previous.actorKey !== unit.actorKey) {
                if (previous) this.unitView.remove(unit.id);
                this.unitView.create(unit, this.cellPosition(unit.cell));
            } else {
                if (previous.cell !== unit.cell && previous.hp > 0 && unit.hp > 0) {
                    this.reserveVisualCell(previous.cell, unit.id, AUTHORITY_MOVE_TWEEN_SECONDS);
                }
                this.unitView.tweenTo(unit.id, this.cellPosition(unit.cell), AUTHORITY_MOVE_TWEEN_SECONDS);
            }
            this.unitView.redraw(unit);
        });
        this.localPlayer = this.units.find((unit) => unit.isLocalPlayer)
            ?? this.units.find((unit) => unit.id === 'player')
            ?? this.localPlayer;
        this.updateHud();
    }

    private sendAuthorityCommand(raw: string, playerId = 'player'): boolean {
        const commandId = `client-${this.commandSequence++}`;
        const accepted = this.authority?.sendCommand(commandId, playerId, raw, Date.now()) ?? false;
        this.announce(accepted ? `Đã gửi lệnh "${raw}" lên máy chủ.` : 'Lệnh không hợp lệ hoặc authority chưa được cấu hình.');
        return accepted;
    }

    private spawnUnit(
        id: string,
        displayName: string,
        actorKey: string,
        team: Team,
        role: UnitState['role'],
        cell: number,
        isLocalPlayer = false,
        controller: UnitController = isLocalPlayer ? 'local' : 'bot',
        reinforcementType?: ReinforcementType,
    ): UnitState {
        const unit = createUnitState({ id, displayName, actorKey, team, role, cell, isLocalPlayer, controller });
        unit.reinforcementType = reinforcementType;
        this.units.push(unit);
        this.unitById.set(unit.id, unit);
        this.unitView.create(unit, this.cellPosition(unit.cell));
        return unit;
    }

    private spawnGiantBeast(team: Team, laneCell: number): void {
        const spec = REINFORCEMENTS['giant-beast'];
        const spawnCell = findNearestFreeCell(
            spec.deployAtTarget ? laneCell : team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL,
            this.units,
            undefined,
            MAPS[this.match.mapId].blockedCells,
        );
        if (spawnCell === null) {
            this.announce('Không còn ô trống để triệu hồi Chiến Thú.');
            return;
        }
        const giant = this.spawnUnit(
            `giant-${team}-${Date.now()}`,
            spec.displayNameByTeam?.[team] ?? spec.displayName,
            spec.actorByTeam[team],
            team,
            spec.role,
            spawnCell,
            false,
            'summon',
            spec.type,
        );
        giant.reinforcementType = 'giant-beast';
        giant.maxHp *= spec.hpMultiplier;
        giant.hp = giant.maxHp;
        giant.attackDamage *= spec.damageMultiplier;
        giant.expiresRemaining = spec.durationSeconds;
        giant.summonAbilityCooldown = GIANT_BEAST_STOMP_INTERVAL_SECONDS;
        giant.destination = laneCell;
        giant.giantRoarUsed = false;
        this.unitView.redraw(giant);
        this.playUnitAnimation(giant, spec.spawnAnimation, false);
        const impact = applyGiantBeastCallImpact(this.units, team, laneCell);
        impact.affected.forEach((ally) => this.unitView.redraw(ally));
        impact.disrupted.forEach((enemy) => this.unitView.redraw(enemy));
        const feedbackTargets = selectGiantCallFeedbackTargets(impact.affected, impact.disrupted);
        feedbackTargets.allies.forEach((ally) => {
            const allyNode = this.unitView.getNode(ally.id);
            if (allyNode) this.effects.playOn('shield', allyNode, 8, 1.15);
        });
        feedbackTargets.enemies.forEach((enemy) => {
            const enemyNode = this.unitView.getNode(enemy.id);
            if (enemyNode) this.effects.playOn('stun', enemyNode, 1.2, 1.1);
        });
        const node = this.unitView.getNode(giant.id);
        if (node) this.effects.playOn('spawn', node, 1.8, 1.45);
        this.moveUnit(giant, laneCell);
        this.effects.playAt('spawn', this.cellPosition(laneCell), 2.4, 1.55);
        this.boardView.emphasizeImpact(1.8);
        this.playSfx('reward');
        this.announce(`RỒNG PHE ${team === 'blue' ? 'XANH' : 'ĐỎ'} GIÁNG LÂM: toàn đội +18 năng lượng, khiên và sát thương; địch quanh đường bị choáng!`);
    }

    private findRecruitmentCell(team: Team, exceptUnitId?: string): number {
        const occupied = new Set(
            this.units
                .filter((unit) => unit.id !== exceptUnitId && unit.hp > 0)
                .map((unit) => unit.cell),
        );
        return TEAM_STARTING_CELLS[team].find((cell) => !occupied.has(cell))
            ?? (team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL);
    }

    private replaceDisconnectedPlayer(unit: UnitState): void {
        const team = unit.team;
        this.units = this.units.filter((candidate) => candidate !== unit);
        this.unitById.delete(unit.id);
        this.unitView.remove(unit.id);
        this.commandQueue.removePlayer(unit.id);
        this.recruitment = removePlayer(this.recruitment, unit.id);
        const promotion = promoteNextWaitlisted(this.recruitment, team);
        this.recruitment = promotion.state;
        if (!promotion.player) {
            this.announce(`${unit.displayName} đã rời trận sau 15 giây mất kết nối; chưa có người trong hàng chờ.`);
            this.updateHud();
            return;
        }
        const promotedPlayer = promotion.player;
        const replacement = this.spawnUnit(
            promotedPlayer.playerId,
            promotedPlayer.displayName,
            actorKeyForTeamRole(team, promotedPlayer.role, this.units.filter((candidate) => candidate.team === team && candidate.role === promotedPlayer.role).length),
            team,
            promotedPlayer.role,
            team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL,
            false,
            'viewer',
        );
        replacement.spawnProtectionRemaining = 2;
        replacement.deploymentChosen = true;
        this.unitView.redraw(replacement);
        const node = this.unitView.getNode(replacement.id);
        if (node) this.effects.playOn('spawn', node);
        this.announce(`${promotedPlayer.displayName} được đôn từ hàng chờ vào phe ${team === 'blue' ? 'XANH' : 'ĐỎ'}.`);
        this.updateHud();
    }

    private activateHostButton(): void {
        const now = Date.now();
        if (now - this.lastHostActivationAt < 140) return;
        this.lastHostActivationAt = now;
        this.handleHostButton();
    }

    private onGlobalPointerUp(event: EventMouse | EventTouch): void {
        if (!this.hostButtonNode?.activeInHierarchy) return;
        const location = event.getUILocation();
        const transform = this.hostButtonNode.getComponent(UITransform);
        if (transform?.isHit(location)) this.activateHostButton();
    }

    private handleHostButton(): void {
        if (this.authority?.enabled) {
            if (this.match.phase === 'result') {
                // Keep the result card's single visible action a true restart:
                // reset the authoritative roster, then commit the new match.
                this.sendAuthorityCommand('host tran moi');
                this.sendAuthorityCommand('host bat dau nhanh');
                return;
            }
            const command = this.match.phase === 'lobby'
                ? 'host bat dau nhanh'
                : this.match.paused ? 'host tiep tuc' : 'host tam dung';
            this.sendAuthorityCommand(command);
            return;
        }
        if (this.match.phase === 'result') {
            this.resetBattle();
            this.executeHostAction('start-match');
            return;
        }
        if (this.match.phase === 'lobby') this.executeHostAction('start-match');
    }

    private executeHostAction(action: HostAction): void {
        const result = applyHostAction(this.match, action);
        if (result.accepted && result.to === 'battle' && (result.from === 'deployment' || action === 'start-match')) {
            this.applyAutomaticDeployment();
        }
        this.announce(result.message);
        this.updateHud();
    }

    private enqueueLiveEvent(event: LiveEvent): void {
        const command = liveEventToCommand(event);
        if (!command) return;
        const result = this.enqueueQueuedCommand(command);
        if (!result.accepted && result.reason === 'overflow') {
            this.announce('Hàng đợi TikTok đang đầy; sự kiện mới được bỏ qua an toàn.');
        }
    }

    private enqueueQueuedCommand(command: QueuedCommand):
        | { accepted: true }
        | { accepted: false; reason: 'stale' | 'move-rate-limit' | 'empty' | 'duplicate' | 'overflow' | 'banned' } {
        if (isPlayerBanned(this.moderation, command.playerId)) return { accepted: false, reason: 'banned' };
        const returningUnit = this.unitById.get(command.playerId);
        if (returningUnit && markReconnected(returningUnit)) {
            this.unitView.redraw(returningUnit);
            this.announce(`${returningUnit.displayName} đã tự động kết nối lại qua bình luận.`);
        }
        const admission = this.commandAdmission.admit(command, Date.now());
        if (!admission.accepted) return admission;
        return this.commandQueue.enqueue(admission.command);
    }

    private processCommandQueue(): void {
        this.commandQueue.drain(2).forEach((command) => {
            const parsed = parseCommentCommand(command.raw);
            if (parsed.kind === 'soul-contribution') {
                this.processSoulContribution(command, parsed.team);
                return;
            }
            const ownedUnit = this.unitById.get(command.playerId);
            const controlledUnit = ownedUnit ?? this.localPlayer;
            const commandTeam = this.recruitment.players[command.playerId]?.team ?? controlledUnit?.team ?? 'blue';
            const action = routePhaseCommand(this.match, this.recruitment, commandTeam, command);
            const feedbackCommand = parseCommentCommand(command.raw);
            const feedbackCell = 'cell' in feedbackCommand ? feedbackCommand.cell : undefined;
            if (action.kind === 'rejected') {
                if (feedbackCell !== undefined) this.boardView.flashCell(feedbackCell, false);
                if (controlledUnit) this.boardView.showCommandGlyph(feedbackCell ?? controlledUnit.cell, 'X', false);
                if (ownedUnit) this.unitView.flashCommand(ownedUnit.id, false);
                this.announce(action.message);
                return;
            }
            if (feedbackCell !== undefined) this.boardView.flashCell(feedbackCell, true);
            if (action.kind === 'waitlisted') {
                this.recruitment = action.recruitment;
                this.announce(`${command.displayName ?? command.playerId} đã vào hàng chờ vị trí ${this.recruitment.waitlist.length}.`);
                this.updateHud();
                return;
            }
            if (action.kind === 'recruited') {
                this.recruitment = action.recruitment;
                let recruitedUnit = this.unitById.get(command.playerId);
                if (!recruitedUnit) {
                    recruitedUnit = this.spawnUnit(
                        action.player.playerId,
                        action.player.displayName,
                        actorKeyForTeamRole(
                            action.player.team,
                            action.player.role,
                            this.units.filter((candidate) => candidate.team === action.player.team && candidate.role === action.player.role).length,
                        ),
                        action.player.team,
                        action.player.role,
                        this.findRecruitmentCell(action.player.team),
                        false,
                        'viewer',
                    );
                    const recruitedNode = this.unitView.getNode(recruitedUnit.id);
                    if (recruitedNode) this.effects.playOn('spawn', recruitedNode);
                } else {
                    const previousActorKey = recruitedUnit.actorKey;
                    recruitedUnit.team = action.player.team;
                    configureUnitRole(recruitedUnit, action.player.role);
                    if (previousActorKey !== recruitedUnit.actorKey) {
                        this.unitView.remove(recruitedUnit.id);
                        this.unitView.create(recruitedUnit, this.cellPosition(recruitedUnit.cell));
                    }
                    recruitedUnit.cell = this.findRecruitmentCell(action.player.team, recruitedUnit.id);
                    recruitedUnit.destination = recruitedUnit.cell;
                    this.unitView.setPosition(recruitedUnit.id, this.cellPosition(recruitedUnit.cell));
                    this.unitView.redraw(recruitedUnit);
                }
                recruitedUnit.controller = 'viewer';
                recruitedUnit.isOnline = true;
                recruitedUnit.deploymentChosen = isCombatPhase(this.match);
                recruitedUnit.spawnProtectionRemaining = isCombatPhase(this.match) ? 2 : recruitedUnit.spawnProtectionRemaining;
                this.announce(`${action.player.displayName}: ${action.player.team === 'blue' ? 'PHE XANH' : 'PHE ĐỎ'} · ${roleDisplayName(action.player.role)}.`);
                this.unitView.flashCommand(recruitedUnit.id, true);
                if (action.followUpRaw && isCombatPhase(this.match)) {
                    this.issueRawCommand(action.followUpRaw, recruitedUnit);
                }
                this.updateHud();
                return;
            }
            if (action.kind === 'deployed') {
                if (!controlledUnit) return;
                if (this.blockedCells(controlledUnit).has(action.cell)) {
                    this.boardView.flashCell(action.cell, false);
                    this.announce(`Ô ${action.cell} đã có nhân vật khác.`);
                    return;
                }
                controlledUnit.cell = action.cell;
                controlledUnit.destination = action.cell;
                controlledUnit.path = [];
                controlledUnit.deploymentChosen = true;
                this.unitView.setPosition(controlledUnit.id, this.cellPosition(action.cell));
                this.unitView.flashCommand(controlledUnit.id, true);
                this.announce(`Đã triển khai ${controlledUnit.displayName} tại ô ${action.cell}.`);
                return;
            }
            if (!controlledUnit) return;
            this.unitView.flashCommand(controlledUnit.id, feedbackCommand.kind !== 'invalid');
            this.issueRawCommand(action.raw, controlledUnit);
        });
    }

    private processSoulContribution(command: QueuedCommand, explicitTeam?: Team): void {
        if (!isCombatPhase(this.match)) {
            this.announce('Linh Hồn Hỗ Trợ chỉ nhận điểm khi trận đấu đang diễn ra.');
            return;
        }
        const lockedTeam = this.recruitment.players[command.playerId]?.team;
        const team = selectSoulTeam(this.match.soul, this.units, command.playerId, explicitTeam ?? lockedTeam);
        const result = contributeSoul(this.match.soul, this.units, command.playerId, team, command.receivedAtMs);
        if (!result.accepted) {
            this.announce(result.reason === 'has-character'
                ? 'Người đã có nhân vật không thể góp Linh Hồn Hỗ Trợ.'
                : `Mỗi tài khoản chỉ góp 1 điểm mỗi 10 giây · chờ ${result.retryAfterSeconds}s.`);
            return;
        }
        if (!result.activation) {
            this.announce(`${command.displayName ?? command.playerId} góp Linh Hồn cho phe ${team === 'blue' ? 'XANH' : 'ĐỎ'} · ${result.meter}/100.`);
            return;
        }
        result.activation.affected.forEach((unit) => {
            this.unitView.redraw(unit);
            const node = this.unitView.getNode(unit.id);
            if (node) this.effects.playOn('shield', node, 5);
        });
        this.effects.playAt('spawn', this.cellPosition(team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL), 1.2);
        this.playSfx('reward');
        this.announce(`LINH HỒN PHE ${team === 'blue' ? 'XANH' : 'ĐỎ'} BÙNG NỔ: khiên nhỏ và +10% tốc chạy trong 5 giây!`);
    }

    private applyAutomaticDeployment(): void {
        planAutomaticDeployment(this.units).forEach(({ unit, cell }) => {
            unit.cell = cell;
            unit.destination = cell;
            unit.path = [];
            this.unitView.setPosition(unit.id, this.cellPosition(cell));
        });
    }

    private issueRawCommand(raw: string, actor: UnitState): void {
        if (this.match.ended) {
            this.announce('Trận đã kết thúc — bấm CHƠI LẠI.');
            return;
        }
        const command = parseCommentCommand(raw);
        switch (command.kind) {
            case 'move':
                this.boardView.showMoveArrow(actor.cell, command.cell);
                this.moveUnit(actor, command.cell);
                this.announce(`Đã nhận lệnh: di chuyển đến ô ${command.cell}.`);
                break;
            case 'ability':
                this.castAbility(actor, command.ability, command.cell);
                break;
            case 'retreat':
                this.moveUnit(actor, actor.team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL);
                this.announce('Đang rút về nhà chính phe Xanh.');
                break;
            case 'hold':
                actor.path = [];
                actor.holdPosition = true;
                this.playUnitAnimation(actor, 'Stand', true);
                this.announce(`Giữ vị trí tại ô ${actor.cell}.`);
                break;
            case 'follow-tank': {
                const tank = this.units.find((unit) => unit.team === actor.team && unit.role === 'tank' && unit.hp > 0);
                if (tank) this.moveUnit(actor, tank.cell);
                this.announce('Đang theo đỡ đòn gần nhất.');
                break;
            }
            case 'protect':
                this.moveUnit(actor, MVP_CONTROL_CELL);
                this.announce('Đang bảo vệ tuyến giữa.');
                break;
            case 'recruit':
                this.announce('Đội hình đã khóa; chỉ có thể chọn phe và vai trò trong Tuyển quân.');
                break;
            case 'change-role': {
                const previousActorKey = actor.actorKey;
                const result = changeRoleWhileDead(actor, command.role);
                if (previousActorKey !== actor.actorKey) {
                    this.unitView.remove(actor.id);
                    this.unitView.create(actor, this.cellPosition(actor.cell));
                }
                this.unitView.redraw(actor);
                this.announce(result.message);
                break;
            }
            case 'supply-vote': {
                const accepted = castSupplyVote(this.match.supply, actor.team, actor.id, command.choice);
                this.announce(accepted
                    ? `${actor.displayName} đã vote ${command.choice.toUpperCase()} cho phe.`
                    : 'Thanh Tiếp Viện chưa mở biểu quyết.');
                break;
            }
            case 'donate':
                this.applyDonate(command.effect, command.cell, actor);
                break;
            case 'invalid':
                this.boardView.showCommandGlyph(actor.cell, 'X', false);
                this.unitView.flashCommand(actor.id, false);
                this.announce(command.reason);
                break;
        }
    }

    private moveUnit(unit: UnitState, destination: number): void {
        if (MAPS[this.match.mapId].blockedCells.includes(destination)) {
            this.announce(`Ô ${destination} là địa hình không thể đi vào trên bản đồ này.`);
            return;
        }
        if (unit.hp <= 0) {
            unit.destination = destination;
            this.announce('Đã lưu lệnh; sẽ di chuyển sau khi hồi sinh.');
            return;
        }
        clearCombatLeash(unit);
        unit.destination = destination;
        unit.holdPosition = false;
        unit.path = planUnitPath(unit, destination, this.units, MAPS[this.match.mapId].blockedCells);
        if (unit.path.length > 0) {
            this.playUnitAnimation(unit, 'Run', true);
            if (unit.isLocalPlayer) this.playSfx('move');
        }
    }

    private isVisualCellReserved(cell: number, exceptUnitId?: string): boolean {
        return this.visualCellReservations.isReserved(cell, exceptUnitId);
    }

    private reserveVisualCell(cell: number, unitId: string, duration: number): void {
        this.visualCellReservations.reserve(cell, unitId, duration);
    }

    private blockedCells(except: UnitState, includeVisualReservations = false): Set<number> {
        const blocked = occupiedCells(this.units, except);
        MAPS[this.match.mapId].blockedCells.forEach((cell) => blocked.add(cell));
        if (includeVisualReservations) {
            this.visualCellReservations.forEach((cell, reservation) => {
                if (reservation.unitId !== except.id) blocked.add(cell);
            });
        }
        return blocked;
    }

    private repairLivingCellOverlaps(): void {
        const corrections = resolveLivingCellOverlaps(
            this.units,
            MAPS[this.match.mapId].blockedCells,
        );
        corrections.forEach(({ unit, from }) => {
            this.reserveVisualCell(from, unit.id, AUTHORITY_MOVE_TWEEN_SECONDS);
            this.unitView.setPosition(unit.id, this.cellPosition(unit.cell));
            this.unitView.redraw(unit);
        });
    }

    private updateUnitStatuses(unit: UnitState, dt: number): void {
        const hadStun = unit.stunRemaining > 0;
        const hadSlow = unit.slowRemaining > 0;
        const hadReduction = unit.damageReductionRemaining > 0;
        const hadCombatBuff = unit.combatBuffRemaining > 0;
        const hadSanctuary = unit.sanctuaryRemaining > 0;
        unit.supplySpeedRemaining = Math.max(0, unit.supplySpeedRemaining - dt);
        unit.soulSpeedRemaining = Math.max(0, unit.soulSpeedRemaining - dt);
        unit.stunRemaining = Math.max(0, unit.stunRemaining - dt);
        unit.slowRemaining = Math.max(0, unit.slowRemaining - dt);
        unit.damageReductionRemaining = Math.max(0, unit.damageReductionRemaining - dt);
        if (unit.damageReductionRemaining <= 0) unit.damageReduction = 0;
        unit.combatBuffRemaining = Math.max(0, unit.combatBuffRemaining - dt);
        if (unit.combatBuffRemaining <= 0) {
            unit.attackSpeedMultiplier = 1;
            unit.lifeSteal = 0;
        }
        unit.tauntRemaining = Math.max(0, unit.tauntRemaining - dt);
        if (unit.tauntRemaining <= 0) unit.tauntedById = undefined;
        unit.sanctuaryRemaining = Math.max(0, unit.sanctuaryRemaining - dt);
        if (unit.sanctuaryRemaining <= 0) unit.sanctuarySaveAvailable = false;
        if (
            (hadStun && unit.stunRemaining <= 0)
            || (hadSlow && unit.slowRemaining <= 0)
            || (hadReduction && unit.damageReductionRemaining <= 0)
            || (hadCombatBuff && unit.combatBuffRemaining <= 0)
            || (hadSanctuary && unit.sanctuaryRemaining <= 0)
        ) this.unitView.redraw(unit);
    }

    private updateSummonBehavior(unit: UnitState, dt: number): boolean {
        if (unit.controller !== 'summon' || !unit.reinforcementType) return true;
        unit.expiresRemaining = Math.max(0, unit.expiresRemaining - dt);
        unit.summonAbilityCooldown = Math.max(0, unit.summonAbilityCooldown - dt);
        if (unit.expiresRemaining <= 0) {
            const position = this.unitView.getPosition(unit.id);
            unit.hp = 0;
            clearCombatLeash(unit);
            this.unitView.redraw(unit);
            if (position) this.effects.playAt('death', position);
            return false;
        }
        if (unit.reinforcementType === 'giant-beast') {
            const shielded = resolveGiantRoar(unit, this.units);
            shielded.forEach((ally) => {
                this.unitView.redraw(ally);
                const node = this.unitView.getNode(ally.id);
                if (node) this.effects.playOn('shield', node, 5);
            });
            if (shielded.length > 0) {
                this.playUnitAnimation(unit, 'AbilityR', false);
                this.announce('Chiến Thú GẦM TRẬN: tạo khiên cho ba đồng minh yếu máu!');
            }
            if (unit.summonAbilityCooldown <= 0) {
                const occupied = this.blockedCells(unit);
                const hits = resolveGiantStomp(unit, this.units, occupied);
                hits.forEach(({ target, amount, pushedCell }) => {
                    this.damage(target, amount, unit);
                    if (target.hp <= 0 || pushedCell === null) return;
                    const safePushedCell = findNearestFreeCell(
                        pushedCell,
                        this.units,
                        target,
                        MAPS[this.match.mapId].blockedCells,
                        (cell) => !this.isVisualCellReserved(cell, target.id),
                    );
                    if (safePushedCell === null) return;
                    const originCell = target.cell;
                    target.cell = safePushedCell;
                    target.path = target.destination === safePushedCell
                        ? []
                        : planUnitPath(target, target.destination, this.units, MAPS[this.match.mapId].blockedCells);
                    this.reserveVisualCell(originCell, target.id, PUSH_MOVE_TWEEN_SECONDS);
                    this.unitView.tweenTo(target.id, this.cellPosition(safePushedCell), PUSH_MOVE_TWEEN_SECONDS);
                });
                if (hits.length > 0) {
                    const node = this.unitView.getNode(unit.id);
                    if (node) this.effects.playOn('attack', node);
                    this.boardView.emphasizeImpact(1.4);
                    this.playUnitAnimation(unit, 'AbilityE', false);
                    this.announce('Chiến Thú DẬM ĐẤT: gây sát thương và đẩy lùi kẻ địch!');
                }
                unit.summonAbilityCooldown = GIANT_BEAST_STOMP_INTERVAL_SECONDS;
            }
            return true;
        }
        if (unit.summonAbilityCooldown > 0) return true;
        if (unit.reinforcementType === 'stone-guardian') {
            this.units.filter((enemy) => (
                enemy.team !== unit.team && enemy.hp > 0 && gridDistance(enemy.cell, unit.cell) <= 1
            )).slice(0, 3).forEach((enemy) => {
                enemy.tauntedById = unit.id;
                enemy.tauntRemaining = Math.max(enemy.tauntRemaining, 1.5);
            });
            this.units.filter((ally) => (
                ally.team === unit.team && ally.hp > 0 && ally.controller !== 'summon' && gridDistance(ally.cell, unit.cell) <= 1
            )).slice(0, 3).forEach((ally) => {
                ally.shield = Math.max(ally.shield, ally.maxHp * 0.03);
                this.unitView.redraw(ally);
            });
            unit.summonAbilityCooldown = 6;
        }
        if (unit.reinforcementType === 'healing-spirit') {
            const ally = this.units.filter((candidate) => (
                candidate.team === unit.team && candidate.hp > 0 && candidate.controller !== 'summon'
            )).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
            if (ally) {
                ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.06);
                ally.shield = Math.max(ally.shield, ally.maxHp * 0.03);
                this.unitView.redraw(ally);
                const allyNode = this.unitView.getNode(ally.id);
                if (allyNode) this.effects.playOn('heal', allyNode);
            }
            unit.summonAbilityCooldown = 5;
        }
        return true;
    }

    private updateUnitMovement(unit: UnitState): void {
        if (unit.stunRemaining > 0 || unit.moveCooldown > 0 || unit.path.length === 0) return;
        const next = unit.path[0];
        if (this.isVisualCellReserved(next, unit.id)) return;
        const blocked = this.blockedCells(unit);
        if (blocked.has(next)) {
            unit.path = refreshBlockedPath(unit, this.units, MAPS[this.match.mapId].blockedCells);
            return;
        }

        this.unitView.faceTowards(unit.id, this.cellPosition(next));

        const originCell = unit.cell;
        unit.path.shift();
        unit.cell = next;
        unit.moveCooldown = (unit.role === 'tank' ? 0.42 : 0.32)
            * (unit.slowRemaining > 0 ? 1.5 : 1)
            / (
                movementSpeedMultiplier(unit, this.units)
                * unit.auraMoveSpeed
                * (unit.supplySpeedRemaining > 0 ? 1.12 : 1)
                * (unit.soulSpeedRemaining > 0 ? SOUL_SPEED_MULTIPLIER : 1)
                * lastStandMoveMultiplier(this.match.comeback, unit)
            );
        const portalEntrance = unit.cell;
        const portalExit = tryTraversePortal(this.match.neutral, unit, this.blockedCells(unit, true));
        if (portalExit !== null) {
            unit.cell = portalExit;
            unit.path = unit.destination === portalExit
                ? []
                : planUnitPath(unit, unit.destination, this.units, MAPS[this.match.mapId].blockedCells);
            this.unitView.setPosition(unit.id, this.cellPosition(portalExit));
            this.effects.playAt('spawn', this.cellPosition(portalEntrance), 0.8);
            this.effects.playAt('spawn', this.cellPosition(portalExit), 0.8);
            this.announce(`${unit.displayName} đi qua cổng từ ô ${portalEntrance} đến ô ${portalExit}.`);
        } else {
            this.reserveVisualCell(originCell, unit.id, UNIT_MOVE_TWEEN_SECONDS);
            this.unitView.tweenTo(unit.id, this.cellPosition(unit.cell), UNIT_MOVE_TWEEN_SECONDS);
        }
        if (unit.path.length === 0) this.playUnitAnimation(unit, 'Stand', true);
    }

    private updateUnitCombat(unit: UnitState): void {
        if (unit.stunRemaining > 0 || unit.attackCooldown > 0) return;
        const previousTarget = unit.targetId
            ? this.unitById.get(unit.targetId)
            : undefined;
        const enemy = selectCombatTarget(this.units, unit, unit.attackRange);
        if (!enemy) {
            const structure = findAttackableStructure(this.structures, unit);
            if (structure) {
                beginCombatLeash(unit);
                unit.path = [];
                unit.attackCooldown = (unit.role === 'marksman' ? 1.05 : 1.3)
                    / Math.max(0.1, unit.attackSpeedMultiplier * basicAttackSpeedMultiplier(unit));
                if (unit.spawnProtectionRemaining > 0) {
                    unit.spawnProtectionRemaining = 0;
                    this.unitView.redraw(unit);
                }
                this.playUnitAnimation(unit, 'Attack', false);
                const structureTargetPosition = this.cellPosition(structure.cell);
                if (isRangedBasicAttackRole(unit.role)) {
                    this.unitView.rangedAttackEmphasis(unit.id, structureTargetPosition, unit.role);
                } else {
                    this.unitView.attackEmphasis(unit.id, structureTargetPosition, unit.role);
                }
                const result = damageStructure(
                    this.structures,
                    structure.id,
                    unit.attackDamage * (1 + unit.buffDamage + unit.auraDamageBuff) * basicAttackDamageMultiplier(unit, this.units),
                );
                this.structures = result.structures;
                const position = this.cellPosition(structure.cell);
                const attackFeedback = basicAttackFeedback(unit.role);
                const projectilePlayed = this.playBasicAttackProjectile(unit, position, () => {
                    this.effects.playAt(
                        result.destroyed ? 'death' : 'attack',
                        position,
                        result.destroyed ? 1 : attackFeedback.impactDuration,
                        result.destroyed ? 1 : attackFeedback.impactScale,
                    );
                });
                if (!projectilePlayed) {
                    this.effects.playAt(
                        result.destroyed ? 'death' : 'attack',
                        position,
                        result.destroyed ? 1 : attackFeedback.impactDuration,
                        result.destroyed ? 1 : attackFeedback.impactScale,
                    );
                }
                if (result.destroyed) {
                    this.playSfx('reward');
                    this.announce(`${structure.type === 'flag' ? 'Cờ Chiến Đấu' : 'Trạm Hồi Phục'} phe ${structure.team === 'blue' ? 'XANH' : 'ĐỎ'} đã bị phá!`);
                }
                return;
            }
            const decision = decideChase(unit, previousTarget);
            if (decision.kind === 'chase' && unit.path.length === 0) {
                unit.path = planUnitPath(unit, decision.destination, this.units, MAPS[this.match.mapId].blockedCells);
                if (unit.path.length > 0) this.playUnitAnimation(unit, 'Run', true);
            }
            if (decision.kind === 'return') {
                clearCombatLeash(unit);
                unit.destination = decision.destination;
                unit.path = planUnitPath(unit, decision.destination, this.units, MAPS[this.match.mapId].blockedCells);
                if (unit.path.length > 0) this.playUnitAnimation(unit, 'Run', true);
            }
            return;
        }
        beginCombatLeash(unit);
        unit.path = [];
        recordBasicAttack(unit, enemy);
        unit.attackCooldown = (unit.role === 'marksman' ? 1.05 : 1.3)
            / Math.max(0.1, unit.attackSpeedMultiplier * basicAttackSpeedMultiplier(unit));
        if (unit.spawnProtectionRemaining > 0) {
            unit.spawnProtectionRemaining = 0;
            this.unitView.redraw(unit);
        }
        this.playUnitAnimation(unit, 'Attack', false);
        const enemyTargetPosition = this.cellPosition(enemy.cell);
        if (isRangedBasicAttackRole(unit.role)) {
            this.unitView.rangedAttackEmphasis(unit.id, enemyTargetPosition, unit.role);
        } else {
            this.unitView.attackEmphasis(unit.id, enemyTargetPosition, unit.role);
        }
        const targetPosition = this.unitView.getPosition(enemy.id) ?? this.cellPosition(enemy.cell);
        const damageAmount = unit.attackDamage
            * (1 + unit.buffDamage + unit.auraDamageBuff)
            * basicAttackDamageMultiplier(unit, this.units);
        const attackFeedback = basicAttackFeedback(unit.role);
        const resolveUnitHit = (): void => {
            if (enemy.hp <= 0) return;
            this.damage(enemy, damageAmount, unit, 0, attackFeedback.reactionStrength);
            const targetNode = this.unitView.getNode(enemy.id);
            if (targetNode?.active) {
                this.effects.playOn('attack', targetNode, attackFeedback.impactDuration, attackFeedback.impactScale);
            } else {
                this.effects.playAt('attack', targetPosition, attackFeedback.impactDuration, attackFeedback.impactScale);
            }
        };
        const projectilePlayed = this.playBasicAttackProjectile(unit, targetPosition, resolveUnitHit);
        if (!projectilePlayed) resolveUnitHit();
    }

    private playBasicAttackProjectile(attacker: UnitState, targetPosition: Vec3, onImpact: () => void): boolean {
        // Melee units resolve their impact directly. Avoid entering the
        // projectile pool at all instead of asking it to reject a non-ranged
        // role and then falling back on the same frame.
        if (!isRangedBasicAttackRole(attacker.role)) return false;
        const sourcePosition = this.unitView.getPosition(attacker.id) ?? this.cellPosition(attacker.cell);
        const generation = this.matchGeneration;
        // A pooled projectile can finish its tween on the same frame a match
        // resets. Keep the visual pool reusable, but never let that stale shot
        // mutate the newly-created roster or spawn a ghost damage number.
        return this.basicProjectiles.play(attacker.role, sourcePosition, targetPosition, () => {
            if (!isCurrentMatchGeneration(generation, this.matchGeneration)) return;
            onImpact();
        });
    }

    private nearestEnemy(unit: UnitState, maxRange = Number.POSITIVE_INFINITY): UnitState | undefined {
        return findNearestEnemy(this.units, unit, maxRange);
    }

    private damage(target: UnitState, amount: number, source?: UnitState, feedbackDelay = 0, reactionStrength = 1): void {
        const generation = this.matchGeneration;
        const deathPosition = this.unitView.getPosition(target.id);
        const sourcePosition = source ? this.unitView.getPosition(source.id) : undefined;
        const result = applyDamage(target, amount);
        const appliedDamage = result.hpDamage + result.absorbed;
        if (result.killed) {
            // UnitView keeps a defeated actor visible for its die animation;
            // keep the logical cell reserved for that same visual window.
            this.reserveVisualCell(
                target.cell,
                target.id,
                Math.max(DEATH_CELL_OCCUPANCY_SECONDS, feedbackDelay + DEATH_CELL_OCCUPANCY_SECONDS),
            );
        }
        const playDamageFeedback = (): void => {
            if (!isCurrentMatchGeneration(generation, this.matchGeneration)) return;
            if (!deathPosition || appliedDamage <= 0) return;
            this.combatFx.playDamageNumber(deathPosition, appliedDamage, result.killed);
            if (result.killed) {
                if (target.isLocalPlayer || source?.isLocalPlayer) {
                    this.combatFx.playKillLabel(deathPosition, source?.team ?? target.team);
                    this.boardView.focusCell(target.cell, 0.90);
                    this.unitView.focusMoment(source?.isLocalPlayer ? source.id : target.id);
                }
                this.unitView.deathReact(target.id, sourcePosition);
                this.effects.playAt('death', deathPosition);
            } else {
                this.unitView.hitReact(target.id, sourcePosition, reactionStrength);
            }
        };
        this.gainEnergy(target, appliedDamage * ENERGY_FROM_DAMAGE_TAKEN);
        if (source) {
            this.gainEnergy(source, appliedDamage * ENERGY_FROM_DAMAGE_DEALT);
            if (source.lifeSteal > 0 && source.hp > 0) {
                source.hp = Math.min(source.maxHp, source.hp + appliedDamage * source.lifeSteal);
                this.unitView.redraw(source);
            }
        }
        this.grantContribution(target, appliedDamage * 0.15);
        if (source) this.grantContribution(source, appliedDamage * 0.5 + (result.killed ? 25 : 0));
        this.unitView.redraw(target);
        if (feedbackDelay > 0) this.feedbackScheduler.schedule(playDamageFeedback, feedbackDelay, 2);
        else playDamageFeedback();

        if (result.killed) {
            if (source) this.match.kills[source.team] += 1;
            if (target.reinforcementType === 'giant-beast' && source && source.team !== target.team) {
                const rewarded = applyGiantKillReward(this.units, source.team);
                rewarded.forEach((unit) => this.unitView.redraw(unit));
                this.playSfx('reward');
                this.announce(`Phe ${source.team === 'blue' ? 'XANH' : 'ĐỎ'} hạ Chiến Thú: +10 năng lượng, Điểm Đóng Góp và tăng tốc 3 giây!`);
            }
            target.path = [];
            target.targetId = undefined;
            target.targetLockRemaining = 0;
            clearCombatLeash(target);
            target.stunRemaining = 0;
            target.slowRemaining = 0;
            target.damageReduction = 0;
            target.damageReductionRemaining = 0;
            target.attackSpeedMultiplier = 1;
            target.lifeSteal = 0;
            target.combatBuffRemaining = 0;
            target.tauntedById = undefined;
            target.tauntRemaining = 0;
            target.sanctuaryRemaining = 0;
            target.sanctuarySaveAvailable = false;
            target.passiveDamageReduction = 0;
            target.fighterComboTargetId = undefined;
            target.fighterComboStacks = 0;
            target.fighterComboRemaining = 0;
            target.deaths += 1;
            const baseRespawn = [5, 8, 12, 17, 23, 30][Math.min(target.deaths - 1, 5)] ?? 35;
            target.respawnRemaining = target.controller === 'summon'
                ? 0
                : this.match.phase === 'overtime' ? baseRespawn * 1.5 : baseRespawn;
            this.announce(`${target.displayName} đã bị hạ gục.`);
        }
    }

    private grantContribution(unit: UnitState, amount: number): void {
        const progression = addContribution(unit, amount);
        if (progression.levelsGained > 0) {
            this.announce(`${unit.displayName} đạt cấp ${progression.level}.`);
            this.unitView.redraw(unit);
            const node = this.unitView.getNode(unit.id);
            if (node) this.effects.playOn('level-up', node, 1.5);
        }
    }

    private gainEnergy(unit: UnitState, amount: number): void {
        unit.energy = Math.min(
            100,
            unit.energy + Math.max(0, amount) * energyRecoveryMultiplier(this.match.comeback, unit.team),
        );
    }

    private applyDonate(effect: DonateEffect, targetCell: number | undefined, donor: UnitState): void {
        if (!isDonateEnabled(this.moderation, effect)) {
            this.announce(`Host đang tắt loại quà ${effect.toUpperCase()}.`);
            return;
        }
        if (
            (effect === 'flag' || effect === 'station')
            && targetCell !== undefined
            && MAPS[this.match.mapId].blockedCells.includes(targetCell)
        ) {
            this.announce(`Không thể dựng công trình trên địa hình chặn tại ô ${targetCell}.`);
            return;
        }
        const nowMs = Date.now();
        const resolution = resolveDonate(this.units, donor, effect, targetCell, {
            budget: this.donateBudget,
            nowMs,
            effectiveness: this.moderation.donateMultiplier * (this.match.phase === 'overtime' && effect === 'heal' ? 0.8 : 1),
        });
        if (!resolution.accepted) {
            this.announce(resolution.message);
            return;
        }
        if (resolution.giantCell !== undefined) {
            const request = requestGiantBeast(this.match.giantBeasts, this.units, donor.team, resolution.giantCell);
            if (!request.accepted) {
                this.announce(request.message);
                return;
            }
            const supplyOpened = addSupply(this.match.supply, donor.team, SUPPLY_GAIN_BY_EFFECT.giant);
            this.announce(supplyOpened
                ? `${request.message} · TIẾP VIỆN ĐÃ ĐẦY: vote heal/shield/speed!`
                : request.message);
            this.updateHud();
            this.combatFx.playDonate('giant', this.cellPosition(resolution.giantCell), donor.team);
            return;
        }
        if (resolution.structureType && this.structures.some((structure) => (
            structure.team === donor.team && structure.type === resolution.structureType
        ))) {
            this.announce('Phe đã có một công trình cùng loại đang hoạt động.');
            return;
        }
        const supplyOpened = addSupply(this.match.supply, donor.team, SUPPLY_GAIN_BY_EFFECT[effect]);
        const donateMessage = supplyOpened
            ? `${resolution.message} · TIẾP VIỆN ĐÃ ĐẦY: vote heal/shield/speed!`
            : resolution.message;
        if (resolution.structureType) {
            const alreadyActive = this.structures.some((structure) => (
                structure.team === donor.team && structure.type === resolution.structureType
            ));
            if (alreadyActive) {
                this.announce('Phe đã có một công trình cùng loại đang hoạt động.');
                return;
            }
            const cell = targetCell ?? donor.cell;
            this.structures = placeStructure(
                this.structures,
                `structure-${this.structureSequence++}`,
                resolution.structureType,
                donor.team,
                cell,
            );
            this.donateBudget.recordStructure(donor.team, resolution.structureType, nowMs);
            if (resolution.structureType === 'station') this.effects.playAt('station', this.cellPosition(cell), 12);
            this.combatFx.playDonate(effect, this.cellPosition(cell), donor.team);
            this.playSfx('reward');
            this.announce(donateMessage);
            this.updateHud();
            return;
        }
        if (effect === 'heal' && resolution.totalApplied > 0) {
            this.grantContribution(donor, resolution.totalApplied * 0.4);
        }
        resolution.affected.forEach((unit) => {
            this.unitView.redraw(unit);
            const targetNode = this.unitView.getNode(unit.id);
            if (!targetNode) return;
            if (effect === 'heal') this.effects.playOn('heal', targetNode);
            if (effect === 'shield') this.effects.playOn('shield', targetNode, 6);
            const position = this.unitView.getPosition(unit.id);
            if (position) this.combatFx.playDonate(effect, position, donor.team);
        });
        if (resolution.summonCell === undefined) {
            this.playSfx('reward');
            this.announce(donateMessage);
            return;
        }
        const summonSpec = REINFORCEMENTS[resolution.reinforcementType ?? 'stone-guardian'];
        const summonId = `summon-${Date.now()}`;
        const summonSpawnCell = findNearestFreeCell(
            summonSpec.deployAtTarget
                ? resolution.summonCell
                : donor.team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL,
            this.units,
            undefined,
            MAPS[this.match.mapId].blockedCells,
        );
        if (summonSpawnCell === null) {
            this.announce('Không còn ô trống để triệu hồi viện quân.');
            return;
        }
        const summon = this.spawnUnit(
            summonId,
            summonSpec.displayName,
            summonSpec.actorByTeam[donor.team],
            donor.team,
            summonSpec.role,
            summonSpawnCell,
            false,
            'summon',
            summonSpec.type,
        );
        summon.maxHp *= summonSpec.hpMultiplier;
        summon.hp = summon.maxHp;
        summon.attackDamage = ROLE_STATS.fighter.attackDamage * summonSpec.damageMultiplier;
        summon.reinforcementType = summonSpec.type;
        summon.expiresRemaining = summonSpec.durationSeconds;
        summon.summonAbilityCooldown = summonSpec.type === 'stone-guardian' ? 1.5 : 5;
        this.playUnitAnimation(summon, summonSpec.spawnAnimation, false);
        const summonNode = this.unitView.getNode(summon.id);
        if (summonNode) {
            this.effects.playOn('spawn', summonNode);
            this.combatFx.playDonate('summon', this.cellPosition(resolution.summonCell), donor.team);
        }
        this.moveUnit(summon, resolution.summonCell);
        this.playSfx('reward');
        this.announce(donateMessage);
    }

    private castAbility(caster: UnitState, ability: AbilityKey, targetCell?: number): boolean {
        const generation = this.matchGeneration;
        const requestedTarget = isValidCell(targetCell as number) ? targetCell : undefined;
        const target = requestedTarget ?? this.nearestEnemy(caster)?.cell ?? MVP_CONTROL_CELL;
        const resolution = resolveAbility(ability, caster, this.units, target);
        if (!resolution.accepted) {
            this.boardView.flashCell(target, false);
            this.boardView.showCommandGlyph(target, 'X', false);
            this.unitView.flashCommand(caster.id, false);
            this.announce(resolution.message);
            return false;
        }
        const impact = skillImpact(caster.role, ability);
        // Commands without an explicit cell (for example plain `Q` from a
        // comment) still need their recovered VFX to land on the unit that
        // the authoritative resolution actually affected. This matters most
        // for support skills, whose target is often an ally near the chosen
        // enemy cell rather than the enemy itself.
        const resolvedVisualTarget = [
            resolution.damage[0]?.target,
            resolution.healing.find(({ target: unit }) => unit.id !== caster.id)?.target,
            resolution.shields.find(({ target: unit }) => unit.id !== caster.id)?.target,
            resolution.statuses.find(({ target: unit }) => unit.id !== caster.id)?.target,
            resolution.healing[0]?.target,
            resolution.shields[0]?.target,
            resolution.statuses[0]?.target,
        ].find((unit): unit is UnitState => Boolean(unit));
        const visualTargetCell = targetCell === undefined
            ? resolvedVisualTarget?.cell ?? caster.cell
            : target;
        if (caster.isLocalPlayer) {
            const primaryTarget = resolution.damage[0]?.target
                ?? resolution.statuses.find((status) => status.target.team !== caster.team)?.target;
            if (primaryTarget) this.unitView.setPrimaryTarget(primaryTarget.id, 1.8);
        }
        const cinematic = abilityCinematic(ability);
        const affectedCells = [
            ...resolution.damage.map(({ target: unit }) => unit.cell),
            ...resolution.statuses.map(({ target: unit }) => unit.cell),
            ...resolution.healing.map(({ target: unit }) => unit.cell),
            ...resolution.shields.map(({ target: unit }) => unit.cell),
        ];
        this.boardView.showSkillTelegraph(
            skillTelegraphCells(ability, target, affectedCells),
            ability,
            impact.delay,
            caster.team,
            caster.cell,
            isRangedBasicAttackRole(caster.role),
        );
        this.boardView.flashCell(target, true);
        this.boardView.showCommandGlyph(target, ability, true);
        if (ability === 'R') {
            const castFeedback = ultimateCastFeedback(caster.role);
            const casterNode = this.unitView.getNode(caster.id);
            if (casterNode) {
                this.effects.playOn(castFeedback.effect, casterNode, castFeedback.duration, castFeedback.scale);
            }
            this.combatFx.playUltimateBurst(this.cellPosition(visualTargetCell), caster.team);
            if (caster.isLocalPlayer) {
                this.unitView.focusMoment(caster.id);
            } else {
                this.boardView.emphasizeImpact(0.72);
            }
        }
        if (caster.isLocalPlayer) {
            // Release the framing immediately before the authored hit. Without
            // this, delayed ranged ultimates lose their focal point before the
            // recovered impact/bolt is visible on a phone-sized viewport.
            const releaseDelay = Math.max(0.04, impact.delay - 0.29);
            this.boardView.focusCell(target, cinematic.focusIntensity, releaseDelay);
        }
        const playImpactCinematic = (): void => {
            if (!isCurrentMatchGeneration(generation, this.matchGeneration)) return;
            if (caster.isLocalPlayer) this.boardView.emphasizeImpact(cinematic.impactIntensity);
        };
        if (impact.delay > 0) this.feedbackScheduler.schedule(playImpactCinematic, impact.delay, 2);
        else playImpactCinematic();
        if (caster.spawnProtectionRemaining > 0) {
            caster.spawnProtectionRemaining = 0;
            this.unitView.redraw(caster);
        }
        if (resolution.energyCost) caster.energy = Math.max(0, caster.energy - resolution.energyCost);
        this.unitView.redraw(caster);
        this.unitView.flashAbility(caster.id, ability);
        const abilityName = actorAbilitySpec(caster.actorKey, ability)?.name ?? ability;
        const casterVisualPosition = this.unitView.getPosition(caster.id) ?? this.cellPosition(caster.cell);
        this.combatFx.playAbilityLabel(casterVisualPosition, abilityName, caster.team, ability);
        if (ability === 'R' || caster.isLocalPlayer) {
            const focusTarget = resolvedVisualTarget;
            this.combatFocus.show(
                caster.displayName,
                resolvedVisualTarget?.displayName ?? `Ô ${visualTargetCell}`,
                ability,
                abilityName,
                caster.team,
                impact.delay,
                caster.maxHp > 0 ? caster.hp / caster.maxHp : 1,
                focusTarget?.maxHp && focusTarget.maxHp > 0 ? focusTarget.hp / focusTarget.maxHp : 1,
                focusTarget?.team ?? caster.team,
            );
        }
        const castTargetPosition = this.cellPosition(visualTargetCell);
        if (isRangedBasicAttackRole(caster.role)) {
            this.unitView.castEmphasis(caster.id, castTargetPosition, ability, caster.role);
        } else {
            this.unitView.castEmphasis(caster.id, castTargetPosition, ability, caster.role);
        }
        // The authoritative actor kit already selected the recovered Spine
        // timeline. Pass that authored animation through unchanged instead of
        // re-deriving a second Q/E/R mapping in the presentation layer.
        if (resolution.animation) this.playUnitAnimation(caster, resolution.animation, false);
        this.skillOverlays.playAbility(
            caster.role,
            ability,
            this.cellPosition(caster.cell),
            this.cellPosition(visualTargetCell),
            caster.team,
            caster.actorKey,
        );
        if (resolution.movement) {
            caster.destination = resolution.movement.destination;
            caster.path = planUnitPath(
                caster,
                resolution.movement.destination,
                this.units,
                MAPS[this.match.mapId].blockedCells,
            ).slice(0, resolution.movement.maxSteps);
        }
        resolution.statuses.forEach((status) => this.applyAbilityStatus(
            status,
            impact.delay,
            resolution.damage.length === 0 ? skillReceiveFeedback(caster.role, ability) : undefined,
            caster.team,
        ));
        resolution.healing.forEach(({ target: ally, amount }) => {
            const applied = Math.min(amount, ally.maxHp - ally.hp);
            ally.hp += applied;
            this.grantContribution(caster, applied * 0.4);
            if (caster.role === 'support') this.gainEnergy(caster, applied * ENERGY_FROM_SUPPORT_OUTPUT);
            this.unitView.redraw(ally);
            const allyNode = this.unitView.getNode(ally.id);
            if (allyNode && applied > 0) {
                this.effects.playOn('heal', allyNode);
                const position = this.unitView.getPosition(ally.id);
                if (position) this.combatFx.playHealNumber(position, applied);
            }
        });
        resolution.shields.forEach(({ target: ally, amount }) => {
            const before = ally.shield;
            ally.shield = Math.max(ally.shield, amount);
            const granted = Math.max(0, ally.shield - before);
            this.grantContribution(caster, granted * 0.25);
            if (caster.role === 'support') this.gainEnergy(caster, granted * ENERGY_FROM_SUPPORT_OUTPUT);
            this.unitView.redraw(ally);
            const allyNode = this.unitView.getNode(ally.id);
            if (allyNode) this.effects.playOn('shield', allyNode, 4);
        });
        const impactEffect = skillImpactEffect(caster.actorKey, caster.role, ability);
        const playAbilityAudio = (): void => this.audio.playAbility(
            caster.actorKey,
            caster.role,
            ability,
            caster.isLocalPlayer,
        );
        const playCurrentAbilityAudio = (): void => {
            if (!isCurrentMatchGeneration(generation, this.matchGeneration)) return;
            playAbilityAudio();
        };
        if (resolution.damage.length > 0 && impact.delay > 0) this.feedbackScheduler.schedule(playCurrentAbilityAudio, impact.delay, 1);
        else playCurrentAbilityAudio();
        resolution.damage.forEach(({ target: victim, amount }) => {
            this.damage(victim, amount, caster, impact.delay, impact.reaction);
            const playImpact = (): void => {
                if (!isCurrentMatchGeneration(generation, this.matchGeneration)) return;
                const targetPosition = this.unitView.getPosition(victim.id) ?? this.cellPosition(victim.cell);
                this.combatFx.playSkillReceive(targetPosition, skillReceiveFeedback(caster.role, ability), caster.team);
                const targetNode = this.unitView.getNode(victim.id);
                if (targetNode?.active) this.effects.playOn(impactEffect, targetNode, impact.duration, impact.scale);
            };
            if (impact.delay > 0) this.feedbackScheduler.schedule(playImpact, impact.delay, 2);
            else playImpact();
        });
        if (caster.role === 'mage' && resolution.damage.length > 0) {
            this.gainEnergy(caster, resolution.damage.length * 2);
        }
        this.announce(resolution.message);
        return true;
    }

    private applyAbilityStatus(
        status: AbilityStatus,
        visualDelay = 0,
        receiveAbility?: SkillReceiveFeedbackCue,
        sourceTeam?: Team,
    ): void {
        const generation = this.matchGeneration;
        const unit = status.target;
        const controlDuration = giantControlDuration(unit, status.duration);
        if (status.kind === 'stun') unit.stunRemaining = Math.max(unit.stunRemaining, controlDuration);
        if (status.kind === 'slow') unit.slowRemaining = Math.max(unit.slowRemaining, controlDuration);
        if (status.kind === 'damage-reduction') {
            unit.damageReduction = Math.max(unit.damageReduction, status.value ?? 0);
            unit.damageReductionRemaining = Math.max(unit.damageReductionRemaining, status.duration);
        }
        if (status.kind === 'frenzy') {
            unit.attackSpeedMultiplier = Math.max(unit.attackSpeedMultiplier, status.value ?? 1.35);
            unit.lifeSteal = Math.max(unit.lifeSteal, 0.20);
            unit.combatBuffRemaining = Math.max(unit.combatBuffRemaining, status.duration);
        }
        if (status.kind === 'taunt') {
            unit.tauntedById = status.sourceId;
            unit.tauntRemaining = Math.max(unit.tauntRemaining, controlDuration);
        }
        if (status.kind === 'cleanse') {
            unit.stunRemaining = 0;
            unit.slowRemaining = 0;
        }
        if (status.kind === 'sanctuary') {
            unit.sanctuaryRemaining = Math.max(unit.sanctuaryRemaining, status.duration);
            unit.sanctuarySaveAvailable = true;
        }
        this.unitView.redraw(unit);
        const playVisual = (): void => {
            if (!isCurrentMatchGeneration(generation, this.matchGeneration)) return;
            const node = this.unitView.getNode(unit.id);
            const position = this.unitView.getPosition(unit.id);
            if (position && receiveAbility && sourceTeam) {
                this.combatFx.playSkillReceive(position, receiveAbility, sourceTeam);
            }
            if (position) this.combatFx.playStatusLabel(position, status.kind);
            if (node?.active) {
                this.unitView.statusReact(unit.id, status.kind);
                if (status.kind === 'stun') this.effects.playOn('stun', node, Math.max(0.4, controlDuration));
                else if (status.kind === 'slow') this.effects.playOn('freeze', node, Math.max(0.6, controlDuration));
                else if (status.kind === 'frenzy') this.effects.playOn('attack-buff', node, status.duration);
                else if (status.kind === 'cleanse' || status.kind === 'sanctuary') this.effects.playOn('immunity', node, Math.max(1.2, status.duration));
                else if (status.kind === 'damage-reduction') this.effects.playOn('shield', node, status.duration);
                else if (position) this.combatFx.playStatus(position, status.kind);
            }
        };
        if (visualDelay > 0) this.feedbackScheduler.schedule(playVisual, visualDelay, 2);
        else playVisual();
    }

    private updateBots(dt: number): void {
        if (this.match.aiCooldown > 0) return;
        this.match.aiCooldown = 1.2;

        planBotOrders(this.units, this.match).forEach(({ unit, destination }) => this.moveUnit(unit, destination));
    }

    private updateBotAbility(unit: UnitState): boolean {
        if (unit.botAbilityThinkCooldown > 0) return false;
        const order = planBotAbility(unit, this.units);
        unit.botAbilityThinkCooldown = order ? 0.8 : 0.3;
        return order ? this.castAbility(unit, order.ability, order.cell) : false;
    }

    private updateControlPoint(dt: number): void {
        updateCapturePoints(this.match, this.units, dt);
    }

    private updateBases(dt: number): void {
        updateBaseHealth(this.match, this.units, dt);
    }

    private updateRespawn(unit: UnitState, dt: number): void {
        if (unit.hp > 0 || unit.respawnRemaining <= 0) return;
        unit.respawnRemaining -= dt;
        if (unit.respawnRemaining > 0) return;

        unit.hp = unit.maxHp;
        unit.spawnProtectionRemaining = 2;
        unit.botAbilityThinkCooldown = 0.45;
        unit.energy = Math.max(0, unit.energy - 25);
        const respawnCell = findNearestFreeCell(
            unit.team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL,
            this.units,
            unit,
            MAPS[this.match.mapId].blockedCells,
            (cell) => !this.isVisualCellReserved(cell, unit.id),
        );
        if (respawnCell === null) {
            unit.respawnRemaining = 0.1;
            unit.hp = 0;
            return;
        }
        unit.cell = respawnCell;
        unit.path = [];
        this.unitView.setPosition(unit.id, this.cellPosition(unit.cell));
        this.unitView.redraw(unit);
        const unitNode = this.unitView.getNode(unit.id);
        if (unitNode) this.effects.playOn('spawn', unitNode);
        this.playUnitAnimation(unit, 'Stand', true);
        if (unit.destination !== unit.cell) this.moveUnit(unit, unit.destination);
        this.announce(`${unit.displayName} đã hồi sinh.`);
    }

    private playUnitAnimation(unit: UnitState, animation: string, loop: boolean): void {
        this.events.emit({ type: 'unit-animation', unitId: unit.id, animation, loop });
    }

    private rebuildUnitIndex(): void {
        this.unitById.clear();
        for (const unit of this.units) this.unitById.set(unit.id, unit);
    }

    private updateHud(): void {
        if (!this.localPlayer || !isCombatPhase(this.match) || this.localPlayer.hp <= 0) this.unitView.setPrimaryTarget();
        else if (this.localPlayer.targetId) this.unitView.setPrimaryTarget(this.localPlayer.targetId, 0.35);
        this.boardView.renderCapturePoints(this.match);
        this.boardView.renderStructures(this.structures);
        this.boardView.renderNeutralEvents(this.match.neutral, this.match.giantBeasts);
        this.neutralView.render(this.match.neutral.boss, this.cellPosition(this.match.neutral.boss?.cell ?? MVP_CONTROL_CELL));
        this.hud.render(this.match, this.recruitment, this.units);
        // Keep one compact host action on the portrait layout. It is only
        // available before a match (or after the result) and is hidden during
        // combat so the board and viewer roster remain the focus.
        this.hostButtonLabel.string = 'BẮT ĐẦU';
        this.hostButtonNode.active = this.match.phase === 'lobby' || this.match.phase === 'result';
        if (this.match.phase === 'result') this.resultView.show(buildMatchResultModel(this.match, this.units));
        else this.resultView.hide();
    }

    private updateHudFrame(dt: number): void {
        const interval = COMBAT_RENDER_BUDGET.hudRefreshSeconds;
        this.hudRefreshElapsed += Math.max(0, dt);
        if (this.hudRefreshElapsed < interval) return;
        this.hudRefreshElapsed %= interval;
        this.updateHud();
    }

    /**
     * Read-only, JSON-safe VFX counters for Cocos Preview stress checks. The
     * snapshot never exposes Nodes, Spine data, or callbacks.
     */
    public getVfxDiagnostics(): CombatVfxDiagnostics {
        // MCP can inspect the scene before Cocos has called `start()`. Keep
        // this read-only probe safe in that cold-start window instead of
        // turning an optional diagnostics request into a runtime exception.
        const emptyPool = () => ({ active: 0, capacity: 0, peakActive: 0, idle: 0, dropped: 0, evicted: 0 });
        const emptyOverlay = () => ({ ...emptyPool(), pending: 0, pendingCapacity: 0, peakPending: 0, coalesced: 0 });
        const emptyText = () => ({ active: 0, capacity: 0, peakActive: 0, dropped: 0, evicted: 0 });
        const emptyScheduler = () => ({ pending: 0, capacity: 0, peakPending: 0, executed: 0, dropped: 0, evicted: 0 });
        const combatFxDiagnostics = this.combatFx?.diagnostics;
        return {
            tier: this.performanceGovernor?.tier ?? 'high',
            effects: this.effects?.diagnostics ?? emptyPool(),
            skillOverlays: this.skillOverlays?.diagnostics ?? emptyOverlay(),
            basicProjectiles: this.basicProjectiles?.diagnostics ?? emptyPool(),
            procedural: combatFxDiagnostics?.procedural ?? emptyPool(),
            combatText: combatFxDiagnostics?.combatText ?? emptyText(),
            feedbackScheduler: this.feedbackScheduler?.diagnostics ?? emptyScheduler(),
        };
    }

    /**
     * Combined read-only profile snapshot for MCP/Preview stress checks. The
     * frame probe is rolling and bounded; VFX diagnostics remain match-scoped.
     */
    public getPerformanceDiagnostics(): {
        frame: RuntimeFrameDiagnostics;
        vfx: CombatVfxDiagnostics;
    } {
        return {
            frame: this.frameProbe.diagnostics,
            vfx: this.getVfxDiagnostics(),
        };
    }

    /**
     * Expose diagnostics only for an explicit local `?debug=1` Preview URL.
     * The hook is read-only and contains no match state, player identity or
     * provider credentials; it exists solely to make Browser Preview stress
     * measurements authoritative instead of editor cold-start guesses.
     */
    private installDebugDiagnostics(): void {
        const debugGlobal = globalThis as SongPheDebugGlobal;
        if (typeof debugGlobal.location?.search !== 'string') return;
        const enabled = new URLSearchParams(debugGlobal.location.search).get('debug') === '1';
        if (!enabled) return;
        this.debugDiagnostics = () => this.getPerformanceDiagnostics();
        this.debugOriginalTitle = debugGlobal.document?.title;
        debugGlobal.__SONG_PHE_DIAGNOSTICS__ = this.debugDiagnostics;
    }

    private uninstallDebugDiagnostics(): void {
        const debugGlobal = globalThis as SongPheDebugGlobal;
        if (debugGlobal.__SONG_PHE_DIAGNOSTICS__ !== this.debugDiagnostics) return;
        delete debugGlobal.__SONG_PHE_DIAGNOSTICS__;
        if (this.debugOriginalTitle !== undefined && debugGlobal.document) debugGlobal.document.title = this.debugOriginalTitle;
        this.debugDiagnostics = undefined;
    }

    private refreshDebugDiagnosticsTitle(deltaTime: number): void {
        if (!this.debugDiagnostics) return;
        this.debugTitleElapsed += Math.max(0, deltaTime);
        if (this.debugTitleElapsed < 0.5) return;
        this.debugTitleElapsed = 0;
        const debugGlobal = globalThis as SongPheDebugGlobal;
        if (!debugGlobal.document) return;
        const diagnostics = this.getPerformanceDiagnostics();
        const heap = diagnostics.frame.heapUsedBytes === null
            ? '-'
            : `${Math.round(diagnostics.frame.heapUsedBytes / 1024 / 1024)}MB`;
        debugGlobal.document.title = [
            'SongPhe DEBUG',
            `${diagnostics.frame.averageFps.toFixed(1)}fps`,
            `worst${diagnostics.frame.worstFps.toFixed(1)}`,
            `slow${Math.round(diagnostics.frame.slowFrameRatio * 100)}%`,
            `heap${heap}`,
            `tier${diagnostics.vfx.tier}`,
            `fx${diagnostics.vfx.effects.active}/${diagnostics.vfx.effects.capacity}/p${diagnostics.vfx.effects.peakActive}`,
            `skill${diagnostics.vfx.skillOverlays.active}/${diagnostics.vfx.skillOverlays.capacity}/p${diagnostics.vfx.skillOverlays.peakActive}/q${diagnostics.vfx.skillOverlays.peakPending}`,
            `drop${diagnostics.vfx.effects.dropped}/${diagnostics.vfx.skillOverlays.dropped}/${diagnostics.vfx.basicProjectiles.dropped}/${diagnostics.vfx.combatText.dropped}`,
            `ev${diagnostics.vfx.effects.evicted}/${diagnostics.vfx.skillOverlays.evicted}/${diagnostics.vfx.basicProjectiles.evicted}/${diagnostics.vfx.combatText.evicted}`,
            `sched${diagnostics.vfx.feedbackScheduler.pending}/${diagnostics.vfx.feedbackScheduler.peakPending}/${diagnostics.vfx.feedbackScheduler.dropped}`,
        ].join(' | ');
    }

    private combatAssetReadiness(): CombatAssetReadiness {
        return buildCombatAssetReadiness(this.combatAssetReadinessParts());
    }

    private combatAssetReadinessParts(): AssetReadinessPart[] {
        return [
            { loaded: this.unitView?.loadedActorCount ?? 0, total: this.unitView?.totalActorCount ?? 0 },
            { loaded: this.effects?.loadedCount ?? 0, total: this.effects?.totalCount ?? 0 },
            { loaded: this.skillOverlays?.loadedCount ?? 0, total: this.skillOverlays?.totalCount ?? 0 },
            { loaded: this.basicProjectiles?.loadedCount ?? 0, total: this.basicProjectiles?.totalCount ?? 0 },
        ];
    }

    private cellPosition(cell: number): Vec3 {
        return this.boardView.cellPosition(cell);
    }

    private announce(message: string): void {
        this.events.emit({ type: 'notice', message });
    }

}
