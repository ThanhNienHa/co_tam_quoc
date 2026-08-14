import type { AbilityKey, Role } from '../core/GameTypes';

/**
 * Presentation-only motion tuning. Damage, range and timing remain owned by
 * the simulation; these values only decide how a recovered actor sells the
 * release and recovery on the phone viewport.
 */
export interface BasicAttackMotionSpec {
    releaseDistance: number;
    releaseScale: number;
    releaseScaleY: number;
    returnDuration: number;
}

export interface AbilityCastMotionSpec {
    leadDistance: number;
    lift: number;
    castScale: number;
    windupDuration: number;
    recoverDuration: number;
}

const BASIC_ATTACK_MOTION: Readonly<Record<Role, BasicAttackMotionSpec>> = {
    tank: { releaseDistance: 7, releaseScale: 1.08, releaseScaleY: 0.95, returnDuration: 0.14 },
    fighter: { releaseDistance: 10, releaseScale: 1.12, releaseScaleY: 0.93, returnDuration: 0.12 },
    marksman: { releaseDistance: 4, releaseScale: 1.06, releaseScaleY: 0.96, returnDuration: 0.15 },
    mage: { releaseDistance: 3, releaseScale: 1.04, releaseScaleY: 0.97, returnDuration: 0.15 },
    support: { releaseDistance: 2.5, releaseScale: 1.03, releaseScaleY: 0.98, returnDuration: 0.16 },
};

const abilityMotion = (
    leadDistance: number,
    lift: number,
    castScale: number,
    windupDuration: number,
    recoverDuration: number,
): AbilityCastMotionSpec => ({ leadDistance, lift, castScale, windupDuration, recoverDuration });

const ABILITY_CAST_MOTION: Readonly<Record<Role, Readonly<Record<AbilityKey, AbilityCastMotionSpec>>>> = {
    tank: {
        Q: abilityMotion(6, 2, 1.08, 0.08, 0.18),
        E: abilityMotion(4, 3, 1.10, 0.10, 0.22),
        R: abilityMotion(8, 5, 1.18, 0.12, 0.26),
    },
    fighter: {
        Q: abilityMotion(8, 2, 1.10, 0.07, 0.17),
        E: abilityMotion(10, 3, 1.14, 0.08, 0.20),
        R: abilityMotion(12, 5, 1.22, 0.10, 0.24),
    },
    marksman: {
        Q: abilityMotion(1.5, 2, 1.06, 0.10, 0.23),
        E: abilityMotion(2, 3, 1.09, 0.11, 0.24),
        R: abilityMotion(2.5, 4, 1.15, 0.13, 0.28),
    },
    mage: {
        Q: abilityMotion(1.5, 3, 1.07, 0.11, 0.25),
        E: abilityMotion(2, 4, 1.10, 0.12, 0.26),
        R: abilityMotion(2.5, 6, 1.18, 0.15, 0.30),
    },
    support: {
        Q: abilityMotion(1, 2, 1.04, 0.10, 0.22),
        E: abilityMotion(1.5, 3, 1.07, 0.11, 0.24),
        R: abilityMotion(2, 4, 1.12, 0.13, 0.28),
    },
};

export function basicAttackMotion(role: Role): BasicAttackMotionSpec {
    return BASIC_ATTACK_MOTION[role];
}

export function abilityCastMotion(role: Role, ability: AbilityKey): AbilityCastMotionSpec {
    return ABILITY_CAST_MOTION[role][ability];
}

