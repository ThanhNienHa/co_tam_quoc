export interface AudioBurstLimiterOptions {
    windowMs: number;
    normalStarts: number;
    forcedStarts: number;
}

const DEFAULT_OPTIONS: AudioBurstLimiterOptions = {
    windowMs: 300,
    normalStarts: 4,
    forcedStarts: 6,
};

/** Bounds one-shot voice starts without coupling audio policy to Cocos. */
export class AudioBurstLimiter {
    private readonly starts: number[] = [];
    private lastNow = 0;

    constructor(private readonly options: AudioBurstLimiterOptions = DEFAULT_OPTIONS) {}

    allow(nowMs: number, forced = false): boolean {
        if (!Number.isFinite(nowMs)) return false;
        if (nowMs < this.lastNow) this.starts.length = 0;
        this.lastNow = nowMs;
        const cutoff = nowMs - this.options.windowMs;
        while (this.starts.length > 0 && this.starts[0] <= cutoff) this.starts.shift();
        const limit = forced ? this.options.forcedStarts : this.options.normalStarts;
        if (this.starts.length >= limit) return false;
        this.starts.push(nowMs);
        return true;
    }

    get recentStarts(): number {
        return this.starts.length;
    }
}
