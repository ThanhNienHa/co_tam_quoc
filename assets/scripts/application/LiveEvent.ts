import { commandForLiveGift } from '../config/LiveGiftCatalog';
import type { QueuedCommand } from './CommandQueue';

interface LiveEventBase {
    eventId: string;
    playerId: string;
    displayName?: string;
    timestampMs: number;
}

export interface LiveCommentEvent extends LiveEventBase {
    kind: 'comment';
    text: string;
}

export interface LiveGiftEvent extends LiveEventBase {
    kind: 'gift';
    giftId: string;
    giftName?: string;
    repeatCount: number;
}

export type LiveEvent = LiveCommentEvent | LiveGiftEvent;

const MAX_EVENT_ID = 128;
const MAX_PLAYER_ID = 128;
const MAX_DISPLAY_NAME = 48;
const MAX_COMMENT = 96;
const MAX_BATCH = 32;

export function normalizeLiveEnvelope(payload: unknown, receivedAtMs: number): LiveEvent[] {
    const record = asRecord(payload);
    const candidates = Array.isArray(payload)
        ? payload
        : record && Array.isArray(record.events)
            ? record.events
            : [payload];
    return candidates
        .slice(0, MAX_BATCH)
        .map((candidate) => normalizeLiveEvent(candidate, receivedAtMs))
        .filter((event): event is LiveEvent => event !== null);
}

export function normalizeLiveEvent(payload: unknown, receivedAtMs: number): LiveEvent | null {
    const record = asRecord(payload);
    if (!record) return null;
    const user = asRecord(record.user);
    const eventId = boundedString(record.eventId ?? record.id, MAX_EVENT_ID);
    const playerId = boundedString(record.playerId ?? user?.id, MAX_PLAYER_ID);
    if (!eventId || !playerId) return null;
    const displayName = boundedString(record.displayName ?? user?.displayName ?? user?.name, MAX_DISPLAY_NAME);
    const timestampMs = finiteTimestamp(record.timestampMs, receivedAtMs);
    const type = boundedString(record.type ?? record.kind, 16)?.toLowerCase();

    if (type === 'comment') {
        const text = boundedString(record.text ?? record.comment, MAX_COMMENT);
        return text ? { kind: 'comment', eventId, playerId, displayName, timestampMs, text } : null;
    }

    if (type === 'gift') {
        const gift = asRecord(record.gift);
        const giftId = boundedString(record.giftId ?? gift?.id, 64);
        if (!giftId) return null;
        const giftName = boundedString(record.giftName ?? gift?.name, 64);
        const repeatCount = boundedCount(record.repeatCount ?? gift?.repeatCount);
        return { kind: 'gift', eventId, playerId, displayName, timestampMs, giftId, giftName, repeatCount };
    }
    return null;
}

export function liveEventToCommand(event: LiveEvent): QueuedCommand | null {
    const raw = event.kind === 'comment'
        ? event.text
        : commandForLiveGift(event.giftId, event.giftName);
    if (!raw) return null;
    return {
        id: `tiktok:${event.eventId}`,
        playerId: event.playerId,
        displayName: event.displayName,
        raw,
        source: 'tiktok',
        receivedAtMs: event.timestampMs,
    };
}

function asRecord(value: unknown): Record<string, any> | null {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value as Record<string, any>
        : null;
}

function boundedString(value: unknown, maxLength: number): string | undefined {
    if (typeof value !== 'string' && typeof value !== 'number') return undefined;
    const normalized = String(value).trim();
    if (!normalized || normalized.length > maxLength) return undefined;
    return normalized;
}

function finiteTimestamp(value: unknown, fallback: number): number {
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric >= 0 ? numeric : fallback;
}

function boundedCount(value: unknown): number {
    const numeric = Math.floor(Number(value));
    return Number.isFinite(numeric) ? Math.max(1, Math.min(999, numeric)) : 1;
}
