import { BOARD_CELLS, CONTROL_CELLS, isValidCell } from './BoardConfig';
import type { AbilityKey, DonateEffect, ParsedCommand, Role, SupplyChoice, Team } from './GameTypes';

function normalize(raw: string): string {
    return raw
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toUpperCase();
}

export function parseCommentCommand(raw: string): ParsedCommand {
    const command = normalize(raw);

    if (/^(?:100|\d{1,2})$/.test(command)) {
        const cell = Number(command);
        return isValidCell(cell)
            ? { kind: 'move', cell }
            : { kind: 'invalid', reason: `Ô hợp lệ từ 01 đến ${BOARD_CELLS}.` };
    }

    const ability = command.match(/^([QER])((?:100|\d{1,2}))?$/);
    if (ability) {
        const cell = ability[2] ? Number(ability[2]) : undefined;
        if (cell !== undefined && !isValidCell(cell)) {
            return { kind: 'invalid', reason: 'Ô kỹ năng không hợp lệ.' };
        }
        return {
            kind: 'ability',
            ability: ability[1] as AbilityKey,
            cell,
        };
    }

    if (command === 'VE') return { kind: 'retreat' };
    if (command === 'GIU') return { kind: 'hold' };
    if (command === 'THEO TANK') return { kind: 'follow-tank' };
    if (command === 'BAO VE') return { kind: 'protect' };
    const soulContribution = command.match(/^(?:(XANH|DO)\s*)?\+$/);
    if (soulContribution) {
        const team = soulContribution[1] === 'XANH' ? 'blue' : soulContribution[1] === 'DO' ? 'red' : undefined;
        return { kind: 'soul-contribution', team };
    }
    const supplyVote = command.match(/^VOTE\s+(HEAL|SHIELD|SPEED)$/);
    if (supplyVote) return { kind: 'supply-vote', choice: supplyVote[1].toLowerCase() as SupplyChoice };

    const roleChange = command.match(/^DOI\s+(TANK|DO DON|KHIEN|DAU SI|FIGHTER|XA THU|AD|CUNG|PHAP SU|MAGE|HO TRO|SUPPORT)$/);
    if (roleChange) return { kind: 'change-role', role: parseRole(roleChange[1]) };

    const recruitment = command.match(/^(?:(XANH|DO)\s+)?(TANK|DO DON|KHIEN|DAU SI|FIGHTER|XA THU|AD|CUNG|PHAP SU|MAGE|HO TRO|SUPPORT)$/);
    if (recruitment) {
        const team = recruitment[1] === 'XANH' ? 'blue' : recruitment[1] === 'DO' ? 'red' : undefined;
        const role = parseRole(recruitment[2]);
        return { kind: 'recruit', team: team as Team | undefined, role };
    }

    const donate = command.match(/^(HEAL|MANA|SHIELD|BUFF|CLEANSE|FLAG|STATION|CO|TRAM)(?:\s+((?:100|\d{1,2})))?$/);
    if (donate) {
        const cell = donate[2] ? Number(donate[2]) : undefined;
        if (cell !== undefined && !isValidCell(cell)) {
            return { kind: 'invalid', reason: `Ô donate phải nằm trong khoảng 01 đến ${BOARD_CELLS}.` };
        }
        const aliases: Record<string, DonateEffect> = { CO: 'flag', TRAM: 'station' };
        return { kind: 'donate', effect: aliases[donate[1]] ?? donate[1].toLowerCase() as DonateEffect, cell };
    }

    const summon = command.match(/^SUMMON\s+(TREN|GIUA|DUOI)$/);
    if (summon) {
        const cell = summon[1] === 'TREN' ? CONTROL_CELLS[0] : summon[1] === 'DUOI' ? CONTROL_CELLS[2] : CONTROL_CELLS[1];
        return { kind: 'donate', effect: 'summon', cell };
    }

    const giant = command.match(/^BOSS\s+(TREN|GIUA|DUOI)$/);
    if (giant) {
        const cell = giant[1] === 'TREN' ? CONTROL_CELLS[0] : giant[1] === 'DUOI' ? CONTROL_CELLS[2] : CONTROL_CELLS[1];
        return { kind: 'donate', effect: 'giant', cell };
    }

    return {
        kind: 'invalid',
        reason: `Lệnh mẫu: ${CONTROL_CELLS[1]}, Q${CONTROL_CELLS[1]}, E${CONTROL_CELLS[0]}, R${CONTROL_CELLS[2]}, ve, giu.`,
    };
}

function parseRole(roleText: string): Role {
    if (['TANK', 'DO DON', 'KHIEN'].indexOf(roleText) >= 0) return 'tank';
    if (['XA THU', 'AD', 'CUNG'].indexOf(roleText) >= 0) return 'marksman';
    if (['PHAP SU', 'MAGE'].indexOf(roleText) >= 0) return 'mage';
    if (['HO TRO', 'SUPPORT'].indexOf(roleText) >= 0) return 'support';
    return 'fighter';
}
