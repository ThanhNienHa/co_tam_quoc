import type { ReinforcementType, Role, Team } from '../core/GameTypes';
import { CONTROL_CELLS } from '../core/BoardConfig';

export interface ReinforcementSpec {
    type: ReinforcementType;
    displayName: string;
    displayNameByTeam?: Record<Team, string>;
    actorByTeam: Record<Team, string>;
    role: Role;
    hpMultiplier: number;
    damageMultiplier: number;
    durationSeconds: number;
    /** Gift summons materialize at the selected tactical point, not at base. */
    deployAtTarget: boolean;
    /** Recovered Spine intent played before combat movement takes over. */
    spawnAnimation: string;
}

export const REINFORCEMENTS: Readonly<Record<ReinforcementType, ReinforcementSpec>> = {
    'stone-guardian': {
        type: 'stone-guardian', displayName: 'Hộ Vệ Đá',
        actorByTeam: { blue: 'ao-shun', red: 'ao-shun' }, role: 'tank',
        hpMultiplier: 1.2, damageMultiplier: 0.4, durationSeconds: 18,
        deployAtTarget: true, spawnAnimation: 'Spawn',
    },
    'war-wolf': {
        type: 'war-wolf', displayName: 'Chiến Lang',
        actorByTeam: { blue: 'ghostfire-qilin', red: 'ghostfire-qilin' }, role: 'fighter',
        hpMultiplier: 0.8, damageMultiplier: 0.7, durationSeconds: 15,
        deployAtTarget: true, spawnAnimation: 'Spawn',
    },
    'healing-spirit': {
        type: 'healing-spirit', displayName: 'Linh Thú Hồi Phục',
        actorByTeam: { blue: 'ao-qin', red: 'ao-qin' }, role: 'support',
        hpMultiplier: 0.55, damageMultiplier: 0.1, durationSeconds: 18,
        deployAtTarget: true, spawnAnimation: 'Spawn',
    },
    'giant-beast': {
        type: 'giant-beast', displayName: 'Rồng Chiến Trường',
        displayNameByTeam: { blue: 'Niên Thú Xanh', red: 'Long Vương Đỏ' },
        // The first recovered boss is AoGuang; reserve it for the red call.
        // The second recovered boss is NianShou; reserve it for the blue call.
        actorByTeam: { blue: 'giant-beast', red: 'neutral-boss' }, role: 'tank',
        hpMultiplier: 2.35, damageMultiplier: 1.72, durationSeconds: 30,
        deployAtTarget: true, spawnAnimation: 'Spawn',
    },
};

export function reinforcementForLaneCell(cell: number): ReinforcementType {
    if (cell === CONTROL_CELLS[0]) return 'war-wolf';
    if (cell === CONTROL_CELLS[2]) return 'healing-spirit';
    return 'stone-guardian';
}
