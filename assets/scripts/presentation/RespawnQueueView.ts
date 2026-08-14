import { Color, Graphics, Label, Node, UITransform } from 'cc';
import type { Role, UnitState } from '../core/GameTypes';
import type { MatchPhase } from '../simulation/MatchState';

interface RespawnToken {
    node: Node;
    graphics: Graphics;
    initials: Label;
    role: Label;
    timer: Label;
}

const MAX_TOKENS = 8;
const TOKENS_PER_TEAM = 4;
const TOKEN_WIDTH = 68;
const TOKEN_HEIGHT = 42;

/**
 * Compact, pooled presentation for dead viewer/roster units. It deliberately
 * uses vector tokens instead of cloning Spine actors, keeping the dedicated
 * respawn band readable without adding a render or texture cost to combat.
 */
export class RespawnQueueView {
    private readonly node: Node;
    private readonly blueTitle: Label;
    private readonly redTitle: Label;
    private readonly tokens: readonly RespawnToken[];
    private renderKey = '';

    constructor(parent: Node) {
        this.node = new Node('RespawnQueue');
        parent.addChild(this.node);
        this.node.layer = parent.layer;
        this.node.addComponent(UITransform).setContentSize(650, 58);
        this.node.setPosition(0, 430);

        const panel = this.node.addComponent(Graphics);
        panel.fillColor = new Color(2, 10, 17, 220);
        panel.roundRect(-325, -28, 650, 56, 10);
        panel.fill();
        panel.fillColor = new Color(42, 133, 255, 28);
        panel.roundRect(-322, -25, 319, 50, 8);
        panel.fill();
        panel.fillColor = new Color(231, 76, 86, 28);
        panel.roundRect(3, -25, 319, 50, 8);
        panel.fill();
        panel.strokeColor = new Color(86, 125, 150, 160);
        panel.lineWidth = 1;
        panel.roundRect(-324, -27, 648, 54, 9);
        panel.stroke();
        panel.strokeColor = new Color(42, 133, 255, 112);
        panel.roundRect(-321, -24, 317, 48, 7);
        panel.stroke();
        panel.strokeColor = new Color(231, 76, 86, 112);
        panel.roundRect(4, -24, 317, 48, 7);
        panel.stroke();
        panel.strokeColor = new Color(202, 218, 231, 80);
        panel.moveTo(0, -23);
        panel.lineTo(0, 23);
        panel.stroke();

        this.blueTitle = this.label('XANH', this.node, 11, new Color(117, 201, 255, 255), 62, 18, -281, 17, true);
        this.redTitle = this.label('ĐỎ', this.node, 11, new Color(255, 137, 151, 255), 62, 18, 281, 17, true);
        const built: RespawnToken[] = [];
        for (let index = 0; index < MAX_TOKENS; index += 1) {
            const tokenNode = new Node(`RespawnToken-${index}`);
            this.node.addChild(tokenNode);
            tokenNode.layer = parent.layer;
            tokenNode.addComponent(UITransform).setContentSize(TOKEN_WIDTH, TOKEN_HEIGHT);
            const teamIndex = index % TOKENS_PER_TEAM;
            const teamOffset = index < TOKENS_PER_TEAM ? -161 : 161;
            tokenNode.setPosition(teamOffset - 103 + teamIndex * 69, -6);
            const graphics = tokenNode.addComponent(Graphics);
            const initials = this.label('', tokenNode, 14, Color.WHITE, 30, 26, -19, 0, true);
            const role = this.label('', tokenNode, 11, new Color(191, 211, 223, 255), 22, 16, 4, 10, true);
            const timer = this.label('', tokenNode, 12, new Color(255, 220, 130, 255), 32, 20, 19, -9, true);
            built.push({ node: tokenNode, graphics, initials, role, timer });
            tokenNode.active = false;
        }
        this.tokens = built;
        this.node.active = false;
    }

    render(phase: MatchPhase, units: readonly UnitState[]): void {
        const candidates = phase === 'battle' || phase === 'overtime'
            ? units
                .filter((unit) => unit.controller !== 'summon' && unit.hp <= 0 && unit.respawnRemaining > 0)
                .sort((left, right) => left.respawnRemaining - right.respawnRemaining || left.id.localeCompare(right.id))
            : [];
        const blueWaiting = candidates.filter((unit) => unit.team === 'blue').slice(0, TOKENS_PER_TEAM);
        const redWaiting = candidates.filter((unit) => unit.team === 'red').slice(0, TOKENS_PER_TEAM);
        const waiting = [...blueWaiting, ...redWaiting];
        const key = `${phase}|${waiting.map((unit) => `${unit.id}:${unit.team}:${unit.role}:${Math.ceil(unit.respawnRemaining)}`).join(',')}`;
        if (key === this.renderKey) return;
        this.renderKey = key;
        this.node.active = waiting.length > 0;
        this.blueTitle.string = `XANH${blueWaiting.length > 0 ? ` ${blueWaiting.length}` : ''}`;
        this.redTitle.string = `ĐỎ${redWaiting.length > 0 ? ` ${redWaiting.length}` : ''}`;
        this.tokens.forEach((token, index) => {
            const unit = index < TOKENS_PER_TEAM
                ? blueWaiting[index]
                : redWaiting[index - TOKENS_PER_TEAM];
            token.node.active = Boolean(unit);
            if (!unit) return;
            const teamColor = unit.team === 'blue'
                ? new Color(57, 154, 238, 255)
                : new Color(238, 82, 103, 255);
            const roleColor = roleTone(unit.role);
            token.graphics.clear();
            token.graphics.fillColor = new Color(teamColor.r, teamColor.g, teamColor.b, 54);
            token.graphics.roundRect(-TOKEN_WIDTH / 2, -TOKEN_HEIGHT / 2, TOKEN_WIDTH, TOKEN_HEIGHT, 8);
            token.graphics.fill();
            token.graphics.strokeColor = new Color(teamColor.r, teamColor.g, teamColor.b, 225);
            token.graphics.lineWidth = 2;
            token.graphics.roundRect(-TOKEN_WIDTH / 2 + 1, -TOKEN_HEIGHT / 2 + 1, TOKEN_WIDTH - 2, TOKEN_HEIGHT - 2, 7);
            token.graphics.stroke();
            token.graphics.fillColor = new Color(roleColor.r, roleColor.g, roleColor.b, 220);
            token.graphics.circle(-19, 0, 15);
            token.graphics.fill();
            token.graphics.strokeColor = new Color(255, 255, 255, 120);
            token.graphics.lineWidth = 1;
            token.graphics.circle(-19, 0, 16);
            token.graphics.stroke();
            token.initials.string = initialsFor(unit.displayName);
            token.role.string = roleGlyph(unit.role);
            token.timer.string = `${Math.max(1, Math.ceil(unit.respawnRemaining))}s`;
            token.timer.color = unit.respawnRemaining <= 3
                ? new Color(255, 232, 147, 255)
                : new Color(255, 211, 126, 255);
        });
    }

    private label(
        text: string,
        parent: Node,
        fontSize: number,
        color: Color,
        width: number,
        height: number,
        x: number,
        y: number,
        outline = false,
    ): Label {
        const node = new Node(`RespawnLabel-${text}`);
        parent.addChild(node);
        node.layer = parent.layer;
        node.addComponent(UITransform).setContentSize(width, height);
        node.setPosition(x, y);
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = Math.ceil(fontSize * 1.15);
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        if (outline) {
            label.enableOutline = true;
            label.outlineColor = new Color(2, 7, 11, 230);
            label.outlineWidth = 2;
        }
        return label;
    }
}

function initialsFor(displayName: string): string {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function roleGlyph(role: Role): string {
    const glyphs: Record<Role, string> = { tank: 'T', fighter: 'F', marksman: 'A', mage: 'M', support: 'S' };
    return glyphs[role];
}

function roleTone(role: Role): Color {
    const tones: Record<Role, Color> = {
        tank: new Color(92, 157, 190, 255),
        fighter: new Color(239, 117, 74, 255),
        marksman: new Color(232, 191, 77, 255),
        mage: new Color(161, 110, 232, 255),
        support: new Color(75, 196, 150, 255),
    };
    return tones[role];
}
