export type CommandSource = 'local' | 'tiktok';

export interface QueuedCommand {
    id: string;
    playerId: string;
    displayName?: string;
    raw: string;
    source: CommandSource;
    receivedAtMs: number;
    coalesceKey?: string;
}

export type EnqueueResult =
    | { accepted: true }
    | { accepted: false; reason: 'empty' | 'duplicate' | 'overflow' };

export class CommandQueue {
    private readonly queue: QueuedCommand[] = [];
    private readonly recentIds = new Set<string>();

    constructor(private readonly capacity = 128, private readonly dedupeWindow = 256) {}

    enqueue(command: QueuedCommand): EnqueueResult {
        if (!command.raw.trim()) return { accepted: false, reason: 'empty' };
        if (this.recentIds.has(command.id)) return { accepted: false, reason: 'duplicate' };
        if (command.coalesceKey) {
            const existingIndex = this.queue.findIndex((entry) => entry.coalesceKey === command.coalesceKey);
            if (existingIndex >= 0) {
                this.queue[existingIndex] = command;
                this.remember(command.id);
                return { accepted: true };
            }
        }
        if (this.queue.length >= this.capacity) return { accepted: false, reason: 'overflow' };
        this.queue.push(command);
        this.remember(command.id);
        return { accepted: true };
    }

    private remember(id: string): void {
        this.recentIds.add(id);
        if (this.recentIds.size > this.dedupeWindow) {
            const oldest = this.recentIds.values().next().value as string | undefined;
            if (oldest) this.recentIds.delete(oldest);
        }
    }

    drain(limit: number): QueuedCommand[] {
        return this.queue.splice(0, Math.max(0, limit));
    }

    clear(): void {
        this.queue.length = 0;
        this.recentIds.clear();
    }

    removePlayer(playerId: string): number {
        let removed = 0;
        for (let index = this.queue.length - 1; index >= 0; index -= 1) {
            if (this.queue[index].playerId !== playerId) continue;
            this.queue.splice(index, 1);
            removed += 1;
        }
        return removed;
    }

    get size(): number {
        return this.queue.length;
    }
}
