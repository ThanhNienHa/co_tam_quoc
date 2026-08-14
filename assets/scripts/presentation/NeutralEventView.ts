import { Color, Graphics, Label, Node, resources, sp, Texture2D, Tween, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import { ACTOR_ASSETS } from '../config/ActorCatalog';
import { DEFAULT_NEUTRAL_MONSTER_ACTOR, isNeutralMonsterActor, NEUTRAL_MONSTERS, type NeutralMonsterActorKey } from '../config/NeutralMonsterCatalog';
import { actorAnimation } from '../config/ActorAnimationCatalog';
import { NEUTRAL_BOSS_SCALE_MULTIPLIER } from '../config/PresentationScaleConfig';
import { prepareSpineAsset } from './SpineRuntimeWarmup';
import type { NeutralBossState } from '../simulation/NeutralEventSystem';

export class NeutralEventView {
    private readonly node: Node;
    private readonly skeleton: sp.Skeleton;
    private readonly ring: Graphics;
    private readonly hp: Graphics;
    private readonly opacity: UIOpacity;
    private loadedActorKey: NeutralMonsterActorKey | null = null;
    private loadingActorKey: NeutralMonsterActorKey | null = null;
    private actorKey: NeutralMonsterActorKey = DEFAULT_NEUTRAL_MONSTER_ACTOR;
    private readonly label: Label;
    private attackSequence = 0;
    private renderKey = '';
    private deathRemaining = 0;

    constructor(private readonly root: Node, private readonly notice: (message: string) => void) {
        this.node = this.createNode('NeutralBoss', root, 120, 120);
        const ringNode = this.createNode('BossRing', this.node, 120, 120);
        this.ring = ringNode.addComponent(Graphics);
        const spineNode = this.createNode('BossSpine', this.node, 120, 120);
        this.skeleton = spineNode.addComponent(sp.Skeleton);
        this.skeleton.premultipliedAlpha = false;
        this.skeleton.enableBatch = true;
        this.skeleton.setAnimationCacheMode(sp.Skeleton.AnimationCacheMode.SHARED_CACHE);
        const hpNode = this.createNode('BossHealth', this.node, 100, 10);
        hpNode.setPosition(0, 54);
        this.hp = hpNode.addComponent(Graphics);
        this.label = this.createNode('BossLabel', this.node, 150, 28).addComponent(Label);
        this.label.node.setPosition(0, 72);
        this.label.string = NEUTRAL_MONSTERS[DEFAULT_NEUTRAL_MONSTER_ACTOR].displayName;
        this.label.fontSize = 16;
        this.label.lineHeight = 20;
        this.label.color = new Color(255, 224, 105, 255);
        this.label.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.label.verticalAlign = Label.VerticalAlign.CENTER;
        this.label.overflow = Label.Overflow.SHRINK;
        this.opacity = this.node.addComponent(UIOpacity);
        this.opacity.opacity = 255;
        this.node.active = false;
    }

    render(boss: NeutralBossState | null, position: Vec3): void {
        this.node.active = Boolean(boss) || this.deathRemaining > 0;
        if (!boss) {
            if (this.deathRemaining <= 0) {
                Tween.stopAllByTarget(this.node);
                Tween.stopAllByTarget(this.opacity);
                this.renderKey = '';
                this.node.setScale(Vec3.ONE);
                this.opacity.opacity = 255;
            }
            return;
        }
        Tween.stopAllByTarget(this.node);
        Tween.stopAllByTarget(this.opacity);
        this.node.setScale(Vec3.ONE);
        this.opacity.opacity = 255;
        this.deathRemaining = 0;
        const actorKey = isNeutralMonsterActor(boss.actorKey) ? boss.actorKey : DEFAULT_NEUTRAL_MONSTER_ACTOR;
        this.actorKey = actorKey;
        this.label.string = NEUTRAL_MONSTERS[actorKey].displayName;
        const renderKey = `${actorKey}:${boss.cell}:${Math.round(boss.hp * 10)}:${Math.round(boss.maxHp * 10)}`;
        if (renderKey === this.renderKey) return;
        this.renderKey = renderKey;
        this.node.setPosition(position);
        this.ensureLoaded(actorKey);
        this.ring.clear();
        this.ring.fillColor = new Color(235, 181, 62, 65);
        this.ring.circle(0, -5, 48);
        this.ring.fill();
        this.ring.strokeColor = new Color(255, 224, 105, 245);
        this.ring.lineWidth = 5;
        this.ring.circle(0, -5, 45);
        this.ring.stroke();
        this.hp.clear();
        this.hp.fillColor = new Color(40, 49, 57, 255);
        this.hp.roundRect(-50, -5, 100, 10, 4);
        this.hp.fill();
        this.hp.fillColor = new Color(235, 181, 62, 255);
        this.hp.roundRect(-50, -5, 100 * Math.max(0, boss.hp / boss.maxHp), 10, 4);
        this.hp.fill();
    }

    update(dt: number): void {
        if (this.deathRemaining <= 0) return;
        this.deathRemaining = Math.max(0, this.deathRemaining - Math.max(0, dt));
        if (this.deathRemaining <= 0) {
            Tween.stopAllByTarget(this.node);
            Tween.stopAllByTarget(this.opacity);
            this.node.active = false;
            this.renderKey = '';
            this.node.setScale(Vec3.ONE);
            this.opacity.opacity = 255;
        }
    }

    playAttack(): void {
        if (!this.skeleton.skeletonData) return;
        try {
            const intents = ['Attack', 'AbilityQ', 'AbilityE', 'AbilityR'] as const;
            const intent = intents[this.attackSequence % intents.length];
            const animation = actorAnimation(this.actorKey, intent)
                ?? actorAnimation(this.actorKey, 'Attack')
                ?? 'Stand';
            this.attackSequence += 1;
            this.skeleton.setAnimation(0, animation, false);
            this.skeleton.addAnimation(0, actorAnimation(this.actorKey, 'Stand') ?? 'Stand', true, 0);
        } catch {
            // The authoritative boss marker and health bar remain visible.
        }
    }

    playDeath(): void {
        Tween.stopAllByTarget(this.node);
        Tween.stopAllByTarget(this.opacity);
        this.node.active = true;
        this.deathRemaining = 0.86;
        this.node.setScale(new Vec3(0.86, 0.86, 1));
        this.opacity.opacity = 255;
        tween(this.node)
            .to(0.14, { scale: new Vec3(1.10, 1.10, 1) }, { easing: 'backOut' })
            .to(0.30, { scale: new Vec3(0.96, 0.96, 1) }, { easing: 'quadInOut' })
            .to(0.42, { scale: new Vec3(0.72, 0.72, 1) }, { easing: 'quadIn' })
            .start();
        tween(this.opacity)
            .delay(0.30)
            .to(0.56, { opacity: 0 })
            .start();
        if (!this.skeleton.skeletonData) return;
        try { this.skeleton.setAnimation(0, actorAnimation(this.actorKey, 'Die') ?? 'Die', false); } catch { /* marker still disappears */ }
    }

    reset(): void {
        Tween.stopAllByTarget(this.node);
        Tween.stopAllByTarget(this.opacity);
        this.node.active = false;
        this.node.setScale(Vec3.ONE);
        this.opacity.opacity = 255;
        this.attackSequence = 0;
        this.renderKey = '';
        this.deathRemaining = 0;
    }

    private ensureLoaded(actorKey: NeutralMonsterActorKey): void {
        if (this.loadedActorKey === actorKey && this.skeleton.skeletonData) return;
        if (this.loadingActorKey === actorKey) return;
        this.loadingActorKey = actorKey;
        const spec = ACTOR_ASSETS[actorKey] ?? ACTOR_ASSETS[DEFAULT_NEUTRAL_MONSTER_ACTOR];
        resources.load(spec.skeletonPath, sp.SkeletonData, (error, data) => {
            if (error || !data) {
                if (this.loadingActorKey === actorKey) this.loadingActorKey = null;
                this.notice('Không nạp được Spine boss; vòng boss vẫn hoạt động.');
                return;
            }
            resources.load(spec.texturePath, Texture2D, (textureError, texture) => {
                if (this.loadingActorKey === actorKey) this.loadingActorKey = null;
                if (textureError || !texture) {
                    this.notice('Spine boss thiếu texture; vòng boss vẫn hoạt động.');
                    return;
                }
                prepareSpineAsset(data, texture, spec.textureName);
                this.skeleton.skeletonData = data;
                this.skeleton.node.setPosition(spec.offset);
                const bossScale = spec.scale * NEUTRAL_BOSS_SCALE_MULTIPLIER;
                this.skeleton.node.setScale(new Vec3(bossScale, bossScale, 1));
                try {
                    this.skeleton.setAnimation(0, 'Birth', false);
                    this.skeleton.addAnimation(0, actorAnimation(actorKey, 'Stand') ?? 'Stand', true, 0);
                } catch { /* marker remains */ }
                this.loadedActorKey = actorKey;
            });
        });
    }

    private createNode(name: string, parent: Node, width: number, height: number): Node {
        const node = new Node(name);
        node.layer = parent.layer;
        parent.addChild(node);
        node.addComponent(UITransform).setContentSize(width, height);
        return node;
    }
}
