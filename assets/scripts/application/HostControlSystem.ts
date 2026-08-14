import {
    beginOvertime,
    createMatchState,
    finishMatch,
    MATCH_DURATION_SECONDS,
    PHASE_DURATION,
    type MatchPhase,
    type MatchState,
} from '../simulation/MatchState';

export type HostAction = 'open-recruitment' | 'start-deployment' | 'start-battle' | 'start-match' | 'toggle-pause' | 'start-overtime' | 'finish' | 'new-match';

export interface HostControlResult {
    accepted: boolean;
    from: MatchPhase;
    to: MatchPhase;
    message: string;
}

export function applyHostAction(state: MatchState, action: HostAction): HostControlResult {
    const from = state.phase;
    if (action === 'start-match' && (state.phase === 'lobby' || state.phase === 'result')) {
        // The phone host flow intentionally skips the visible recruitment and
        // deployment screens. Roster assignment remains data-driven; this
        // action only commits the match state to the live combat phase.
        if (state.phase === 'result') Object.assign(state, createMatchState());
        state.phase = 'battle';
        state.phaseTimeRemaining = 0;
        state.timeRemaining = MATCH_DURATION_SECONDS;
        state.ended = false;
        state.paused = false;
        return accepted(from, state.phase, 'TRẬN ĐẤU BẮT ĐẦU!');
    }
    if (action === 'new-match' && state.phase === 'result') {
        const fresh = createMatchState();
        Object.assign(state, fresh);
        return accepted(from, state.phase, 'Host đã tạo trận mới.');
    }
    if (action === 'open-recruitment' && state.phase === 'lobby') {
        state.phase = 'recruitment';
        state.phaseTimeRemaining = PHASE_DURATION.recruitment;
        state.ended = false;
        return accepted(from, state.phase, 'Đã mở Tuyển quân trong 50 giây.');
    }
    if (action === 'start-deployment' && state.phase === 'recruitment') {
        state.phase = 'deployment';
        state.phaseTimeRemaining = PHASE_DURATION.deployment;
        return accepted(from, state.phase, 'Đã khóa đội hình và bắt đầu Triển khai.');
    }
    if (action === 'start-battle' && state.phase === 'deployment') {
        state.phase = 'battle';
        state.phaseTimeRemaining = MATCH_DURATION_SECONDS;
        state.timeRemaining = MATCH_DURATION_SECONDS;
        state.paused = false;
        return accepted(from, state.phase, 'TRẬN ĐẤU BẮT ĐẦU!');
    }
    if (action === 'toggle-pause' && (state.phase === 'battle' || state.phase === 'overtime')) {
        state.paused = !state.paused;
        return accepted(from, state.phase, state.paused ? 'Host đã tạm dừng trận đấu.' : 'Host đã tiếp tục trận đấu.');
    }
    if (action === 'start-overtime' && state.phase === 'battle') {
        beginOvertime(state);
        return accepted(from, state.phase, 'Host đã bắt đầu Hiệp phụ.');
    }
    if (action === 'finish' && state.phase !== 'result') {
        finishMatch(state);
        return accepted(from, state.phase, 'Host đã kết thúc trận đấu.');
    }
    return { accepted: false, from, to: state.phase, message: 'Lệnh host không hợp lệ ở giai đoạn hiện tại.' };
}

function accepted(from: MatchPhase, to: MatchPhase, message: string): HostControlResult {
    return { accepted: true, from, to, message };
}

export function parseHostCommand(raw: string): HostAction | null {
    const command = raw.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const actions: Record<string, HostAction> = {
        'host mo': 'open-recruitment',
        'host mo tuyen': 'open-recruitment',
        'host khoa': 'start-deployment',
        'host trien khai': 'start-deployment',
        'host bat dau': 'start-battle',
        'host bat dau nhanh': 'start-match',
        'host start': 'start-match',
        'host tam dung': 'toggle-pause',
        'host tiep tuc': 'toggle-pause',
        'host hiep phu': 'start-overtime',
        'host ket thuc': 'finish',
        'host tran moi': 'new-match',
    };
    return actions[command] ?? null;
}
