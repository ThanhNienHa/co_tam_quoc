import type { Team } from '../core/GameTypes';
import { CONTROL_CELLS as BOARD_CONTROL_CELLS } from '../core/BoardConfig';
import { createSupplyState, type SupplyState } from './SupplySystem';
import { createSoulState, type SoulState } from './SoulSystem';
import { createNeutralEventState, type NeutralEventState } from './NeutralEventSystem';
import { createGiantBeastState, type GiantBeastState } from './GiantBeastSystem';
import { createComebackState, type ComebackState } from './ComebackSystem';
import type { MapId } from '../config/MapCatalog';

export const MATCH_DURATION_SECONDS = 480;
export const OVERTIME_DURATION_SECONDS = 90;
export const CONTROL_CELLS = BOARD_CONTROL_CELLS;
export type MatchPhase = 'lobby' | 'recruitment' | 'deployment' | 'battle' | 'overtime' | 'result';

export const PHASE_DURATION: Record<Exclude<MatchPhase, 'result'>, number> = {
    lobby: 0,
    recruitment: 50,
    deployment: 20,
    battle: MATCH_DURATION_SECONDS,
    overtime: OVERTIME_DURATION_SECONDS,
};

export interface CapturePointState {
    cell: number;
    progress: number;
    owner: Team | null;
    lockRemaining: number;
}

export interface MatchState {
    mapId: MapId;
    phase: MatchPhase;
    phaseTimeRemaining: number;
    timeRemaining: number;
    baseHp: Record<Team, number>;
    capturePoints: Map<number, CapturePointState>;
    aiCooldown: number;
    ended: boolean;
    paused: boolean;
    controlTimeSeconds: Record<Team, number>;
    baseDamageDealt: Record<Team, number>;
    kills: Record<Team, number>;
    supply: SupplyState;
    soul: SoulState;
    neutral: NeutralEventState;
    giantBeasts: GiantBeastState;
    comeback: ComebackState;
}

export function createMatchState(): MatchState {
    return {
        mapId: 'classic',
        phase: 'lobby',
        phaseTimeRemaining: 0,
        timeRemaining: MATCH_DURATION_SECONDS,
        baseHp: { blue: 100, red: 100 },
        capturePoints: new Map<number, CapturePointState>(
            CONTROL_CELLS.map((cell) => [cell, { cell, progress: 0, owner: null, lockRemaining: 0 }]),
        ),
        aiCooldown: 0,
        ended: false,
        paused: false,
        controlTimeSeconds: { blue: 0, red: 0 },
        baseDamageDealt: { blue: 0, red: 0 },
        kills: { blue: 0, red: 0 },
        supply: createSupplyState(),
        soul: createSoulState(),
        neutral: createNeutralEventState(),
        giantBeasts: createGiantBeastState(),
        comeback: createComebackState(),
    };
}

export function tickMatchTimers(state: MatchState, dt: number): void {
    if (state.paused) return;
    if (state.phase !== 'battle' && state.phase !== 'overtime') return;
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    state.aiCooldown -= dt;
}

export interface PhaseTransition {
    from: MatchPhase;
    to: MatchPhase;
}

export function tickPreBattlePhase(state: MatchState, dt: number): PhaseTransition | null {
    if (state.paused) return null;
    if (state.phase !== 'recruitment' && state.phase !== 'deployment') return null;
    const safeDt = Math.max(0, dt);
    state.phaseTimeRemaining = Math.max(0, state.phaseTimeRemaining - safeDt);
    if (state.phaseTimeRemaining > 0) return null;
    const from = state.phase;
    const to: MatchPhase = from === 'recruitment' ? 'deployment' : 'battle';
    state.phase = to;
    state.phaseTimeRemaining = to === 'deployment' ? PHASE_DURATION.deployment : MATCH_DURATION_SECONDS;
    return { from, to };
}

export function finishMatch(state: MatchState): void {
    state.phase = 'result';
    state.phaseTimeRemaining = 0;
    state.ended = true;
    state.paused = false;
}

export function beginOvertime(state: MatchState): void {
    state.phase = 'overtime';
    state.timeRemaining = OVERTIME_DURATION_SECONDS;
    state.phaseTimeRemaining = OVERTIME_DURATION_SECONDS;
    state.paused = false;
}

export function isCombatPhase(state: MatchState): boolean {
    return state.phase === 'battle' || state.phase === 'overtime';
}

export function countOwnedPoints(state: MatchState, team: Team): number {
    return [...state.capturePoints.values()].filter((point) => point.owner === team).length;
}

export function determineWinner(state: MatchState): Team | null {
    if (state.baseHp.blue !== state.baseHp.red) return state.baseHp.blue > state.baseHp.red ? 'blue' : 'red';
    if (state.controlTimeSeconds.blue !== state.controlTimeSeconds.red) {
        return state.controlTimeSeconds.blue > state.controlTimeSeconds.red ? 'blue' : 'red';
    }
    if (state.baseDamageDealt.blue !== state.baseDamageDealt.red) {
        return state.baseDamageDealt.blue > state.baseDamageDealt.red ? 'blue' : 'red';
    }
    if (state.kills.blue !== state.kills.red) return state.kills.blue > state.kills.red ? 'blue' : 'red';
    return null;
}
