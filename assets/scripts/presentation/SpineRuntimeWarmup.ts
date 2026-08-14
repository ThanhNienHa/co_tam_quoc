import { sp, Texture2D } from 'cc';

export function prewarmSpineRuntimeData(data: sp.SkeletonData): void {
    try {
        (data as unknown as { getRuntimeData?: () => unknown }).getRuntimeData?.();
    } catch {
        // Some recovered exports defer runtime conversion until the first skeleton attach.
    }
}

/**
 * Bind a recovered texture once, reset the imported setup pose, and build its
 * runtime data before the first visible frame. Keeping this in one helper makes
 * actors, effects, overlays, projectiles, and neutral actors use identical
 * cache semantics and avoids a first-use hitch from an un-warmed Spine asset.
 */
export function prepareSpineAsset(
    data: sp.SkeletonData,
    texture: Texture2D,
    textureName: string,
): void {
    texture.name = textureName;
    data.textures = [texture];
    data.textureNames = [textureName];
    data.reset();
    prewarmSpineRuntimeData(data);
}
