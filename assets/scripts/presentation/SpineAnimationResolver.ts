import { sp } from 'cc';

/**
 * Recovered Spine exports do not share one animation naming convention.
 * Resolve the requested semantic name against the actual runtime data before
 * a pooled slot is played, then use the first known animation as a safe final
 * fallback instead of throwing from setAnimation.
 */
export function resolveSpineAnimation(
    data: sp.SkeletonData,
    requested: string,
    fallbacks: readonly string[] = [],
): string {
    const runtimeData = (data as any)?.getRuntimeData?.();
    const names = new Set<string>(Array.isArray(runtimeData?.animations)
        ? runtimeData.animations
            .map((entry: any) => entry?.name)
            .filter((name: any): name is string => typeof name === 'string' && name.length > 0)
        : []);
    const candidates = [requested, ...fallbacks];
    return candidates.find((candidate) => names.has(candidate))
        ?? names.values().next().value
        ?? requested;
}
