export interface AssetReadinessPart {
    loaded: number;
    total: number;
}

const READINESS_LABELS = ['TƯỚNG', 'FX', 'OVERLAY', 'ĐẠN'] as const;

export interface CombatAssetReadiness {
    loaded: number;
    total: number;
    progress: number;
    ready: boolean;
}

export function buildCombatAssetReadiness(parts: readonly AssetReadinessPart[]): CombatAssetReadiness {
    const loaded = parts.reduce((sum, part) => sum + Math.max(0, Math.min(part.total, Math.floor(part.loaded))), 0);
    const total = parts.reduce((sum, part) => sum + Math.max(0, Math.floor(part.total)), 0);
    return {
        loaded,
        total,
        progress: total > 0 ? loaded / total : 0,
        ready: total > 0 && loaded >= total,
    };
}

export function formatCombatAssetReadiness(parts: readonly AssetReadinessPart[]): string {
    return parts.map((part, index) => (
        `${READINESS_LABELS[index] ?? `NHÓM${index + 1}`} ${Math.max(0, Math.floor(part.loaded))}/${Math.max(0, Math.floor(part.total))}`
    )).join(' · ');
}
