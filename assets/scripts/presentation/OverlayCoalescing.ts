export function shouldCoalesceOverlay(
    existingKey: string | undefined,
    incomingKey: string,
    existingX: number,
    existingY: number,
    incomingX: number,
    incomingY: number,
    radius = 20,
): boolean {
    if (!existingKey || existingKey !== incomingKey) return false;
    const dx = existingX - incomingX;
    const dy = existingY - incomingY;
    const safeRadius = Math.max(0, radius);
    return dx * dx + dy * dy <= safeRadius * safeRadius;
}

export interface SkillOverlayCueVariant {
    key: string;
    anchor: string;
    animation?: string;
    scale?: number;
    delay?: number;
    rotateToTarget?: boolean;
    travelToTarget?: boolean;
    durationScale?: number;
    startTime?: number;
}

/**
 * Keeps true duplicates cheap without collapsing distinct recovered animation
 * variants (for example marksman-burst animation1 versus animation6).
 * Delay is intentionally excluded: the earliest pending copy wins.
 */
export function skillOverlayCueSignature(cue: SkillOverlayCueVariant): string {
    return [
        cue.key,
        cue.anchor,
        cue.animation ?? '',
        cue.scale ?? 1,
        cue.rotateToTarget ? 1 : 0,
        cue.travelToTarget ? 1 : 0,
        cue.durationScale ?? 1,
        cue.startTime ?? 0,
    ].join('|');
}
