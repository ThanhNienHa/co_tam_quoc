import type { AbilityKey, Role } from '../core/GameTypes';

/** Procedural target cue used immediately before/with a recovered Spine hit. */
export type SkillReceiveFeedbackCue = 'shockwave' | 'rune' | 'bloom' | 'ultimate';

const ROLE_RECEIVE_CUES: Readonly<Record<Role, Readonly<Record<AbilityKey, SkillReceiveFeedbackCue>>>> = {
    tank: { Q: 'shockwave', E: 'rune', R: 'ultimate' },
    fighter: { Q: 'rune', E: 'shockwave', R: 'ultimate' },
    marksman: { Q: 'shockwave', E: 'bloom', R: 'ultimate' },
    mage: { Q: 'bloom', E: 'rune', R: 'ultimate' },
    support: { Q: 'bloom', E: 'rune', R: 'ultimate' },
};

export function skillReceiveFeedback(role: Role, ability: AbilityKey): SkillReceiveFeedbackCue {
    return ROLE_RECEIVE_CUES[role][ability];
}
