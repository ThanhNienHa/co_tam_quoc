import { Color, Graphics, Label, Node, tween, UIOpacity, UITransform, Vec3 } from 'cc';

const MAX_PENDING_BANNERS = 1;

export class CinematicFeedbackView {
    private readonly node: Node;
    private readonly label: Label;
    private readonly accent: Graphics;
    private readonly opacity: UIOpacity;
    private readonly pending: string[] = [];
    private showing = false;

    constructor(parent: Node) {
        this.node = new Node('CinematicFeedback');
        parent.addChild(this.node);
        this.node.layer = parent.layer;
        this.node.addComponent(UITransform).setContentSize(500, 54);
        this.node.setPosition(0, 300);

        const background = this.node.addComponent(Graphics);
        background.fillColor = new Color(4, 12, 21, 202);
        background.roundRect(-250, -27, 500, 54, 14);
        background.fill();
        background.strokeColor = new Color(235, 181, 62, 190);
        background.lineWidth = 2;
        background.roundRect(-249, -26, 498, 52, 13);
        background.stroke();

        const accentNode = new Node('Accent');
        this.node.addChild(accentNode);
        accentNode.layer = parent.layer;
        accentNode.addComponent(UITransform).setContentSize(466, 4);
        accentNode.setPosition(0, -20);
        this.accent = accentNode.addComponent(Graphics);

        const labelNode = new Node('Message');
        this.node.addChild(labelNode);
        labelNode.layer = parent.layer;
        labelNode.addComponent(UITransform).setContentSize(464, 42);
        this.label = labelNode.addComponent(Label);
        this.label.fontSize = 19;
        this.label.lineHeight = 23;
        this.label.color = new Color(244, 248, 252, 255);
        this.label.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.label.verticalAlign = Label.VerticalAlign.CENTER;
        this.label.overflow = Label.Overflow.SHRINK;
        this.opacity = this.node.addComponent(UIOpacity);
        this.node.active = false;
    }

    show(message: string): boolean {
        const normalized = message.trim();
        if (!normalized || normalized.includes('Spine') || normalized.includes('APK')) return false;
        if (!this.isMajor(normalized)) return false;
        if (this.showing) {
            if (this.pending[this.pending.length - 1] !== normalized) {
                if (this.pending.length >= MAX_PENDING_BANNERS) this.pending.shift();
                this.pending.push(normalized);
            }
            return true;
        }
        this.present(normalized);
        return true;
    }

    clear(): void {
        this.pending.length = 0;
        this.showing = false;
        tween(this.node).stop();
        tween(this.opacity).stop();
        this.node.active = false;
    }

    private present(message: string): void {
        this.showing = true;
        this.node.active = true;
        this.label.string = message;
        const color = this.accentColor(message);
        this.label.color = color;
        this.accent.clear();
        this.accent.fillColor = new Color(color.r, color.g, color.b, 235);
        this.accent.roundRect(-233, -2, 466, 4, 2);
        this.accent.fill();
        this.opacity.opacity = 0;
        this.node.setScale(new Vec3(0.94, 0.94, 1));
        tween(this.opacity)
            .to(0.10, { opacity: 245 })
            .delay(0.50)
            .to(0.16, { opacity: 0 })
            .start();
        tween(this.node)
            .to(0.13, { scale: Vec3.ONE }, { easing: 'backOut' })
            .delay(0.50)
            .to(0.16, { scale: new Vec3(1.03, 0.90, 1) }, { easing: 'quadIn' })
            .call(() => {
                this.node.active = false;
                this.showing = false;
                const next = this.pending.shift();
                if (next) this.present(next);
            })
            .start();
    }

    private accentColor(message: string): Color {
        const value = message.toUpperCase();
        if (value.includes('XANH')) return new Color(89, 195, 255, 255);
        if (value.includes('ĐỎ')) return new Color(255, 105, 116, 255);
        if (value.includes('HỒI') || value.includes('KHIÊN')) return new Color(103, 235, 166, 255);
        if (value.includes('BOSS') || value.includes('HIỆP PHỤ') || value.includes('BẮT ĐẦU')) {
            return new Color(255, 211, 92, 255);
        }
        return new Color(225, 231, 239, 255);
    }

    private isMajor(message: string): boolean {
        const value = message.toUpperCase();
        return [
            'TRẬN ĐẤU BẮT ĐẦU',
            'HIỆP PHỤ',
            'CHIẾN THẮNG',
            'BOSS',
            'LINH HỒN',
            'PHÒNG TUYẾN',
            'QUÁI THÚ',
            'CĂN CỨ',
            'PHE XANH',
            'PHE ĐỎ',
            'HAI PHE HÒA',
        ].some((token) => value.includes(token));
    }
}
