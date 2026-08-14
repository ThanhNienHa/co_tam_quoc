import type { AbilityKey } from '../core/GameTypes';

export interface AbilityCinematicSpec {
    focusIntensity: number;
    impactIntensity: number;
}

export const ABILITY_CINEMATICS: Readonly<Record<AbilityKey, AbilityCinematicSpec>> = {
    Q: { focusIntensity: 0.54, impactIntensity: 0.62 },
    E: { focusIntensity: 0.74, impactIntensity: 0.86 },
    R: { focusIntensity: 1.15, impactIntensity: 1.30 },
};

export function abilityCinematic(ability: AbilityKey): AbilityCinematicSpec {
    return ABILITY_CINEMATICS[ability];
}
