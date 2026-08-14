import { neighborsOf } from '../core/BoardConfig';
import { findGridPath } from '../core/GridPathfinder';
import type { UnitState } from '../core/GameTypes';

export interface CellOverlapCorrection {
    unit: UnitState;
    from: number;
    to: number;
}

export function occupiedCells(units: readonly UnitState[], except: UnitState): Set<number> {
    return new Set(units.filter((unit) => unit !== except && unit.hp > 0).map((unit) => unit.cell));
}

export function planUnitPath(
    unit: UnitState,
    destination: number,
    units: readonly UnitState[],
    terrainBlocked: readonly number[] = [],
): number[] {
    const blocked = occupiedCells(units, unit);
    terrainBlocked.forEach((cell) => blocked.add(cell));
    return findGridPath(unit.cell, destination, blocked);
}

export function refreshBlockedPath(
    unit: UnitState,
    units: readonly UnitState[],
    terrainBlocked: readonly number[] = [],
): number[] {
    if (unit.path.length === 0) return [];
    const blocked = occupiedCells(units, unit);
    terrainBlocked.forEach((cell) => blocked.add(cell));
    return blocked.has(unit.path[0])
        ? planUnitPath(unit, unit.destination, units, terrainBlocked)
        : unit.path;
}

export function findNearestFreeCell(
    preferred: number,
    units: readonly UnitState[],
    except?: UnitState,
    terrainBlocked: readonly number[] = [],
    allowed: (cell: number) => boolean = () => true,
): number | null {
    const blocked = new Set(terrainBlocked);
    units.forEach((unit) => {
        if (unit !== except && unit.hp > 0) blocked.add(unit.cell);
    });
    const queue = [preferred];
    const visited = new Set<number>(queue);
    while (queue.length > 0) {
        const cell = queue.shift()!;
        if (!blocked.has(cell) && allowed(cell)) return cell;
        neighborsOf(cell).sort((a, b) => a - b).forEach((next) => {
            if (visited.has(next)) return;
            visited.add(next);
            queue.push(next);
        });
    }
    return null;
}

/**
 * Defensive repair for state imported from a live room or a legacy command.
 *
 * Normal movement already reserves occupied cells, but direct effects (push,
 * dash, reconnect snapshots) can still hand presentation a stale duplicate.
 * Keep the first living unit in deterministic roster order and relocate later
 * duplicates to the nearest valid free cell. Dead units remain non-blocking so
 * respawn rules are unchanged.
 */
export function resolveLivingCellOverlaps(
    units: readonly UnitState[],
    terrainBlocked: readonly number[] = [],
): CellOverlapCorrection[] {
    const claimed = new Set<number>();
    const corrections: CellOverlapCorrection[] = [];
    for (const unit of units) {
        if (unit.hp <= 0 || !claimed.has(unit.cell)) {
            if (unit.hp > 0) claimed.add(unit.cell);
            continue;
        }
        const from = unit.cell;
        const to = findNearestFreeCell(
            from,
            units,
            unit,
            terrainBlocked,
            (cell) => !claimed.has(cell),
        );
        if (to === null || to === from) continue;
        unit.cell = to;
        unit.destination = to;
        unit.path = [];
        claimed.add(to);
        corrections.push({ unit, from, to });
    }
    return corrections;
}
