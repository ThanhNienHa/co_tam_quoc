import { Color, Graphics, Label, Node, Tween, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import type { AbilityKey, Team } from '../core/GameTypes';

const PANEL_WIDTH = 620;
const PANEL_HEIGHT = 76;
const PANEL_Y = -650;
const DISPLAY_SECONDS = 1.05;
const BADGE_X = -270;
const TEXT_X = 44;
const CONTENT_WIDTH = PANEL_WIDTH - 114;
const CASTER_BAR_X = -208;
const TARGET_BAR_X = 208;
const HEALTH_BAR_WIDTH = 116;
const HEALTH_BAR_Y = -9;

/**
 * A single bounded strip below the numbered board for the current high-value
 * cast. It gives the phone viewer a readable caster/target beat without
 * duplicating actors or covering any tactical cell.
 */
export class CombatFocusView {
    private readonly node: Node;
    private readonly accent: Graphics;
    private readonly abilityBadge: Graphics;
    private readonly abilityBadgeLabel: Label;
    private readonly casterHealthBar: Graphics;
    private readonly targetHealthBar: Graphics;
    private readonly title: Label;
    private readonly detail: Label;
    private readonly opacity: UIOpacity;
    private remaining = 0;
    private impactRemaining = 0;
    private impactDuration = 0;
    private accentColor = new Color(101, 202, 255, 255);
    private lastSignature = '';
    private lastShownAt = Number.NEGATIVE_INFINITY;

    constructor(parent: Node) {
        this.node = new Node('CombatFocusStrip');
        parent.addChild(this.node);
        this.node.layer = parent.layer;
        this.node.setPosition(0, PANEL_Y, 0);
        this.node.addComponent(UITransform).setContentSize(PANEL_WIDTH, PANEL_HEIGHT);

        const panel = this.node.addComponent(Graphics);
        panel.fillColor = new Color(3, 11, 20, 238);
        panel.roundRect(-PANEL_WIDTH / 2, -PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, 14);
        panel.fill();
        panel.strokeColor = new Color(114, 143, 164, 190);
        panel.lineWidth = 2;
        panel.roundRect(-PANEL_WIDTH / 2 + 1, -PANEL_HEIGHT / 2 + 1, PANEL_WIDTH - 2, PANEL_HEIGHT - 2, 13);
        panel.stroke();

        const accentNode = new Node('Accent');
        this.node.addChild(accentNode);
        accentNode.layer = parent.layer;
        accentNode.addComponent(UITransform).setContentSize(CONTENT_WIDTH, 5);
        accentNode.setPosition(TEXT_X, -27, 0);
        this.accent = accentNode.addComponent(Graphics);

        const badgeNode = new Node('AbilityBadge');
        this.node.addChild(badgeNode);
        badgeNode.layer = parent.layer;
        badgeNode.addComponent(UITransform).setContentSize(58, 58);
        badgeNode.setPosition(BADGE_X, 0, 0);
        this.abilityBadge = badgeNode.addComponent(Graphics);

        const badgeLabelNode = new Node('AbilityBadgeLabel');
        badgeNode.addChild(badgeLabelNode);
        badgeLabelNode.layer = parent.layer;
        badgeLabelNode.addComponent(UITransform).setContentSize(54, 54);
        this.abilityBadgeLabel = badgeLabelNode.addComponent(Label);
        this.abilityBadgeLabel.fontSize = 28;
        this.abilityBadgeLabel.lineHeight = 32;
        this.abilityBadgeLabel.isBold = true;
        this.abilityBadgeLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.abilityBadgeLabel.verticalAlign = Label.VerticalAlign.CENTER;
        this.abilityBadgeLabel.enableOutline = true;
        this.abilityBadgeLabel.outlineColor = new Color(0, 5, 10, 245);
        this.abilityBadgeLabel.outlineWidth = 2;

        const casterHealthNode = new Node('CasterHealth');
        this.node.addChild(casterHealthNode);
        casterHealthNode.layer = parent.layer;
        casterHealthNode.addComponent(UITransform).setContentSize(HEALTH_BAR_WIDTH, 8);
        casterHealthNode.setPosition(CASTER_BAR_X, HEALTH_BAR_Y, 0);
        this.casterHealthBar = casterHealthNode.addComponent(Graphics);

        const targetHealthNode = new Node('TargetHealth');
        this.node.addChild(targetHealthNode);
        targetHealthNode.layer = parent.layer;
        targetHealthNode.addComponent(UITransform).setContentSize(HEALTH_BAR_WIDTH, 8);
        targetHealthNode.setPosition(TARGET_BAR_X, HEALTH_BAR_Y, 0);
        this.targetHealthBar = targetHealthNode.addComponent(Graphics);

        const titleNode = new Node('Title');
        this.node.addChild(titleNode);
        titleNode.layer = parent.layer;
        titleNode.addComponent(UITransform).setContentSize(CONTENT_WIDTH, 30);
        titleNode.setPosition(TEXT_X, 16, 0);
        this.title = titleNode.addComponent(Label);
        this.title.fontSize = 20;
        this.title.lineHeight = 24;
        this.title.isBold = true;
        this.title.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.title.verticalAlign = Label.VerticalAlign.CENTER;
        this.title.overflow = Label.Overflow.SHRINK;
        this.title.enableOutline = true;
        this.title.outlineColor = new Color(0, 5, 10, 245);
        this.title.outlineWidth = 2;

        const detailNode = new Node('Detail');
        this.node.addChild(detailNode);
        detailNode.layer = parent.layer;
        detailNode.addComponent(UITransform).setContentSize(CONTENT_WIDTH, 24);
        detailNode.setPosition(TEXT_X, -9, 0);
        this.detail = detailNode.addComponent(Label);
        this.detail.fontSize = 14;
        this.detail.lineHeight = 18;
        this.detail.color = new Color(196, 216, 229, 255);
        this.detail.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.detail.verticalAlign = Label.VerticalAlign.CENTER;
        this.detail.overflow = Label.Overflow.SHRINK;

        this.opacity = this.node.addComponent(UIOpacity);
        this.opacity.opacity = 0;
        this.node.active = false;
    }

    show(
        casterName: string,
        targetName: string,
        ability: AbilityKey,
        abilityName: string,
        team: Team,
        impactDelay = 0,
        casterHealthRatio = 1,
        targetHealthRatio = 1,
        targetTeam: Team = team,
    ): void {
        const safeCaster = this.compact(casterName);
        const safeTarget = this.compact(targetName);
        const safeAbility = this.compact(abilityName || ability);
        const signature = `${safeCaster}|${safeTarget}|${ability}|${safeAbility}`;
        const now = Date.now();
        if (signature === this.lastSignature && now - this.lastShownAt < 220) return;
        this.lastSignature = signature;
        this.lastShownAt = now;
        this.remaining = DISPLAY_SECONDS;

        const accent = ability === 'R'
            ? new Color(255, 216, 92, 255)
            : team === 'blue'
                ? new Color(101, 202, 255, 255)
                : new Color(255, 111, 130, 255);
        this.accentColor = accent;
        this.impactDuration = Math.max(0.04, Math.min(0.90, Number.isFinite(impactDelay) ? impactDelay : 0));
        this.impactRemaining = this.impactDuration;
        this.title.string = `${ability}  •  ${safeAbility}`;
        this.title.color = accent;
        this.detail.string = `${safeCaster}  →  ${safeTarget}`;
        this.abilityBadgeLabel.string = ability;
        this.abilityBadgeLabel.color = new Color(255, 255, 240, 255);
        this.abilityBadge.clear();
        this.abilityBadge.fillColor = new Color(accent.r, accent.g, accent.b, 225);
        this.abilityBadge.roundRect(-28, -28, 56, 56, 12);
        this.abilityBadge.fill();
        this.abilityBadge.strokeColor = new Color(255, 251, 223, 235);
        this.abilityBadge.lineWidth = ability === 'R' ? 3 : 2;
        this.abilityBadge.roundRect(-27, -27, 54, 54, 11);
        this.abilityBadge.stroke();
        this.drawHealthBar(this.casterHealthBar, casterHealthRatio, team);
        this.drawHealthBar(this.targetHealthBar, targetHealthRatio, targetTeam);
        this.accent.clear();
        this.accent.fillColor = new Color(accent.r, accent.g, accent.b, 235);
        this.accent.roundRect(-CONTENT_WIDTH / 2, -2.5, CONTENT_WIDTH, 5, 2.5);
        this.accent.fill();
        this.redrawAccent(0);

        Tween.stopAllByTarget(this.node);
        Tween.stopAllByTarget(this.opacity);
        this.node.active = true;
        this.node.setScale(new Vec3(0.92, 0.92, 1));
        this.opacity.opacity = 0;
        tween(this.opacity)
            .to(0.10, { opacity: 245 })
            .delay(0.58)
            .to(0.24, { opacity: 0 })
            .start();
        tween(this.node)
            .to(0.13, { scale: Vec3.ONE }, { easing: 'backOut' })
            .delay(0.58)
            .to(0.24, { scale: new Vec3(1.02, 0.90, 1) }, { easing: 'quadIn' })
            .start();
    }

    update(dt: number): void {
        if (this.impactRemaining > 0) {
            this.impactRemaining = Math.max(0, this.impactRemaining - Math.max(0, dt));
            const progress = this.impactDuration <= 0
                ? 1
                : 1 - this.impactRemaining / this.impactDuration;
            this.redrawAccent(progress);
        }
        if (this.remaining <= 0) return;
        this.remaining = Math.max(0, this.remaining - Math.max(0, dt));
        if (this.remaining > 0) return;
        Tween.stopAllByTarget(this.node);
        Tween.stopAllByTarget(this.opacity);
        this.node.active = false;
        this.node.setScale(Vec3.ONE);
        this.opacity.opacity = 0;
    }

    clear(): void {
        Tween.stopAllByTarget(this.node);
        Tween.stopAllByTarget(this.opacity);
        this.node.active = false;
        this.node.setScale(Vec3.ONE);
        this.opacity.opacity = 0;
        this.remaining = 0;
        this.impactRemaining = 0;
        this.impactDuration = 0;
        this.redrawAccent(0);
        this.lastSignature = '';
        this.lastShownAt = Number.NEGATIVE_INFINITY;
    }

    private redrawAccent(progress: number): void {
        const width = CONTENT_WIDTH;
        const safeProgress = Math.max(0, Math.min(1, progress));
        this.accent.clear();
        this.accent.fillColor = new Color(this.accentColor.r, this.accentColor.g, this.accentColor.b, 46);
        this.accent.roundRect(-width / 2, -2.5, width, 5, 2.5);
        this.accent.fill();
        this.accent.fillColor = new Color(this.accentColor.r, this.accentColor.g, this.accentColor.b, 235);
        this.accent.roundRect(-width / 2, -2.5, Math.max(8, width * safeProgress), 5, 2.5);
        this.accent.fill();
    }

    private drawHealthBar(graphics: Graphics, ratio: number, team: Team): void {
        const safeRatio = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 1));
        const color = team === 'blue'
            ? new Color(66, 176, 255, 245)
            : new Color(255, 95, 119, 245);
        graphics.clear();
        graphics.fillColor = new Color(5, 13, 22, 220);
        graphics.roundRect(-HEALTH_BAR_WIDTH / 2, -3.5, HEALTH_BAR_WIDTH, 7, 3.5);
        graphics.fill();
        graphics.fillColor = color;
        graphics.roundRect(-HEALTH_BAR_WIDTH / 2, -3.5, Math.max(4, HEALTH_BAR_WIDTH * safeRatio), 7, 3.5);
        graphics.fill();
        graphics.strokeColor = new Color(240, 247, 252, 185);
        graphics.lineWidth = 1;
        graphics.roundRect(-HEALTH_BAR_WIDTH / 2 + 0.5, -3, HEALTH_BAR_WIDTH - 1, 6, 3);
        graphics.stroke();
    }

    private compact(value: string): string {
        const normalized = String(value ?? '').trim();
        const characters = Array.from(normalized);
        return characters.length <= 18
            ? normalized
            : `${characters.slice(0, 17).join('')}…`;
    }
}
