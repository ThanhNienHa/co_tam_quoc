import { parseCommentCommand } from '../core/CommentParser';
import type { Team } from '../core/GameTypes';
import { isDeploymentCell } from '../simulation/DeploymentSystem';
import { isCombatPhase, type MatchState } from '../simulation/MatchState';
import { assignPlayer, type RecruitmentPlayer, type RecruitmentState } from '../simulation/RecruitmentSystem';
import type { QueuedCommand } from './CommandQueue';

export type PhaseCommandAction =
    | { kind: 'recruited'; recruitment: RecruitmentState; player: RecruitmentPlayer; followUpRaw?: string }
    | { kind: 'waitlisted'; recruitment: RecruitmentState }
    | { kind: 'deployed'; cell: number }
    | { kind: 'battle-command'; raw: string }
    | { kind: 'rejected'; message: string };

export function routePhaseCommand(
    match: MatchState,
    recruitment: RecruitmentState,
    localTeam: Team,
    command: QueuedCommand,
): PhaseCommandAction {
    const parsed = parseCommentCommand(command.raw);
    if (match.phase === 'lobby') {
        return { kind: 'rejected', message: 'Đang ở Sảnh chờ; host chưa mở Tuyển quân.' };
    }
    if (match.phase === 'recruitment') {
        if (parsed.kind !== 'recruit') {
            return { kind: 'rejected', message: 'Đang tuyển quân: dùng xanh tank, do mage, xa thu hoặc ho tro.' };
        }
        const result = assignPlayer(
            recruitment,
            command.playerId,
            command.displayName ?? command.playerId,
            parsed.role,
            parsed.team,
        );
        if (!result.accepted || !result.player) {
            if (result.reason === 'waitlisted') return { kind: 'waitlisted', recruitment: result.state };
            return {
                kind: 'rejected',
                message: 'Không thể lệch quân số quá hai người.',
            };
        }
        return { kind: 'recruited', recruitment: result.state, player: result.player };
    }

    if (match.phase === 'deployment') {
        if (parsed.kind !== 'move' || !isDeploymentCell(localTeam, parsed.cell)) {
            return { kind: 'rejected', message: 'Ô triển khai phải nằm trong hai cột xuất phát của phe.' };
        }
        return { kind: 'deployed', cell: parsed.cell };
    }

    if (isCombatPhase(match)) {
        // A viewer can join a live match by declaring a role. Keep the same
        // bounded team-balance rules as recruitment, then let the caller spawn
        // the new hero at a safe base cell with temporary spawn protection.
        if (parsed.kind === 'recruit') {
            if (recruitment.players[command.playerId]) {
                return { kind: 'rejected', message: 'Bạn đã có nhân vật trong trận.' };
            }
            const result = assignPlayer(
                recruitment,
                command.playerId,
                command.displayName ?? command.playerId,
                parsed.role,
                parsed.team,
            );
            if (!result.accepted || !result.player) {
                if (result.reason === 'waitlisted') return { kind: 'waitlisted', recruitment: result.state };
                return {
                    kind: 'rejected',
                    message: 'Đội đang lệch quá hai người; hãy chọn phe còn thiếu hoặc chờ lượt.',
                };
            }
            return { kind: 'recruited', recruitment: result.state, player: result.player };
        }
        if (recruitment.players[command.playerId]) return { kind: 'battle-command', raw: command.raw };
        if (parsed.kind === 'move'
            || parsed.kind === 'ability'
            || parsed.kind === 'retreat'
            || parsed.kind === 'hold'
            || parsed.kind === 'follow-tank'
            || parsed.kind === 'protect'
            || parsed.kind === 'supply-vote'
            || parsed.kind === 'donate') {
            const result = assignPlayer(
                recruitment,
                command.playerId,
                command.displayName ?? command.playerId,
                'marksman',
            );
            if (!result.accepted || !result.player) {
                if (result.reason === 'waitlisted') return { kind: 'waitlisted', recruitment: result.state };
                return { kind: 'rejected', message: 'Đội đang lệch quá hai người; hãy chờ lượt vào trận.' };
            }
            return { kind: 'recruited', recruitment: result.state, player: result.player, followUpRaw: command.raw };
        }
        return { kind: 'rejected', message: 'Để tham gia giữa trận, hãy chọn vai: tank, đấu sĩ, xạ thủ, pháp sư hoặc hỗ trợ.' };
    }
    return { kind: 'rejected', message: 'Trận đã kết thúc.' };
}
