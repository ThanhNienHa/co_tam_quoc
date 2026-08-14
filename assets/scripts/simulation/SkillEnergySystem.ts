import { PASSIVE_SKILL_ENERGY_PER_SECOND } from '../config/SkillEnergyConfig';
import type { UnitState } from '../core/GameTypes';

export function recoverSkillEnergy(unit: UnitState, dt: number, multiplier = 1): number {
    if (unit.hp <= 0 || unit.controller === 'summon') return 0;
    const gain = PASSIVE_SKILL_ENERGY_PER_SECOND
        * Math.max(0, Number.isFinite(dt) ? dt : 0)
        * Math.max(0, Number.isFinite(multiplier) ? multiplier : 0);
    const before = unit.energy;
    unit.energy = Math.min(100, Math.max(0, unit.energy + gain));
    return unit.energy - before;
}
