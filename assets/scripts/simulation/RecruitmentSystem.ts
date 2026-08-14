import type { Role, Team } from '../core/GameTypes';

export interface RecruitmentPlayer {
    playerId: string;
    displayName: string;
    team: Team;
    role: Role;
}

export interface RecruitmentState {
    players: Readonly<Record<string, RecruitmentPlayer>>;
    maxPerTeam: number;
    waitlist: readonly RecruitmentWaitEntry[];
    maxWaitlist: number;
}

export interface RecruitmentWaitEntry {
    playerId: string;
    displayName: string;
    role: Role;
    preferredTeam?: Team;
}

export interface RecruitmentResult {
    accepted: boolean;
    state: RecruitmentState;
    player?: RecruitmentPlayer;
    reason?: 'waitlisted' | 'team-imbalance';
}

export interface WaitlistPromotionResult {
    state: RecruitmentState;
    player?: RecruitmentPlayer;
}

export function createRecruitmentState(
    players: readonly RecruitmentPlayer[],
    maxPerTeam = 12,
    maxWaitlist = 64,
): RecruitmentState {
    const indexed: Record<string, RecruitmentPlayer> = {};
    players.forEach((player) => { indexed[player.playerId] = { ...player }; });
    return { players: indexed, maxPerTeam, waitlist: [], maxWaitlist };
}

export function teamCount(state: RecruitmentState, team: Team, exceptPlayerId?: string): number {
    return Object.keys(state.players).filter((id) => id !== exceptPlayerId && state.players[id].team === team).length;
}

export function assignPlayer(
    state: RecruitmentState,
    playerId: string,
    displayName: string,
    role: Role,
    preferredTeam?: Team,
): RecruitmentResult {
    const blue = teamCount(state, 'blue', playerId);
    const red = teamCount(state, 'red', playerId);
    const team: Team = preferredTeam ?? (blue <= red ? 'blue' : 'red');
    const targetCount = team === 'blue' ? blue : red;
    const otherCount = team === 'blue' ? red : blue;
    if (targetCount >= state.maxPerTeam) {
        const otherTeam: Team = team === 'blue' ? 'red' : 'blue';
        if (otherCount < state.maxPerTeam && otherCount + 1 - targetCount <= 2) {
            return acceptPlayer(state, playerId, displayName, role, otherTeam);
        }
        return waitlistPlayer(state, { playerId, displayName, role, preferredTeam });
    }
    if (targetCount + 1 - otherCount > 2) return { accepted: false, state, reason: 'team-imbalance' };
    return acceptPlayer(state, playerId, displayName, role, team);
}

export function removePlayer(state: RecruitmentState, playerId: string): RecruitmentState {
    const waitlist = state.waitlist.filter((entry) => entry.playerId !== playerId);
    if (!state.players[playerId]) return waitlist.length === state.waitlist.length ? state : { ...state, waitlist };
    const players = { ...state.players };
    delete players[playerId];
    return { ...state, players, waitlist };
}

export function promoteNextWaitlisted(state: RecruitmentState, team: Team): WaitlistPromotionResult {
    if (teamCount(state, team) >= state.maxPerTeam || state.waitlist.length === 0) return { state };
    const preferredIndex = state.waitlist.findIndex((entry) => entry.preferredTeam === team);
    const index = preferredIndex >= 0 ? preferredIndex : 0;
    const entry = state.waitlist[index];
    const waitlist = state.waitlist.filter((_, candidateIndex) => candidateIndex !== index);
    return acceptPlayer({ ...state, waitlist }, entry.playerId, entry.displayName, entry.role, team);
}

function acceptPlayer(
    state: RecruitmentState,
    playerId: string,
    displayName: string,
    role: Role,
    team: Team,
): RecruitmentResult {
    const player: RecruitmentPlayer = { playerId, displayName, role, team };
    return {
        accepted: true,
        player,
        state: {
            ...state,
            players: { ...state.players, [playerId]: player },
            waitlist: state.waitlist.filter((entry) => entry.playerId !== playerId),
        },
    };
}

function waitlistPlayer(state: RecruitmentState, entry: RecruitmentWaitEntry): RecruitmentResult {
    const waitlist = [...state.waitlist.filter((candidate) => candidate.playerId !== entry.playerId), entry]
        .slice(-state.maxWaitlist);
    return { accepted: false, state: { ...state, waitlist }, reason: 'waitlisted' };
}
