export const COMBAT_RENDER_BUDGET = {
    attachedEffects: 12,
    skillOverlays: 12,
    pendingSkillOverlays: 16,
    basicProjectiles: 10,
    proceduralEffects: 12,
    combatTexts: 8,
    feedbackCallbacks: 96,
    hudRefreshSeconds: 0.10,
    ambientRefreshSeconds: 1 / 24,
    simulationRefreshSeconds: 1 / 30,
    maxSimulationCatchupSeconds: 0.10,
} as const;

/**
 * Nearby low-priority numbers share one short-lived label during burst
 * combat. Keeping this separate preserves the stable render-budget shape
 * consumed by balance/profile checks while allowing text readability tuning.
 */
export const COMBAT_TEXT_TUNING = {
    mergeWindowMs: 140,
    mergeDistance: 48,
} as const;

/**
 * Spread the four asynchronous resource groups over the first second of the
 * phone scene. The deployment readiness gate still blocks battle until every
 * group is loaded, so this only removes the all-at-once startup hitch.
 */
export const ASSET_WARMUP_SCHEDULE = {
    actors: 0,
    effects: 0.28,
    skillOverlays: 0.56,
    basicProjectiles: 0.84,
    audio: 1.12,
} as const;

/**
 * Small, serialisable runtime snapshots used by Preview stress checks. These
 * expose counts only; they never retain Nodes, Spine data, or callbacks.
 */
export interface VfxPoolDiagnostics {
    active: number;
    capacity: number;
    peakActive: number;
    idle: number;
    dropped: number;
    evicted: number;
}

export interface SkillOverlayDiagnostics extends VfxPoolDiagnostics {
    pending: number;
    pendingCapacity: number;
    peakPending: number;
    coalesced: number;
}

export interface CombatTextDiagnostics {
    active: number;
    capacity: number;
    peakActive: number;
    dropped: number;
    evicted: number;
}

export interface FeedbackSchedulerDiagnostics {
    pending: number;
    capacity: number;
    peakPending: number;
    executed: number;
    dropped: number;
    evicted: number;
}

export interface CombatVfxDiagnostics {
    tier: 'high' | 'balanced' | 'low';
    effects: VfxPoolDiagnostics;
    skillOverlays: SkillOverlayDiagnostics;
    basicProjectiles: VfxPoolDiagnostics;
    procedural: VfxPoolDiagnostics;
    combatText: CombatTextDiagnostics;
    feedbackScheduler: FeedbackSchedulerDiagnostics;
}

export const ADAPTIVE_VFX_BUDGET = {
    high: { attachedEffects: 12, skillOverlays: 12, pendingSkillOverlays: 16, basicProjectiles: 10, proceduralEffects: 12, combatTexts: 8, feedbackCallbacks: 96, simulationRefreshSeconds: 1 / 30, ambientRefreshSeconds: 1 / 24 },
    balanced: { attachedEffects: 10, skillOverlays: 9, pendingSkillOverlays: 12, basicProjectiles: 8, proceduralEffects: 9, combatTexts: 6, feedbackCallbacks: 72, simulationRefreshSeconds: 1 / 25, ambientRefreshSeconds: 1 / 18 },
    low: { attachedEffects: 8, skillOverlays: 7, pendingSkillOverlays: 8, basicProjectiles: 6, proceduralEffects: 6, combatTexts: 4, feedbackCallbacks: 48, simulationRefreshSeconds: 1 / 20, ambientRefreshSeconds: 1 / 12 },
} as const;
