export const PHONE_VIEWPORT = {
    width: 390,
    height: 844,
} as const;

export const PHONE_DESIGN = {
    width: 720,
    height: 1558,
} as const;

export const PHONE_RENDER_SCALE = 2;

export const PHONE_RENDER = {
    width: PHONE_VIEWPORT.width * PHONE_RENDER_SCALE,
    height: PHONE_VIEWPORT.height * PHONE_RENDER_SCALE,
} as const;

/**
 * Cocos' screen.windowSize setter accepts physical pixels. Keep the logical
 * phone frame stable while matching the browser/device pixel ratio, capped at
 * the engine's two-sample downsampling limit.
 */
export function phoneWindowSizeForDevicePixelRatio(devicePixelRatio: number): { width: number; height: number } {
    const ratio = Number.isFinite(devicePixelRatio)
        ? Math.min(PHONE_RENDER_SCALE, Math.max(1, devicePixelRatio))
        : 1;
    return {
        width: Math.round(PHONE_VIEWPORT.width * ratio),
        height: Math.round(PHONE_VIEWPORT.height * ratio),
    };
}

export function phoneAspectRatioError(): number {
    return Math.abs(
        PHONE_VIEWPORT.width / PHONE_VIEWPORT.height
        - PHONE_DESIGN.width / PHONE_DESIGN.height,
    );
}
