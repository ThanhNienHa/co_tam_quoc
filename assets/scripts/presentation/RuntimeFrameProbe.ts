export interface RuntimeFrameDiagnostics {
    samples: number;
    capacity: number;
    lastFrameMs: number;
    averageFrameMs: number;
    worstFrameMs: number;
    averageFps: number;
    worstFps: number;
    slowFrameRatio: number;
    heapUsedBytes: number | null;
}

export interface RuntimeFrameProbeOptions {
    capacity?: number;
    slowFrameSeconds?: number;
}

const DEFAULT_CAPACITY = 180;
const DEFAULT_SLOW_FRAME_SECONDS = 1 / 30;

/**
 * Bounded, allocation-free rolling frame probe for Preview/profile evidence.
 * It does not change the governor or gameplay; it only reports the current
 * frame window and the browser heap value when Chromium exposes one.
 */
export class RuntimeFrameProbe {
    private readonly samples: number[];
    private readonly capacity: number;
    private readonly slowFrameSeconds: number;
    private cursor = 0;
    private count = 0;
    private sum = 0;
    private slowCount = 0;
    private lastFrameSeconds = 0;
    private worstFrameSeconds = 0;

    constructor(options: RuntimeFrameProbeOptions = {}) {
        this.capacity = Math.max(30, Math.floor(options.capacity ?? DEFAULT_CAPACITY));
        this.slowFrameSeconds = Math.max(0.001, options.slowFrameSeconds ?? DEFAULT_SLOW_FRAME_SECONDS);
        this.samples = new Array(this.capacity).fill(0);
    }

    update(rawDeltaTime: number): void {
        if (!Number.isFinite(rawDeltaTime) || rawDeltaTime <= 0) return;
        const dt = Math.min(0.25, rawDeltaTime);
        let removedWorst = false;
        if (this.count >= this.capacity) {
            const previous = this.samples[this.cursor];
            this.sum -= previous;
            if (previous > this.slowFrameSeconds) this.slowCount -= 1;
            removedWorst = previous >= this.worstFrameSeconds;
        } else {
            this.count += 1;
        }
        this.samples[this.cursor] = dt;
        this.cursor = (this.cursor + 1) % this.capacity;
        this.sum += dt;
        if (dt > this.slowFrameSeconds) this.slowCount += 1;
        this.lastFrameSeconds = dt;
        if (removedWorst) this.recomputeWorst();
        else this.worstFrameSeconds = Math.max(this.worstFrameSeconds, dt);
    }

    reset(): void {
        this.cursor = 0;
        this.count = 0;
        this.sum = 0;
        this.slowCount = 0;
        this.lastFrameSeconds = 0;
        this.worstFrameSeconds = 0;
    }

    get diagnostics(): RuntimeFrameDiagnostics {
        const averageFrameSeconds = this.count > 0 ? this.sum / this.count : 0;
        return {
            samples: this.count,
            capacity: this.capacity,
            lastFrameMs: roundMs(this.lastFrameSeconds),
            averageFrameMs: roundMs(averageFrameSeconds),
            worstFrameMs: roundMs(this.worstFrameSeconds),
            averageFps: fps(averageFrameSeconds),
            worstFps: fps(this.worstFrameSeconds),
            slowFrameRatio: this.count > 0 ? roundRatio(this.slowCount / this.count) : 0,
            heapUsedBytes: readHeapUsedBytes(),
        };
    }

    private recomputeWorst(): void {
        let worst = 0;
        for (let index = 0; index < this.count; index += 1) {
            worst = Math.max(worst, this.samples[index]);
        }
        this.worstFrameSeconds = worst;
    }
}

function roundMs(seconds: number): number {
    return Math.round(seconds * 1000 * 100) / 100;
}

function fps(seconds: number): number {
    return seconds > 0 ? Math.round((1 / seconds) * 100) / 100 : 0;
}

function roundRatio(value: number): number {
    return Math.round(value * 1000) / 1000;
}

function readHeapUsedBytes(): number | null {
    const performanceLike = (globalThis as typeof globalThis & {
        performance?: { memory?: { usedJSHeapSize?: unknown } };
    }).performance;
    const value = performanceLike?.memory?.usedJSHeapSize;
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}
