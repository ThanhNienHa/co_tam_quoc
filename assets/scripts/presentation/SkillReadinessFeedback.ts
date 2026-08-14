import type { AbilityKey } from '../core/GameTypes';

const READINESS_BITS: ReadonlyArray<readonly [AbilityKey, number]> = [
    ['Q', 1],
    ['E', 2],
    ['R', 4],
];

export function newlyReadyAbilities(beforeMask: number, afterMask: number): readonly AbilityKey[] {
    const before = Math.max(0, Math.floor(beforeMask)) & 7;
    const after = Math.max(0, Math.floor(afterMask)) & 7;
    return READINESS_BITS
        .filter(([, bit]) => (after & bit) !== 0 && (before & bit) === 0)
        .map(([ability]) => ability);
}

export function shouldPlayUltimateReadyAura(abilities: readonly AbilityKey[], isSummon: boolean): boolean {
    return !isSummon && abilities.includes('R');
}
