import type { Team, UnitState } from '../core/GameTypes';
import { countOwnedPoints, determineWinner, type MatchState } from '../simulation/MatchState';

export interface TeamResultStats {
    team: Team;
    baseHp: number;
    kills: number;
    controlPoints: number;
    controlSeconds: number;
}

export interface MatchMvpModel {
    displayName: string;
    team: Team;
    level: number;
    contribution: number;
    deaths: number;
}

export interface MatchResultModel {
    winner: Team | null;
    title: string;
    blue: TeamResultStats;
    red: TeamResultStats;
    mvp?: MatchMvpModel;
}

export function buildMatchResultModel(match: MatchState, units: readonly UnitState[]): MatchResultModel {
    const winner = determineWinner(match);
    const candidates = units
        .filter((unit) => unit.controller !== 'summon')
        .sort((left, right) => (
            right.contribution - left.contribution
            || left.deaths - right.deaths
            || right.level - left.level
            || left.id.localeCompare(right.id)
        ));
    const mvp = candidates[0];
    return {
        winner,
        title: winner === 'blue'
            ? 'PHE XANH CHIẾN THẮNG'
            : winner === 'red' ? 'PHE ĐỎ CHIẾN THẮNG' : 'HAI PHE HÒA',
        blue: teamStats(match, 'blue'),
        red: teamStats(match, 'red'),
        mvp: mvp ? {
            displayName: shorten(mvp.displayName),
            team: mvp.team,
            level: mvp.level,
            contribution: Math.round(mvp.contribution),
            deaths: Math.max(0, Math.floor(mvp.deaths)),
        } : undefined,
    };
}

function teamStats(match: MatchState, team: Team): TeamResultStats {
    return {
        team,
        baseHp: Math.max(0, Math.ceil(match.baseHp[team])),
        kills: Math.max(0, Math.floor(match.kills[team])),
        controlPoints: countOwnedPoints(match, team),
        controlSeconds: Math.max(0, Math.floor(match.controlTimeSeconds[team])),
    };
}

function shorten(value: string): string {
    const characters = Array.from(value.trim());
    return characters.length <= 14 ? characters.join('') : `${characters.slice(0, 13).join('')}…`;
}
