import type { AbilityKey } from '../core/GameTypes';

export interface SkillTelegraphSpec {
    minDuration: number;
    maxDuration: number;
    maxCells: number;
}

export const SKILL_TELEGRAPH: Readonly<Record<AbilityKey, SkillTelegraphSpec>> = {
    Q: { minDuration: 0.18, maxDuration: 0.48, maxCells: 4 },
    E: { minDuration: 0.20, maxDuration: 0.52, maxCells: 6 },
    R: { minDuration: 0.28, maxDuration: 0.65, maxCells: 9 },
};

export function skillTelegraphDuration(ability: AbilityKey, impactDelay: number): number {
    const spec = SKILL_TELEGRAPH[ability];
    return Math.max(spec.minDuration, Math.min(spec.maxDuration, Math.max(0, impactDelay)));
}

export function skillTelegraphCells(ability: AbilityKey, targetCell: number, affectedCells: readonly number[]): number[] {
    const cells = [targetCell, ...affectedCells]
        .filter((cell, index, all) => Number.isInteger(cell) && all.indexOf(cell) === index);
    return cells.slice(0, SKILL_TELEGRAPH[ability].maxCells);
}
