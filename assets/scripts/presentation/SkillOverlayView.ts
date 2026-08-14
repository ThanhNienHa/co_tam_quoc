import { Node, resources, sp, Texture2D, Tween, tween, UIOpacity, Vec3 } from 'cc';
import {
    SKILL_OVERLAY_ASSETS,
    SKILL_OVERLAY_KEYS,
    skillOverlayCues,
    type SkillOverlayCue,
    type SkillOverlayKey,
} from '../config/SkillOverlayCatalog';
import type { AbilityKey, Role, Team } from '../core/GameTypes';
import { COMBAT_RENDER_BUDGET, type SkillOverlayDiagnostics } from '../config/PerformanceBudget';
import { abilityOverlayPriority, oldestLowestPriorityIndex } from './SkillOverlayPriority';
import { prepareSpineAsset } from './SpineRuntimeWarmup';
import { shouldCoalesceOverlay, skillOverlayCueSignature } from './OverlayCoalescing';
import { resolveSpineAnimation } from './SpineAnimationResolver';

interface OverlaySlot {
    node: Node;
    skeleton: sp.Skeleton;
    opacity: UIOpacity;
    root: Node;
    remaining: number;
    dataKey?: SkillOverlayKey;
    signature: string;
    priority: number;
}

interface PendingOverlay {
    cue: SkillOverlayCue;
    casterPosition: Vec3;
    targetPosition: Vec3;
    team: Team;
    remaining: number;
    priority: number;
    signature: string;
    originPosition: Vec3;
}

export class SkillOverlayView {
    private readonly data = new Map<SkillOverlayKey, sp.SkeletonData>();
    private readonly active: OverlaySlot[] = [];
    private readonly idle: OverlaySlot[] = [];
    private readonly pending: PendingOverlay[] = [];
    private runtimeCapacity: number;
    private runtimePendingCapacity: number;
    private peakActiveCount = 0;
    private peakPendingCount = 0;
    private droppedCount = 0;
    private evictedCount = 0;
    private coalescedCount = 0;

    constructor(
        private readonly root: Node,
        private readonly frontRoot?: Node,
        private readonly capacity = COMBAT_RENDER_BUDGET.skillOverlays,
        private readonly pendingCapacity = COMBAT_RENDER_BUDGET.pendingSkillOverlays,
    ) {
        this.runtimeCapacity = Math.max(1, capacity);
        this.runtimePendingCapacity = Math.max(1, pendingCapacity);
    }

    setRuntimeCapacity(capacity: number, pendingCapacity: number = this.pendingCapacity): void {
        this.runtimeCapacity = Math.max(1, Math.min(this.capacity, Math.floor(capacity)));
        this.runtimePendingCapacity = Math.max(1, Math.min(this.pendingCapacity, Math.floor(pendingCapacity)));
        while (this.active.length > this.runtimeCapacity) {
            const index = oldestLowestPriorityIndex(this.active);
            const oldestLowPriority = index >= 0 ? this.active[index] : undefined;
            if (oldestLowPriority) {
                this.evictedCount += 1;
                this.recycle(oldestLowPriority);
            }
        }
        while (this.pending.length > this.runtimePendingCapacity) this.dropLowestPending();
    }

    load(): void {
        SKILL_OVERLAY_KEYS.forEach((key) => {
            const spec = SKILL_OVERLAY_ASSETS[key];
            resources.load(spec.skeletonPath, sp.SkeletonData, (error, data) => {
                if (error || !data) return;
                resources.load(spec.texturePath, Texture2D, (textureError, texture) => {
                    if (textureError || !texture) return;
                    prepareSpineAsset(data, texture, spec.textureName);
                    this.data.set(key, data);
                });
            });
        });
    }

    update(dt: number): void {
        const safeDt = Math.max(0, dt);
        for (let index = this.active.length - 1; index >= 0; index -= 1) {
            const overlay = this.active[index];
            overlay.remaining -= safeDt;
            if (overlay.remaining > 0) continue;
            this.active.splice(index, 1);
            this.recycle(overlay);
        }
        for (let index = this.pending.length - 1; index >= 0; index -= 1) {
            const pending = this.pending[index];
            pending.remaining -= safeDt;
            if (pending.remaining > 0) continue;
            this.pending.splice(index, 1);
            this.playCue(pending.cue, pending.casterPosition, pending.targetPosition, pending.team, pending.priority);
        }
    }

    playAbility(
        role: Role,
        ability: AbilityKey,
        casterPosition: Vec3,
        targetPosition: Vec3,
        team: Team,
        actorKey?: string,
    ): void {
        const priority = abilityOverlayPriority(ability);
        skillOverlayCues(role, ability, actorKey)
            .forEach((cue) => this.queueCue(cue, casterPosition, targetPosition, team, priority));
    }

    get activeCount(): number {
        return this.active.length;
    }

    get loadedCount(): number {
        return this.data.size;
    }

    get totalCount(): number {
        return SKILL_OVERLAY_KEYS.length;
    }

    get pendingCount(): number {
        return this.pending.length;
    }

    get diagnostics(): SkillOverlayDiagnostics {
        return {
            active: this.active.length,
            capacity: this.runtimeCapacity,
            peakActive: this.peakActiveCount,
            idle: this.idle.length,
            dropped: this.droppedCount,
            evicted: this.evictedCount,
            pending: this.pending.length,
            pendingCapacity: this.runtimePendingCapacity,
            peakPending: this.peakPendingCount,
            coalesced: this.coalescedCount,
        };
    }

    clear(): void {
        this.pending.length = 0;
        while (this.active.length > 0) {
            const overlay = this.active[0];
            if (!overlay) break;
            this.recycle(overlay);
        }
        this.idle.forEach((overlay) => {
            Tween.stopAllByTarget(overlay.node);
            Tween.stopAllByTarget(overlay.opacity);
            overlay.node.active = false;
        });
        // Diagnostics are match-scoped so a new round can be stress-tested
        // without inheriting counters from the previous battle.
        this.peakActiveCount = 0;
        this.peakPendingCount = 0;
        this.droppedCount = 0;
        this.evictedCount = 0;
        this.coalescedCount = 0;
    }

    private queueCue(cue: SkillOverlayCue, casterPosition: Vec3, targetPosition: Vec3, team: Team, priority: number): void {
        const delay = Math.max(0, cue.delay ?? 0);
        if (delay <= 0) {
            this.playCue(cue, casterPosition, targetPosition, team, priority);
            return;
        }
        const signature = skillOverlayCueSignature(cue);
        const origin = this.originForCue(cue, casterPosition, targetPosition, this.cueScale(cue));
        const duplicate = this.pending.find((pending) => (
            pending.priority === priority
            && pending.signature === signature
            && shouldCoalesceOverlay(
                pending.cue.key,
                cue.key,
                pending.originPosition.x,
                pending.originPosition.y,
                origin.x,
                origin.y,
            )
        ));
        if (duplicate) {
            this.coalescedCount += 1;
            duplicate.remaining = Math.min(duplicate.remaining, delay);
            return;
        }
        if (this.pending.length >= this.runtimePendingCapacity) {
            const dropIndex = oldestLowestPriorityIndex(this.pending);
            if (dropIndex < 0 || this.pending[dropIndex].priority > priority) {
                this.droppedCount += 1;
                return;
            }
            this.droppedCount += 1;
            this.dropLowestPending();
        }
        this.pending.push({
            cue,
            casterPosition: casterPosition.clone(),
            targetPosition: targetPosition.clone(),
            team,
            remaining: delay,
            priority,
            signature,
            originPosition: origin,
        });
        this.peakPendingCount = Math.max(this.peakPendingCount, this.pending.length);
    }

    private playCue(cue: SkillOverlayCue, casterPosition: Vec3, targetPosition: Vec3, _team: Team, priority: number): void {
        const data = this.data.get(cue.key);
        if (!data) {
            this.droppedCount += 1;
            return;
        }
        const spec = SKILL_OVERLAY_ASSETS[cue.key];
        const scale = spec.scale * (cue.scale ?? 1);
        const anchorOffset = new Vec3(
            spec.anchorOffsetX * scale,
            spec.anchorOffsetY * scale,
            0,
        );
        const origin = this.originForCue(cue, casterPosition, targetPosition, scale);
        origin.add(anchorOffset);
        const travelTarget = targetPosition.clone().add(anchorOffset);
        const signature = skillOverlayCueSignature(cue);
        const dx = targetPosition.x - casterPosition.x;
        const dy = targetPosition.y - casterPosition.y;
        const angle = cue.rotateToTarget ? Math.atan2(dy, dx) * 180 / Math.PI : 0;
        const duration = spec.duration * Math.max(0.4, cue.durationScale ?? 1);
        const renderRoot = this.rootForCue(cue);
        const existing = this.active.find((overlay) => (
            overlay.priority === priority
            && overlay.signature === signature
            && overlay.root === renderRoot
            && shouldCoalesceOverlay(
                overlay.dataKey,
                cue.key,
                overlay.node.position.x,
                overlay.node.position.y,
                origin.x,
                origin.y,
            )
        ));
        if (existing) {
            this.coalescedCount += 1;
            existing.remaining = Math.max(existing.remaining, duration);
            Tween.stopAllByTarget(existing.opacity);
            existing.opacity.opacity = Math.max(existing.opacity.opacity, 210);
            tween(existing.opacity)
                .delay(existing.remaining * 0.64)
                .to(existing.remaining * 0.36, { opacity: 0 })
                .start();
            return;
        }
        const overlay = this.acquire(cue.key, priority, renderRoot);
        if (!overlay) {
            this.droppedCount += 1;
            return;
        }

        overlay.node.active = true;
        overlay.node.setPosition(origin);
        overlay.node.setRotationFromEuler(0, 0, angle);
        overlay.node.setScale(new Vec3(scale * 0.76, scale * 0.76, 1));
        overlay.opacity.opacity = 255;
        // A pooled Spine node may have held another asset's cache/texture ID.
        // Select the cache mode before assigning the new data and clear the
        // previous skeleton so recovered effects cannot render a stale asset.
        overlay.skeleton.setAnimationCacheMode(
            spec.realtime
                ? sp.Skeleton.AnimationCacheMode.REALTIME
                : sp.Skeleton.AnimationCacheMode.SHARED_CACHE,
        );
        if (overlay.dataKey !== cue.key || overlay.skeleton.skeletonData !== data) {
            overlay.skeleton.skeletonData = null;
            overlay.skeleton.skeletonData = data;
            overlay.skeleton.setSkin('default');
            overlay.skeleton.setSlotsToSetupPose();
            overlay.dataKey = cue.key;
        }
        const track = overlay.skeleton.setAnimation(
            0,
            resolveSpineAnimation(data, cue.animation ?? spec.animation, ['animation', 'Attack', 'Stand']),
            false,
        );
        const startTime = Math.max(0, cue.startTime ?? spec.startTime);
        if (track && startTime > 0) track.trackTime = startTime;
        overlay.remaining = duration;
        overlay.signature = signature;
        overlay.priority = priority;
        this.active.push(overlay);
        this.peakActiveCount = Math.max(this.peakActiveCount, this.active.length);

        tween(overlay.node)
            .to(0.10, { scale: new Vec3(scale, scale, 1) }, { easing: 'backOut' })
            .start();
        if (cue.travelToTarget) {
            tween(overlay.node)
                .to(Math.min(0.46, duration * 0.58), { position: travelTarget }, { easing: 'sineIn' })
                .start();
        }
        tween(overlay.opacity)
            .delay(duration * 0.64)
            .to(duration * 0.36, { opacity: 0 })
            .start();
    }

    private acquire(key: SkillOverlayKey, priority: number, renderRoot: Node): OverlaySlot | null {
        if (this.active.length >= this.runtimeCapacity) {
            const dropIndex = oldestLowestPriorityIndex(this.active);
            if (dropIndex < 0 || this.active[dropIndex].priority > priority) {
                this.droppedCount += 1;
                return null;
            }
            const oldestLowPriority = this.active[dropIndex];
            if (oldestLowPriority) {
                this.evictedCount += 1;
                this.recycle(oldestLowPriority);
            }
        }
        const matchingIndex = this.idle.findIndex((candidate) => (
            candidate.dataKey === key && candidate.root === renderRoot
        ));
        let overlay = matchingIndex >= 0 ? this.idle.splice(matchingIndex, 1)[0] : this.idle.pop();
        if (!overlay || !overlay.node.isValid) overlay = this.createSlot();
        Tween.stopAllByTarget(overlay.node);
        Tween.stopAllByTarget(overlay.opacity);
        overlay.node.removeFromParent();
        renderRoot.addChild(overlay.node);
        overlay.root = renderRoot;
        overlay.node.setSiblingIndex(Math.max(0, renderRoot.children.length - 1));
        return overlay;
    }

    private recycle(overlay: OverlaySlot): void {
        const activeIndex = this.active.indexOf(overlay);
        if (activeIndex >= 0) this.active.splice(activeIndex, 1);
        Tween.stopAllByTarget(overlay.node);
        Tween.stopAllByTarget(overlay.opacity);
        overlay.node.active = false;
        overlay.node.removeFromParent();
        overlay.root.addChild(overlay.node);
        this.idle.push(overlay);
    }

    private originForCue(cue: SkillOverlayCue, casterPosition: Vec3, targetPosition: Vec3, scale = 1): Vec3 {
        if (cue.anchor === 'caster') return casterPosition.clone();
        if (cue.anchor === 'midpoint') {
            return new Vec3(
                (casterPosition.x + targetPosition.x) * 0.5,
                (casterPosition.y + targetPosition.y) * 0.5,
                Math.max(casterPosition.z, targetPosition.z),
            );
        }
        return targetPosition.clone();
    }

    private cueScale(cue: SkillOverlayCue): number {
        const spec = SKILL_OVERLAY_ASSETS[cue.key];
        return spec.scale * (cue.scale ?? 1);
    }

    private rootForCue(cue: SkillOverlayCue): Node {
        // Travel and target impacts must read above the actor silhouette; caster
        // auras stay below the actor so the nameplate and three skill boxes remain clear.
        return this.frontRoot && (cue.anchor !== 'caster' || cue.travelToTarget)
            ? this.frontRoot
            : this.root;
    }

    private createSlot(): OverlaySlot {
        const node = new Node('RecoveredSkillOverlay');
        node.layer = this.root.layer;
        const skeleton = node.addComponent(sp.Skeleton);
        skeleton.premultipliedAlpha = false;
        skeleton.enableBatch = true;
        skeleton.setAnimationCacheMode(sp.Skeleton.AnimationCacheMode.SHARED_CACHE);
        const opacity = node.addComponent(UIOpacity);
        node.active = false;
        return { node, skeleton, opacity, root: this.root, remaining: 0, signature: '', priority: 1 };
    }

    private dropLowestPending(): void {
        if (this.pending.length === 0) return;
        const index = oldestLowestPriorityIndex(this.pending);
        if (index >= 0) this.pending.splice(index, 1);
    }
}
