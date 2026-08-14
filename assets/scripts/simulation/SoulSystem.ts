import {
    SOUL_ACTIVATION_THRESHOLD,
    SOUL_CONTRIBUTION_COOLDOWN_MS,
    SOUL_SHIELD_RATIO,
    SOUL_SPEED_DURATION_SECONDS,
    SOUL_TRACKED_PLAYER_LIMIT,
} from '../config/SoulConfig';
import type { Team, UnitState } from '../core/GameTypes';

export interface TeamSoulState {
    meter: number;
}

export interface SoulState {
    blue: TeamSoulState;
    red: TeamSoulState;
    lastContributionAtMs: Map<string, number>;
    teamByPlayer: Map<string, Team>;
}

export interface SoulActivation {
    team: Team;
    affected: UnitState[];
}

export type SoulContributionResult =
    | { accepted: true; team: Team; meter: number; activation: SoulActivation | null }
    | { accepted: false; reason: 'has-character' | 'cooldown'; retryAfterSeconds: number };

export function createSoulState(): SoulState {
    return {
        blue: { meter: 0 },
        red: { meter: 0 },
        lastContributionAtMs: new Map<string, number>(),
        teamByPlayer: new Map<string, Team>(),
    };
}

export function selectSoulTeam(
    state: SoulState,
    units: readonly UnitState[],
    playerId: string,
    explicitTeam?: Team,
): Team {
    if (explicitTeam) return explicitTeam;
    const remembered = state.teamByPlayer.get(playerId);
    if (remembered) return remembered;

    const heroCount = (team: Team) => units.filter((unit) => unit.team === team && unit.controller !== 'summon').length;
    const blueHeroes = heroCount('blue');
    const redHeroes = heroCount('red');
    if (blueHeroes !== redHeroes) return blueHeroes < redHeroes ? 'blue' : 'red';
    if (state.blue.meter !== state.red.meter) return state.blue.meter < state.red.meter ? 'blue' : 'red';
    return stablePlayerParity(playerId) === 0 ? 'blue' : 'red';
}

export function contributeSoul(
    state: SoulState,
    units: readonly UnitState[],
    playerId: string,
    team: Team,
    nowMs: number,
): SoulContributionResult {
    if (units.some((unit) => unit.id === playerId)) {
        return { accepted: false, reason: 'has-character', retryAfterSeconds: 0 };
    }

    const safeNowMs = Math.max(0, Number.isFinite(nowMs) ? nowMs : 0);
    const lastAt = state.lastContributionAtMs.get(playerId);
    if (lastAt !== undefined && safeNowMs - lastAt < SOUL_CONTRIBUTION_COOLDOWN_MS) {
        return {
            accepted: false,
            reason: 'cooldown',
            retryAfterSeconds: Math.ceil((SOUL_CONTRIBUTION_COOLDOWN_MS - (safeNowMs - lastAt)) / 1000),
        };
    }

    rememberBounded(state.lastContributionAtMs, playerId, safeNowMs);
    rememberBounded(state.teamByPlayer, playerId, team);
    state[team].meter = Math.min(SOUL_ACTIVATION_THRESHOLD, state[team].meter + 1);
    if (state[team].meter < SOUL_ACTIVATION_THRESHOLD) {
        return { accepted: true, team, meter: state[team].meter, activation: null };
    }

    const affected = units.filter((unit) => unit.team === team && unit.hp > 0 && unit.controller !== 'summon');
    affected.forEach((unit) => {
        unit.shield = Math.max(unit.shield, unit.maxHp * SOUL_SHIELD_RATIO);
        unit.soulSpeedRemaining = Math.max(unit.soulSpeedRemaining, SOUL_SPEED_DURATION_SECONDS);
    });
    state[team].meter = 0;
    return { accepted: true, team, meter: 0, activation: { team, affected } };
}

function rememberBounded<T>(map: Map<string, T>, playerId: string, value: T): void {
    map.delete(playerId);
    map.set(playerId, value);
    while (map.size > SOUL_TRACKED_PLAYER_LIMIT) {
        const oldest = map.keys().next().value as string | undefined;
        if (oldest === undefined) break;
        map.delete(oldest);
    }
}

function stablePlayerParity(playerId: string): number {
    let hash = 0;
    for (let index = 0; index < playerId.length; index += 1) hash = (hash * 31 + playerId.charCodeAt(index)) >>> 0;
    return hash & 1;
}
