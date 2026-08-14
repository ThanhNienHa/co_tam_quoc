import { assetManager, AssetManager } from 'cc';

export const RECOVERED_BUNDLES = [
    'Actor', 'Audio', 'Code', 'DynamicSplash', 'Editor', 'Effect', 'Icon',
    'Json', 'Json_banshu', 'NativeSDK', 'Public', 'Scene', 'Script',
    'Script2', 'UI', 'UIXML', 'YouaiSDK', 'internal', 'main', 'version',
] as const;

export type RecoveredBundleName = typeof RECOVERED_BUNDLES[number];

/**
 * Loads one recovered runtime bundle after it has been copied beside the build.
 * Heavy bundles are deliberately loaded on demand to keep memory stable.
 */
export async function loadRecoveredBundle(
    rootUrl: string,
    bundleName: RecoveredBundleName,
): Promise<AssetManager.Bundle> {
    const url = `${rootUrl.replace(/\/$/, '')}/${bundleName}`;
    return new Promise((resolve, reject) => {
        assetManager.loadBundle(url, (error, bundle) => {
            if (error || !bundle) {
                reject(error ?? new Error(`Không tải được bundle ${bundleName}`));
                return;
            }
            resolve(bundle);
        });
    });
}
