import type { Role } from '../core/GameTypes';
import type { EffectKey } from './EffectCatalog';

export interface UltimateCastFeedbackSpec {
    effect: EffectKey;
    duration: number;
    scale: number;
}

export const ULTIMATE_CAST_FEEDBACK: Readonly<Record<Role, UltimateCastFeedbackSpec>> = {
    tank: { effect: 'shield', duration: 0.58, scale: 0.82 },
    fighter: { effect: 'attack-buff', duration: 0.55, scale: 1.00 },
    marksman: { effect: 'attack-buff', duration: 0.48, scale: 0.84 },
    mage: { effect: 'immunity', duration: 0.56, scale: 0.92 },
    support: { effect: 'immunity', duration: 0.64, scale: 0.96 },
};

export function ultimateCastFeedback(role: Role): UltimateCastFeedbackSpec {
    return ULTIMATE_CAST_FEEDBACK[role];
}
