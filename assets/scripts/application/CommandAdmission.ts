import { parseCommentCommand } from '../core/CommentParser';
import type { QueuedCommand } from './CommandQueue';

export type CommandAdmissionResult =
    | { accepted: true; command: QueuedCommand }
    | { accepted: false; reason: 'stale' | 'move-rate-limit' };

export class CommandAdmission {
    private readonly lastMoveAtByPlayer = new Map<string, number>();

    constructor(
        private readonly maxAgeMs = 4_000,
        private readonly moveIntervalMs = 1_000,
        private readonly trackedPlayerLimit = 256,
    ) {}

    admit(command: QueuedCommand, nowMs: number): CommandAdmissionResult {
        if (nowMs - command.receivedAtMs > this.maxAgeMs) {
            return { accepted: false, reason: 'stale' };
        }
        const parsed = parseCommentCommand(command.raw);
        if (parsed.kind !== 'move') return { accepted: true, command };

        const lastMoveAt = this.lastMoveAtByPlayer.get(command.playerId);
        if (lastMoveAt !== undefined && command.receivedAtMs - lastMoveAt < this.moveIntervalMs) {
            return { accepted: false, reason: 'move-rate-limit' };
        }
        this.lastMoveAtByPlayer.delete(command.playerId);
        this.lastMoveAtByPlayer.set(command.playerId, command.receivedAtMs);
        while (this.lastMoveAtByPlayer.size > this.trackedPlayerLimit) {
            const oldest = this.lastMoveAtByPlayer.keys().next().value as string | undefined;
            if (oldest === undefined) break;
            this.lastMoveAtByPlayer.delete(oldest);
        }
        return {
            accepted: true,
            command: { ...command, coalesceKey: `move:${command.playerId}` },
        };
    }

    clear(): void {
        this.lastMoveAtByPlayer.clear();
    }
}
