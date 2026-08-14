import {
    Color,
    Graphics,
    Label,
    Node,
    resources,
    sp,
    Texture2D,
    tween,
    UIOpacity,
    UITransform,
    Vec3,
} from 'cc';
import { ACTOR_ASSETS } from '../config/ActorCatalog';
import { actorAnimation } from '../config/ActorAnimationCatalog';
import { abilityCastMotion, basicAttackMotion } from '../config/CombatMotionConfig';
import { COMBAT_RENDER_BUDGET } from '../config/PerformanceBudget';
import {
    ACTOR_SCALE_MULTIPLIER,
    ACTOR_CLUSTER_MAX_OFFSET,
    ACTOR_CLUSTER_RADIUS,
    DENSE_SECONDARY_ACTOR_SCALE_MULTIPLIER,
    reinforcementEdgeBandCells,
    reinforcementEdgeInset,
    SECONDARY_ACTOR_SCALE_MULTIPLIER,
    reinforcementScaleMultiplier,
} from '../config/PresentationScaleConfig';
import {
    UNIT_HUD_BAR_WIDTH,
    UNIT_HUD_ENERGY_BAR_HEIGHT,
    UNIT_HUD_ENERGY_BAR_Y,
    UNIT_HUD_HP_BAR_HEIGHT,
    UNIT_HUD_HP_BAR_Y,
    UNIT_HUD_SKILL_GLOW_ALPHA,
    UNIT_HUD_SKILL_GLOW_PADDING,
    UNIT_HUD_SKILL_GLOW_STROKE_ALPHA,
} from '../config/UnitHudConfig';
import type { AbilityKey, Role, UnitState } from '../core/GameTypes';
import { buildUnitHudModel } from './UnitHudModel';
import { resolveActorCrowdOffsets, resolveNameplateCrowdLevels, resolveNameplatePlacements } from './NameplateLayout';
import { prepareSpineAsset } from './SpineRuntimeWarmup';

// Enlarge recovered actors on the portrait board so silhouettes remain clearly
// readable beside the numbered cells without changing their per-actor proportions.
const DEFAULT_NAME_OUTLINE = new Color(2, 7, 11, 235);
const TARGET_ACCENT_COLOR = new Color(255, 221, 96, 245);
const SKILL_COLORS = [
    new Color(53, 164, 255, 255),
    new Color(164, 103, 255, 255),
    new Color(255, 194, 54, 255),
] as const;
// Keep the three readiness slots readable after the 720px design is fitted
// into the 390px phone viewport.  They sit just above the name row so the
// labels never share the same baseline as Q/E/R.
const SKILL_X = [-27, 0, 27] as const;
const SKILL_ROW_Y = 68;
const SKILL_BOX_SIZE = 26;
// Keep edge-cell silhouettes and their compact HUD inside the phone canvas.
// This is presentation-only; logical positions and cell reservations remain
// unchanged.
const EDGE_ACTOR_INSET = 16;
const NAMEPLATE_HALF_WIDTH = 44;
const NAMEPLATE_EDGE_GAP = 8;
const IDLE_BOB_HEIGHT = 1.35;
const IDLE_BREATH_SCALE = 0.016;
const IDLE_BREATH_SPEED = 1.85;

interface UnitVisual {
    actorKey: string;
    node: Node;
    actorRoot: Node;
    ring: Graphics;
    nameplateRoot: Node;
    topHudRoot: Node;
    hud: Graphics;
    targetAccent: Graphics;
    skillHud: Graphics;
    badgeHud: Graphics;
    skeleton: sp.Skeleton;
    opacity: UIOpacity;
    shortName: string;
    name: Label;
    nameOutline: Label;
    roleLabel: Label;
    deaths: Label;
    statuses: Label;
    skillLabels: readonly Label[];
    lastSkillReady: [boolean, boolean, boolean];
    hasRenderedHud: boolean;
    nameplatePriority: number;
    isPrimaryTarget: boolean;
    baseActorOffset: Vec3;
    actorCrowdOffset: Vec3;
    baseActorScale: number;
    actorDensityScale: number;
    facing: number;
    focusPulseRemaining: number;
    commandFeedbackRemaining: number;
    idlePhase: number;
    motionLockRemaining: number;
    edgeBiasX: number;
    edgeInset: number;
    edgeBand: number;
    renderKey: string;
    currentAnimation: string;
    currentAnimationLoops: boolean;
    queuedAnimation?: { animation: string; loop: boolean };
}

export interface UnitViewPalette {
    blue: Color;
    red: Color;
    text: Color;
}

export class UnitView {
    private readonly visuals = new Map<string, UnitVisual>();
    private readonly skeletonDataByActor = new Map<string, sp.SkeletonData>();
    private readonly animationNamesByActor = new Map<string, Set<string>>();
    private readonly loadingActorKeys = new Set<string>();
    private elapsed = 0;
    private ambientRefreshElapsed = 0;
    private ambientRefreshSeconds = COMBAT_RENDER_BUDGET.ambientRefreshSeconds;
    private readonly targetLockNode: Node;
    private readonly targetLockGraphics: Graphics;
    private primaryTargetId?: string;
    private targetLockRemaining = 0;
    private targetLockIntroRemaining = 0;

    constructor(
        private readonly root: Node,
        private readonly cellSize: number,
        private readonly palette: UnitViewPalette,
        private readonly notice: (message: string) => void,
    ) {
        this.targetLockNode = this.createNode('PrimaryTargetLock', root, cellSize, cellSize);
        this.targetLockGraphics = this.targetLockNode.addComponent(Graphics);
        this.drawTargetLock();
        this.targetLockNode.active = false;
        this.targetLockNode.setSiblingIndex(0);
    }

    setAmbientRefreshSeconds(seconds: number): void {
        this.ambientRefreshSeconds = Math.max(COMBAT_RENDER_BUDGET.ambientRefreshSeconds, Math.min(0.1, seconds));
    }

    clear(): void {
        this.visuals.forEach((visual) => visual.node.destroy());
        this.visuals.clear();
        this.primaryTargetId = undefined;
        this.targetLockRemaining = 0;
        this.targetLockIntroRemaining = 0;
        this.targetLockNode.active = false;
    }

    create(unit: UnitState, position: Vec3): void {
        const node = this.createNode(unit.displayName, this.root, this.cellSize, this.cellSize);
        node.setPosition(position);
        const opacity = node.addComponent(UIOpacity);

        const ringNode = this.createNode('TeamRing', node, this.cellSize, this.cellSize);
        const ring = ringNode.addComponent(Graphics);

        const actorRoot = this.createNode('ActorVisualRoot', node, this.cellSize, this.cellSize);
        const skeletonNode = this.createNode('Spine', actorRoot, this.cellSize, this.cellSize);
        const actorSpec = ACTOR_ASSETS[unit.actorKey] ?? ACTOR_ASSETS['liu-bei'];
        const edgeInset = reinforcementEdgeInset(unit.reinforcementType);
        const edgeBand = this.cellSize * reinforcementEdgeBandCells(unit.reinforcementType);
        const edgeBiasX = this.edgeBiasFor(position.x, edgeInset, edgeBand);
        const baseActorOffset = new Vec3(actorSpec.offset.x + edgeBiasX, actorSpec.offset.y, actorSpec.offset.z);
        skeletonNode.setPosition(baseActorOffset);
        const actorScale = actorSpec.scale
            * ACTOR_SCALE_MULTIPLIER
            * reinforcementScaleMultiplier(unit.reinforcementType);
        skeletonNode.setScale(new Vec3(actorScale, actorScale, 1));
        const skeleton = skeletonNode.addComponent(sp.Skeleton);
        skeleton.premultipliedAlpha = false;
        skeleton.enableBatch = true;
        skeleton.setAnimationCacheMode(sp.Skeleton.AnimationCacheMode.SHARED_CACHE);

        const nameplateRoot = this.createNode('UnitNameplateScale', node, this.cellSize, this.cellSize);
        const topHudRoot = this.createNode('UnitTopHud', nameplateRoot, this.cellSize, this.cellSize);
        const targetAccentNode = this.createNode('TargetNameplateAccent', topHudRoot, this.cellSize, this.cellSize);
        const targetAccent = targetAccentNode.addComponent(Graphics);
        this.drawTargetAccent(targetAccent);
        targetAccentNode.active = false;
        const hudNode = this.createNode('UnitHudGraphics', topHudRoot, this.cellSize, this.cellSize);
        const hud = hudNode.addComponent(Graphics);
        const skillHudNode = this.createNode('SkillReadinessGraphics', topHudRoot, this.cellSize, this.cellSize);
        const skillHud = skillHudNode.addComponent(Graphics);
        const badgeHudNode = this.createNode('UnitBadgeGraphics', node, this.cellSize, this.cellSize);
        const badgeHud = badgeHudNode.addComponent(Graphics);

        const name = this.createLabel(unit.displayName, topHudRoot, 13, 76, 20);
        name.isBold = true;
        // Leave a clean visual gap between the name row and the skill row.
        name.node.setPosition(0, 43);
        const nameOutline = name;
        nameOutline.outlineColor = DEFAULT_NAME_OUTLINE;
        nameOutline.outlineWidth = 2;
        nameOutline.enableOutline = true;

        const roleLabel = this.createLabel('', node, 10, 22, 20);
        roleLabel.node.setPosition(-29, -32);

        const deaths = this.createLabel('', node, 11, 30, 18);
        deaths.node.setPosition(29, -33);
        const statuses = this.createLabel('', node, 10, 82, 17);
        statuses.node.setPosition(0, -46);
        statuses.color = new Color(255, 224, 105, 255);
        const skillLabels = (['Q', 'E', 'R'] as const).map((key, index) => {
            const label = this.createLabel(key, skillHudNode, 14, SKILL_BOX_SIZE, SKILL_BOX_SIZE);
            label.node.name = `SkillReadiness-${key}`;
            label.node.setPosition(SKILL_X[index], SKILL_ROW_Y);
            label.color = new Color(255, 255, 255, 255);
            label.isBold = true;
            label.enableOutline = true;
            label.outlineColor = new Color(1, 8, 15, 235);
            label.outlineWidth = 2;
            return label;
        });

        this.visuals.set(unit.id, {
            actorKey: unit.actorKey,
            node,
            actorRoot,
            ring,
            nameplateRoot,
            topHudRoot,
            hud,
            targetAccent,
            skillHud,
            badgeHud,
            skeleton,
            opacity,
            shortName: buildUnitHudModel(unit).shortName,
            name,
            nameOutline,
            roleLabel,
            deaths,
            statuses,
            skillLabels,
            lastSkillReady: [false, false, false],
            hasRenderedHud: false,
            nameplatePriority: unit.isLocalPlayer ? 2 : 0,
            isPrimaryTarget: false,
            baseActorOffset,
            actorCrowdOffset: Vec3.ZERO.clone(),
            baseActorScale: actorScale,
            actorDensityScale: 1,
            facing: unit.team === 'blue' ? 1 : -1,
            focusPulseRemaining: 0,
            commandFeedbackRemaining: 0,
            idlePhase: this.idlePhaseFor(unit.id),
            motionLockRemaining: 0,
            edgeBiasX,
            edgeInset,
            edgeBand,
            renderKey: '',
            currentAnimation: '',
            currentAnimationLoops: false,
        });
        skeletonNode.setScale(new Vec3(actorScale * (unit.team === 'blue' ? 1 : -1), actorScale, 1));
        if (this.skeletonDataByActor.has(unit.actorKey)) this.applySkeleton(skeleton, unit.actorKey);
        else if (ACTOR_ASSETS[unit.actorKey]?.onDemand) this.loadSpecialActor(unit.actorKey);
        this.redraw(unit);
    }

    loadRecoveredActors(): void {
        const specs = Object.keys(ACTOR_ASSETS)
            .map((key) => ACTOR_ASSETS[key])
            .filter((spec) => !spec.onDemand);
        for (const spec of specs) {
            resources.load(spec.skeletonPath, sp.SkeletonData, (error, data) => {
                if (error || !data) {
                    this.notice(`Không nạp được Spine ${spec.key}; tướng vẫn dùng vòng đội.`);
                    return;
                }
                resources.load(spec.texturePath, Texture2D, (textureError, texture) => {
                    if (textureError || !texture) {
                        this.notice(`Đã nạp khung ${spec.key}; thiếu texture.`);
                        return;
                    }
                    prepareSpineAsset(data, texture, spec.textureName);
                    this.skeletonDataByActor.set(spec.key, data);
                    for (const visual of this.visuals.values()) {
                        if (visual?.node?.isValid && visual.actorKey === spec.key) this.applySkeleton(visual.skeleton, spec.key);
                    }
                });
            });
        }
    }

    private loadSpecialActor(actorKey: string): void {
        if (this.skeletonDataByActor.has(actorKey) || this.loadingActorKeys.has(actorKey)) return;
        const spec = ACTOR_ASSETS[actorKey];
        if (!spec) return;
        this.loadingActorKeys.add(actorKey);
        resources.load(spec.skeletonPath, sp.SkeletonData, (error, data) => {
            if (error || !data) {
                this.loadingActorKeys.delete(actorKey);
                this.notice(`Không nạp được Spine ${actorKey}; vòng đơn vị vẫn hoạt động.`);
                return;
            }
            resources.load(spec.texturePath, Texture2D, (textureError, texture) => {
                this.loadingActorKeys.delete(actorKey);
                if (textureError || !texture) {
                    this.notice(`Spine ${actorKey} thiếu texture; vòng đơn vị vẫn hoạt động.`);
                    return;
                }
                prepareSpineAsset(data, texture, spec.textureName);
                this.skeletonDataByActor.set(actorKey, data);
                for (const visual of this.visuals.values()) {
                    if (visual?.node?.isValid && visual.actorKey === actorKey) this.applySkeleton(visual.skeleton, actorKey);
                }
            });
        });
    }

    redraw(unit: UnitState): void {
        const visual = this.visuals.get(unit.id);
        if (!visual) return;
        const renderKey = [
            unit.displayName,
            unit.role,
            unit.controller,
            unit.reinforcementType ?? '-',
            Math.round(unit.hp * 10),
            Math.round(unit.maxHp * 10),
            Math.floor(unit.energy / 2),
            Math.round(unit.shield * 10),
            unit.deaths,
            unit.isOnline ? 1 : 0,
            unit.isLocalPlayer ? 1 : 0,
            unit.spawnProtectionRemaining > 0 ? 1 : 0,
            unit.stunRemaining > 0 ? 1 : 0,
            unit.tauntRemaining > 0 ? 1 : 0,
            unit.sanctuaryRemaining > 0 ? 1 : 0,
            unit.damageReductionRemaining > 0 ? 1 : 0,
            unit.combatBuffRemaining > 0 || unit.buffRemaining > 0 ? 1 : 0,
            unit.slowRemaining > 0 ? 1 : 0,
            unit.supplySpeedRemaining > 0 || unit.soulSpeedRemaining > 0 ? 1 : 0,
            unit.underdogHealthBonus > 0 ? 1 : 0,
        ].join(':');
        if (visual.renderKey === renderKey) return;
        visual.renderKey = renderKey;
        const teamColor = unit.team === 'blue' ? this.palette.blue : this.palette.red;
        const hud = buildUnitHudModel(unit);
        const baseNameplatePriority = unit.isLocalPlayer ? 2 : hud.statusCodes.length > 0 ? 1 : 0;
        visual.nameplatePriority = visual.isPrimaryTarget
            ? Math.max(3, baseNameplatePriority)
            : baseNameplatePriority;
        visual.name.string = hud.shortName;
        visual.shortName = hud.shortName;
        visual.name.color = unit.isLocalPlayer
            ? new Color(255, 226, 116, 255)
            : new Color(244, 248, 252, 255);

        hud.skillReady.forEach((ready, index) => {
            const label = visual.skillLabels[index];
            label.color = ready
                ? new Color(255, 255, 255, 255)
                : new Color(133, 150, 165, 235);
            if (visual.hasRenderedHud && ready && !visual.lastSkillReady[index]) {
                this.pulseSkillLabel(label, 1.34);
            }
            visual.lastSkillReady[index] = ready;
        });
        visual.hasRenderedHud = true;

        visual.ring.clear();
        visual.ring.fillColor = new Color(teamColor.r, teamColor.g, teamColor.b, 42);
        visual.ring.circle(0, -4, 32);
        visual.ring.fill();
        visual.ring.strokeColor = new Color(teamColor.r, teamColor.g, teamColor.b, unit.isLocalPlayer ? 255 : 205);
        visual.ring.lineWidth = unit.isLocalPlayer ? 4 : 2.5;
        visual.ring.circle(0, -4, 29);
        visual.ring.stroke();
        if (unit.shield > 0) {
            visual.ring.strokeColor = new Color(120, 220, 255, 220);
            visual.ring.lineWidth = 3;
            visual.ring.circle(0, -4, 36);
            visual.ring.stroke();
        }
        if (unit.spawnProtectionRemaining > 0) {
            visual.ring.strokeColor = new Color(255, 224, 105, 245);
            visual.ring.lineWidth = 4;
            visual.ring.circle(0, -4, 40);
            visual.ring.stroke();
        }
        if (unit.isLocalPlayer && unit.hp > 0 && unit.hp / unit.maxHp <= 0.30) {
            this.statusRing(visual.ring, new Color(255, 72, 92, 245), 46, 4);
        }
        if (unit.stunRemaining > 0) this.statusRing(visual.ring, new Color(255, 190, 64, 245), 43, 5);
        else if (unit.sanctuaryRemaining > 0) this.statusRing(visual.ring, new Color(255, 226, 102, 245), 43, 5);
        else if (unit.damageReductionRemaining > 0) this.statusRing(visual.ring, new Color(79, 219, 255, 235), 42, 4);
        else if (unit.combatBuffRemaining > 0) this.statusRing(visual.ring, new Color(255, 112, 72, 235), 42, 4);
        else if (unit.slowRemaining > 0) this.statusRing(visual.ring, new Color(96, 154, 255, 235), 42, 4);

        visual.hud.clear();
        visual.skillHud.clear();
        // Compact nameplate remains legible when the landscape design is fitted to a phone.
        visual.hud.fillColor = new Color(3, 12, 20, 205);
        visual.hud.roundRect(-38, 38, 76, 39, 7);
        visual.hud.fill();
        visual.hud.strokeColor = unit.isLocalPlayer
            ? new Color(255, 217, 92, 235)
            : new Color(teamColor.r, teamColor.g, teamColor.b, 170);
        visual.hud.lineWidth = unit.isLocalPlayer ? 2.25 : 1.5;
        visual.hud.roundRect(-38, 38, 76, 39, 7);
        visual.hud.stroke();

        visual.hud.fillColor = new Color(40, 49, 57, 255);
        visual.hud.roundRect(
            -UNIT_HUD_BAR_WIDTH / 2,
            UNIT_HUD_HP_BAR_Y,
            UNIT_HUD_BAR_WIDTH,
            UNIT_HUD_HP_BAR_HEIGHT,
            3,
        );
        visual.hud.fill();
        visual.hud.fillColor = teamColor;
        visual.hud.roundRect(
            -UNIT_HUD_BAR_WIDTH / 2,
            UNIT_HUD_HP_BAR_Y,
            UNIT_HUD_BAR_WIDTH * Math.max(0, unit.hp / unit.maxHp),
            UNIT_HUD_HP_BAR_HEIGHT,
            3,
        );
        visual.hud.fill();
        visual.hud.strokeColor = new Color(255, 255, 255, 82);
        visual.hud.lineWidth = 1;
        visual.hud.roundRect(
            -UNIT_HUD_BAR_WIDTH / 2 + 0.5,
            UNIT_HUD_HP_BAR_Y + 0.5,
            UNIT_HUD_BAR_WIDTH - 1,
            UNIT_HUD_HP_BAR_HEIGHT - 1,
            2.5,
        );
        visual.hud.stroke();

        visual.badgeHud.clear();
        const [roleR, roleG, roleB] = hud.roleColor;
        visual.badgeHud.fillColor = new Color(roleR, roleG, roleB, 235);
        visual.badgeHud.circle(-29, -32, 11);
        visual.badgeHud.fill();
        visual.badgeHud.strokeColor = new Color(235, 241, 246, 245);
        visual.badgeHud.lineWidth = 2;
        visual.badgeHud.circle(-29, -32, 11);
        visual.badgeHud.stroke();
        visual.roleLabel.string = hud.roleSymbol;
        visual.roleLabel.color = new Color(255, 255, 255, 255);

        if (hud.showEnergy) {
            visual.hud.fillColor = new Color(35, 43, 52, 230);
            visual.hud.roundRect(
                -UNIT_HUD_BAR_WIDTH / 2,
                UNIT_HUD_ENERGY_BAR_Y,
                UNIT_HUD_BAR_WIDTH,
                UNIT_HUD_ENERGY_BAR_HEIGHT,
                3,
            );
            visual.hud.fill();
            visual.hud.fillColor = new Color(255, 206, 66, 245);
            visual.hud.roundRect(
                -UNIT_HUD_BAR_WIDTH / 2,
                UNIT_HUD_ENERGY_BAR_Y,
                UNIT_HUD_BAR_WIDTH * hud.energyRatio,
                UNIT_HUD_ENERGY_BAR_HEIGHT,
                3,
            );
            visual.hud.fill();
            visual.hud.strokeColor = new Color(255, 235, 154, 160);
            visual.hud.lineWidth = 1;
            visual.hud.roundRect(
                -UNIT_HUD_BAR_WIDTH / 2 + 0.5,
                UNIT_HUD_ENERGY_BAR_Y + 0.5,
                UNIT_HUD_BAR_WIDTH - 1,
                UNIT_HUD_ENERGY_BAR_HEIGHT - 1,
                2.5,
            );
            visual.hud.stroke();

            for (let index = 0; index < 3; index += 1) {
                const ready = hud.skillReady[index];
                const color = SKILL_COLORS[index];
                if (ready) {
                    const glowSize = SKILL_BOX_SIZE + UNIT_HUD_SKILL_GLOW_PADDING * 2;
                    visual.skillHud.fillColor = new Color(color.r, color.g, color.b, UNIT_HUD_SKILL_GLOW_ALPHA);
                    visual.skillHud.roundRect(
                        SKILL_X[index] - glowSize / 2,
                        SKILL_ROW_Y - glowSize / 2,
                        glowSize,
                        glowSize,
                        7,
                    );
                    visual.skillHud.fill();
                    visual.skillHud.strokeColor = new Color(255, 255, 235, UNIT_HUD_SKILL_GLOW_STROKE_ALPHA);
                    visual.skillHud.lineWidth = 1.25;
                    visual.skillHud.roundRect(
                        SKILL_X[index] - glowSize / 2 + 0.75,
                        SKILL_ROW_Y - glowSize / 2 + 0.75,
                        glowSize - 1.5,
                        glowSize - 1.5,
                        6.25,
                    );
                    visual.skillHud.stroke();
                }
                visual.skillHud.fillColor = ready
                    ? new Color(color.r, color.g, color.b, 255)
                    : new Color(14, 27, 39, 250);
                visual.skillHud.roundRect(
                    SKILL_X[index] - SKILL_BOX_SIZE / 2,
                    SKILL_ROW_Y - SKILL_BOX_SIZE / 2,
                    SKILL_BOX_SIZE,
                    SKILL_BOX_SIZE,
                    5,
                );
                visual.skillHud.fill();
                if (!ready && hud.skillProgress[index] > 0) {
                    const progressHeight = (SKILL_BOX_SIZE - 6) * hud.skillProgress[index];
                    visual.skillHud.fillColor = new Color(color.r, color.g, color.b, 112);
                    visual.skillHud.roundRect(
                        SKILL_X[index] - (SKILL_BOX_SIZE - 6) / 2,
                        SKILL_ROW_Y - SKILL_BOX_SIZE / 2 + 3,
                        SKILL_BOX_SIZE - 6,
                        progressHeight,
                        3,
                    );
                    visual.skillHud.fill();
                }
                visual.skillHud.strokeColor = ready
                    ? new Color(255, 250, 215, 255)
                    : new Color(137, 166, 188, 235);
                visual.skillHud.lineWidth = ready ? 2.5 : 1.75;
                visual.skillHud.roundRect(
                    SKILL_X[index] - SKILL_BOX_SIZE / 2 + 0.75,
                    SKILL_ROW_Y - SKILL_BOX_SIZE / 2 + 0.75,
                    SKILL_BOX_SIZE - 1.5,
                    SKILL_BOX_SIZE - 1.5,
                    4.5,
                );
                visual.skillHud.stroke();
            }
        }
        if (hud.statusCodes.length > 0) {
            const statusText = hud.statusCodes.join('·');
            const statusColor = this.statusColor(hud.statusCodes[0]);
            const statusWidth = Math.min(76, Math.max(34, statusText.length * 7 + 14));
            visual.badgeHud.fillColor = new Color(3, 10, 17, 225);
            visual.badgeHud.roundRect(-statusWidth / 2, -54, statusWidth, 16, 6);
            visual.badgeHud.fill();
            visual.badgeHud.strokeColor = new Color(statusColor.r, statusColor.g, statusColor.b, 230);
            visual.badgeHud.lineWidth = 1.5;
            visual.badgeHud.roundRect(-statusWidth / 2, -54, statusWidth, 16, 6);
            visual.badgeHud.stroke();
            visual.statuses.color = statusColor;
        }
        visual.skillHud.node.active = hud.showEnergy;
        visual.skillLabels.forEach((label) => { label.node.active = hud.showEnergy; });
        visual.deaths.node.active = unit.deaths > 0;
        visual.deaths.string = unit.deaths > 0 ? `×${unit.deaths}` : '';
        visual.deaths.color = new Color(215, 224, 232, 245);
        visual.statuses.string = hud.statusCodes.join('·');
        visual.statuses.node.active = hud.statusCodes.length > 0;
        visual.node.active = unit.hp > 0;
        if (unit.hp > 0) {
            visual.opacity.opacity = 255;
            visual.node.setScale(Vec3.ONE);
        }
    }

    update(dt: number): void {
        const safeDt = Math.max(0, dt);
        this.elapsed += safeDt;
        this.updateTargetLock(safeDt);
        this.ambientRefreshElapsed += safeDt;
        if (this.ambientRefreshElapsed < this.ambientRefreshSeconds) return;
        const visualDt = this.ambientRefreshElapsed;
        this.ambientRefreshElapsed = 0;
        let index = 0;
        for (const visual of this.visuals.values()) {
            if (!visual?.node?.isValid) continue;
            const pulse = 1 + Math.sin(this.elapsed * 3.2 + index * 0.73) * 0.035;
            const focusProgress = visual.focusPulseRemaining > 0
                ? 0.32 - visual.focusPulseRemaining
                : 0;
            const focusPulse = visual.focusPulseRemaining > 0
                ? 1 + Math.sin(Math.min(1, focusProgress / 0.32) * Math.PI) * 0.16
                : 1;
            visual.ring.node.setScale(pulse * focusPulse, pulse * focusPulse, 1);
            visual.focusPulseRemaining = Math.max(0, visual.focusPulseRemaining - visualDt);
            visual.motionLockRemaining = Math.max(0, visual.motionLockRemaining - visualDt);
            if (
                visual.motionLockRemaining <= 0
                && visual.currentAnimationLoops
                && visual.skeleton.skeletonData
                && visual.node.active
            ) {
                // A tiny per-actor breath keeps the recovered silhouettes from
                // looking frozen between attacks. The lock is lifted by the
                // reaction methods below, so an authored attack/cast tween is
                // never overwritten by this ambient motion.
                const breath = Math.sin(this.elapsed * IDLE_BREATH_SPEED + visual.idlePhase);
                const scale = this.restingActorScale(visual) * (1 + breath * IDLE_BREATH_SCALE);
                visual.skeleton.node.setPosition(new Vec3(
                    visual.baseActorOffset.x,
                    visual.baseActorOffset.y + breath * IDLE_BOB_HEIGHT,
                    visual.baseActorOffset.z,
                ));
                visual.skeleton.node.setScale(new Vec3(scale * visual.facing, scale, 1));
            }
            index += 1;
            if (visual.commandFeedbackRemaining <= 0) continue;
            visual.commandFeedbackRemaining = Math.max(0, visual.commandFeedbackRemaining - visualDt);
            if (visual.commandFeedbackRemaining <= 0) {
                visual.nameOutline.outlineColor = DEFAULT_NAME_OUTLINE;
                visual.nameOutline.enableOutline = true;
            }
        }
        this.sortByBoardDepth();
        this.updateNameplateLayout(visualDt);
    }

    setPrimaryTarget(unitId?: string, duration = 1.4): void {
        if (this.primaryTargetId && this.primaryTargetId !== unitId) {
            const previous = this.visuals.get(this.primaryTargetId);
            if (previous) {
                previous.isPrimaryTarget = false;
                previous.nameplatePriority = 0;
                previous.targetAccent.node.active = false;
            }
        }
        if (!unitId) {
            this.primaryTargetId = undefined;
            this.targetLockRemaining = 0;
            this.targetLockNode.active = false;
            return;
        }
        const changed = this.primaryTargetId !== unitId;
        this.primaryTargetId = unitId;
        const targetVisual = this.visuals.get(unitId);
        if (targetVisual) {
            targetVisual.isPrimaryTarget = true;
            targetVisual.nameplatePriority = 3;
            targetVisual.targetAccent.node.active = true;
        }
        this.targetLockRemaining = Math.max(this.targetLockRemaining, Math.max(0.2, duration));
        if (changed) {
            this.targetLockIntroRemaining = 0.28;
            this.targetLockNode.setScale(new Vec3(0.72, 0.72, 1));
            tween(this.targetLockNode).stop();
            tween(this.targetLockNode)
                .to(0.12, { scale: new Vec3(1.12, 1.12, 1) }, { easing: 'backOut' })
                .to(0.16, { scale: Vec3.ONE }, { easing: 'quadOut' })
                .start();
        }
    }

    flashCommand(unitId: string, accepted: boolean): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        visual.nameOutline.outlineColor = accepted
            ? new Color(89, 226, 255, 255)
            : new Color(255, 92, 105, 255);
        visual.nameOutline.enableOutline = true;
        visual.commandFeedbackRemaining = 0.8;
    }

    flashAbility(unitId: string, ability: AbilityKey): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        const index = ability === 'Q' ? 0 : ability === 'E' ? 1 : 2;
        this.pulseSkillLabel(visual.skillLabels[index], ability === 'R' ? 1.55 : 1.42);
    }

    focusMoment(unitId: string): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        this.lockMotion(visual, 0.38);
        visual.nameOutline.outlineColor = new Color(255, 222, 92, 255);
        visual.commandFeedbackRemaining = Math.max(visual.commandFeedbackRemaining, 0.65);

        // Give the focused actor one readable silhouette beat before the
        // recovered impact takes over. Reuse the existing Spine node/ring so
        // this adds game feel without another asset or runtime pool slot.
        const actorOffset = visual.baseActorOffset;
        const actorScale = this.restingActorScale(visual);
        const facingScale = actorScale * visual.facing;
        tween(visual.skeleton.node).stop();
        visual.skeleton.node.setPosition(actorOffset);
        visual.skeleton.node.setScale(new Vec3(facingScale, actorScale, 1));
        tween(visual.skeleton.node)
            .to(0.08, {
                position: new Vec3(actorOffset.x, actorOffset.y + 3, actorOffset.z),
                scale: new Vec3(facingScale * 1.12, actorScale * 1.12, 1),
            }, { easing: 'backOut' })
            .to(0.20, {
                position: actorOffset,
                scale: new Vec3(facingScale, actorScale, 1),
            }, { easing: 'quadOut' })
            .start();

        visual.focusPulseRemaining = Math.max(visual.focusPulseRemaining, 0.32);

        tween(visual.topHudRoot).stop();
        visual.topHudRoot.setScale(Vec3.ONE);
        tween(visual.topHudRoot)
            .to(0.09, { scale: new Vec3(1.16, 1.16, 1) }, { easing: 'backOut' })
            .to(0.22, { scale: Vec3.ONE }, { easing: 'quadOut' })
            .start();
    }

    playAnimation(unitId: string, animation: string, loop: boolean): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        const skeleton = visual.skeleton;
        if (!skeleton?.skeletonData) {
            // On-demand recovered bosses are still loading when their summon
            // event fires. Preserve the entrance intent instead of losing it
            // to an empty Skeleton, and do not let an early AI Stand/Run
            // replace that entrance before the asset becomes ready.
            if (
                !visual.queuedAnimation
                || animation === 'Spawn'
                || animation === 'Die'
                || visual.queuedAnimation.animation !== 'Spawn'
            ) visual.queuedAnimation = { animation, loop };
            return;
        }
        visual.queuedAnimation = undefined;
        try {
            const resolved = this.resolveAnimation(skeleton, animation, visual.actorKey);
            if (loop && visual.currentAnimationLoops && visual.currentAnimation === resolved) return;
            skeleton.setAnimation(0, resolved, loop);
            visual.currentAnimation = resolved;
            visual.currentAnimationLoops = loop;
            if (!loop && animation !== 'Die') {
                skeleton.addAnimation(0, this.resolveAnimation(skeleton, 'Stand', visual.actorKey), true, 0);
            }
        } catch {
            // Recovered actors have different animation sets; the board marker remains authoritative.
        }
    }

    getNode(unitId: string): Node | undefined {
        return this.visuals.get(unitId)?.node;
    }

    remove(unitId: string): boolean {
        const visual = this.visuals.get(unitId);
        if (!visual) return false;
        visual.node.destroy();
        this.visuals.delete(unitId);
        return true;
    }

    getPosition(unitId: string): Vec3 | undefined {
        return this.visuals.get(unitId)?.node.position.clone();
    }

    get loadedActorCount(): number {
        const required = this.requiredActorKeys();
        return required.filter((key) => this.skeletonDataByActor.has(key)).length;
    }

    get totalActorCount(): number {
        // Readiness is scoped to the active roster, not the whole recovered
        // catalog. This keeps neutral bosses cold while still waiting for
        // every actor actually visible on the board (including an on-demand
        // actor selected for a live viewer) before reporting 100% readiness.
        return this.requiredActorKeys().length;
    }

    private requiredActorKeys(): string[] {
        const keys: string[] = [];
        this.visuals.forEach((visual) => {
            // The visual was created from the same catalog (with a Liu Bei
            // fallback for malformed keys), so use the active visual key as
            // the readiness contract instead of looking it up again. This
            // also avoids the ES5 spread transform turning Set into one item.
            const key = visual.actorKey;
            if (typeof key === 'string' && key.length > 0 && !keys.includes(key)) keys.push(key);
        });
        return keys;
    }

    setPosition(unitId: string, position: Vec3): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        this.updateEdgeBias(visual, position.x);
        visual.node.setPosition(position);
    }

    tweenTo(unitId: string, position: Vec3, duration = 0.26): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        // Bias the actor before entering an edge column so the travel frame
        // never exposes a clipped recovered silhouette.
        this.updateEdgeBias(visual, position.x);
        const node = visual.node;
        const start = node.position.clone();
        const safeDuration = Math.max(0.08, duration);
        const midpoint = new Vec3(
            (start.x + position.x) * 0.5,
            (start.y + position.y) * 0.5 + 4,
            position.z,
        );
        tween(node).stop();
        tween(node)
            .to(safeDuration * 0.46, { position: midpoint }, { easing: 'sineOut' })
            .to(safeDuration * 0.54, { position }, { easing: 'sineIn' })
            .start();
    }

    faceTowards(unitId: string, targetPosition: Vec3): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        const dx = targetPosition.x - visual.node.position.x;
        if (Math.abs(dx) < 0.5) return;
        visual.facing = dx >= 0 ? 1 : -1;
        const scale = visual.skeleton.node.scale;
        visual.skeleton.node.setScale(new Vec3(Math.abs(scale.x) * visual.facing, scale.y, scale.z));
    }

    attackEmphasis(unitId: string, targetPosition: Vec3, role: Role = 'fighter'): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        const motion = basicAttackMotion(role);
        this.lockMotion(visual, 0.055 + motion.returnDuration + 0.05);
        this.faceTowards(unitId, targetPosition);
        const source = visual.node.position;
        const dx = targetPosition.x - source.x;
        const dy = targetPosition.y - source.y;
        const length = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const offset = visual.baseActorOffset;
        const lunge = new Vec3(
            offset.x + dx / length * motion.releaseDistance,
            offset.y + dy / length * motion.releaseDistance,
            offset.z,
        );
        tween(visual.skeleton.node).stop();
        const actorScale = this.restingActorScale(visual);
        visual.skeleton.node.setScale(new Vec3(actorScale * visual.facing, actorScale, 1));
        tween(visual.skeleton.node)
            .to(0.055, {
                position: lunge,
                scale: new Vec3(
                    actorScale * motion.releaseScale * visual.facing,
                    actorScale * motion.releaseScaleY,
                    1,
                ),
            }, { easing: 'quadOut' })
            .to(motion.returnDuration, {
                position: offset,
                scale: new Vec3(actorScale * visual.facing, actorScale, 1),
            }, { easing: 'backOut' })
            .start();
        tween(visual.topHudRoot).stop();
        visual.topHudRoot.setScale(Vec3.ONE);
        tween(visual.topHudRoot)
            .to(0.055, { scale: new Vec3(1.10, 1.10, 1) }, { easing: 'quadOut' })
            .to(0.12, { scale: Vec3.ONE }, { easing: 'backOut' })
            .start();
    }

    /**
     * Ranged attacks keep the actor planted on its cell. The recovered
     * projectile owns the travel, while this small recoil sells the release
     * without making a backline hero look like it dashed into melee range.
     */
    rangedAttackEmphasis(unitId: string, targetPosition: Vec3, role: Role): void {
        const visual = this.visuals.get(unitId);
        if (!visual || !visual.node.isValid) return;
        const motion = basicAttackMotion(role);
        this.lockMotion(visual, 0.10 + motion.returnDuration + 0.05);
        this.faceTowards(unitId, targetPosition);
        const direction = targetPosition.x >= visual.node.position.x ? 1 : -1;
        const offset = visual.baseActorOffset;
        const recoil = new Vec3(offset.x - direction * motion.releaseDistance, offset.y + 1.5, offset.z);
        const scale = this.restingActorScale(visual);
        tween(visual.skeleton.node).stop();
        visual.skeleton.node.setPosition(offset);
        visual.skeleton.node.setScale(new Vec3(scale * visual.facing, scale, 1));
        visual.skeleton.color = new Color(255, 247, 224, 255);
        tween(visual.skeleton)
            .to(0.10, { color: new Color(255, 255, 255, 255) }, { easing: 'quadOut' })
            .start();
        tween(visual.skeleton.node)
            .to(Math.max(0.035, motion.returnDuration * 0.30), {
                position: recoil,
                scale: new Vec3(scale * motion.releaseScale * visual.facing, scale * motion.releaseScaleY, 1),
            }, { easing: 'quadOut' })
            .to(motion.returnDuration, {
                position: offset,
                scale: new Vec3(scale * visual.facing, scale, 1),
            }, { easing: 'backOut' })
            .start();
        this.pulseCastHud(visual, 1.06);
    }

    /**
     * A data-driven cast wind-up for every role. Melee roles get a short
     * diagonal lead, while ranged roles stay planted and let their recovered
     * projectile/overlay own the travel frame.
     */
    castEmphasis(unitId: string, targetPosition: Vec3, ability: AbilityKey, role: Role): void {
        const visual = this.visuals.get(unitId);
        if (!visual || !visual.node.isValid) return;
        this.faceTowards(unitId, targetPosition);
        const offset = visual.baseActorOffset;
        const scale = this.restingActorScale(visual);
        const dx = targetPosition.x - visual.node.position.x;
        const dy = targetPosition.y - visual.node.position.y;
        const distance = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const motion = abilityCastMotion(role, ability);
        this.lockMotion(visual, motion.windupDuration + motion.recoverDuration + 0.06);
        const abilityColor = ability === 'R'
            ? new Color(255, 225, 126, 255)
            : ability === 'E'
                ? new Color(210, 170, 255, 255)
                : new Color(164, 224, 255, 255);
        const windup = new Vec3(
            offset.x + dx / distance * motion.leadDistance,
            offset.y + dy / distance * motion.leadDistance + motion.lift,
            offset.z,
        );
        tween(visual.skeleton.node).stop();
        visual.skeleton.node.setPosition(offset);
        visual.skeleton.node.setScale(new Vec3(scale * visual.facing, scale, 1));
        visual.skeleton.color = abilityColor;
        tween(visual.skeleton)
            .to(motion.windupDuration + 0.03, { color: new Color(255, 255, 255, 255) }, { easing: 'quadOut' })
            .start();
        tween(visual.skeleton.node)
            .to(motion.windupDuration, {
                position: windup,
                scale: new Vec3(
                    scale * motion.castScale * visual.facing,
                    scale * (motion.castScale - 0.03),
                    1,
                ),
            }, { easing: 'backOut' })
            .to(motion.recoverDuration, {
                position: offset,
                scale: new Vec3(scale * visual.facing, scale, 1),
            }, { easing: 'quadOut' })
            .start();
        this.pulseCastHud(visual, Math.min(1.20, motion.castScale + 0.02));
    }

    hitReact(unitId: string, sourcePosition?: Vec3, strength = 1): void {
        const visual = this.visuals.get(unitId);
        if (!visual || !visual.node.active) return;
        this.lockMotion(visual, 0.26);
        const offset = visual.baseActorOffset;
        const scale = this.restingActorScale(visual);
        const force = Math.max(0.7, Math.min(1.4, strength));
        const away = sourcePosition
            ? Math.sign(visual.node.position.x - sourcePosition.x) || visual.facing
            : visual.facing;
        tween(visual.skeleton.node).stop();
        tween(visual.skeleton).stop();
        visual.skeleton.color = new Color(255, Math.round(228 - force * 28), Math.round(214 - force * 32), 255);
        tween(visual.skeleton)
            .to(0.11, { color: new Color(255, 255, 255, 255) }, { easing: 'quadOut' })
            .start();
        visual.skeleton.node.setPosition(offset);
        tween(visual.skeleton.node)
            .to(0.035 * force, {
                position: new Vec3(offset.x + away * 6 * force, offset.y + 2 * force, offset.z),
                scale: new Vec3(scale * (1 + 0.12 * force) * visual.facing, scale * (1 - 0.13 * force), 1),
            })
            .to(0.045 * force, {
                position: new Vec3(offset.x - away * 3 * force, offset.y, offset.z),
                scale: new Vec3(scale * (1 - 0.08 * force) * visual.facing, scale * (1 + 0.08 * force), 1),
            })
            .to(0.07 + 0.02 * force, { position: offset, scale: new Vec3(scale * visual.facing, scale, 1) }, { easing: 'quadOut' })
            .start();
        tween(visual.badgeHud.node).stop();
        visual.badgeHud.node.setScale(Vec3.ONE);
        tween(visual.badgeHud.node)
            .to(0.045, { scale: new Vec3(1.16, 1.16, 1) }, { easing: 'quadOut' })
            .to(0.12, { scale: Vec3.ONE }, { easing: 'backOut' })
            .start();
    }

    /**
     * Give a status application a readable silhouette beat in addition to the
     * recovered status Spine effect. The motion is short, bounded and reuses
     * the actor node, so it stays visible on a dense phone board without
     * allocating another VFX slot.
     */
    statusReact(
        unitId: string,
        kind: 'stun' | 'slow' | 'damage-reduction' | 'frenzy' | 'taunt' | 'cleanse' | 'sanctuary',
    ): void {
        const visual = this.visuals.get(unitId);
        if (!visual || !visual.node.active) return;
        this.lockMotion(visual, 0.46);
        const offset = visual.baseActorOffset.clone();
        const scale = this.restingActorScale(visual);
        const facingScale = scale * visual.facing;
        const accent = kind === 'stun' || kind === 'taunt'
            ? new Color(255, 220, 122, 255)
            : kind === 'slow'
                ? new Color(156, 214, 255, 255)
                : kind === 'frenzy'
                    ? new Color(255, 151, 105, 255)
                    : kind === 'cleanse' || kind === 'sanctuary'
                        ? new Color(165, 255, 205, 255)
                        : new Color(153, 232, 255, 255);
        tween(visual.skeleton.node).stop();
        tween(visual.skeleton).stop();
        visual.skeleton.node.setPosition(offset);
        visual.skeleton.node.setScale(new Vec3(facingScale, scale, 1));
        visual.skeleton.color = accent;
        tween(visual.skeleton)
            .to(0.16, { color: new Color(255, 255, 255, 255) }, { easing: 'quadOut' })
            .start();

        if (kind === 'stun' || kind === 'taunt') {
            const wobble = kind === 'stun' ? 5 : 4;
            tween(visual.skeleton.node)
                .to(0.055, {
                    position: new Vec3(offset.x + wobble, offset.y + 2, offset.z),
                    scale: new Vec3(facingScale * 1.08, scale * 0.92, 1),
                }, { easing: 'quadOut' })
                .to(0.075, {
                    position: new Vec3(offset.x - wobble, offset.y + 1, offset.z),
                    scale: new Vec3(facingScale * 0.94, scale * 1.06, 1),
                }, { easing: 'sineInOut' })
                .to(0.12, { position: offset, scale: new Vec3(facingScale, scale, 1) }, { easing: 'quadOut' })
                .start();
        } else if (kind === 'slow') {
            tween(visual.skeleton.node)
                .to(0.10, {
                    position: new Vec3(offset.x, offset.y - 2, offset.z),
                    scale: new Vec3(facingScale * 0.96, scale * 1.06, 1),
                }, { easing: 'sineOut' })
                .to(0.20, { position: offset, scale: new Vec3(facingScale, scale, 1) }, { easing: 'quadOut' })
                .start();
        } else if (kind === 'frenzy') {
            tween(visual.skeleton.node)
                .to(0.10, {
                    position: new Vec3(offset.x, offset.y + 3, offset.z),
                    scale: new Vec3(facingScale * 1.12, scale * 1.06, 1),
                }, { easing: 'backOut' })
                .to(0.22, { position: offset, scale: new Vec3(facingScale, scale, 1) }, { easing: 'quadOut' })
                .start();
        } else {
            tween(visual.skeleton.node)
                .to(0.10, {
                    position: new Vec3(offset.x, offset.y + 2, offset.z),
                    scale: new Vec3(facingScale * 1.06, scale * 1.06, 1),
                }, { easing: 'backOut' })
                .to(0.22, { position: offset, scale: new Vec3(facingScale, scale, 1) }, { easing: 'quadOut' })
                .start();
        }
        tween(visual.topHudRoot).stop();
        visual.topHudRoot.setScale(Vec3.ONE);
        tween(visual.topHudRoot)
            .to(0.08, { scale: new Vec3(kind === 'stun' ? 1.10 : 1.06, kind === 'stun' ? 1.10 : 1.06, 1) }, { easing: 'backOut' })
            .to(0.18, { scale: Vec3.ONE }, { easing: 'quadOut' })
            .start();
    }

    deathReact(unitId: string, sourcePosition?: Vec3): void {
        const visual = this.visuals.get(unitId);
        if (!visual) return;
        visual.node.active = true;
        visual.opacity.opacity = 255;
        if (sourcePosition) this.faceTowards(unitId, sourcePosition);
        this.playAnimation(unitId, 'Die', false);
        tween(visual.node).stop();
        visual.node.setScale(Vec3.ONE);
        tween(visual.node)
            .delay(0.5)
            .to(0.24, { scale: new Vec3(0.82, 0.62, 1) }, { easing: 'quadIn' })
            .start();
        tween(visual.opacity)
            .delay(0.5)
            .to(0.24, { opacity: 0 }, { easing: 'quadIn' })
            .call(() => { visual.node.active = false; })
            .start();
    }

    private applySkeleton(skeleton: sp.Skeleton, actorKey: string): void {
        const data = this.skeletonDataByActor.get(actorKey);
        const spec = ACTOR_ASSETS[actorKey];
        if (!data || !spec) return;
        skeleton.skeletonData = null;
        skeleton.skeletonData = data;
        const visual = [...this.visuals.values()].find((candidate) => candidate.skeleton === skeleton);
        // Preserve the reinforcement multiplier captured when the unit view
        // was created. On-demand boss data arrives after the placeholder
        // node, and recomputing from the raw actor scale here used to shrink
        // dragons back to ordinary hero size as soon as loading completed.
        const actorScale = (visual?.baseActorScale ?? spec.scale * ACTOR_SCALE_MULTIPLIER)
            * (visual?.actorDensityScale ?? 1);
        const facing = visual?.facing ?? 1;
        const edgeBiasX = visual?.edgeBiasX ?? 0;
        const offset = new Vec3(spec.offset.x + edgeBiasX, spec.offset.y, spec.offset.z);
        if (visual) {
            visual.baseActorOffset = offset;
            visual.currentAnimation = '';
            visual.currentAnimationLoops = false;
        }
        skeleton.node.setPosition(offset);
        skeleton.node.setScale(new Vec3(actorScale * facing, actorScale, 1));
        skeleton.setSkin('default');
        skeleton.setSlotsToSetupPose();
        const resolvedStand = this.playSkeletonAnimation(skeleton, actorKey, 'Stand', true);
        if (visual && resolvedStand) {
            visual.currentAnimation = resolvedStand;
            visual.currentAnimationLoops = true;
        }
        const queued = visual?.queuedAnimation;
        if (visual && queued) {
            visual.queuedAnimation = undefined;
            const resolvedQueued = this.playSkeletonAnimation(skeleton, actorKey, queued.animation, queued.loop);
            if (resolvedQueued) {
                visual.currentAnimation = resolvedQueued;
                visual.currentAnimationLoops = queued.loop;
                if (!queued.loop && queued.animation !== 'Die') {
                    skeleton.addAnimation(0, this.resolveAnimation(skeleton, 'Stand', actorKey), true, 0);
                }
            }
        }
    }

    private statusRing(graphics: Graphics, color: Color, radius: number, width: number): void {
        graphics.strokeColor = color;
        graphics.lineWidth = width;
        graphics.circle(0, -4, radius);
        graphics.stroke();
    }

    private statusColor(code: string): Color {
        if (code === 'STN') return new Color(255, 204, 61, 255);
        if (code === 'SLW') return new Color(92, 155, 255, 255);
        if (code === 'TNT') return new Color(255, 126, 76, 255);
        if (code === 'SAN') return new Color(255, 235, 132, 255);
        if (code === 'SHD' || code === 'DEF') return new Color(84, 221, 255, 255);
        if (code === 'ATK') return new Color(255, 104, 76, 255);
        if (code === 'PRO') return new Color(255, 226, 102, 255);
        if (code === 'SPD') return new Color(103, 235, 166, 255);
        return new Color(215, 224, 232, 255);
    }

    private pulseSkillLabel(label: Label, peakScale: number): void {
        tween(label.node).stop();
        label.node.setScale(Vec3.ONE);
        tween(label.node)
            .to(0.09, { scale: new Vec3(peakScale, peakScale, 1) }, { easing: 'backOut' })
            .to(0.15, { scale: Vec3.ONE }, { easing: 'quadOut' })
            .start();
    }

    private pulseCastHud(visual: UnitVisual, peakScale: number): void {
        tween(visual.topHudRoot).stop();
        visual.topHudRoot.setScale(Vec3.ONE);
        tween(visual.topHudRoot)
            .to(0.08, { scale: new Vec3(peakScale, peakScale, 1) }, { easing: 'backOut' })
            .to(0.18, { scale: Vec3.ONE }, { easing: 'quadOut' })
            .start();
    }

    private sortByBoardDepth(): void {
        const ordered = [...this.visuals.values()]
            .filter((visual) => visual?.node?.isValid && visual.node.active)
            .sort((left, right) => {
                const vertical = right.node.position.y - left.node.position.y;
                if (Math.abs(vertical) > 0.5) return vertical;
                return left.node.position.x - right.node.position.x;
            });
        ordered.forEach((visual, index) => visual.node.setSiblingIndex(index));
        // Keep the reticle above the actor silhouette so a crowded skill burst
        // cannot hide the selected target.  The bracket geometry leaves the
        // character readable underneath it.
        this.targetLockNode.setSiblingIndex(Math.max(0, this.root.children.length - 1));
    }

    private updateTargetLock(dt: number): void {
        if (!this.primaryTargetId) return;
        this.targetLockRemaining = Math.max(0, this.targetLockRemaining - dt);
        const visual = this.visuals.get(this.primaryTargetId);
        if (!visual?.node.active || this.targetLockRemaining <= 0) {
            if (visual) {
                visual.isPrimaryTarget = false;
                visual.nameplatePriority = 0;
                visual.targetAccent.node.active = false;
            }
            this.primaryTargetId = undefined;
            this.targetLockNode.active = false;
            return;
        }
        this.targetLockNode.active = true;
        this.targetLockNode.setPosition(visual.node.position.x, visual.node.position.y - 4, visual.node.position.z);
        this.targetLockNode.setRotationFromEuler(0, 0, this.elapsed * 42);
        this.targetLockIntroRemaining = Math.max(0, this.targetLockIntroRemaining - dt);
        if (this.targetLockIntroRemaining > 0) return;
        const pulse = 1 + Math.sin(this.elapsed * 8) * 0.05;
        this.targetLockNode.setScale(pulse, pulse, 1);
    }

    private drawTargetLock(): void {
        const graphics = this.targetLockGraphics;
        graphics.clear();
        // Corner brackets read as a lock-on reticle, while the thin inner ring
        // keeps it distinct from the board's circular control-point markers.
        graphics.strokeColor = new Color(255, 214, 72, 245);
        graphics.lineWidth = 4;
        const arm = 16;
        const radius = 38;
        const inner = radius - arm;
        const brackets: readonly [number, number, number, number][] = [
            [-radius, radius, -inner, radius], [-radius, radius, -radius, inner],
            [radius, radius, inner, radius], [radius, radius, radius, inner],
            [-radius, -radius, -inner, -radius], [-radius, -radius, -radius, -inner],
            [radius, -radius, inner, -radius], [radius, -radius, radius, -inner],
        ];
        brackets.forEach(([x1, y1, x2, y2]) => {
            graphics.moveTo(x1, y1);
            graphics.lineTo(x2, y2);
        });
        graphics.stroke();
        graphics.strokeColor = new Color(255, 93, 105, 225);
        graphics.lineWidth = 2;
        graphics.circle(0, 0, 27);
        graphics.stroke();
        graphics.fillColor = new Color(255, 214, 72, 235);
        graphics.circle(0, 0, 4);
        graphics.fill();
    }

    private drawTargetAccent(graphics: Graphics): void {
        graphics.clear();
        graphics.strokeColor = TARGET_ACCENT_COLOR;
        graphics.lineWidth = 2.5;
        const left = -42;
        const right = 42;
        const bottom = 36;
        const top = 80;
        const arm = 9;
        graphics.moveTo(left, bottom + arm);
        graphics.lineTo(left, bottom);
        graphics.lineTo(left + arm, bottom);
        graphics.moveTo(right - arm, bottom);
        graphics.lineTo(right, bottom);
        graphics.lineTo(right, bottom + arm);
        graphics.moveTo(left, top - arm);
        graphics.lineTo(left, top);
        graphics.lineTo(left + arm, top);
        graphics.moveTo(right - arm, top);
        graphics.lineTo(right, top);
        graphics.lineTo(right, top - arm);
        graphics.stroke();
    }

    private updateNameplateLayout(dt: number): void {
        const active = [...this.visuals.entries()].filter(([, visual]) => visual?.node?.isValid && visual.node.active);
        const anchors = active.map(([id, visual]) => ({
            id,
            x: visual.node.position.x,
            y: visual.node.position.y,
            priority: visual.nameplatePriority,
        }));
        const placements = resolveNameplatePlacements(anchors);
        const crowdLevels = resolveNameplateCrowdLevels(anchors);
        const actorCrowdOffsets = resolveActorCrowdOffsets(anchors, ACTOR_CLUSTER_RADIUS, ACTOR_CLUSTER_MAX_OFFSET);
        const smoothing = Math.min(1, Math.max(0, dt) * 12);
        active.forEach(([id, visual]) => {
            const target = placements[id] ?? { x: 0, y: 0 };
            const current = visual.topHudRoot.position.y;
            const next = current + (target.y - current) * smoothing;
            const boardHalfWidth = this.boardHalfWidth();
            const minWorldX = -boardHalfWidth + NAMEPLATE_HALF_WIDTH + NAMEPLATE_EDGE_GAP;
            const maxWorldX = boardHalfWidth - NAMEPLATE_HALF_WIDTH - NAMEPLATE_EDGE_GAP;
            const desiredWorldX = Math.max(
                minWorldX,
                Math.min(maxWorldX, visual.node.position.x + target.x),
            );
            const targetX = desiredWorldX - visual.node.position.x;
            const currentX = visual.topHudRoot.position.x;
            const nextX = currentX + (targetX - currentX) * smoothing;
            visual.topHudRoot.setPosition(
                Math.abs(nextX) < 0.1 ? 0 : nextX,
                Math.abs(next) < 0.1 ? 0 : next,
                0,
            );
            const actorTarget = actorCrowdOffsets[id] ?? { x: 0, y: 0 };
            const actorSmoothing = Math.min(1, Math.max(0, dt) * 10);
            const actorX = visual.actorCrowdOffset.x
                + (actorTarget.x - visual.actorCrowdOffset.x) * actorSmoothing;
            const actorY = visual.actorCrowdOffset.y
                + (actorTarget.y - visual.actorCrowdOffset.y) * actorSmoothing;
            visual.actorCrowdOffset.set(
                Math.abs(actorX) < 0.1 ? 0 : actorX,
                Math.abs(actorY) < 0.1 ? 0 : actorY,
                0,
            );
            visual.actorRoot.setPosition(visual.actorCrowdOffset);
            const crowdLevel = crowdLevels[id] ?? 0;
            const secondary = crowdLevel > 0 && visual.nameplatePriority === 0;
            const dense = crowdLevel >= 2 && visual.nameplatePriority === 0;
            const compactScale = dense ? 0.78 : secondary ? 0.86 : 1;
            visual.nameplateRoot.setScale(compactScale, compactScale, 1);
            // Keep Q/E/R visible while shrinking only secondary chrome. The
            // local hero and locked target keep the full-size treatment.
            visual.skillHud.node.setScale(
                dense ? 0.94 : secondary ? 0.96 : 1,
                dense ? 0.94 : secondary ? 0.96 : 1,
                1,
            );
            const displayedName = secondary ? this.compactName(visual.shortName) : visual.shortName;
            if (visual.name.string !== displayedName) visual.name.string = displayedName;
            visual.name.fontSize = secondary ? (dense ? 10 : 11) : 13;
            visual.name.node.getComponent(UITransform)?.setContentSize(dense ? 58 : secondary ? 64 : 76, 20);
            visual.badgeHud.node.active = !secondary;
            visual.roleLabel.node.active = !secondary;
            visual.deaths.node.active = !secondary && visual.deaths.string.length > 0;
            visual.statuses.node.active = !dense && visual.statuses.string.length > 0;
            visual.hud.node.active = !dense;

            // A dense secondary cluster is the one place where a full-size
            // recovered silhouette can visually spill into its neighbour.
            // Reduce only those low-priority actors by a small data-driven
            // factor; logical cells, hit regions and reservations are intact.
            const actorDensityScale = dense
                ? DENSE_SECONDARY_ACTOR_SCALE_MULTIPLIER
                : secondary
                    ? SECONDARY_ACTOR_SCALE_MULTIPLIER
                    : 1;
            if (visual.actorDensityScale !== actorDensityScale) {
                visual.actorDensityScale = actorDensityScale;
                if (visual.motionLockRemaining <= 0) this.applyRestingActorScale(visual);
            }
        });
    }

    private restingActorScale(visual: UnitVisual): number {
        return visual.baseActorScale * visual.actorDensityScale;
    }

    private applyRestingActorScale(visual: UnitVisual): void {
        const scale = this.restingActorScale(visual);
        visual.skeleton.node.setScale(new Vec3(scale * visual.facing, scale, 1));
    }

    private playSkeletonAnimation(skeleton: sp.Skeleton, actorKey: string, animation: string, loop: boolean): string | undefined {
        if (!skeleton.skeletonData) return undefined;
        try {
            const resolved = this.resolveAnimation(skeleton, animation, actorKey);
            skeleton.setAnimation(0, resolved, loop);
            return resolved;
        } catch {
            // Some recovered actors omit the requested animation.
            return undefined;
        }
    }

    private resolveAnimation(skeleton: sp.Skeleton, requested: string, actorKey?: string): string {
        let available = actorKey ? this.animationNamesByActor.get(actorKey) : undefined;
        if (!available) {
            const runtimeData = (skeleton.skeletonData as any)?.getRuntimeData?.();
            available = new Set<string>(Array.isArray(runtimeData?.animations)
                ? runtimeData.animations.map((entry: any) => entry.name)
                : []);
            if (actorKey) this.animationNamesByActor.set(actorKey, available);
        }
        const availableNames = available ?? new Set<string>();
        const actorSpecific = actorKey ? actorAnimation(actorKey, requested) : undefined;
        if (actorSpecific && availableNames.has(actorSpecific)) return actorSpecific;
        if (availableNames.has(requested)) return requested;
        const fallbacks: Record<string, string[]> = {
            Stand: ['Idle', 'Wait', 'Pose', 'MineStand'],
            Run: ['Walk', 'Move', 'MineRun'],
            Attack: ['Attack1', 'Skill', 'Skill1', 'MineAttack'],
            Attack2: ['Attack2_X', 'Attack2_SX', 'Skill2', 'BombAttack', 'WindAttack'],
            Die: ['Dead'],
            Win: ['Victory', 'Dance', 'Stand'],
        };
        return [...(fallbacks[requested] ?? []), 'Stand', 'Idle']
            .find((candidate) => availableNames.has(candidate)) ?? requested;
    }

    private createNode(name: string, parent: Node, width: number, height: number): Node {
        const node = new Node(name);
        node.layer = parent.layer;
        parent.addChild(node);
        node.addComponent(UITransform).setContentSize(width, height);
        return node;
    }

    private lockMotion(visual: UnitVisual, seconds: number): void {
        visual.motionLockRemaining = Math.max(visual.motionLockRemaining, Math.max(0, seconds));
    }

    private idlePhaseFor(id: string): number {
        let hash = 0;
        for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) | 0;
        return (Math.abs(hash) % 628) / 100;
    }

    private boardHalfWidth(): number {
        const width = this.root.getComponent(UITransform)?.contentSize.width;
        const safeWidth = Number.isFinite(width) && (width ?? 0) > 0 ? width as number : this.cellSize * 10;
        return Math.max(this.cellSize * 2, safeWidth) / 2;
    }

    private edgeBiasFor(x: number, inset = EDGE_ACTOR_INSET, edgeBand = this.cellSize * 0.75): number {
        const halfWidth = this.boardHalfWidth();
        if (x < -halfWidth + edgeBand) return inset;
        if (x > halfWidth - edgeBand) return -inset;
        return 0;
    }

    private updateEdgeBias(visual: UnitVisual, x: number): void {
        const nextBias = this.edgeBiasFor(x, visual.edgeInset, visual.edgeBand);
        if (Math.abs(nextBias - visual.edgeBiasX) < 0.01) return;
        const spec = ACTOR_ASSETS[visual.actorKey] ?? ACTOR_ASSETS['liu-bei'];
        visual.edgeBiasX = nextBias;
        visual.baseActorOffset = new Vec3(spec.offset.x + nextBias, spec.offset.y, spec.offset.z);
        visual.skeleton.node.setPosition(visual.baseActorOffset);
    }

    private createLabel(text: string, parent: Node, fontSize: number, width: number, height: number): Label {
        const node = this.createNode(`Label-${text}`, parent, width, height);
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = Math.ceil(fontSize * 1.25);
        label.color = this.palette.text;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        return label;
    }

    private compactName(value: string): string {
        const characters = Array.from(String(value ?? '').trim());
        return characters.length <= 5
            ? characters.join('')
            : `${characters.slice(0, 4).join('')}…`;
    }
}
