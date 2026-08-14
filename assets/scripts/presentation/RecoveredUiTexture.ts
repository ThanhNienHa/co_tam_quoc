import { Color, Node, resources, Sprite, SpriteFrame, Texture2D, UITransform, Vec3 } from 'cc';

export interface RecoveredTextureOptions {
    name: string;
    texturePath: string;
    width: number;
    height: number;
    color?: Color;
    position?: Vec3;
    flipX?: boolean;
}

export function createRecoveredTexture(parent: Node, options: RecoveredTextureOptions): Node {
    const node = new Node(options.name);
    parent.addChild(node);
    node.layer = parent.layer;
    node.addComponent(UITransform).setContentSize(options.width, options.height);
    node.setPosition(options.position ?? Vec3.ZERO);
    if (options.flipX) node.setScale(new Vec3(-1, 1, 1));

    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.color = options.color ?? Color.WHITE;

    resources.load(options.texturePath, Texture2D, (error, texture) => {
        if (error || !texture || !node.isValid) return;
        const frame = new SpriteFrame();
        frame.texture = texture;
        sprite.spriteFrame = frame;
    });
    return node;
}
