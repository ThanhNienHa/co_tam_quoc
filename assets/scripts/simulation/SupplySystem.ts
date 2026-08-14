import { SUPPLY_VOTE_DURATION_SECONDS } from '../config/SupplyConfig';
import type { SupplyChoice, Team, UnitState } from '../core/GameTypes';
export type { SupplyChoice } from '../core/GameTypes';

export interface TeamSupplyState {
    meter: number;
    voteRemaining: number;
    votesByPlayer: Record<string, SupplyChoice>;
}

export type SupplyState = Record<Team, TeamSupplyState>;

export interface SupplyActivation {
    team: Team;
    choice: SupplyChoice;
    affected: UnitState[];
}

export function createSupplyState(): SupplyState {
    return {
        blue: { meter: 0, voteRemaining: 0, votesByPlayer: {} },
        red: { meter: 0, voteRemaining: 0, votesByPlayer: {} },
    };
}

export function addSupply(state: SupplyState, team: Team, amount: number): boolean {
    const supply = state[team];
    if (supply.voteRemaining > 0) return false;
    supply.meter = Math.min(100, supply.meter + Math.max(0, amount));
    if (supply.meter < 100) return false;
    supply.voteRemaining = SUPPLY_VOTE_DURATION_SECONDS;
    supply.votesByPlayer = {};
    return true;
}

export function castSupplyVote(
    state: SupplyState,
    team: Team,
    playerId: string,
    choice: SupplyChoice,
): boolean {
    const supply = state[team];
    if (supply.voteRemaining <= 0) return false;
    supply.votesByPlayer[playerId] = choice;
    return true;
}

export function tickSupply(state: SupplyState, units: readonly UnitState[], dt: number): SupplyActivation[] {
    const activations: SupplyActivation[] = [];
    (['blue', 'red'] as Team[]).forEach((team) => {
        const supply = state[team];
        if (supply.voteRemaining <= 0) return;
        supply.voteRemaining = Math.max(0, supply.voteRemaining - Math.max(0, dt));
        if (supply.voteRemaining > 0) return;
        const choice = winningChoice(supply.votesByPlayer);
        const affected = units.filter((unit) => unit.team === team && unit.hp > 0 && unit.controller !== 'summon');
        affected.forEach((unit) => {
            if (choice === 'heal') unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * 0.05);
            if (choice === 'shield') unit.shield = Math.max(unit.shield, unit.maxHp * 0.05);
            if (choice === 'speed') unit.supplySpeedRemaining = Math.max(unit.supplySpeedRemaining, 6);
        });
        supply.meter = 0;
        supply.votesByPlayer = {};
        activations.push({ team, choice, affected });
    });
    return activations;
}

export function supplyVoteCounts(state: TeamSupplyState): Record<SupplyChoice, number> {
    const counts = { heal: 0, shield: 0, speed: 0 };
    Object.keys(state.votesByPlayer).forEach((playerId) => { counts[state.votesByPlayer[playerId]] += 1; });
    return counts;
}

function winningChoice(votes: Record<string, SupplyChoice>): SupplyChoice {
    const counts = supplyVoteCounts({ meter: 100, voteRemaining: 0, votesByPlayer: votes });
    return (['heal', 'shield', 'speed'] as SupplyChoice[])
        .sort((a, b) => counts[b] - counts[a])[0];
}
