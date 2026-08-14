import { ROLE_HUD, UNIT_HUD_MAX_NAME_LENGTH, UNIT_HUD_MAX_STATUSES } from '../config/UnitHudConfig';
import { skillEnergyCost } from '../config/SkillEnergyConfig';
import type { UnitState } from '../core/GameTypes';

export interface UnitHudModel {
    shortName: string;
    roleSymbol: string;
    roleColor: readonly [number, number, number];
    energyRatio: number;
    showEnergy: boolean;
    deathsText: string;
    statusCodes: string[];
    skillReady: readonly [boolean, boolean, boolean];
    skillProgress: readonly [number, number, number];
}

export function buildUnitHudModel(unit: UnitState): UnitHudModel {
    const role = ROLE_HUD[unit.role];
    const skillProgress = (['Q', 'E', 'R'] as const).map((ability) => Math.max(
        0,
        Math.min(1, unit.energy / skillEnergyCost(unit.actorKey, unit.role, ability)),
    )) as [number, number, number];
    return {
        shortName: shortenName(unit.displayName),
        roleSymbol: unit.reinforcementType === 'giant-beast'
            ? 'B'
            : unit.controller === 'summon' ? 'AI' : role.symbol,
        roleColor: unit.controller === 'summon' ? [235, 181, 62] : role.color,
        energyRatio: Math.max(0, Math.min(1, unit.energy / 100)),
        showEnergy: unit.controller !== 'summon',
        deathsText: `D${Math.max(0, Math.floor(unit.deaths))}`,
        statusCodes: activeStatusCodes(unit).slice(0, UNIT_HUD_MAX_STATUSES),
        skillReady: [
            unit.energy >= skillEnergyCost(unit.actorKey, unit.role, 'Q'),
            unit.energy >= skillEnergyCost(unit.actorKey, unit.role, 'E'),
            unit.energy >= skillEnergyCost(unit.actorKey, unit.role, 'R'),
        ],
        skillProgress,
    };
}

export function activeStatusCodes(unit: UnitState): string[] {
    const statuses: string[] = [];
    if (!unit.isOnline) statuses.push('OFF');
    if (unit.spawnProtectionRemaining > 0) statuses.push('PRO');
    if (unit.stunRemaining > 0) statuses.push('STN');
    if (unit.tauntRemaining > 0) statuses.push('TNT');
    if (unit.sanctuaryRemaining > 0) statuses.push('SAN');
    if (unit.shield > 0) statuses.push('SHD');
    if (unit.damageReductionRemaining > 0) statuses.push('DEF');
    if (unit.combatBuffRemaining > 0 || unit.buffRemaining > 0) statuses.push('ATK');
    if (unit.slowRemaining > 0) statuses.push('SLW');
    if (unit.supplySpeedRemaining > 0 || unit.soulSpeedRemaining > 0) statuses.push('SPD');
    if (unit.underdogHealthBonus > 0) statuses.push('WND');
    return statuses;
}

function shortenName(name: string): string {
    const characters = Array.from(name.trim());
    return characters.length <= UNIT_HUD_MAX_NAME_LENGTH
        ? characters.join('')
        : `${characters.slice(0, UNIT_HUD_MAX_NAME_LENGTH - 1).join('')}…`;
}
