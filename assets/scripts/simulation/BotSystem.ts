import { BLUE_BASE_CELL, gridDistance, RED_BASE_CELL } from '../core/BoardConfig';
import type { UnitState } from '../core/GameTypes';
import { findNearestEnemy } from './BattleSystems';
import { CONTROL_CELLS, type MatchState } from './MatchState';

export interface BotOrder {
    unit: UnitState;
    destination: number;
}

export function planBotOrders(units: readonly UnitState[], match: MatchState): BotOrder[] {
    const orders: BotOrder[] = [];
    for (const unit of units) {
        const botControlled = unit.controller === 'bot'
            || unit.controller === 'summon'
            || (unit.controller === 'viewer' && !unit.isOnline);
        if (!botControlled || unit.hp <= 0 || unit.path.length > 0 || unit.holdPosition) continue;
        if (unit.reinforcementType === 'healing-spirit') {
            const escort = units.filter((ally) => (
                ally.team === unit.team && ally.hp > 0 && ally.controller !== 'summon'
            )).sort((a, b) => (
                (a.role === 'tank' ? 0 : 1) - (b.role === 'tank' ? 0 : 1)
                || a.hp / a.maxHp - b.hp / b.maxHp
            ))[0];
            if (escort) {
                orders.push({ unit, destination: escort.cell });
                continue;
            }
        }
        const enemy = unit.reinforcementType === 'war-wolf'
            ? units.filter((candidate) => (
                candidate.team !== unit.team
                && candidate.hp > 0
                && gridDistance(unit.cell, candidate.cell) <= unit.attackRange + 5
            )).sort((a, b) => (
                wolfPriority(a.role) - wolfPriority(b.role)
                || gridDistance(unit.cell, a.cell) - gridDistance(unit.cell, b.cell)
            ))[0]
            : findNearestEnemy(units, unit, unit.attackRange + 3);
        if (enemy) {
            orders.push({ unit, destination: enemy.cell });
            continue;
        }
        if (unit.reinforcementType === 'giant-beast') {
            if (unit.cell !== unit.destination) orders.push({ unit, destination: unit.destination });
            continue;
        }
        const objective = [...CONTROL_CELLS]
            .filter((cell) => match.capturePoints.get(cell)?.owner !== unit.team)
            .sort((a, b) => gridDistance(unit.cell, a) - gridDistance(unit.cell, b))[0]
            ?? (unit.team === 'blue' ? RED_BASE_CELL : BLUE_BASE_CELL);
        orders.push({ unit, destination: objective });
    }
    return orders;
}

function wolfPriority(role: UnitState['role']): number {
    return { mage: 0, marksman: 1, support: 2, fighter: 3, tank: 4 }[role];
}
