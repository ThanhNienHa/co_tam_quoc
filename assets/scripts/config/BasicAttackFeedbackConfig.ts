import type { Role } from '../core/GameTypes';

export interface BasicAttackFeedbackSpec {
    impactScale: number;
    impactDuration: number;
    reactionStrength: number;
}

export const BASIC_ATTACK_FEEDBACK: Readonly<Record<Role, BasicAttackFeedbackSpec>> = {
    tank: { impactScale: 1.15, impactDuration: 0.50, reactionStrength: 1.25 },
    fighter: { impactScale: 1.00, impactDuration: 0.42, reactionStrength: 1.10 },
    marksman: { impactScale: 0.72, impactDuration: 0.32, reactionStrength: 0.85 },
    mage: { impactScale: 1.05, impactDuration: 0.45, reactionStrength: 1.05 },
    support: { impactScale: 0.82, impactDuration: 0.38, reactionStrength: 0.80 },
};

export function basicAttackFeedback(role: Role): BasicAttackFeedbackSpec {
    return BASIC_ATTACK_FEEDBACK[role];
}
