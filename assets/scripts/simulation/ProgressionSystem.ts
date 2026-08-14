import { configureUnitRole } from '../config/RosterConfig';
import type { UnitState } from '../core/GameTypes';

export interface ProgressionResult {
    previousLevel: number;
    level: number;
    levelsGained: number;
}

export function addContribution(unit: UnitState, amount: number): ProgressionResult {
    const previousLevel = unit.level;
    unit.contribution = Math.max(0, unit.contribution + Math.max(0, amount));
    unit.level = Math.min(5, 1 + Math.floor(unit.contribution / 100));
    if (unit.level !== previousLevel) configureUnitRole(unit, unit.role);
    return { previousLevel, level: unit.level, levelsGained: unit.level - previousLevel };
}
