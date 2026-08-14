import type { Role } from '../core/GameTypes';

export const RANGED_BASIC_ATTACK_ROLES = ['marksman', 'mage', 'support'] as const;
export type RangedBasicAttackRole = typeof RANGED_BASIC_ATTACK_ROLES[number];
export type BasicProjectileKey = 'marksman-arrow' | 'mage-orb' | 'support-wave';

export interface BasicProjectileSpec {
    key: BasicProjectileKey;
    skeletonPath: string;
    texturePath: string;
    textureName: string;
    animation: string;
    scale: number;
    speed: number;
    rotationOffset: number;
    arcHeight: number;
    arrivalScale: number;
    /** Seek past an authored empty/wind-up frame before the shot is shown. */
    startTime: number;
    /** Keep short three-cell attacks on screen long enough to read on phone UI. */
    minDuration: number;
    /** A tiny pooled release streak behind the recovered Spine shot. */
    trailColor: readonly [number, number, number];
    trailLength: number;
    trailWidth: number;
}

function projectile(
    key: BasicProjectileKey,
    fileName: string,
    animation: string,
    scale: number,
    speed: number,
    rotationOffset = 0,
    arcHeight = 0,
    arrivalScale = 1.08,
    startTime = 0,
    minDuration = 0.14,
    trailColor: readonly [number, number, number] = [132, 214, 255],
    trailLength = 28,
    trailWidth = 4,
): BasicProjectileSpec {
    return {
        key,
        skeletonPath: `basic-projectiles/${key}/${fileName}`,
        texturePath: `basic-projectiles/${key}/${fileName}/texture`,
        textureName: `${fileName}.png`,
        animation,
        scale,
        speed,
        rotationOffset,
        arcHeight,
        arrivalScale,
        startTime,
        minDuration,
        trailColor,
        trailLength,
        trailWidth,
    };
}

export const BASIC_PROJECTILES: Readonly<Record<RangedBasicAttackRole, BasicProjectileSpec>> = {
    // The recovered arrow is only ~5px tall at the authored phone scale. Keep
    // the same Spine asset/timeline, but give its normal shot enough silhouette
    // to read between numbered cells and nameplates on the portrait viewport.
    marksman: projectile('marksman-arrow', 'MarksmanArrow', 'animation3', 0.34, 960, 0, 2, 1.06, 0, 0.22, [82, 195, 255], 34, 4),
    mage: projectile('mage-orb', 'MageOrb', 'animation', 0.78, 790, 0, 12, 1.14, 0, 0.22, [255, 204, 92], 30, 5),
    // SupportWave's recovered animation is empty until roughly 0.16s; seek
    // into the first visible crescent and hold the short shot a little longer.
    support: projectile('support-wave', 'SupportWave', 'animation', 0.34, 720, 0, 18, 1.22, 0.17, 0.28, [122, 246, 204], 28, 4),
};

export function projectileTravelDuration(distance: number, speed: number, minDuration = 0.14): number {
    const boundedMin = Math.min(0.34, Math.max(0.14, minDuration));
    return Math.max(boundedMin, Math.min(0.34, Math.max(0, distance) / Math.max(1, speed)));
}

export function isRangedBasicAttackRole(role: Role): role is RangedBasicAttackRole {
    return RANGED_BASIC_ATTACK_ROLES.includes(role as RangedBasicAttackRole);
}

export function basicProjectileForRole(role: Role): BasicProjectileSpec | undefined {
    return isRangedBasicAttackRole(role) ? BASIC_PROJECTILES[role] : undefined;
}
