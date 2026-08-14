import type { MatchState } from '../simulation/MatchState';
import { isCombatPhase } from '../simulation/MatchState';
import { startNeutralEvent, type NeutralEventRequest } from '../simulation/NeutralEventSystem';
import { neutralMonsterActorFromAlias } from '../config/NeutralMonsterCatalog';

export function parseNeutralHostCommand(raw: string): NeutralEventRequest | null {
    const command = raw.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const boss = command.match(/^host(?: su kien)? boss(?: (.+))?$/);
    if (boss) {
        if (!boss[1]) return { kind: 'boss' };
        const actorKey = neutralMonsterActorFromAlias(boss[1]);
        return actorKey ? { kind: 'boss', actorKey } : null;
    }
    if (command === 'host mua' || command === 'host rain' || command === 'host su kien mua' || command === 'host su kien rain') return { kind: 'healing-rain' };
    const hazard = command.match(/^host (?:su kien )?(?:nguy hiem|nguy|hazard) (hang|cot) (\d{1,2})$/);
    if (hazard) return {
        kind: 'hazard',
        axis: hazard[1] === 'hang' ? 'row' : 'column',
        index: Number(hazard[2]) - 1,
    };
    const portal = command.match(/^host (?:su kien )?(?:cong|portal) (\d{1,2}) (\d{1,2})$/);
    if (portal) return { kind: 'portal', cells: [Number(portal[1]), Number(portal[2])] };
    return null;
}

export function applyNeutralHostCommand(match: MatchState, request: NeutralEventRequest): { accepted: boolean; message: string } {
    if (!isCombatPhase(match)) return { accepted: false, message: 'Sự kiện trung lập chỉ có thể bắt đầu trong trận đấu.' };
    return startNeutralEvent(match.neutral, request);
}
