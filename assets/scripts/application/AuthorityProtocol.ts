import { BOARD_CELLS, BOARD_COLS, BOARD_ROWS, CONTROL_CELLS, isValidCell } from '../core/BoardConfig';
import type { Team, UnitState } from '../core/GameTypes';
import { MAPS, type MapId } from '../config/MapCatalog';
import { createMatchState, type CapturePointState, type MatchPhase, type MatchState } from '../simulation/MatchState';
import { createNeutralEventState, type HazardAxis, type NeutralEventKind } from '../simulation/NeutralEventSystem';
import { DEFAULT_NEUTRAL_MONSTER_ACTOR, isNeutralMonsterActor, type NeutralMonsterActorKey } from '../config/NeutralMonsterCatalog';
import { createRecruitmentState, type RecruitmentPlayer, type RecruitmentState, type RecruitmentWaitEntry } from '../simulation/RecruitmentSystem';
import type { StructureState } from '../simulation/StructureSystem';
import { createSupplyState } from '../simulation/SupplySystem';

export const AUTHORITY_SCHEMA_VERSION = 1;
export const AUTHORITY_MAX_UNITS = 64;
export const AUTHORITY_MAX_STRUCTURES = 8;

export interface AuthorityCommandEnvelope {
    type: 'command';
    schemaVersion: typeof AUTHORITY_SCHEMA_VERSION;
    commandId: string;
    playerId: string;
    raw: string;
    sentAtMs: number;
}

export interface AuthorityMatchSnapshot {
    phase: MatchPhase;
    phaseTimeRemaining: number;
    timeRemaining: number;
    mapId: MapId;
    baseHp: Record<Team, number>;
    capturePoints: CapturePointState[];
    ended: boolean;
    paused: boolean;
    controlTimeSeconds: Record<Team, number>;
    baseDamageDealt: Record<Team, number>;
    kills: Record<Team, number>;
    supply: {
        blue: { meter: number; voteRemaining: number };
        red: { meter: number; voteRemaining: number };
    };
    soul: { blue: number; red: number };
    neutral: {
        activeKind: NeutralEventKind | null;
        boss: null | { hp: number; maxHp: number; cell: number; attackCooldown: number; damageByTeam: Record<Team, number>; actorKey: NeutralMonsterActorKey };
        rain: null | { remaining: number; pulseRemaining: number };
        hazard: null | { axis: HazardAxis; index: number; cells: number[]; warningRemaining: number; activeRemaining: number };
        portal: null | { cells: [number, number]; remaining: number };
        captureSpeedRemaining: Record<Team, number>;
    };
    giantBeasts: MatchState['giantBeasts'];
    comeback: MatchState['comeback'];
}

export interface AuthorityRecruitmentSnapshot {
    players: RecruitmentPlayer[];
    maxPerTeam: number;
    waitlist: RecruitmentWaitEntry[];
    maxWaitlist: number;
}

export interface AuthoritySnapshot {
    type: 'snapshot';
    schemaVersion: typeof AUTHORITY_SCHEMA_VERSION;
    matchId: string;
    sequence: number;
    serverTimeMs: number;
    match: AuthorityMatchSnapshot;
    recruitment: AuthorityRecruitmentSnapshot;
    units: UnitState[];
    structures: StructureState[];
}

export interface RestoredAuthorityState {
    match: MatchState;
    recruitment: RecruitmentState;
    units: UnitState[];
    structures: StructureState[];
}

export function createAuthoritySnapshot(
    matchId: string,
    sequence: number,
    serverTimeMs: number,
    match: MatchState,
    recruitment: RecruitmentState,
    units: readonly UnitState[],
    structures: readonly StructureState[],
): AuthoritySnapshot {
    return {
        type: 'snapshot',
        schemaVersion: AUTHORITY_SCHEMA_VERSION,
        matchId,
        sequence,
        serverTimeMs,
        match: {
            phase: match.phase,
            phaseTimeRemaining: match.phaseTimeRemaining,
            timeRemaining: match.timeRemaining,
            mapId: match.mapId,
            baseHp: { ...match.baseHp },
            capturePoints: [...match.capturePoints.values()].map((point) => ({ ...point })),
            ended: match.ended,
            paused: match.paused,
            controlTimeSeconds: { ...match.controlTimeSeconds },
            baseDamageDealt: { ...match.baseDamageDealt },
            kills: { ...match.kills },
            supply: {
                blue: { meter: match.supply.blue.meter, voteRemaining: match.supply.blue.voteRemaining },
                red: { meter: match.supply.red.meter, voteRemaining: match.supply.red.voteRemaining },
            },
            soul: { blue: match.soul.blue.meter, red: match.soul.red.meter },
            neutral: {
                activeKind: match.neutral.activeKind,
                boss: match.neutral.boss ? { ...match.neutral.boss, damageByTeam: { ...match.neutral.boss.damageByTeam } } : null,
                rain: match.neutral.rain ? { ...match.neutral.rain } : null,
                hazard: match.neutral.hazard ? { ...match.neutral.hazard, cells: [...match.neutral.hazard.cells] } : null,
                portal: match.neutral.portal ? { cells: [...match.neutral.portal.cells] as [number, number], remaining: match.neutral.portal.remaining } : null,
                captureSpeedRemaining: { ...match.neutral.captureSpeedRemaining },
            },
            giantBeasts: cloneJson(match.giantBeasts),
            comeback: cloneJson(match.comeback),
        },
        recruitment: {
            players: Object.values(recruitment.players).map((player) => ({ ...player })),
            maxPerTeam: recruitment.maxPerTeam,
            waitlist: recruitment.waitlist.map((entry) => ({ ...entry })),
            maxWaitlist: recruitment.maxWaitlist,
        },
        units: units.map(cloneUnit),
        structures: structures.map((structure) => ({ ...structure })),
    };
}

export function normalizeAuthoritySnapshot(payload: unknown): AuthoritySnapshot | null {
    const snapshot = asRecord(payload);
    if (!snapshot || snapshot.type !== 'snapshot' || snapshot.schemaVersion !== AUTHORITY_SCHEMA_VERSION) return null;
    if (!boundedString(snapshot.matchId, 64) || !safeInteger(snapshot.sequence, 0, Number.MAX_SAFE_INTEGER)) return null;
    if (!finiteNumber(snapshot.serverTimeMs, 0, Number.MAX_SAFE_INTEGER)) return null;
    if (!isAuthorityMatch(snapshot.match) || !isAuthorityRecruitment(snapshot.recruitment)) return null;
    if (!Array.isArray(snapshot.units) || snapshot.units.length > AUTHORITY_MAX_UNITS || !snapshot.units.every(isUnitState)) return null;
    if (new Set(snapshot.units.map((unit: UnitState) => unit.id)).size !== snapshot.units.length) return null;
    const livingCells = snapshot.units.filter((unit: UnitState) => unit.hp > 0).map((unit: UnitState) => unit.cell);
    if (new Set(livingCells).size !== livingCells.length) return null;
    if (!Array.isArray(snapshot.structures) || snapshot.structures.length > AUTHORITY_MAX_STRUCTURES || !snapshot.structures.every(isStructureState)) return null;
    if (new Set(snapshot.structures.map((structure: StructureState) => structure.id)).size !== snapshot.structures.length) return null;
    return cloneJson(snapshot) as AuthoritySnapshot;
}

export function restoreAuthoritySnapshot(snapshot: AuthoritySnapshot): RestoredAuthorityState {
    const match = createMatchState();
    const source = snapshot.match;
    match.phase = source.phase;
    match.phaseTimeRemaining = source.phaseTimeRemaining;
    match.timeRemaining = source.timeRemaining;
    match.mapId = source.mapId;
    match.baseHp = { ...source.baseHp };
    match.capturePoints = new Map(source.capturePoints.map((point) => [point.cell, { ...point }]));
    match.ended = source.ended;
    match.paused = source.paused;
    match.controlTimeSeconds = { ...source.controlTimeSeconds };
    match.baseDamageDealt = { ...source.baseDamageDealt };
    match.kills = { ...source.kills };
    match.supply = createSupplyState();
    match.supply.blue.meter = source.supply.blue.meter;
    match.supply.blue.voteRemaining = source.supply.blue.voteRemaining;
    match.supply.red.meter = source.supply.red.meter;
    match.supply.red.voteRemaining = source.supply.red.voteRemaining;
    match.soul.blue.meter = source.soul.blue;
    match.soul.red.meter = source.soul.red;
    match.neutral = createNeutralEventState();
    match.neutral.activeKind = source.neutral.activeKind;
    match.neutral.boss = source.neutral.boss
        ? { ...cloneJson(source.neutral.boss), actorKey: source.neutral.boss.actorKey ?? DEFAULT_NEUTRAL_MONSTER_ACTOR }
        : null;
    match.neutral.rain = source.neutral.rain ? { ...source.neutral.rain } : null;
    match.neutral.hazard = source.neutral.hazard ? { ...source.neutral.hazard, cells: [...source.neutral.hazard.cells] } : null;
    match.neutral.portal = source.neutral.portal
        ? { cells: [...source.neutral.portal.cells] as [number, number], remaining: source.neutral.portal.remaining, cooldownByUnit: new Map() }
        : null;
    match.neutral.captureSpeedRemaining = { ...source.neutral.captureSpeedRemaining };
    match.giantBeasts = cloneJson(source.giantBeasts);
    match.comeback = cloneJson(source.comeback);
    const recruitment = createRecruitmentState(
        snapshot.recruitment.players,
        snapshot.recruitment.maxPerTeam,
        snapshot.recruitment.maxWaitlist,
    );
    recruitment.waitlist = snapshot.recruitment.waitlist.map((entry) => ({ ...entry }));
    return {
        match,
        recruitment,
        units: snapshot.units.map(cloneUnit),
        structures: snapshot.structures.map((structure) => ({ ...structure })),
    };
}

export function createAuthorityCommand(
    commandId: string,
    playerId: string,
    raw: string,
    sentAtMs: number,
): AuthorityCommandEnvelope | null {
    const safeCommandId = boundedString(commandId, 128);
    const safePlayerId = boundedString(playerId, 128);
    const safeRaw = boundedString(raw, 96);
    if (!safeCommandId || !safePlayerId || !safeRaw || !finiteNumber(sentAtMs, 0, Number.MAX_SAFE_INTEGER)) return null;
    return {
        type: 'command',
        schemaVersion: AUTHORITY_SCHEMA_VERSION,
        commandId: safeCommandId,
        playerId: safePlayerId,
        raw: safeRaw,
        sentAtMs,
    };
}

export function normalizeAuthorityCommand(payload: unknown): AuthorityCommandEnvelope | null {
    const command = asRecord(payload);
    if (!command || command.type !== 'command' || command.schemaVersion !== AUTHORITY_SCHEMA_VERSION) return null;
    return createAuthorityCommand(command.commandId, command.playerId, command.raw, command.sentAtMs);
}

function isAuthorityMatch(value: unknown): value is AuthorityMatchSnapshot {
    const match = asRecord(value);
    if (!match || !['lobby', 'recruitment', 'deployment', 'battle', 'overtime', 'result'].includes(String(match.phase))) return false;
    if (!(String(match.mapId) in MAPS) || !finiteNumber(match.phaseTimeRemaining, 0, 10_000) || !finiteNumber(match.timeRemaining, 0, 10_000)) return false;
    if (!teamNumbers(match.baseHp, 0, 100) || !teamNumbers(match.controlTimeSeconds, 0, 100_000) || !teamNumbers(match.baseDamageDealt, 0, 1_000_000) || !teamNumbers(match.kills, 0, 10_000)) return false;
    if (typeof match.ended !== 'boolean' || typeof match.paused !== 'boolean') return false;
    if (!Array.isArray(match.capturePoints) || match.capturePoints.length !== CONTROL_CELLS.length) return false;
    if (!match.capturePoints.every((point: unknown) => {
        const item = asRecord(point);
        return !!item && CONTROL_CELLS.includes(item.cell as typeof CONTROL_CELLS[number])
            && (item.owner === null || item.owner === 'blue' || item.owner === 'red')
            && finiteNumber(item.progress, -3, 3) && finiteNumber(item.lockRemaining, 0, 60);
    })) return false;
    if (new Set(match.capturePoints.map((point: CapturePointState) => point.cell)).size !== CONTROL_CELLS.length) return false;
    const supply = asRecord(match.supply);
    const soul = asRecord(match.soul);
    const neutral = asRecord(match.neutral);
    if (!supply || !supplyTeam(supply.blue) || !supplyTeam(supply.red)) return false;
    if (!soul || !finiteNumber(soul.blue, 0, 100) || !finiteNumber(soul.red, 0, 100)) return false;
    if (!neutral || !isNeutralSnapshot(neutral)) return false;
    if (!isGiantSnapshot(match.giantBeasts) || !isComebackSnapshot(match.comeback)) return false;
    return true;
}

function isAuthorityRecruitment(value: unknown): value is AuthorityRecruitmentSnapshot {
    const state = asRecord(value);
    return !!state
        && Array.isArray(state.players) && state.players.length <= 32 && state.players.every(isRecruitmentEntry)
        && Array.isArray(state.waitlist) && state.waitlist.length <= 64 && state.waitlist.every(isRecruitmentEntry)
        && safeInteger(state.maxPerTeam, 1, 16) && safeInteger(state.maxWaitlist, 1, 64);
}

function isRecruitmentEntry(value: unknown): boolean {
    const entry = asRecord(value);
    return !!entry && !!boundedString(entry.playerId, 128) && !!boundedString(entry.displayName, 48)
        && ['tank', 'fighter', 'marksman', 'mage', 'support'].includes(String(entry.role))
        && (entry.team === undefined || entry.team === 'blue' || entry.team === 'red')
        && (entry.preferredTeam === undefined || entry.preferredTeam === 'blue' || entry.preferredTeam === 'red');
}

function isUnitState(value: unknown): value is UnitState {
    const unit = asRecord(value);
    if (!unit || !boundedString(unit.id, 128) || !boundedString(unit.displayName, 48) || !boundedString(unit.actorKey, 64)) return false;
    if (!['blue', 'red'].includes(String(unit.team)) || !['tank', 'fighter', 'marksman', 'mage', 'support'].includes(String(unit.role))) return false;
    if (!['local', 'viewer', 'bot', 'summon'].includes(String(unit.controller)) || !isValidCell(unit.cell) || !isValidCell(unit.destination)) return false;
    if (!Array.isArray(unit.path) || unit.path.length > BOARD_CELLS || !unit.path.every(isValidCell)) return false;
    const numericKeys = [
        'hp', 'maxHp', 'shield', 'buffDamage', 'buffRemaining', 'energy', 'botAbilityThinkCooldown', 'attackRange', 'attackDamage', 'attackCooldown',
        'targetLockRemaining', 'damageReduction', 'damageReductionRemaining', 'stunRemaining', 'slowRemaining',
        'attackSpeedMultiplier', 'combatBuffRemaining', 'lifeSteal', 'tauntRemaining', 'sanctuaryRemaining',
        'passiveDamageReduction', 'fighterComboStacks', 'fighterComboRemaining', 'auraDamageBuff', 'auraDamageReduction',
        'auraMoveSpeed', 'moveCooldown', 'deaths', 'respawnRemaining', 'spawnProtectionRemaining', 'roleChangesRemaining',
        'contribution', 'level', 'expiresRemaining', 'summonAbilityCooldown', 'supplySpeedRemaining', 'soulSpeedRemaining',
        'underdogHealthBonus', 'disconnectRemaining',
    ];
    if (!numericKeys.every((key) => finiteNumber(unit[key], -1_000_000, 1_000_000))) return false;
    if (!finiteNumber(unit.maxHp, 1, 1_000_000) || !finiteNumber(unit.hp, 0, unit.maxHp)) return false;
    if (!finiteNumber(unit.energy, 0, 100) || !finiteNumber(unit.shield, 0, 1_000_000)) return false;
    if (!safeInteger(unit.level, 1, 5) || !safeInteger(unit.deaths, 0, 10_000)) return false;
    const booleans = ['sanctuarySaveAvailable', 'holdPosition', 'isLocalPlayer', 'deploymentChosen', 'giantRoarUsed', 'isOnline'];
    if (!booleans.every((key) => typeof unit[key] === 'boolean')) return false;
    const cooldowns = asRecord(unit.abilityCooldowns);
    return !!cooldowns && finiteNumber(cooldowns.Q, 0, 10_000) && finiteNumber(cooldowns.E, 0, 10_000);
}

function isStructureState(value: unknown): value is StructureState {
    const structure = asRecord(value);
    return !!structure && !!boundedString(structure.id, 128) && ['flag', 'station'].includes(String(structure.type))
        && ['blue', 'red'].includes(String(structure.team)) && isValidCell(structure.cell)
        && finiteNumber(structure.remaining, 0, 60) && finiteNumber(structure.maxHp, 1, 10_000)
        && finiteNumber(structure.hp, 0, structure.maxHp as number);
}

function supplyTeam(value: unknown): boolean {
    const supply = asRecord(value);
    return !!supply && finiteNumber(supply.meter, 0, 100) && finiteNumber(supply.voteRemaining, 0, 10);
}

function isNeutralSnapshot(neutral: Record<string, any>): boolean {
    const kinds = [null, 'boss', 'healing-rain', 'hazard', 'portal'];
    if (!kinds.includes(neutral.activeKind) || !teamNumbers(neutral.captureSpeedRemaining, 0, 120)) return false;
    if (neutral.boss !== null) {
        const boss = asRecord(neutral.boss);
        if (!boss || !isNeutralMonsterActor(boss.actorKey) || !isValidCell(boss.cell) || !finiteNumber(boss.maxHp, 1, 1_000_000)
            || !finiteNumber(boss.hp, 0, boss.maxHp) || !finiteNumber(boss.attackCooldown, -10, 60)
            || !teamNumbers(boss.damageByTeam, 0, 1_000_000)) return false;
    }
    if (neutral.rain !== null) {
        const rain = asRecord(neutral.rain);
        if (!rain || !finiteNumber(rain.remaining, 0, 120) || !finiteNumber(rain.pulseRemaining, -10, 10)) return false;
    }
    if (neutral.hazard !== null) {
        const hazard = asRecord(neutral.hazard);
        const axis = String(hazard?.axis);
        const axisLength = axis === 'row' ? BOARD_ROWS : BOARD_COLS;
        if (!hazard || !['row', 'column'].includes(axis) || !safeInteger(hazard.index, 0, axisLength - 1)
            || !Array.isArray(hazard.cells) || hazard.cells.length > axisLength || !hazard.cells.every(isValidCell)
            || !finiteNumber(hazard.warningRemaining, 0, 10) || !finiteNumber(hazard.activeRemaining, 0, 30)) return false;
    }
    if (neutral.portal !== null) {
        const portal = asRecord(neutral.portal);
        if (!portal || !Array.isArray(portal.cells) || portal.cells.length !== 2 || !portal.cells.every(isValidCell)
            || portal.cells[0] === portal.cells[1] || !finiteNumber(portal.remaining, 0, 120)) return false;
    }
    return true;
}

function isGiantSnapshot(value: unknown): boolean {
    const giant = asRecord(value);
    const pending = giant && asRecord(giant.pending);
    if (!giant || !pending || !teamNumbers(giant.cooldownRemaining, 0, 120)) return false;
    return (['blue', 'red'] as Team[]).every((team) => {
        if (pending[team] === null) return true;
        const request = asRecord(pending[team]);
        return !!request && request.team === team
            && CONTROL_CELLS.includes(request.laneCell as typeof CONTROL_CELLS[number])
            && finiteNumber(request.warningRemaining, 0, 5);
    });
}

function isComebackSnapshot(value: unknown): boolean {
    const comeback = asRecord(value);
    const lastStand = comeback && asRecord(comeback.lastStand);
    if (!comeback || !lastStand || !teamNumbers(comeback.underdogBonus, 0, 0.12)
        || !teamNumbers(comeback.missingSlots, 0, 16)) return false;
    return (['blue', 'red'] as Team[]).every((team) => {
        const state = asRecord(lastStand[team]);
        return !!state && typeof state.triggered === 'boolean' && finiteNumber(state.remaining, 0, 15);
    });
}

function teamNumbers(value: unknown, min: number, max: number): boolean {
    const record = asRecord(value);
    return !!record && finiteNumber(record.blue, min, max) && finiteNumber(record.red, min, max);
}

function cloneUnit(unit: UnitState): UnitState {
    const clone = { ...unit, path: [...unit.path], abilityCooldowns: { ...unit.abilityCooldowns } };
    if (!Number.isFinite(clone.respawnRemaining)) clone.respawnRemaining = 1_000_000;
    return clone;
}

function cloneJson<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
}

function asRecord(value: unknown): Record<string, any> | null {
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, any> : null;
}

function boundedString(value: unknown, maxLength: number): string | null {
    if (typeof value !== 'string') return null;
    const normalized = value.trim();
    return normalized.length > 0 && normalized.length <= maxLength ? normalized : null;
}

function finiteNumber(value: unknown, min: number, max: number): boolean {
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function safeInteger(value: unknown, min: number, max: number): boolean {
    return Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
}
