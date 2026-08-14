import type { UnitState } from '../core/GameTypes';

export const GIANT_CALL_FEEDBACK_LIMITS = {
    allies: 2,
    enemies: 1,
} as const;

export interface GiantCallFeedbackTargets {
    allies: UnitState[];
    enemies: UnitState[];
}

/**
 * The gameplay buff/disruption still applies to every authoritative target.
 * This policy only selects a readable, bounded subset for attached Spine VFX
 * when both teams summon at once on the phone board.
 */
export function selectGiantCallFeedbackTargets(
    affected: readonly UnitState[],
    disrupted: readonly UnitState[],
): GiantCallFeedbackTargets {
    const byPlayerThenHealth = (left: UnitState, right: UnitState): number => (
        Number(right.isLocalPlayer) - Number(left.isLocalPlayer)
        || left.hp / Math.max(1, left.maxHp) - right.hp / Math.max(1, right.maxHp)
        || left.id.localeCompare(right.id)
    );
    return {
        allies: [...affected].sort(byPlayerThenHealth).slice(0, GIANT_CALL_FEEDBACK_LIMITS.allies),
        enemies: [...disrupted].sort(byPlayerThenHealth).slice(0, GIANT_CALL_FEEDBACK_LIMITS.enemies),
    };
}
