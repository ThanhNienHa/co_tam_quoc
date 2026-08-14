import type { MatchPhase } from '../simulation/MatchState';

export const PHASE_RAIL_LABELS = ['SẢNH', 'TUYỂN', 'TRIỂN KHAI', 'CHIẾN', 'KẾT QUẢ'] as const;

export type PhaseRailStepState = 'complete' | 'active' | 'upcoming';
export type PhaseRailStatusTone = 'normal' | 'paused' | 'overtime' | 'result';

export interface PhaseRailStepModel {
    label: typeof PHASE_RAIL_LABELS[number];
    displayLabel: string;
    state: PhaseRailStepState;
}

export interface PhaseRailModel {
    activeIndex: number;
    paused: boolean;
    overtime: boolean;
    statusLabel: string;
    statusTone: PhaseRailStatusTone;
    steps: readonly PhaseRailStepModel[];
}

const PHASE_INDEX: Record<MatchPhase, number> = {
    lobby: 0,
    recruitment: 1,
    deployment: 2,
    battle: 3,
    overtime: 3,
    result: 4,
};

export function buildPhaseRailModel(phase: MatchPhase, paused: boolean): PhaseRailModel {
    const activeIndex = PHASE_INDEX[phase];
    const combatPaused = paused && (phase === 'battle' || phase === 'overtime');
    const overtime = phase === 'overtime';
    const statusLabel = combatPaused
        ? 'TẠM DỪNG  •  HOST ĐANG GIỮ TRẬN'
        : overtime
            ? 'HIỆP PHỤ  •  LÁ CHẮN NHÀ CHÍNH ĐÃ TẮT'
            : phase === 'battle'
                ? 'TRẬN ĐẤU ĐANG DIỄN RA'
                : phase === 'deployment'
                    ? 'HOST: BẮT ĐẦU  •  ĐỘI HÌNH ĐÃ SẴN SÀNG'
                    : phase === 'recruitment'
                        ? 'HOST: KHÓA TUYỂN  •  ĐANG XẾP ĐỘI'
                        : phase === 'result'
                            ? 'BẤM HOST ĐỂ MỞ TRẬN MỚI'
                            : 'HOST: MỞ TUYỂN ĐỂ BẮT ĐẦU';
    const statusTone: PhaseRailStatusTone = combatPaused
        ? 'paused'
        : overtime
            ? 'overtime'
            : phase === 'result'
                ? 'result'
                : 'normal';
    return {
        activeIndex,
        paused: combatPaused,
        overtime,
        statusLabel,
        statusTone,
        steps: PHASE_RAIL_LABELS.map((label, index) => ({
            label,
            displayLabel: index === activeIndex && combatPaused
                ? `${label}\nTẠM DỪNG`
                : index === activeIndex && overtime
                    ? `${label}\nHIỆP PHỤ`
                    : label,
            state: index < activeIndex ? 'complete' : index === activeIndex ? 'active' : 'upcoming',
        })),
    };
}
