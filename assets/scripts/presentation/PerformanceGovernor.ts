export type VfxQualityTier = 'high' | 'balanced' | 'low';

export interface PerformanceGovernorOptions {
    slowFrameSeconds: number;
    evaluationSeconds: number;
    slowFrameRatio: number;
    minimumSamples: number;
    recoverySeconds: number;
}

const DEFAULT_OPTIONS: PerformanceGovernorOptions = {
    slowFrameSeconds: 1 / 30,
    evaluationSeconds: 2,
    slowFrameRatio: 0.15,
    minimumSamples: 20,
    recoverySeconds: 6,
};

const TIERS: readonly VfxQualityTier[] = ['high', 'balanced', 'low'];

/** Pure frame-time governor. It only controls secondary VFX pool sizes. */
export class PerformanceGovernor {
    private tierIndex = 0;
    private windowSeconds = 0;
    private windowSamples = 0;
    private slowSamples = 0;
    private stableSeconds = 0;

    constructor(private readonly options: PerformanceGovernorOptions = DEFAULT_OPTIONS) {}

    get tier(): VfxQualityTier {
        return TIERS[this.tierIndex];
    }

    update(rawDeltaTime: number): VfxQualityTier | undefined {
        if (!Number.isFinite(rawDeltaTime) || rawDeltaTime <= 0) return undefined;
        const dt = Math.min(rawDeltaTime, 0.25);
        const slow = rawDeltaTime > this.options.slowFrameSeconds;
        this.windowSeconds += dt;
        this.windowSamples += 1;
        if (slow) {
            this.slowSamples += 1;
            this.stableSeconds = 0;
        } else {
            this.stableSeconds += dt;
        }

        if (this.windowSeconds < this.options.evaluationSeconds) return this.tryRecover();

        const shouldDegrade = this.windowSamples >= this.options.minimumSamples
            && this.slowSamples / this.windowSamples >= this.options.slowFrameRatio;
        this.resetWindow();
        if (shouldDegrade && this.tierIndex < TIERS.length - 1) {
            this.tierIndex += 1;
            this.stableSeconds = 0;
            return this.tier;
        }
        return this.tryRecover();
    }

    private tryRecover(): VfxQualityTier | undefined {
        if (this.tierIndex === 0 || this.stableSeconds + 1e-6 < this.options.recoverySeconds) return undefined;
        this.tierIndex -= 1;
        this.stableSeconds = 0;
        this.resetWindow();
        return this.tier;
    }

    private resetWindow(): void {
        this.windowSeconds = 0;
        this.windowSamples = 0;
        this.slowSamples = 0;
    }
}
