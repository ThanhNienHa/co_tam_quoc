export type StructureType = 'flag' | 'station';

export interface StructureSpec {
    id: StructureType;
    displayName: string;
    durationSeconds: number;
    maxHp: number;
    teamCooldownSeconds: number;
    radiusCells: number;
    maxTargets?: number;
    damageBuff?: number;
    damageReduction?: number;
    moveSpeedMultiplier?: number;
    healFractionPerSecond?: number;
}

export const STRUCTURES: Readonly<Record<StructureType, StructureSpec>> = {
    flag: {
        id: 'flag',
        displayName: 'Cờ Chiến Đấu',
        durationSeconds: 8,
        maxHp: 45,
        teamCooldownSeconds: 25,
        radiusCells: 1,
        damageBuff: 0.06,
        damageReduction: 0.06,
        moveSpeedMultiplier: 1.08,
    },
    station: {
        id: 'station',
        displayName: 'Trạm Hồi Phục',
        durationSeconds: 12,
        maxHp: 35,
        teamCooldownSeconds: 25,
        radiusCells: 1,
        maxTargets: 3,
        healFractionPerSecond: 0.015,
    },
};
