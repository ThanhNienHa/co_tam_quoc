import { BOARD_ROWS, cellOf } from '../core/BoardConfig';
import type { Role, Team, UnitController, UnitState } from '../core/GameTypes';

export interface UnitSpawnSpec {
    id: string;
    displayName: string;
    actorKey: string;
    team: Team;
    role: Role;
    cell: number;
    isLocalPlayer?: boolean;
    controller?: UnitController;
}

export const DEFAULT_ROSTER: readonly UnitSpawnSpec[] = [
    { id: 'player', displayName: 'Lưu Bị', actorKey: 'liu-bei', team: 'blue', role: 'marksman', cell: cellOf(5, 1), isLocalPlayer: true },
    { id: 'blue-fighter', displayName: 'Quan Vũ', actorKey: 'guan-yu', team: 'blue', role: 'fighter', cell: cellOf(2, 1) },
    { id: 'blue-tank', displayName: 'Trương Phi', actorKey: 'zhang-fei', team: 'blue', role: 'tank', cell: cellOf(7, 1) },
    { id: 'blue-spear', displayName: 'Triệu Vân', actorKey: 'zhao-yun', team: 'blue', role: 'fighter', cell: cellOf(1, 1) },
    { id: 'blue-mage', displayName: 'Gia Cát', actorKey: 'zhuge-liang', team: 'blue', role: 'mage', cell: cellOf(9, 1) },
    { id: 'blue-support', displayName: 'Hoa Đà', actorKey: 'hua-tuo', team: 'blue', role: 'support', cell: cellOf(0, 1) },
    { id: 'red-fighter', displayName: 'Lữ Bố', actorKey: 'lu-bu', team: 'red', role: 'fighter', cell: cellOf(5, 8) },
    { id: 'red-marksman', displayName: 'Tôn Hương', actorKey: 'sun-shang-xiang', team: 'red', role: 'marksman', cell: cellOf(2, 8) },
    { id: 'red-mage', displayName: 'Tào Tháo', actorKey: 'cao-cao', team: 'red', role: 'mage', cell: cellOf(7, 8) },
    { id: 'red-support', displayName: 'Điêu Thuyền', actorKey: 'diao-chan', team: 'red', role: 'support', cell: cellOf(1, 8) },
    { id: 'red-tank', displayName: 'Tôn Sách', actorKey: 'sun-ce', team: 'red', role: 'tank', cell: cellOf(9, 8) },
    { id: 'red-fire', displayName: 'Chu Du', actorKey: 'zhou-yu', team: 'red', role: 'mage', cell: cellOf(0, 8) },
];

const TEAM_ACTORS: Readonly<Record<Team, readonly string[]>> = {
    blue: ['liu-bei', 'guan-yu', 'zhang-fei', 'zhao-yun', 'zhuge-liang', 'hua-tuo'],
    red: ['lu-bu', 'sun-shang-xiang', 'cao-cao', 'diao-chan', 'sun-ce', 'zhou-yu'],
};

/**
 * Role-aware actor selection for viewers joining after the default roster.
 *
 * The old slot-only selector could assign the first blue actor (Liu Bei) to
 * `xanh tank`, even though Liu Bei is the blue marksman. Keep the actor
 * identity and the gameplay role in the same data-driven mapping so a role
 * command always produces the visual kit the player asked for.
 */
const TEAM_ROLE_ACTORS: Readonly<Record<Team, Readonly<Record<Role, readonly string[]>>>> = {
    blue: {
        tank: ['zhang-fei'],
        fighter: ['guan-yu', 'zhao-yun'],
        marksman: ['liu-bei'],
        mage: ['zhuge-liang'],
        support: ['hua-tuo'],
    },
    red: {
        tank: ['sun-ce'],
        fighter: ['lu-bu'],
        marksman: ['sun-shang-xiang'],
        mage: ['cao-cao', 'zhou-yu'],
        support: ['diao-chan'],
    },
};

export const TEAM_STARTING_CELLS: Readonly<Record<Team, readonly number[]>> = {
    blue: Array.from({ length: BOARD_ROWS }, (_, row) => [cellOf(row, 1), cellOf(row, 0)]).flat(),
    red: Array.from({ length: BOARD_ROWS }, (_, row) => [cellOf(row, 8), cellOf(row, 9)]).flat(),
};

export function actorKeyForTeamSlot(team: Team, slot: number): string {
    const actors = TEAM_ACTORS[team];
    return actors[Math.max(0, slot) % actors.length];
}

export function actorKeyForTeamRole(team: Team, role: Role, slot = 0): string {
    const actors = TEAM_ROLE_ACTORS[team][role];
    return actors[Math.max(0, slot) % actors.length];
}

export const ROLE_STATS: Readonly<Record<Role, Pick<UnitState, 'maxHp' | 'attackRange' | 'attackDamage'>>> = {
    tank: { maxHp: 150, attackRange: 1, attackDamage: 8 },
    fighter: { maxHp: 120, attackRange: 1, attackDamage: 14 },
    marksman: { maxHp: 100, attackRange: 3, attackDamage: 16 },
    mage: { maxHp: 90, attackRange: 3, attackDamage: 15 },
    support: { maxHp: 110, attackRange: 3, attackDamage: 7 },
};

export function createUnitState(spec: UnitSpawnSpec): UnitState {
    const stats = ROLE_STATS[spec.role];
    const maxHp = spec.isLocalPlayer ? 125 : stats.maxHp;
    const controller = spec.controller ?? (spec.isLocalPlayer ? 'local' : 'bot');
    return {
        ...spec,
        isLocalPlayer: spec.isLocalPlayer ?? false,
        destination: spec.cell,
        path: [],
        hp: maxHp,
        maxHp,
        shield: 0,
        buffDamage: 0,
        buffRemaining: 0,
        energy: controller === 'summon' ? 0 : 35,
        abilityCooldowns: { Q: 0, E: 0 },
        botAbilityThinkCooldown: initialBotAbilityDelay(spec.id),
        attackRange: stats.attackRange,
        attackDamage: spec.isLocalPlayer ? 18 : stats.attackDamage,
        attackCooldown: Math.random() * 0.5,
        targetLockRemaining: 0,
        damageReduction: 0,
        damageReductionRemaining: 0,
        stunRemaining: 0,
        slowRemaining: 0,
        attackSpeedMultiplier: 1,
        combatBuffRemaining: 0,
        lifeSteal: 0,
        tauntRemaining: 0,
        sanctuaryRemaining: 0,
        sanctuarySaveAvailable: false,
        passiveDamageReduction: 0,
        fighterComboStacks: 0,
        fighterComboRemaining: 0,
        auraDamageBuff: 0,
        auraDamageReduction: 0,
        auraMoveSpeed: 1,
        moveCooldown: 0,
        deaths: 0,
        respawnRemaining: 0,
        spawnProtectionRemaining: 0,
        roleChangesRemaining: 1,
        contribution: 0,
        level: 1,
        holdPosition: false,
        controller,
        deploymentChosen: false,
        expiresRemaining: 0,
        summonAbilityCooldown: 0,
        supplySpeedRemaining: 0,
        soulSpeedRemaining: 0,
        giantRoarUsed: false,
        underdogHealthBonus: 0,
        isOnline: true,
        disconnectRemaining: 0,
    };
}

function initialBotAbilityDelay(id: string): number {
    let hash = 0;
    for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
    return 0.25 + (hash % 7) * 0.08;
}

export function configureUnitRole(unit: UnitState, role: Role): void {
    const wasDead = unit.hp <= 0;
    const previousRatio = unit.maxHp > 0 ? unit.hp / unit.maxHp : 1;
    const stats = ROLE_STATS[role];
    const levelMultiplier = 1.04 ** Math.max(0, unit.level - 1);
    const roleChanged = unit.role !== role;
    unit.role = role;
    if (roleChanged) unit.actorKey = actorKeyForTeamRole(unit.team, role);
    unit.maxHp = stats.maxHp * levelMultiplier * (1 + unit.underdogHealthBonus);
    unit.hp = wasDead ? 0 : Math.max(1, Math.min(unit.maxHp, unit.maxHp * previousRatio));
    unit.attackRange = stats.attackRange;
    unit.attackDamage = stats.attackDamage * levelMultiplier;
}
