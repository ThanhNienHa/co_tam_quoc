import { BOARD_COLS, cellOf, colOf } from '../core/BoardConfig';
import type { Role, Team, UnitState } from '../core/GameTypes';

export function isDeploymentCell(team: Team, cell: number): boolean {
    const col = colOf(cell);
    return team === 'blue' ? col <= 1 : col >= BOARD_COLS - 2;
}

export interface DeploymentOrder {
    unit: UnitState;
    cell: number;
}

const ROLE_ROW_PRIORITY: Readonly<Record<Role, readonly number[]>> = {
    tank: [5, 4, 6, 3, 7, 2, 8, 1, 9, 0],
    fighter: [4, 6, 5, 3, 7, 2, 8, 1, 9, 0],
    support: [0, 9, 1, 8, 2, 7, 3, 6, 4, 5],
    marksman: [9, 0, 8, 1, 7, 2, 6, 3, 5, 4],
    mage: [0, 9, 2, 7, 1, 8, 3, 6, 4, 5],
};

function deploymentPriority(team: Team, role: Role): number[] {
    const innerCol = team === 'blue' ? 1 : BOARD_COLS - 2;
    const outerCol = team === 'blue' ? 0 : BOARD_COLS - 1;
    const preferOuter = role === 'support' || role === 'marksman' || role === 'mage';
    const columns = preferOuter ? [outerCol, innerCol] : [innerCol, outerCol];
    return ROLE_ROW_PRIORITY[role].flatMap((row) => columns.map((col) => cellOf(row, col)));
}

const ROLE_CELL_PRIORITY: Readonly<Record<Team, Readonly<Record<Role, readonly number[]>>>> = {
    blue: {
        tank: deploymentPriority('blue', 'tank'),
        fighter: deploymentPriority('blue', 'fighter'),
        support: deploymentPriority('blue', 'support'),
        marksman: deploymentPriority('blue', 'marksman'),
        mage: deploymentPriority('blue', 'mage'),
    },
    red: {
        tank: deploymentPriority('red', 'tank'),
        fighter: deploymentPriority('red', 'fighter'),
        support: deploymentPriority('red', 'support'),
        marksman: deploymentPriority('red', 'marksman'),
        mage: deploymentPriority('red', 'mage'),
    },
};

export function planAutomaticDeployment(units: readonly UnitState[]): DeploymentOrder[] {
    const occupied = new Set(units.filter((unit) => unit.deploymentChosen).map((unit) => unit.cell));
    const orders: DeploymentOrder[] = [];
    units.filter((unit) => !unit.deploymentChosen).forEach((unit) => {
        const cell = ROLE_CELL_PRIORITY[unit.team][unit.role].find((candidate) => !occupied.has(candidate));
        if (cell === undefined) return;
        occupied.add(cell);
        orders.push({ unit, cell });
    });
    return orders;
}
