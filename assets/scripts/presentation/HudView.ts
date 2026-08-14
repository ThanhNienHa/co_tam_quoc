import { Color, Graphics, Label, Node, UIOpacity, UITransform } from 'cc';
import type { Role, UnitState } from '../core/GameTypes';
import { countOwnedPoints, isCombatPhase, type MatchState } from '../simulation/MatchState';
import { teamCount, type RecruitmentState } from '../simulation/RecruitmentSystem';
import { neutralEventLabel } from '../simulation/NeutralEventSystem';
import { giantWarningLabel } from '../simulation/GiantBeastSystem';
import { comebackHudLabel } from '../simulation/ComebackSystem';
import { MAPS } from '../config/MapCatalog';
import { buildPhaseRailModel, PHASE_RAIL_LABELS, type PhaseRailModel, type PhaseRailStatusTone } from './PhaseRailModel';
import { RespawnQueueView } from './RespawnQueueView';

interface PhaseRailView {
    node: Node;
    graphics: Graphics;
    activeGlow: Graphics;
    activeGlowOpacity: UIOpacity;
    statusTone: PhaseRailStatusTone;
    pulseTime: number;
    labels: readonly Label[];
}

function twoDigits(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}

export function roleDisplayName(role: Role): string {
    const names: Record<Role, string> = {
        tank: 'Đỡ đòn',
        fighter: 'Đấu sĩ',
        marksman: 'Xạ thủ',
        mage: 'Pháp sư',
        support: 'Hỗ trợ',
    };
    return names[role];
}

export class HudView {
    private readonly time: Label;
    private readonly blueBase: Label;
    private readonly redBase: Label;
    private readonly objective: Label;
    private readonly notice: Label;
    private readonly giantAlert: Label;
    private readonly noticePanel: Node;
    private readonly blueBaseBar: Graphics;
    private readonly redBaseBar: Graphics;
    private readonly phaseRail: PhaseRailView;
    private readonly respawnQueue: RespawnQueueView;
    private renderKey = '';
    private phaseRailRenderKey = '';
    private readonly baseBarRenderKeys = new Map<Graphics, number>();

    constructor(parent: Node) {
        const blue = new Color(66, 169, 255, 255);
        const red = new Color(255, 84, 105, 255);
        const gold = new Color(244, 194, 72, 255);
        const ink = new Color(242, 247, 251, 255);
        const muted = new Color(145, 169, 188, 255);

        this.panel(parent, 688, 132, 0, 646, new Color(5, 15, 25, 246), new Color(91, 123, 147, 190), 24);
        this.panel(parent, 658, 44, 0, 560, new Color(11, 29, 43, 244), new Color(225, 181, 73, 145), 13);
        this.noticePanel = this.panel(parent, 666, 44, 0, -730, new Color(7, 17, 26, 246), new Color(91, 118, 137, 125), 13);

        this.blueBaseBar = this.bar(parent, -226, 612);
        this.redBaseBar = this.bar(parent, 226, 612);

        this.time = this.label('08:00', parent, 38, ink, 150, 54, 0, 674, true);
        this.blueBase = this.label('NHÀ XANH 100%', parent, 22, blue, 230, 42, -225, 641, true);
        this.redBase = this.label('NHÀ ĐỎ 100%', parent, 22, red, 230, 42, 225, 641, true);
        this.objective = this.label('SẢNH CHỜ', parent, 19, gold, 620, 38, 0, 560, true);
        this.notice = this.label('Chuẩn bị trận đấu', parent, 18, muted, 630, 38, 0, -730, true);
        this.giantAlert = this.label('', parent, 27, gold, 650, 66, 0, 286, true);

        this.phaseRail = this.createPhaseRail(parent);
        this.respawnQueue = new RespawnQueueView(parent);
    }

    setNotice(message: string): void {
        this.notice.string = message;
        const hasMessage = message.trim().length > 0;
        this.notice.node.active = hasMessage;
        this.noticePanel.active = hasMessage;
        if (!hasMessage) return;
        const value = message.toUpperCase();
        this.notice.color = value.includes('KHÔNG') || value.includes('TỪ CHỐI') || value.includes('BỊ HẠ')
            ? new Color(255, 112, 122, 255)
            : value.includes('HỒI') || value.includes('KHIÊN') || value.includes('THANH TẨY')
                ? new Color(102, 235, 166, 255)
                : value.includes('BẮT ĐẦU') || value.includes('BOSS') || value.includes('CHIẾN THÚ')
                    ? new Color(255, 211, 92, 255)
                    : new Color(190, 211, 226, 255);
    }

    /**
     * Keeps the active phase readable without redrawing the whole rail every
     * frame. Only the preallocated glow opacity is animated, so this stays
     * cheap on the phone preview and naturally highlights pause/overtime.
     */
    update(dt: number): void {
        const rail = this.phaseRail;
        rail.pulseTime += Math.max(0, dt);
        const speed = rail.statusTone === 'paused'
            ? 4.2
            : rail.statusTone === 'overtime'
                ? 3.2
                : 2.1;
        const pulse = 0.5 + 0.5 * Math.sin(rail.pulseTime * speed);
        const minimum = rail.statusTone === 'paused' ? 168 : rail.statusTone === 'overtime' ? 145 : 118;
        const maximum = rail.statusTone === 'paused' ? 255 : rail.statusTone === 'overtime' ? 236 : 208;
        rail.activeGlowOpacity.opacity = Math.round(minimum + (maximum - minimum) * pulse);
    }

    bringAlertToFront(): void {
        const parent = this.phaseRail.node.parent;
        if (!parent) return;
        this.phaseRail.node.setSiblingIndex(Math.max(0, parent.children.length - 1));
        this.giantAlert.node.setSiblingIndex(Math.max(0, parent.children.length - 1));
    }

    render(match: MatchState, recruitment: RecruitmentState, units: readonly UnitState[] = []): void {
        this.renderPhaseRail(buildPhaseRailModel(match.phase, match.paused));
        this.respawnQueue.render(match.phase, units);
        const displayTime = isCombatPhase(match) ? match.timeRemaining : match.phaseTimeRemaining;
        const giantLabel = giantWarningLabel(match.giantBeasts);
        const neutralLabel = neutralEventLabel(match.neutral);
        const comebackLabel = comebackHudLabel(match.comeback);
        const bluePoints = countOwnedPoints(match, 'blue');
        const redPoints = countOwnedPoints(match, 'red');
        const blueRoster = teamCount(recruitment, 'blue');
        const redRoster = teamCount(recruitment, 'red');
        const renderKey = [
            match.phase,
            match.paused ? 1 : 0,
            match.mapId,
            Math.floor(displayTime),
            Math.round(match.baseHp.blue * 10),
            Math.round(match.baseHp.red * 10),
            bluePoints,
            redPoints,
            blueRoster,
            redRoster,
            recruitment.waitlist.length,
            giantLabel,
            neutralLabel,
            comebackLabel,
        ].join('|');
        if (renderKey === this.renderKey) return;
        this.renderKey = renderKey;
        this.giantAlert.string = giantLabel;
        this.time.string = match.phase === 'lobby'
            ? 'CHỜ HOST'
            : `${twoDigits(Math.floor(displayTime / 60))}:${twoDigits(Math.floor(displayTime % 60))}`;
        this.time.color = match.phase === 'lobby'
            ? new Color(255, 211, 92, 255)
            : isCombatPhase(match) && displayTime <= 30
            ? new Color(255, 98, 108, 255)
            : isCombatPhase(match) && displayTime <= 90
                ? new Color(255, 211, 92, 255)
                : new Color(242, 247, 251, 255);

        const preMatch = match.phase === 'lobby' || match.phase === 'recruitment' || match.phase === 'deployment';
        if (preMatch) {
            const capacity = Math.max(1, recruitment.maxPerTeam);
            this.blueBase.string = `PHE XANH ${blueRoster}/${capacity}`;
            this.redBase.string = `PHE ĐỎ ${redRoster}/${capacity}`;
            this.renderBaseBar(this.blueBaseBar, blueRoster / capacity * 100, new Color(53, 164, 255, 245), false);
            this.renderBaseBar(this.redBaseBar, redRoster / capacity * 100, new Color(244, 73, 96, 245), true);
        } else {
            this.blueBase.string = `NHÀ XANH ${Math.ceil(match.baseHp.blue)}%`;
            this.redBase.string = `NHÀ ĐỎ ${Math.ceil(match.baseHp.red)}%`;
            this.renderBaseBar(this.blueBaseBar, match.baseHp.blue, new Color(53, 164, 255, 245), false);
            this.renderBaseBar(this.redBaseBar, match.baseHp.red, new Color(244, 73, 96, 245), true);
        }

        if (match.phase === 'lobby') {
            this.objective.string = `SẢNH CHỜ  •  ${MAPS[match.mapId].displayName.toUpperCase()}`;
        } else if (match.paused) {
            this.objective.string = 'TRẬN ĐẤU ĐANG TẠM DỪNG';
        } else if (match.phase === 'recruitment') {
            this.objective.string = `TUYỂN QUÂN  •  XANH ${blueRoster} — ${redRoster} ĐỎ  •  CHỜ ${recruitment.waitlist.length}`;
        } else if (match.phase === 'deployment') {
            this.objective.string = 'TRIỂN KHAI ĐỘI HÌNH';
        } else if (match.phase === 'result') {
            this.objective.string = 'KẾT QUẢ TRẬN ĐẤU';
        } else if (match.phase === 'overtime') {
            this.objective.string = 'HIỆP PHỤ  •  KHÔNG LÁ CHẮN';
        } else {
            this.objective.string = `ĐIỂM KIỂM SOÁT  •  XANH ${bluePoints} — ${redPoints} ĐỎ`;
            const priority = neutralLabel || comebackLabel;
            if (priority) this.objective.string += `  •  ${priority}`;
        }
    }

    private createPhaseRail(parent: Node): PhaseRailView {
        const node = new Node('MatchPhaseRail');
        parent.addChild(node);
        node.layer = parent.layer;
        node.addComponent(UITransform).setContentSize(650, 40);
        node.setPosition(0, 480);
        const graphics = node.addComponent(Graphics);
        const activeGlowNode = new Node('PhaseActiveGlow');
        node.addChild(activeGlowNode);
        activeGlowNode.layer = parent.layer;
        activeGlowNode.addComponent(UITransform).setContentSize(124, 34);
        const activeGlowOpacity = activeGlowNode.addComponent(UIOpacity);
        activeGlowOpacity.opacity = 210;
        const activeGlow = activeGlowNode.addComponent(Graphics);
        const labels = PHASE_RAIL_LABELS.map((text, index) => {
            const label = this.label(
                text,
                node,
                14,
                new Color(132, 151, 166, 255),
                120,
                32,
                -256 + index * 128,
                0,
                true,
            );
            label.isBold = true;
            return label;
        });
        const view: PhaseRailView = {
            node,
            graphics,
            activeGlow,
            activeGlowOpacity,
            statusTone: 'normal',
            pulseTime: 0,
            labels,
        };
        this.renderPhaseRail(buildPhaseRailModel('lobby', false), view);
        return view;
    }

    private renderPhaseRail(model: PhaseRailModel, target = this.phaseRail): void {
        const renderKey = `${model.activeIndex}|${model.paused ? 1 : 0}|${model.overtime ? 1 : 0}`;
        if (target === this.phaseRail && renderKey === this.phaseRailRenderKey) return;
        if (target === this.phaseRail) this.phaseRailRenderKey = renderKey;
        const graphics = target.graphics;
        graphics.clear();
        graphics.fillColor = new Color(2, 10, 17, 236);
        graphics.roundRect(-325, -20, 650, 40, 12);
        graphics.fill();
        graphics.strokeColor = new Color(98, 128, 149, 115);
        graphics.lineWidth = 1.5;
        graphics.roundRect(-324, -19, 648, 38, 11);
        graphics.stroke();

        const activeColor = model.paused
            ? new Color(255, 91, 105, 255)
            : model.overtime
                ? new Color(191, 118, 255, 255)
                : new Color(245, 191, 65, 255);
        model.steps.forEach((step, index) => {
            const centerX = -256 + index * 128;
            const left = centerX - 60;
            const color = step.state === 'active'
                ? activeColor
                : step.state === 'complete'
                    ? new Color(47, 154, 224, 255)
                    : new Color(80, 101, 116, 255);
            graphics.fillColor = step.state === 'active'
                ? new Color(color.r, color.g, color.b, 205)
                : step.state === 'complete'
                    ? new Color(color.r, color.g, color.b, 96)
                    : new Color(21, 36, 47, 225);
            graphics.roundRect(left, -15, 120, 30, 9);
            graphics.fill();
            graphics.strokeColor = new Color(color.r, color.g, color.b, step.state === 'active' ? 245 : 120);
            graphics.lineWidth = step.state === 'active' ? 2.5 : 1;
            graphics.roundRect(left + 1, -14, 118, 28, 8);
            graphics.stroke();
            target.labels[index].string = step.displayLabel;
            target.labels[index].color = step.state === 'active'
                ? new Color(255, 255, 255, 255)
                : step.state === 'complete'
                    ? new Color(184, 225, 250, 255)
                    : new Color(128, 148, 163, 255);
        });

        const activeCenterX = -256 + model.activeIndex * 128;
        target.activeGlow.node.setPosition(activeCenterX, 0);
        target.activeGlow.clear();
        target.activeGlow.fillColor = new Color(activeColor.r, activeColor.g, activeColor.b, 46);
        target.activeGlow.roundRect(-62, -17, 124, 34, 10);
        target.activeGlow.fill();
        target.activeGlow.strokeColor = new Color(activeColor.r, activeColor.g, activeColor.b, 235);
        target.activeGlow.lineWidth = model.paused || model.overtime ? 3 : 2;
        target.activeGlow.roundRect(-61, -16, 122, 32, 9);
        target.activeGlow.stroke();
        target.statusTone = model.statusTone;
        target.activeGlowOpacity.opacity = model.statusTone === 'paused'
            ? 230
            : model.statusTone === 'overtime'
                ? 210
                : 180;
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
        const node = new Node(`Label-${text}`);
        parent.addChild(node);
        node.layer = parent.layer;
        node.addComponent(UITransform).setContentSize(width, height);
        node.setPosition(x, y);
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = Math.ceil(fontSize * 1.2);
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        if (outline) {
            label.enableOutline = true;
            label.outlineColor = new Color(2, 7, 11, 225);
            label.outlineWidth = 2;
        }
        return label;
    }

    private panel(parent: Node, width: number, height: number, x: number, y: number, fill: Color, stroke: Color, radius: number): Node {
        const node = new Node('HudPanel');
        parent.addChild(node);
        node.layer = parent.layer;
        node.addComponent(UITransform).setContentSize(width, height + 6);
        node.setPosition(x, y);
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = new Color(0, 0, 0, 120);
        graphics.roundRect(-width / 2, -height / 2 - 6, width, height, radius);
        graphics.fill();
        graphics.fillColor = fill;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.fill();
        graphics.strokeColor = stroke;
        graphics.lineWidth = 2;
        graphics.roundRect(-width / 2 + 1, -height / 2 + 1, width - 2, height - 2, Math.max(1, radius - 1));
        graphics.stroke();
        graphics.strokeColor = new Color(255, 255, 255, 30);
        graphics.moveTo(-width / 2 + radius, height / 2 - 7);
        graphics.lineTo(width / 2 - radius, height / 2 - 7);
        graphics.stroke();
        return node;
    }

    private bar(parent: Node, x: number, y: number): Graphics {
        const node = new Node('BaseHealthBar');
        parent.addChild(node);
        node.layer = parent.layer;
        node.addComponent(UITransform).setContentSize(210, 12);
        node.setPosition(x, y);
        return node.addComponent(Graphics);
    }

    private renderBaseBar(graphics: Graphics, hp: number, color: Color, reverse: boolean): void {
        const renderKey = Math.round(hp * 10);
        if (this.baseBarRenderKeys.get(graphics) === renderKey) return;
        this.baseBarRenderKeys.set(graphics, renderKey);
        const width = 210;
        const ratio = Math.max(0, Math.min(1, hp / 100));
        graphics.clear();
        graphics.fillColor = new Color(17, 28, 37, 255);
        graphics.roundRect(-width / 2, -6, width, 12, 6);
        graphics.fill();
        graphics.fillColor = ratio <= 0.25 ? new Color(255, 206, 74, 255) : color;
        const filled = width * ratio;
        graphics.roundRect(reverse ? width / 2 - filled : -width / 2, -6, filled, 12, 6);
        graphics.fill();
        graphics.strokeColor = new Color(255, 255, 255, 50);
        graphics.lineWidth = 1;
        graphics.roundRect(-width / 2 + 1, -5, width - 2, 10, 5);
        graphics.stroke();
    }
}
