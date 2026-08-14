/**
 * Presentation-only scale tuning for the phone board.
 *
 * Gameplay cells, reservations and collision rules remain authoritative in
 * the simulation; this value only makes recovered Spine silhouettes easier to
 * read when the 720x1558 design is fitted to a narrow viewport.
 */
// The recovered Spine files are authored with a very small world scale. A
// larger presentation-only multiplier keeps silhouettes readable on the phone
// board; cells, hit boxes and occupancy rules remain unchanged.
export const ACTOR_SCALE_MULTIPLIER = 1.72;

// Only low-priority secondary actors use these factors in a dense scrum. The
// local hero, locked target and all logical cell/hit/reservation dimensions
// keep the full presentation multiplier above.
export const SECONDARY_ACTOR_SCALE_MULTIPLIER = 0.92;
export const DENSE_SECONDARY_ACTOR_SCALE_MULTIPLIER = 0.78;

// Keep crowded silhouettes visually separated without moving the authoritative
// unit node, cell, hit region or reservation. The offset is applied only to
// the recovered Spine child and is smoothed by UnitView.
export const ACTOR_CLUSTER_RADIUS = 118;
export const ACTOR_CLUSTER_MAX_OFFSET = 24;

// AoGuang is rendered outside UnitView as the neutral boss, so give it its
// own readable silhouette multiplier for the temporary dragon gift preview.
export const NEUTRAL_BOSS_SCALE_MULTIPLIER = 1.35;

// Team dragons are full combat units. Keep their logical cell and collision
// footprint unchanged while making both recovered boss silhouettes dominant
// enough to read as a turning-point summon on the phone board.
export const REINFORCEMENT_SCALE_MULTIPLIERS: Readonly<Record<ReinforcementType, number>> = {
    'war-wolf': 1.34,
    'stone-guardian': 1.40,
    'healing-spirit': 1.30,
    'giant-beast': 1.56,
};

export const REINFORCEMENT_EDGE_INSETS: Readonly<Record<ReinforcementType, number>> = {
    'war-wolf': 34,
    'stone-guardian': 38,
    'healing-spirit': 34,
    'giant-beast': 58,
};

export const REINFORCEMENT_EDGE_BAND_CELLS: Readonly<Record<ReinforcementType, number>> = {
    'war-wolf': 1.25,
    'stone-guardian': 1.35,
    'healing-spirit': 1.25,
    'giant-beast': 1.9,
};

export function reinforcementScaleMultiplier(type?: ReinforcementType): number {
    return type ? REINFORCEMENT_SCALE_MULTIPLIERS[type] : 1;
}

export function reinforcementEdgeInset(type?: ReinforcementType): number {
    return type ? REINFORCEMENT_EDGE_INSETS[type] : 16;
}

export function reinforcementEdgeBandCells(type?: ReinforcementType): number {
    return type ? REINFORCEMENT_EDGE_BAND_CELLS[type] : 0.75;
}
import type { ReinforcementType } from '../core/GameTypes';
