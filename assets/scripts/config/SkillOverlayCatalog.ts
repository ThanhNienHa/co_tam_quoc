import type { AbilityKey, Role } from '../core/GameTypes';

export const SKILL_OVERLAY_KEYS = [
    'fighter-sword',
    'fighter-sword-sun-ce',
    'marksman-burst',
    'marksman-trail',
    'mage-wave',
    'mage-projectile',
    'tank-shield',
    'tank-barrier',
    'tank-ground',
    'mage-fireball',
    'mage-fireball-zhang-liang',
    'mage-lightning',
    'mage-ultimate-burst',
    'mage-ultimate-ground',
    'mage-ice-spike',
    'support-bubble',
    'support-shield',
] as const;

export type SkillOverlayKey = typeof SKILL_OVERLAY_KEYS[number];
export type SkillOverlayAnchor = 'caster' | 'target' | 'midpoint';

export interface SkillOverlayAssetSpec {
    skeletonPath: string;
    texturePath: string;
    textureName: string;
    animation: string;
    scale: number;
    duration: number;
    startTime: number;
    /** Authored Spine-space offset used to align the recovered effect to a board cell. */
    anchorOffsetX: number;
    anchorOffsetY: number;
    realtime?: boolean;
}

export interface SkillOverlayCue {
    key: SkillOverlayKey;
    anchor: SkillOverlayAnchor;
    animation?: string;
    scale?: number;
    rotateToTarget?: boolean;
    travelToTarget?: boolean;
    delay?: number;
    durationScale?: number;
    startTime?: number;
}

function asset(
    key: SkillOverlayKey,
    fileName: string,
    animation: string,
    scale: number,
    duration: number,
    startTime = 0,
    realtime = false,
    anchorOffsetX = 0,
    anchorOffsetY = 0,
): SkillOverlayAssetSpec {
    return {
        skeletonPath: `skill-overlays/${key}/${fileName}`,
        texturePath: `skill-overlays/${key}/${fileName}/texture`,
        textureName: `${fileName}.png`,
        animation,
        scale,
        duration,
        startTime,
        anchorOffsetX,
        anchorOffsetY,
        realtime,
    };
}

export const SKILL_OVERLAY_ASSETS: Readonly<Record<SkillOverlayKey, SkillOverlayAssetSpec>> = {
    'fighter-sword': asset('fighter-sword', 'FighterSword', 'animation', 0.23, 0.72),
    // Sun Ce's recovered blue sword wave gives fighter kits a second authored
    // silhouette instead of repeating Lanling King's slash on every actor.
    'fighter-sword-sun-ce': asset('fighter-sword-sun-ce', 'FighterSwordSunCe', 'animation', 0.26, 0.68),
    // This recovered multi-frame burst only renders correctly in realtime mode
    // on Cocos 3.8; the shared cache drops its attachment timeline. Its first
    // authored frames land around 0.13-0.17s, so seek past the empty wind-up.
    'marksman-burst': asset('marksman-burst', 'MarksmanBurst', 'animation1', 0.34, 0.62, 0.13, true, -70, -306),
    // The recovered trail's first visible bullet frame is authored at 0.50s.
    // Seeking to that frame keeps a ranged shot visible for the whole travel
    // cue instead of spending half its lifetime on an empty setup pose.
    'marksman-trail': asset('marksman-trail', 'MarksmanTrail', 'Attack', 0.25, 1.00, 0.50, true),
    // The original wave is authored 345.56 Spine units to the left of its root.
    'mage-wave': asset('mage-wave', 'MageWave', 'animation', 0.17, 0.92, 0, false, 345.56),
    'mage-projectile': asset('mage-projectile', 'MageProjectile', 'Attack', 0.32, 0.72),
    'tank-shield': asset('tank-shield', 'TankShield', 'Stand', 0.24, 1.00),
    'tank-barrier': asset('tank-barrier', 'TankBarrier', 'Skill1', 0.075, 0.92),
    // The recovered ground hit has a single attachment at 0.90s. Seek to it
    // in realtime so the short phone cue is an impact, not an empty wind-up.
    'tank-ground': asset('tank-ground', 'TankGround', 'Attack', 0.34, 0.72, 0.90, true),
    // Zhou Yu's recovered fireball is authored below its Spine root; offset it
    // upward in Cocos space so the projectile lands on the selected cell.
    'mage-fireball': asset('mage-fireball', 'MageFireball', 'animation', 0.18, 0.78),
    // Zhang Liang's recovered red fireball is deliberately kept separate from
    // Zhou Yu's orange projectile so actor kits can keep a distinct palette.
    'mage-fireball-zhang-liang': asset('mage-fireball-zhang-liang', 'MageFireballZhangLiang', 'animation', 0.16, 0.82),
    // The lightning strike has a fixed 285.07-unit authored drop from its root.
    // Its attachment timeline ends on an empty frame, so realtime playback is
    // required to keep the impact visible during the delayed phone cue.
    'mage-lightning': asset('mage-lightning', 'MageLightning', 'animation', 0.22, 0.86, 0, true, 0, 285.07),
    // Pang Tong's recovered ultimate is authored as a two-layer Spine sequence.
    // Start times skip its long charge-up so the impact reads clearly on phone UI.
    'mage-ultimate-burst': asset('mage-ultimate-burst', 'MageUltimateBurst', 'Die2', 0.18, 1.36, 0.96, true),
    'mage-ultimate-ground': asset('mage-ultimate-ground', 'MageUltimateGround', 'Die2', 0.08, 0.78, 1.52, true),
    // Ice Spike's first attachment is authored at 1.16s; realtime playback
    // keeps both E variants aligned with the recovered impact frame.
    'mage-ice-spike': asset('mage-ice-spike', 'MageIceSpike', 'animation', 0.20, 1.00, 1.15, true),
    'support-bubble': asset('support-bubble', 'SupportBubble', 'animation', 0.46, 0.90),
    'support-shield': asset('support-shield', 'SupportShield', 'animation', 0.07, 0.92),
};

export const ROLE_SKILL_OVERLAYS: Readonly<Record<Role, Readonly<Record<AbilityKey, readonly SkillOverlayCue[]>>>> = {
    tank: {
        Q: [{ key: 'tank-ground', anchor: 'target', scale: 1.05 }],
        E: [
            { key: 'tank-barrier', anchor: 'caster', scale: 0.92 },
            { key: 'tank-shield', anchor: 'caster', scale: 0.72, delay: 0.08 },
        ],
        R: [
            { key: 'tank-barrier', anchor: 'caster', animation: 'Skill1_1', scale: 1.08 },
            { key: 'tank-ground', anchor: 'target', scale: 1.36, delay: 0.12 },
        ],
    },
    fighter: {
        Q: [{ key: 'fighter-sword', anchor: 'midpoint', rotateToTarget: true, scale: 0.88 }],
        E: [
            { key: 'fighter-sword', anchor: 'caster', rotateToTarget: true, scale: 0.78 },
            { key: 'tank-ground', anchor: 'caster', scale: 0.55, delay: 0.04 },
        ],
        R: [
            { key: 'fighter-sword', anchor: 'target', rotateToTarget: true, scale: 1.34 },
            { key: 'tank-ground', anchor: 'target', scale: 0.78 },
        ],
    },
    marksman: {
        Q: [
            { key: 'marksman-trail', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 0.86 },
            { key: 'marksman-burst', anchor: 'target', animation: 'animation1', scale: 0.68, delay: 0.42 },
        ],
        E: [{ key: 'marksman-burst', anchor: 'caster', animation: 'animation3' }],
        R: [
            { key: 'marksman-trail', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 1.24 },
            { key: 'marksman-burst', anchor: 'target', animation: 'animation6', scale: 1.25, delay: 0.46 },
            { key: 'fighter-sword', anchor: 'target', rotateToTarget: true, scale: 0.92, delay: 0.52 },
        ],
    },
    mage: {
        Q: [
            { key: 'mage-projectile', anchor: 'caster', rotateToTarget: true, travelToTarget: true },
            { key: 'mage-fireball', anchor: 'target', scale: 0.62, delay: 0.40, durationScale: 0.82 },
        ],
        E: [
            { key: 'mage-ice-spike', anchor: 'target', scale: 0.86 },
            { key: 'mage-ice-spike', anchor: 'target', animation: 'animation2', scale: 0.82, delay: 0.10, startTime: 1.50 },
        ],
        R: [
            { key: 'mage-projectile', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 1.18 },
            { key: 'mage-ultimate-ground', anchor: 'target', scale: 1.08, delay: 0.34 },
            { key: 'mage-ultimate-burst', anchor: 'target', scale: 0.92, delay: 0.42 },
        ],
    },
    support: {
        Q: [{ key: 'support-bubble', anchor: 'target', scale: 0.92 }],
        E: [
            { key: 'mage-wave', anchor: 'target', scale: 0.62 },
            { key: 'support-bubble', anchor: 'target', scale: 0.76, delay: 0.08 },
        ],
        R: [
            { key: 'mage-wave', anchor: 'target', scale: 0.92 },
            { key: 'support-shield', anchor: 'target', scale: 0.92, delay: 0.08 },
            { key: 'support-bubble', anchor: 'target', scale: 0.72, delay: 0.16 },
        ],
    },
};

type ActorOverlayKit = Readonly<Record<AbilityKey, readonly SkillOverlayCue[]>>;

export const ACTOR_SKILL_OVERLAYS: Readonly<Record<string, ActorOverlayKit>> = {
    'liu-bei': {
        Q: [
            { key: 'fighter-sword', anchor: 'midpoint', rotateToTarget: true, scale: 0.72 },
            { key: 'marksman-burst', anchor: 'target', animation: 'animation1', scale: 0.62, delay: 0.36 },
        ],
        E: [{ key: 'tank-shield', anchor: 'caster', scale: 0.70 }],
        R: [
            { key: 'marksman-trail', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 1.05 },
            { key: 'fighter-sword', anchor: 'target', rotateToTarget: true, scale: 1.08, delay: 0.44 },
            { key: 'tank-shield', anchor: 'caster', scale: 0.62, delay: 0.10 },
        ],
    },
    'guan-yu': {
        Q: [{ key: 'fighter-sword', anchor: 'midpoint', rotateToTarget: true, scale: 1.00 }],
        E: [
            { key: 'fighter-sword', anchor: 'caster', rotateToTarget: true, scale: 0.72 },
            { key: 'tank-shield', anchor: 'caster', scale: 0.52, delay: 0.08 },
        ],
        R: [
            { key: 'fighter-sword', anchor: 'target', rotateToTarget: true, scale: 1.48 },
            { key: 'tank-ground', anchor: 'target', scale: 0.80, delay: 0.08 },
        ],
    },
    'zhang-fei': {
        Q: [{ key: 'tank-ground', anchor: 'target', scale: 1.12 }],
        E: [
            { key: 'tank-barrier', anchor: 'caster', scale: 1.00 },
            { key: 'tank-shield', anchor: 'caster', scale: 0.72, delay: 0.08 },
        ],
        R: [
            { key: 'tank-ground', anchor: 'caster', scale: 1.48 },
            { key: 'tank-barrier', anchor: 'caster', animation: 'Skill1_1', scale: 0.82, delay: 0.10 },
        ],
    },
    'zhao-yun': {
        Q: [
            { key: 'marksman-trail', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 0.78 },
            { key: 'fighter-sword', anchor: 'target', rotateToTarget: true, scale: 0.76, delay: 0.34 },
        ],
        E: [
            { key: 'fighter-sword', anchor: 'midpoint', rotateToTarget: true, scale: 0.88 },
            { key: 'marksman-burst', anchor: 'target', animation: 'animation3', scale: 0.54, delay: 0.18 },
        ],
        R: [
            { key: 'marksman-trail', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 1.12 },
            { key: 'fighter-sword', anchor: 'target', rotateToTarget: true, scale: 1.32, delay: 0.40 },
        ],
    },
    'zhuge-liang': {
        Q: [
            { key: 'mage-projectile', anchor: 'caster', rotateToTarget: true, travelToTarget: true },
            { key: 'mage-fireball', anchor: 'target', scale: 0.64, delay: 0.40 },
        ],
        E: [
            { key: 'mage-ice-spike', anchor: 'target', scale: 0.90 },
            { key: 'mage-wave', anchor: 'target', scale: 0.52, delay: 0.10 },
        ],
        R: [
            { key: 'mage-ultimate-ground', anchor: 'target', scale: 1.05, delay: 0.18 },
            { key: 'mage-ultimate-burst', anchor: 'target', scale: 0.94, delay: 0.30 },
            { key: 'mage-lightning', anchor: 'target', scale: 1.02, delay: 0.52 },
        ],
    },
    'hua-tuo': {
        Q: [
            { key: 'mage-wave', anchor: 'target', scale: 0.52 },
            { key: 'support-bubble', anchor: 'target', scale: 0.68, delay: 0.08 },
        ],
        E: [
            { key: 'support-shield', anchor: 'target', scale: 0.72 },
            { key: 'tank-shield', anchor: 'caster', scale: 0.48, delay: 0.12 },
        ],
        R: [
            { key: 'mage-wave', anchor: 'target', scale: 0.98 },
            { key: 'support-shield', anchor: 'target', scale: 1.02, delay: 0.08 },
            { key: 'support-bubble', anchor: 'target', scale: 0.78, delay: 0.16 },
        ],
    },
    'lu-bu': {
        Q: [{ key: 'fighter-sword-sun-ce', anchor: 'midpoint', rotateToTarget: true, scale: 0.98 }],
        E: [
            { key: 'tank-ground', anchor: 'caster', scale: 0.62 },
            { key: 'fighter-sword', anchor: 'caster', rotateToTarget: true, scale: 0.80, delay: 0.06 },
        ],
        R: [
            { key: 'fighter-sword', anchor: 'target', rotateToTarget: true, scale: 1.62 },
            { key: 'tank-ground', anchor: 'target', scale: 1.00, delay: 0.08 },
        ],
    },
    'sun-shang-xiang': {
        Q: [
            { key: 'marksman-trail', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 0.92 },
            { key: 'marksman-burst', anchor: 'target', animation: 'animation1', scale: 0.72, delay: 0.42 },
        ],
        E: [{ key: 'marksman-burst', anchor: 'caster', animation: 'animation3', scale: 0.88 }],
        R: [
            { key: 'marksman-trail', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 1.28 },
            { key: 'marksman-burst', anchor: 'target', animation: 'animation6', scale: 1.42, delay: 0.46 },
        ],
    },
    'cao-cao': {
        Q: [
            { key: 'mage-projectile', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 0.92 },
            { key: 'mage-fireball-zhang-liang', anchor: 'target', scale: 0.62, delay: 0.36 },
        ],
        E: [
            { key: 'mage-wave', anchor: 'target', scale: 0.74 },
            { key: 'tank-barrier', anchor: 'target', animation: 'Skill1_1', scale: 0.54, delay: 0.08 },
        ],
        R: [
            { key: 'mage-ultimate-ground', anchor: 'target', scale: 1.05, delay: 0.18 },
            { key: 'mage-ultimate-burst', anchor: 'target', scale: 0.94, delay: 0.30 },
            { key: 'mage-lightning', anchor: 'target', scale: 1.02, delay: 0.52 },
        ],
    },
    'diao-chan': {
        Q: [
            { key: 'support-bubble', anchor: 'target', scale: 0.72 },
            { key: 'mage-wave', anchor: 'target', scale: 0.44, delay: 0.10 },
        ],
        E: [
            { key: 'support-shield', anchor: 'target', scale: 0.78 },
            { key: 'support-bubble', anchor: 'target', scale: 0.60, delay: 0.12 },
        ],
        R: [
            { key: 'mage-wave', anchor: 'target', scale: 0.88 },
            { key: 'support-shield', anchor: 'target', scale: 0.92, delay: 0.08 },
            { key: 'mage-ice-spike', anchor: 'target', scale: 0.54, delay: 0.18 },
        ],
    },
    'sun-ce': {
        Q: [
            { key: 'tank-ground', anchor: 'target', scale: 1.00 },
            { key: 'fighter-sword', anchor: 'midpoint', rotateToTarget: true, scale: 0.64 },
        ],
        E: [
            { key: 'tank-barrier', anchor: 'caster', scale: 0.92 },
            { key: 'support-shield', anchor: 'caster', scale: 0.54, delay: 0.10 },
        ],
        R: [
            { key: 'tank-ground', anchor: 'caster', scale: 1.38 },
            { key: 'tank-barrier', anchor: 'caster', animation: 'Skill1_1', scale: 0.92, delay: 0.12 },
        ],
    },
    'zhou-yu': {
        Q: [
            { key: 'mage-fireball', anchor: 'caster', rotateToTarget: true, travelToTarget: true, scale: 0.92 },
            { key: 'mage-fireball', anchor: 'target', scale: 0.56, delay: 0.38 },
        ],
        E: [
            { key: 'mage-fireball', anchor: 'target', scale: 0.76 },
            { key: 'mage-wave', anchor: 'target', scale: 0.62, delay: 0.10 },
        ],
        R: [
            { key: 'mage-ultimate-ground', anchor: 'target', scale: 1.08, delay: 0.22 },
            { key: 'mage-ultimate-burst', anchor: 'target', scale: 0.96, delay: 0.34 },
            { key: 'mage-fireball', anchor: 'target', scale: 0.82, delay: 0.50 },
        ],
    },
};

export function skillOverlayCues(role: Role, ability: AbilityKey, actorKey?: string): readonly SkillOverlayCue[] {
    return (actorKey ? ACTOR_SKILL_OVERLAYS[actorKey]?.[ability] : undefined)
        ?? ROLE_SKILL_OVERLAYS[role][ability];
}
