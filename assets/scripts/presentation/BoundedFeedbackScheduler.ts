import type { FeedbackSchedulerDiagnostics } from '../config/PerformanceBudget';

interface FeedbackTask {
    callback: () => void;
    epoch: number;
    remaining: number;
    priority: number;
    sequence: number;
}

/**
 * Keeps delayed combat feedback bounded independently from Cocos' global
 * scheduler. Burst skills can create several delayed audio/impact callbacks;
 * this queue drops only lower-priority work when full and can be cleared with
 * a match reset, so stale callbacks never survive into the next round.
 */
export class BoundedFeedbackScheduler {
    private readonly tasks: FeedbackTask[] = [];
    private sequence = 0;
    private epoch = 0;
    private runtimeCapacity: number;
    private peakPendingCount = 0;
    private executedCount = 0;
    private droppedCount = 0;
    private evictedCount = 0;

    constructor(private readonly capacity = 96) {
        this.runtimeCapacity = Math.max(1, Number.isFinite(capacity) ? Math.floor(capacity) : 1);
    }

    setRuntimeCapacity(capacity: number): void {
        const safeCapacity = Number.isFinite(capacity) ? Math.floor(capacity) : this.runtimeCapacity;
        this.runtimeCapacity = Math.max(1, Math.min(this.capacity, safeCapacity));
        while (this.tasks.length > this.runtimeCapacity) {
            const index = this.lowestPriorityIndex();
            if (index < 0) break;
            this.tasks.splice(index, 1);
            this.evictedCount += 1;
        }
    }

    schedule(callback: () => void, delay = 0, priority = 1): boolean {
        if (typeof callback !== 'function') return false;
        const safeDelay = Number.isFinite(delay) ? Math.max(0, delay) : 0;
        const safePriority = Number.isFinite(priority) ? Math.max(0, priority) : 0;
        if (safeDelay <= 0) {
            callback();
            this.executedCount += 1;
            return true;
        }
        if (this.tasks.length >= this.runtimeCapacity) {
            const index = this.lowestPriorityIndex();
            const candidate = index >= 0 ? this.tasks[index] : undefined;
            if (!candidate || candidate.priority > safePriority) {
                this.droppedCount += 1;
                return false;
            }
            this.tasks.splice(index, 1);
            this.evictedCount += 1;
        }
        this.tasks.push({
            callback,
            epoch: this.epoch,
            remaining: safeDelay,
            priority: safePriority,
            sequence: this.sequence++,
        });
        this.peakPendingCount = Math.max(this.peakPendingCount, this.tasks.length);
        return true;
    }

    update(dt: number): void {
        const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
        if (safeDt > 0) this.tasks.forEach((task) => { task.remaining -= safeDt; });
        const due = this.tasks
            .filter((task) => task.remaining <= 1e-6)
            .sort((left, right) => left.sequence - right.sequence);
        if (due.length === 0) return;
        const dueSet = new Set(due);
        for (let index = this.tasks.length - 1; index >= 0; index -= 1) {
            if (dueSet.has(this.tasks[index])) this.tasks.splice(index, 1);
        }
        const epoch = this.epoch;
        due.forEach((task) => {
            if (epoch !== this.epoch || task.epoch !== this.epoch) return;
            task.callback();
            this.executedCount += 1;
        });
    }

    clear(): void {
        this.epoch += 1;
        this.sequence = 0;
        this.tasks.length = 0;
        this.peakPendingCount = 0;
        this.executedCount = 0;
        this.droppedCount = 0;
        this.evictedCount = 0;
    }

    get diagnostics(): FeedbackSchedulerDiagnostics {
        return {
            pending: this.tasks.length,
            capacity: this.runtimeCapacity,
            peakPending: this.peakPendingCount,
            executed: this.executedCount,
            dropped: this.droppedCount,
            evicted: this.evictedCount,
        };
    }

    private lowestPriorityIndex(): number {
        if (this.tasks.length === 0) return -1;
        let lowestIndex = 0;
        for (let index = 1; index < this.tasks.length; index += 1) {
            const candidate = this.tasks[index];
            const lowest = this.tasks[lowestIndex];
            if (candidate.priority < lowest.priority
                || (candidate.priority === lowest.priority && candidate.sequence < lowest.sequence)) {
                lowestIndex = index;
            }
        }
        return lowestIndex;
    }
}
