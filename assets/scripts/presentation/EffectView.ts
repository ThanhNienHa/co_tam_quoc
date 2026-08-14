import { Node, resources, sp, Texture2D, Vec3 } from 'cc';
import { EFFECT_ASSETS, type EffectKey } from '../config/EffectCatalog';
import { COMBAT_RENDER_BUDGET, type VfxPoolDiagnostics } from '../config/PerformanceBudget';
import { prepareSpineAsset } from './SpineRuntimeWarmup';
import { resolveSpineAnimation } from './SpineAnimationResolver';

interface ActiveEffect {
    key: EffectKey;
    node: Node;
    skeleton: sp.Skeleton;
    remaining: number;
    dataKey?: EffectKey;
}

const REFRESHABLE_ATTACHED_EFFECTS = new Set<EffectKey>([
    'shield', 'station', 'stun', 'freeze', 'attack-buff', 'immunity',
]);
const EXCLUSIVE_CONTROL_EFFECTS = new Set<EffectKey>(['stun', 'freeze', 'immunity']);

export class EffectView {
    private readonly data = new Map<EffectKey, sp.SkeletonData>();
    private readonly active: ActiveEffect[] = [];
    private readonly idle: ActiveEffect[] = [];

    private runtimeCapacity: number;
    private peakActiveCount = 0;
    private droppedCount = 0;
    private evictedCount = 0;

    constructor(private readonly root: Node, private readonly capacity = COMBAT_RENDER_BUDGET.attachedEffects) {
        this.runtimeCapacity = Math.max(1, capacity);
    }

    get loadedCount(): number {
        return this.data.size;
    }

    get totalCount(): number {
        return Object.keys(EFFECT_ASSETS).length;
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

    setRuntimeCapacity(capacity: number): void {
        this.runtimeCapacity = Math.max(1, Math.min(this.capacity, Math.floor(capacity)));
        while (this.active.length > this.runtimeCapacity) {
            const lowestPriority = Math.min(...this.active.map((effect) => EFFECT_ASSETS[effect.key].priority));
            const oldestLowPriority = this.active.find((effect) => EFFECT_ASSETS[effect.key].priority === lowestPriority);
            if (!oldestLowPriority) break;
            this.evictedCount += 1;
            this.release(oldestLowPriority);
        }
    }

    load(): void {
        (Object.keys(EFFECT_ASSETS) as EffectKey[]).forEach((key) => {
            const spec = EFFECT_ASSETS[key];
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
        for (let index = this.active.length - 1; index >= 0; index -= 1) {
            const effect = this.active[index];
            effect.remaining -= Math.max(0, dt);
            if (effect.remaining > 0) continue;
            this.release(effect);
        }
    }

    playAt(key: EffectKey, position: Vec3, duration?: number, scaleMultiplier = 1): void {
        const effect = this.acquire(key, duration, scaleMultiplier);
        if (!effect) return;
        this.root.addChild(effect.node);
        effect.node.setPosition(position);
    }

    playOn(key: EffectKey, parent: Node, duration?: number, scaleMultiplier = 1): void {
        const spec = EFFECT_ASSETS[key];
        if (REFRESHABLE_ATTACHED_EFFECTS.has(key)) {
            const existing = this.active.find((effect) => effect.key === key && effect.node.parent === parent);
            if (existing) {
                existing.remaining = Math.max(existing.remaining, duration ?? spec.duration);
                const scale = spec.scale * Math.max(0.35, Math.min(1.5, scaleMultiplier));
                existing.node.setScale(scale, scale, 1);
                existing.node.setPosition(0, spec.attachOffsetY, 0);
                if (!spec.loop) {
                    const existingData = this.data.get(key);
                    if (existingData) {
                        existing.skeleton.setAnimation(
                            0,
                            resolveSpineAnimation(existingData, 'animation', ['animation1', 'animation2', 'Stand']),
                            false,
                        );
                    }
                }
                return;
            }
        }
        if (EXCLUSIVE_CONTROL_EFFECTS.has(key)) {
            [...this.active]
                .filter((effect) => effect.node.parent === parent && EXCLUSIVE_CONTROL_EFFECTS.has(effect.key))
                .forEach((effect) => this.release(effect));
        }
        const effect = this.acquire(key, duration, scaleMultiplier);
        if (!effect) return;
        parent.addChild(effect.node);
        effect.node.setPosition(0, spec.attachOffsetY, 0);
    }

    clear(): void {
        // Keep recovered Spine nodes in the idle pool across match resets.
        // Destroying them here forces a fresh allocation/animation warm-up on
        // the next round and is a noticeable source of GC spikes on phones.
        while (this.active.length > 0) {
            const effect = this.active[0];
            if (!effect) break;
            this.release(effect);
        }
        this.idle.forEach((effect) => {
            effect.remaining = 0;
            effect.node.active = false;
            effect.node.removeFromParent();
        });
        this.peakActiveCount = 0;
        this.droppedCount = 0;
        this.evictedCount = 0;
    }

    private acquire(key: EffectKey, duration?: number, scaleMultiplier = 1): ActiveEffect | null {
        const data = this.data.get(key);
        if (!data) {
            this.droppedCount += 1;
            return null;
        }
        const spec = EFFECT_ASSETS[key];
        if (this.active.length >= this.runtimeCapacity) {
            const lowestPriority = Math.min(...this.active.map((effect) => EFFECT_ASSETS[effect.key].priority));
            if (lowestPriority > spec.priority) {
                this.droppedCount += 1;
                return null;
            }
            const oldestLowPriority = this.active.find((effect) => EFFECT_ASSETS[effect.key].priority === lowestPriority);
            if (oldestLowPriority) {
                this.evictedCount += 1;
                this.release(oldestLowPriority);
            }
        }
        const matchingIndex = this.idle.findIndex((candidate) => candidate.dataKey === key);
        const effect = matchingIndex >= 0
            ? this.idle.splice(matchingIndex, 1)[0]
            : this.idle.pop() ?? this.createEffect();
        effect.key = key;
        effect.node.active = true;
        effect.node.removeFromParent();
        const scale = spec.scale * Math.max(0.35, Math.min(1.5, scaleMultiplier));
        effect.node.setScale(scale, scale, 1);
        // Recovered effect timelines are attachment-driven (several are
        // setup-pose or loop-only assets). Cocos shared cache can leave these
        // pooled nodes with zero vertices, so keep this bounded effect pool on
        // realtime playback for reliable hit/heal/shield feedback.
        effect.skeleton.setAnimationCacheMode(sp.Skeleton.AnimationCacheMode.REALTIME);
        if (effect.dataKey !== key || effect.skeleton.skeletonData !== data) {
            effect.skeleton.skeletonData = null;
            effect.skeleton.skeletonData = data;
            effect.skeleton.setSkin('default');
            effect.skeleton.setSlotsToSetupPose();
            effect.dataKey = key;
        }
        effect.skeleton.setAnimation(0, resolveSpineAnimation(data, 'animation', ['animation1', 'animation2', 'Stand']), spec.loop);
        effect.remaining = duration ?? spec.duration;
        this.active.push(effect);
        this.peakActiveCount = Math.max(this.peakActiveCount, this.active.length);
        return effect;
    }

    private createEffect(): ActiveEffect {
        const node = new Node('RecoveredEffect');
        node.layer = this.root.layer;
        const skeleton = node.addComponent(sp.Skeleton);
        skeleton.premultipliedAlpha = false;
        skeleton.enableBatch = true;
        skeleton.setAnimationCacheMode(sp.Skeleton.AnimationCacheMode.REALTIME);
        return { key: 'attack', node, skeleton, remaining: 0 };
    }

    private release(effect: ActiveEffect): void {
        const index = this.active.indexOf(effect);
        if (index >= 0) this.active.splice(index, 1);
        effect.node.active = false;
        effect.node.removeFromParent();
        this.root.addChild(effect.node);
        this.idle.push(effect);
    }
}
