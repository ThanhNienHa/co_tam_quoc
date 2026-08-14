import { Color, Graphics, Node, resources, sp, Texture2D, Tween, tween, UIOpacity, Vec3 } from 'cc';
import {
    BASIC_PROJECTILES,
    RANGED_BASIC_ATTACK_ROLES,
    basicProjectileForRole,
    projectileTravelDuration,
    type BasicProjectileKey,
} from '../config/BasicProjectileCatalog';
import type { Role } from '../core/GameTypes';
import { COMBAT_RENDER_BUDGET, type VfxPoolDiagnostics } from '../config/PerformanceBudget';
import { prepareSpineAsset } from './SpineRuntimeWarmup';
import { resolveSpineAnimation } from './SpineAnimationResolver';

interface ProjectileSlot {
    node: Node;
    skeleton: sp.Skeleton;
    trail: Graphics;
    opacity: UIOpacity;
    dataKey?: BasicProjectileKey;
    onImpact?: () => void;
}

export class BasicProjectileView {
    private readonly data = new Map<BasicProjectileKey, sp.SkeletonData>();
    private readonly active: ProjectileSlot[] = [];
    private readonly idle: ProjectileSlot[] = [];

    private runtimeCapacity: number;
    private peakActiveCount = 0;
    private droppedCount = 0;
    private evictedCount = 0;

    constructor(private readonly root: Node, readonly capacity = COMBAT_RENDER_BUDGET.basicProjectiles) {
        this.runtimeCapacity = Math.max(1, capacity);
    }

    setRuntimeCapacity(capacity: number): void {
        this.runtimeCapacity = Math.max(1, Math.min(this.capacity, Math.floor(capacity)));
        while (this.active.length > this.runtimeCapacity) {
            const oldest = this.active[0];
            if (!oldest) break;
            this.evictedCount += 1;
            this.resolveImpact(oldest);
        }
    }

    load(): void {
        RANGED_BASIC_ATTACK_ROLES.forEach((role) => {
            const spec = BASIC_PROJECTILES[role];
            resources.load(spec.skeletonPath, sp.SkeletonData, (error, data) => {
                if (error || !data) return;
                resources.load(spec.texturePath, Texture2D, (textureError, texture) => {
                    if (textureError || !texture) return;
                    prepareSpineAsset(data, texture, spec.textureName);
                    this.data.set(spec.key, data);
                });
            });
        });
    }

    play(role: Role, source: Vec3, target: Vec3, onImpact?: () => void): boolean {
        const spec = basicProjectileForRole(role);
        // Melee roles intentionally use the direct-impact fallback. They are
        // not a dropped projectile and should not pollute stress diagnostics.
        if (!spec) return false;
        const data = this.data.get(spec.key);
        if (!data) {
            this.droppedCount += 1;
            return false;
        }

        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const distance = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const ux = dx / distance;
        const uy = dy / distance;
        const start = new Vec3(source.x + ux * 18, source.y + uy * 18 + 4, source.z);
        const end = new Vec3(target.x - ux * 14, target.y - uy * 14 + 4, target.z);
        const duration = projectileTravelDuration(distance, spec.speed, spec.minDuration);
        const midpoint = new Vec3(
            (start.x + end.x) * 0.5,
            (start.y + end.y) * 0.5 + spec.arcHeight,
            Math.max(start.z, end.z),
        );
        const slot = this.acquire(spec.key);

        slot.node.active = true;
        slot.node.setPosition(start);
        slot.node.setRotationFromEuler(0, 0, Math.atan2(dy, dx) * 180 / Math.PI + spec.rotationOffset);
        slot.node.setScale(new Vec3(spec.scale, spec.scale, 1));
        slot.opacity.opacity = 255;
        slot.trail.clear();
        slot.trail.strokeColor = new Color(
            spec.trailColor[0],
            spec.trailColor[1],
            spec.trailColor[2],
            148,
        );
        slot.trail.lineWidth = spec.trailWidth;
        slot.trail.moveTo(-spec.trailLength, 0);
        slot.trail.lineTo(-8, 0);
        slot.trail.stroke();
        slot.trail.strokeColor = new Color(255, 255, 240, 128);
        slot.trail.lineWidth = Math.max(1.5, spec.trailWidth * 0.45);
        slot.trail.moveTo(-spec.trailLength * 0.72, 0);
        slot.trail.lineTo(-10, 0);
        slot.trail.stroke();
        // Recovered basic projectiles are tiny, short-lived pools (at most ten
        // nodes), but several source timelines are attachment-only or empty.
        // Realtime mode keeps their setup pose/attachment on the render path;
        // shared cache can otherwise report zero vertices for a visible shot.
        slot.skeleton.setAnimationCacheMode(sp.Skeleton.AnimationCacheMode.REALTIME);
        if (slot.dataKey !== spec.key || slot.skeleton.skeletonData !== data) {
            // A pooled Spine node can retain the previous attachment/cache id
            // for one frame when its skeleton data is replaced. Clear the
            // runtime first so marksman, mage, and support shots never borrow
            // another role's texture after a burst of attacks.
            slot.skeleton.skeletonData = null;
            slot.skeleton.skeletonData = data;
            slot.skeleton.setSkin('default');
            slot.skeleton.setSlotsToSetupPose();
            slot.dataKey = spec.key;
        }
        const track = slot.skeleton.setAnimation(0, resolveSpineAnimation(data, spec.animation, ['animation', 'Attack', 'Stand']), true);
        if (track && spec.startTime > 0) track.trackTime = spec.startTime;
        slot.onImpact = onImpact;
        this.active.push(slot);
        this.peakActiveCount = Math.max(this.peakActiveCount, this.active.length);

        tween(slot.node)
            .to(duration * 0.46, {
                position: midpoint,
                scale: new Vec3(spec.scale * 1.04, spec.scale * 1.04, 1),
            }, { easing: 'sineOut' })
            .to(duration * 0.54, {
                position: end,
                scale: new Vec3(spec.scale * spec.arrivalScale, spec.scale * spec.arrivalScale, 1),
            }, { easing: 'sineIn' })
            .call(() => {
                const onImpact = slot.onImpact;
                slot.onImpact = undefined;
                onImpact?.();
            })
            .to(0.045, {
                scale: new Vec3(spec.scale * spec.arrivalScale * 1.12, spec.scale * spec.arrivalScale * 1.12, 1),
            }, { easing: 'quadOut' })
            .call(() => this.recycle(slot))
            .start();
        tween(slot.opacity)
            .delay(duration * 0.78)
            .to(duration * 0.22, { opacity: 210 })
            .to(0.045, { opacity: 0 })
            .start();
        return true;
    }

    get loadedCount(): number {
        return this.data.size;
    }

    get totalCount(): number {
        return RANGED_BASIC_ATTACK_ROLES.length;
    }

    get activeCount(): number {
        return this.active.length;
    }

    get diagnostics(): VfxPoolDiagnostics {
        return {
            active: this.active.length,
            capacity: this.runtimeCapacity,
            peakActive: this.peakActiveCount,
            idle: this.idle.length,
            dropped: this.droppedCount,
            evicted: this.evictedCount,
        };
    }

    clear(): void {
        while (this.active.length > 0) {
            const slot = this.active[0];
            if (!slot) break;
            slot.onImpact = undefined;
            this.recycle(slot);
        }
        this.idle.forEach((slot) => {
            Tween.stopAllByTarget(slot.node);
            Tween.stopAllByTarget(slot.opacity);
            slot.onImpact = undefined;
            slot.node.active = false;
        });
        this.peakActiveCount = 0;
        this.droppedCount = 0;
        this.evictedCount = 0;
    }

    private acquire(key: BasicProjectileKey): ProjectileSlot {
        if (this.active.length >= this.runtimeCapacity) {
            const oldest = this.active.shift();
            if (oldest) {
                this.evictedCount += 1;
                this.resolveImpact(oldest);
            }
        }
        const matchingIndex = this.idle.findIndex((candidate) => candidate.dataKey === key);
        let slot = matchingIndex >= 0 ? this.idle.splice(matchingIndex, 1)[0] : this.idle.pop();
        if (!slot || !slot.node.isValid) slot = this.createSlot();
        Tween.stopAllByTarget(slot.node);
        Tween.stopAllByTarget(slot.opacity);
        slot.node.removeFromParent();
        this.root.addChild(slot.node);
        slot.node.setSiblingIndex(Math.max(0, this.root.children.length - 1));
        return slot;
    }

    private recycle(slot: ProjectileSlot): void {
        const index = this.active.indexOf(slot);
        if (index >= 0) this.active.splice(index, 1);
        Tween.stopAllByTarget(slot.node);
        Tween.stopAllByTarget(slot.opacity);
        slot.node.active = false;
        slot.node.removeFromParent();
        this.root.addChild(slot.node);
        slot.trail.clear();
        this.idle.push(slot);
    }

    private resolveImpact(slot: ProjectileSlot): void {
        const onImpact = slot.onImpact;
        slot.onImpact = undefined;
        onImpact?.();
        this.recycle(slot);
    }

    private createSlot(): ProjectileSlot {
        const node = new Node('RecoveredBasicProjectile');
        node.layer = this.root.layer;
        const trailNode = new Node('RecoveredBasicProjectileTrail');
        trailNode.layer = node.layer;
        node.addChild(trailNode);
        trailNode.setSiblingIndex(0);
        const trail = trailNode.addComponent(Graphics);
        const skeleton = node.addComponent(sp.Skeleton);
        skeleton.premultipliedAlpha = false;
        skeleton.enableBatch = true;
        skeleton.setAnimationCacheMode(sp.Skeleton.AnimationCacheMode.REALTIME);
        const opacity = node.addComponent(UIOpacity);
        node.active = false;
        return { node, skeleton, trail, opacity };
    }
}
