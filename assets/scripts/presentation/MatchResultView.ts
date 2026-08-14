import { Color, Graphics, Label, Node, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import type { Team } from '../core/GameTypes';
import { UI_TEXTURE_ASSETS } from '../config/UiTextureCatalog';
import type { TeamResultStats, MatchResultModel } from './MatchResultModel';
import { createRecoveredTexture } from './RecoveredUiTexture';

interface ResultTeamPanel {
    node: Node;
    graphics: Graphics;
}

export class MatchResultView {
    private readonly node: Node;
    private readonly opacity: UIOpacity;
    private readonly title: Label;
    private readonly blueStats: Label;
    private readonly redStats: Label;
    private readonly blueHealthBar: Graphics;
    private readonly redHealthBar: Graphics;
    private readonly blueTeamPanel: ResultTeamPanel;
    private readonly redTeamPanel: ResultTeamPanel;
    private readonly winnerBadge: Label;
    private readonly winnerBadgePanel: Graphics;
    private readonly mvp: Label;
    private renderKey = '';

    constructor(parent: Node) {
        this.node = new Node('MatchResultView');
        parent.addChild(this.node);
        this.node.layer = parent.layer;
        this.node.addComponent(UITransform).setContentSize(620, 700);
        this.node.setPosition(0, 62);

        // Keep the result modal readable on the phone canvas. The battle board
        // remains visible as context, but the dim layer prevents active units
        // and combat VFX from competing with the final score card.
        const dimNode = this.createNode('ResultDimmer', this.node, 720, 1558);
        dimNode.setPosition(0, -62);
        const dimmer = dimNode.addComponent(Graphics);
        dimmer.fillColor = new Color(0, 4, 12, 164);
        dimmer.rect(-360, -779, 720, 1558);
        dimmer.fill();
        dimNode.setSiblingIndex(0);

        createRecoveredTexture(this.node, {
            name: 'RecoveredResultVersus',
            texturePath: UI_TEXTURE_ASSETS['versus-board'].texturePath,
            width: 610,
            height: 690,
            color: new Color(255, 255, 255, 86),
        });

        const panelNode = this.createNode('ResultPanel', this.node, 610, 690);
        const panel = panelNode.addComponent(Graphics);
        panel.fillColor = new Color(3, 11, 20, 226);
        panel.roundRect(-305, -345, 610, 690, 24);
        panel.fill();
        panel.strokeColor = new Color(235, 190, 91, 220);
        panel.lineWidth = 3;
        panel.roundRect(-302, -342, 604, 684, 22);
        panel.stroke();

        const winnerBadgeNode = this.createNode('WinnerBadgePanel', this.node, 300, 34);
        winnerBadgeNode.setPosition(0, 309);
        this.winnerBadgePanel = winnerBadgeNode.addComponent(Graphics);
        this.winnerBadge = this.label('', this.node, 16, new Color(255, 230, 146, 255), 286, 30, 0, 309, true);

        this.title = this.label('', this.node, 34, new Color(255, 220, 100, 255), 550, 58, 0, 268, true);
        this.label('TỔNG KẾT TRẬN ĐẤU', this.node, 16, new Color(155, 181, 201, 255), 420, 30, 0, 222);

        this.blueTeamPanel = this.teamPanel(-150, new Color(53, 164, 255, 255), 'PHE XANH');
        this.redTeamPanel = this.teamPanel(150, new Color(244, 73, 96, 255), 'PHE ĐỎ');
        this.blueHealthBar = this.resultHealthBar(-150, new Color(53, 164, 255, 245));
        this.redHealthBar = this.resultHealthBar(150, new Color(244, 73, 96, 245));
        this.blueStats = this.label('', this.node, 18, new Color(202, 231, 250, 255), 240, 158, -150, 78, true);
        this.redStats = this.label('', this.node, 18, new Color(250, 214, 220, 255), 240, 158, 150, 78, true);

        const mvpPanelNode = this.createNode('MvpPanel', this.node, 510, 124);
        mvpPanelNode.setPosition(0, -100);
        const mvpPanel = mvpPanelNode.addComponent(Graphics);
        mvpPanel.fillColor = new Color(22, 34, 45, 238);
        mvpPanel.roundRect(-255, -62, 510, 124, 18);
        mvpPanel.fill();
        mvpPanel.strokeColor = new Color(255, 211, 92, 220);
        mvpPanel.lineWidth = 2;
        mvpPanel.roundRect(-253, -60, 506, 120, 16);
        mvpPanel.stroke();
        this.label('MVP', this.node, 18, new Color(255, 211, 92, 255), 90, 28, 0, -61, true);
        this.mvp = this.label('', this.node, 20, Color.WHITE, 470, 70, 0, -116, true);

        this.label('BẤM BẮT ĐẦU ĐỂ CHƠI LẠI', this.node, 15, new Color(173, 199, 217, 255), 520, 32, 0, -274, true);
        this.opacity = this.node.addComponent(UIOpacity);
        this.node.active = false;
    }

    show(model: MatchResultModel): void {
        const renderKey = JSON.stringify(model);
        if (this.node.active && this.renderKey === renderKey) return;
        const firstShow = !this.node.active;
        this.renderKey = renderKey;
        this.node.active = true;
        this.node.setSiblingIndex(Math.max(0, this.node.parent?.children.length ?? 1));
        this.title.string = model.title;
        this.title.color = model.winner === 'blue'
            ? new Color(89, 195, 255, 255)
            : model.winner === 'red'
                ? new Color(255, 105, 116, 255)
                : new Color(255, 211, 92, 255);
        this.renderWinnerBadge(model.winner);
        this.renderTeamPanel(this.blueTeamPanel, new Color(53, 164, 255, 255), model.winner === null ? 'neutral' : model.winner === 'blue' ? 'winner' : 'loser');
        this.renderTeamPanel(this.redTeamPanel, new Color(244, 73, 96, 255), model.winner === null ? 'neutral' : model.winner === 'red' ? 'winner' : 'loser');
        this.blueStats.string = this.formatTeam(model.blue);
        this.redStats.string = this.formatTeam(model.red);
        this.renderResultHealthBar(this.blueHealthBar, model.blue.baseHp, new Color(53, 164, 255, 245));
        this.renderResultHealthBar(this.redHealthBar, model.red.baseHp, new Color(244, 73, 96, 245));
        this.mvp.string = model.mvp
            ? `${model.mvp.displayName}  •  PHE ${model.mvp.team === 'blue' ? 'XANH' : 'ĐỎ'}\nLv${model.mvp.level}  •  ĐÓNG GÓP ${model.mvp.contribution}  •  NGÃ ${model.mvp.deaths}`
            : 'CHƯA CÓ MVP';
        this.mvp.color = model.mvp?.team === 'red'
            ? new Color(255, 155, 166, 255)
            : new Color(137, 214, 255, 255);
        if (!firstShow) return;
        tween(this.node).stop();
        tween(this.opacity).stop();
        this.opacity.opacity = 0;
        this.node.setScale(new Vec3(0.90, 0.90, 1));
        this.winnerBadge.node.setScale(new Vec3(0.82, 0.82, 1));
        this.blueTeamPanel.node.setScale(new Vec3(0.96, 0.96, 1));
        this.redTeamPanel.node.setScale(new Vec3(0.96, 0.96, 1));
        tween(this.opacity).to(0.18, { opacity: 255 }).start();
        tween(this.node).to(0.22, { scale: Vec3.ONE }, { easing: 'backOut' }).start();
        tween(this.winnerBadge.node).delay(0.08).to(0.18, { scale: Vec3.ONE }, { easing: 'backOut' }).start();
        tween(this.blueTeamPanel.node).delay(0.06).to(0.22, { scale: Vec3.ONE }, { easing: 'quadOut' }).start();
        tween(this.redTeamPanel.node).delay(0.06).to(0.22, { scale: Vec3.ONE }, { easing: 'quadOut' }).start();
    }

    hide(): void {
        this.renderKey = '';
        tween(this.node).stop();
        tween(this.opacity).stop();
        this.node.active = false;
        this.node.setScale(Vec3.ONE);
        this.winnerBadge.node.setScale(Vec3.ONE);
        this.blueTeamPanel.node.setScale(Vec3.ONE);
        this.redTeamPanel.node.setScale(Vec3.ONE);
        this.opacity.opacity = 255;
    }

    private formatTeam(stats: TeamResultStats): string {
        return `CĂN CỨ  ${stats.baseHp}%\nHẠ GỤC  ${stats.kills}\nĐIỂM GIỮ  ${stats.controlPoints}\nKIỂM SOÁT  ${stats.controlSeconds}s`;
    }

    private teamPanel(x: number, color: Color, text: string): ResultTeamPanel {
        const node = this.createNode(`TeamPanel-${text}`, this.node, 260, 210);
        node.setPosition(x, 78);
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = new Color(color.r, color.g, color.b, 28);
        graphics.roundRect(-130, -105, 260, 210, 18);
        graphics.fill();
        graphics.strokeColor = new Color(color.r, color.g, color.b, 185);
        graphics.lineWidth = 2;
        graphics.roundRect(-128, -103, 256, 206, 16);
        graphics.stroke();
        this.label(text, this.node, 20, color, 220, 34, x, 174, true);
        return { node, graphics };
    }

    private renderWinnerBadge(winner: Team | null): void {
        const color = winner === 'blue'
            ? new Color(89, 195, 255, 255)
            : winner === 'red'
                ? new Color(255, 105, 116, 255)
                : new Color(255, 211, 92, 255);
        this.winnerBadge.string = winner === 'blue'
            ? '★  PHE XANH  ★'
            : winner === 'red'
                ? '★  PHE ĐỎ  ★'
                : 'KẾT QUẢ CÂN BẰNG';
        this.winnerBadge.color = color;
        this.winnerBadgePanel.clear();
        this.winnerBadgePanel.fillColor = new Color(color.r, color.g, color.b, winner ? 44 : 28);
        this.winnerBadgePanel.roundRect(-150, -17, 300, 34, 12);
        this.winnerBadgePanel.fill();
        this.winnerBadgePanel.strokeColor = new Color(color.r, color.g, color.b, winner ? 220 : 150);
        this.winnerBadgePanel.lineWidth = winner ? 2 : 1;
        this.winnerBadgePanel.roundRect(-149, -16, 298, 32, 11);
        this.winnerBadgePanel.stroke();
    }

    private renderTeamPanel(panel: ResultTeamPanel, color: Color, state: 'winner' | 'loser' | 'neutral'): void {
        const fillAlpha = state === 'winner' ? 54 : state === 'loser' ? 12 : 28;
        const strokeAlpha = state === 'winner' ? 245 : state === 'loser' ? 92 : 185;
        panel.graphics.clear();
        panel.graphics.fillColor = new Color(color.r, color.g, color.b, fillAlpha);
        panel.graphics.roundRect(-130, -105, 260, 210, 18);
        panel.graphics.fill();
        panel.graphics.strokeColor = new Color(color.r, color.g, color.b, strokeAlpha);
        panel.graphics.lineWidth = state === 'winner' ? 3 : 2;
        panel.graphics.roundRect(state === 'winner' ? -127 : -128, state === 'winner' ? -102 : -103, state === 'winner' ? 254 : 256, state === 'winner' ? 204 : 206, state === 'winner' ? 16 : 16);
        panel.graphics.stroke();
    }

    private resultHealthBar(x: number, color: Color): Graphics {
        const node = this.createNode('ResultHealthBar', this.node, 210, 16);
        node.setPosition(x, 138);
        const graphics = node.addComponent(Graphics);
        this.renderResultHealthBar(graphics, 100, color);
        return graphics;
    }

    private renderResultHealthBar(graphics: Graphics, hp: number, color: Color): void {
        const width = 210;
        const ratio = Math.max(0, Math.min(1, Number.isFinite(hp) ? hp / 100 : 0));
        graphics.clear();
        graphics.fillColor = new Color(12, 24, 34, 245);
        graphics.roundRect(-width / 2, -6, width, 12, 6);
        graphics.fill();
        graphics.fillColor = ratio <= 0.25 ? new Color(255, 206, 74, 255) : color;
        graphics.roundRect(-width / 2, -6, Math.max(0, width * ratio), 12, 6);
        graphics.fill();
        graphics.strokeColor = new Color(255, 255, 255, 72);
        graphics.lineWidth = 1;
        graphics.roundRect(-width / 2 + 0.5, -5.5, width - 1, 11, 5.5);
        graphics.stroke();
    }

    private createNode(name: string, parent: Node, width: number, height: number): Node {
        const node = new Node(name);
        parent.addChild(node);
        node.layer = parent.layer;
        node.addComponent(UITransform).setContentSize(width, height);
        return node;
    }

    private label(text: string, parent: Node, fontSize: number, color: Color, width: number, height: number, x: number, y: number, bold = false): Label {
        const node = this.createNode(`Label-${text}`, parent, width, height);
        node.setPosition(x, y);
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = Math.ceil(fontSize * 1.3);
        label.color = color;
        label.isBold = bold;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        label.enableOutline = true;
        label.outlineColor = new Color(2, 7, 11, 220);
        label.outlineWidth = 2;
        return label;
    }
}
