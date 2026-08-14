export interface NameplateAnchor {
    id: string;
    x: number;
    y: number;
    priority: number;
}

/**
 * A presentation-only placement for the nameplate stack. The simulation
 * still owns the unit cell; these offsets only fan UI cards away from a
 * crowded fight so the actor and its three skill slots remain readable.
 */
export interface NameplatePlacement {
    x: number;
    y: number;
}

export interface ActorCrowdOffset {
    x: number;
    y: number;
}

export type NameplateCrowdLevel = 0 | 1 | 2;

interface Rect {
    left: number;
    right: number;
    bottom: number;
    top: number;
}

const WIDTH = 80;
const BOTTOM = 34;
const TOP = 80;
// A three-row stack keeps clustered combat readable on the phone. The final
// fallback below the actor is preferable to letting a fourth nameplate cover
// an ally's skill slots.
const CANDIDATE_OFFSETS = [0, 48, 96, -48] as const;
const GAP = 2;

// Keep the original four vertical slots first so existing local-player
// priority behaviour stays stable. Extra vertical and side slots are only
// used when a five-or-more-unit scrum exhausts the original stack.
const CANDIDATE_PLACEMENTS: readonly NameplatePlacement[] = [
    { x: 0, y: 0 },
    { x: 0, y: 48 },
    { x: 0, y: 96 },
    { x: 0, y: -48 },
    { x: 0, y: -96 },
    { x: 88, y: 48 },
    { x: -88, y: 48 },
    { x: 88, y: -48 },
    { x: -88, y: -48 },
    { x: 88, y: 96 },
    { x: -88, y: 96 },
    { x: 88, y: -96 },
    { x: -88, y: -96 },
    { x: 0, y: 144 },
    { x: 0, y: -144 },
];

export function resolveNameplateOffsets(anchors: readonly NameplateAnchor[]): Readonly<Record<string, number>> {
    const result: Record<string, number> = {};
    const placed: Rect[] = [];
    const ordered = [...anchors].sort((left, right) => (
        right.priority - left.priority
        || left.y - right.y
        || left.x - right.x
        || left.id.localeCompare(right.id)
    ));
    for (const anchor of ordered) {
        let selected = CANDIDATE_OFFSETS[CANDIDATE_OFFSETS.length - 1];
        for (const offset of CANDIDATE_OFFSETS) {
            const candidate = rectFor(anchor, offset);
            if (placed.every((other) => !overlaps(candidate, other))) {
                selected = offset;
                break;
            }
        }
        result[anchor.id] = selected;
        placed.push(rectFor(anchor, selected));
    }
    return result;
}

/**
 * Resolve a collision-free 2D presentation placement. This is deliberately
 * separate from resolveNameplateOffsets so deterministic UI tests that depend
 * on the original four vertical lanes remain unchanged.
 */
export function resolveNameplatePlacements(
    anchors: readonly NameplateAnchor[],
): Readonly<Record<string, NameplatePlacement>> {
    const result: Record<string, NameplatePlacement> = {};
    const placed: Rect[] = [];
    const ordered = [...anchors].sort((left, right) => (
        right.priority - left.priority
        || left.y - right.y
        || left.x - right.x
        || left.id.localeCompare(right.id)
    ));
    for (const anchor of ordered) {
        let selected = CANDIDATE_PLACEMENTS[CANDIDATE_PLACEMENTS.length - 1];
        for (const placement of CANDIDATE_PLACEMENTS) {
            const candidate = rectForPlacement(anchor, placement);
            if (placed.every((other) => !overlaps(candidate, other))) {
                selected = placement;
                break;
            }
        }
        result[anchor.id] = selected;
        placed.push(rectForPlacement(anchor, selected));
    }
    return result;
}

/**
 * Resolve a small presentation-only offset for recovered actor silhouettes in
 * a dense scrum. The authoritative unit node remains on its logical cell;
 * only the Spine child is fanned away from the local cluster centroid. Higher
 * priority anchors (the local hero and locked target) stay fixed so combat
 * focus never drifts while secondary actors make room around them.
 */
export function resolveActorCrowdOffsets(
    anchors: readonly NameplateAnchor[],
    radius = 118,
    maxOffset = 24,
): Readonly<Record<string, ActorCrowdOffset>> {
    const safeRadius = Math.max(1, radius);
    const safeRadiusSquared = safeRadius * safeRadius;
    const safeMaxOffset = Math.max(0, maxOffset);
    // Keep one decimal of headroom so the deterministic rounding below cannot
    // exceed the configured bound by a fraction of a pixel.
    const roundedMaxOffset = Math.max(0, safeMaxOffset - 0.1);
    const result: Record<string, ActorCrowdOffset> = {};
    anchors.forEach((anchor) => {
        if (anchor.priority > 0 || safeMaxOffset <= 0) {
            result[anchor.id] = { x: 0, y: 0 };
            return;
        }
        const neighbors = anchors.filter((other) => {
            if (other.id === anchor.id) return false;
            const dx = other.x - anchor.x;
            const dy = other.y - anchor.y;
            return dx * dx + dy * dy <= safeRadiusSquared;
        });
        if (neighbors.length === 0) {
            result[anchor.id] = { x: 0, y: 0 };
            return;
        }
        const cluster = [anchor, ...neighbors];
        const centerX = cluster.reduce((sum, item) => sum + item.x, 0) / cluster.length;
        const centerY = cluster.reduce((sum, item) => sum + item.y, 0) / cluster.length;
        let directionX = anchor.x - centerX;
        let directionY = anchor.y - centerY;
        const directionLength = Math.sqrt(directionX * directionX + directionY * directionY);
        if (directionLength < 0.001) {
            // Exact same-cell positions should not occur in authoritative
            // state, but can exist for a few frames during a visual repair.
            // Spread only low-priority peers into deterministic radial slots.
            const peers = cluster
                .filter((item) => item.priority <= 0)
                .sort((left, right) => left.id.localeCompare(right.id));
            const peerIndex = Math.max(0, peers.findIndex((item) => item.id === anchor.id));
            const peerCount = Math.max(1, peers.length);
            const angle = -Math.PI / 2 + (Math.PI * 2 * peerIndex) / peerCount;
            directionX = Math.cos(angle);
            directionY = Math.sin(angle);
        } else {
            directionX /= directionLength;
            directionY /= directionLength;
        }
        const density = Math.min(1, Math.max(0.35, (neighbors.length - 1) / 3));
        const magnitude = Math.min(safeMaxOffset, 8 + safeMaxOffset * density);
        const rawX = directionX * magnitude;
        const rawY = directionY * magnitude;
        const rawLength = Math.sqrt(rawX * rawX + rawY * rawY);
        const boundScale = rawLength > roundedMaxOffset && rawLength > 0
            ? roundedMaxOffset / rawLength
            : 1;
        const roundedX = Math.round(rawX * boundScale * 10) / 10;
        const roundedY = Math.round(rawY * boundScale * 10) / 10;
        const roundedLength = Math.sqrt(roundedX * roundedX + roundedY * roundedY);
        const roundedScale = roundedLength > roundedMaxOffset && roundedLength > 0
            ? roundedMaxOffset / roundedLength
            : 1;
        result[anchor.id] = {
            x: Math.round(roundedX * roundedScale * 10) / 10,
            y: Math.round(roundedY * roundedScale * 10) / 10,
        };
    });
    return result;
}

export function crowdedNameplateIds(
    anchors: readonly NameplateAnchor[],
    radius = 118,
    minimumNeighbors = 2,
): ReadonlySet<string> {
    const safeRadius = Math.max(1, radius);
    const safeMinimum = Math.max(1, Math.floor(minimumNeighbors));
    const crowded = new Set<string>();
    anchors.forEach((anchor) => {
        let neighbors = 0;
        for (const other of anchors) {
            if (other.id === anchor.id) continue;
            const dx = other.x - anchor.x;
            const dy = other.y - anchor.y;
            if (dx * dx + dy * dy <= safeRadius * safeRadius) neighbors += 1;
        }
        if (neighbors >= safeMinimum) crowded.add(anchor.id);
    });
    return crowded;
}

/**
 * Return a bounded density tier for each active nameplate. The tier is a
 * presentation hint only: level 1 is a small scrum and level 2 is a dense
 * scrum where secondary chrome can be compressed without touching the
 * authoritative cell or actor state.
 */
export function resolveNameplateCrowdLevels(
    anchors: readonly NameplateAnchor[],
    radius = 118,
): Readonly<Record<string, NameplateCrowdLevel>> {
    const safeRadius = Math.max(1, radius);
    const radiusSquared = safeRadius * safeRadius;
    const result: Record<string, NameplateCrowdLevel> = {};
    anchors.forEach((anchor) => {
        let neighbors = 0;
        for (const other of anchors) {
            if (other.id === anchor.id) continue;
            const dx = other.x - anchor.x;
            const dy = other.y - anchor.y;
            if (dx * dx + dy * dy <= radiusSquared) neighbors += 1;
        }
        result[anchor.id] = neighbors >= 4 ? 2 : neighbors >= 2 ? 1 : 0;
    });
    return result;
}

function rectFor(anchor: NameplateAnchor, offset: number): Rect {
    return {
        left: anchor.x - WIDTH / 2,
        right: anchor.x + WIDTH / 2,
        bottom: anchor.y + BOTTOM + offset,
        top: anchor.y + TOP + offset,
    };
}

function rectForPlacement(anchor: NameplateAnchor, placement: NameplatePlacement): Rect {
    return {
        left: anchor.x + placement.x - WIDTH / 2,
        right: anchor.x + placement.x + WIDTH / 2,
        bottom: anchor.y + BOTTOM + placement.y,
        top: anchor.y + TOP + placement.y,
    };
}

function overlaps(left: Rect, right: Rect): boolean {
    return !(
        left.right + GAP <= right.left
        || right.right + GAP <= left.left
        || left.top + GAP <= right.bottom
        || right.top + GAP <= left.bottom
    );
}
