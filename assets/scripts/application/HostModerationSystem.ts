import type { DonateEffect } from '../core/GameTypes';

export const MODERATION_BAN_LIMIT = 256;
export const MIN_DONATE_MULTIPLIER = 0.5;
export const MAX_DONATE_MULTIPLIER = 1.5;

export interface HostModerationState {
    bannedPlayerIds: Set<string>;
    disabledDonateEffects: Set<DonateEffect>;
    donateMultiplier: number;
}

export type HostModerationCommand =
    | { kind: 'kick'; playerId: string }
    | { kind: 'ban'; playerId: string }
    | { kind: 'unban'; playerId: string }
    | { kind: 'set-donate-enabled'; effect: DonateEffect; enabled: boolean }
    | { kind: 'set-donate-multiplier'; multiplier: number };

export function createHostModerationState(): HostModerationState {
    return { bannedPlayerIds: new Set(), disabledDonateEffects: new Set(), donateMultiplier: 1 };
}

export function parseHostModerationCommand(raw: string): HostModerationCommand | null {
    const command = normalize(raw);
    const playerAction = command.match(/^host\s+(kick|ban|unban)\s+(.{1,64})$/i);
    if (playerAction) {
        return {
            kind: playerAction[1].toLowerCase() as 'kick' | 'ban' | 'unban',
            playerId: playerAction[2].trim(),
        };
    }
    const donateToggle = command.match(/^host\s+qua\s+(bat|tat)\s+(heal|mana|shield|buff|cleanse|flag|station|summon|giant|co|tram|boss)$/i);
    if (donateToggle) {
        return {
            kind: 'set-donate-enabled',
            effect: donateEffect(donateToggle[2].toUpperCase()),
            enabled: donateToggle[1].toLowerCase() === 'bat',
        };
    }
    const donateRatio = command.match(/^host\s+donate\s+(\d{1,3})$/i);
    if (donateRatio) {
        return { kind: 'set-donate-multiplier', multiplier: Number(donateRatio[1]) / 100 };
    }
    return null;
}

export function banPlayer(state: HostModerationState, playerId: string): void {
    state.bannedPlayerIds.delete(playerId);
    state.bannedPlayerIds.add(playerId);
    while (state.bannedPlayerIds.size > MODERATION_BAN_LIMIT) {
        const oldest = state.bannedPlayerIds.values().next().value as string | undefined;
        if (oldest === undefined) break;
        state.bannedPlayerIds.delete(oldest);
    }
}

export function unbanPlayer(state: HostModerationState, playerId: string): boolean {
    return state.bannedPlayerIds.delete(playerId);
}

export function isPlayerBanned(state: HostModerationState, playerId: string): boolean {
    return state.bannedPlayerIds.has(playerId);
}

export function setDonateEnabled(state: HostModerationState, effect: DonateEffect, enabled: boolean): void {
    if (enabled) state.disabledDonateEffects.delete(effect);
    else state.disabledDonateEffects.add(effect);
}

export function isDonateEnabled(state: HostModerationState, effect: DonateEffect): boolean {
    return !state.disabledDonateEffects.has(effect);
}

export function setDonateMultiplier(state: HostModerationState, multiplier: number): number {
    state.donateMultiplier = Math.max(MIN_DONATE_MULTIPLIER, Math.min(MAX_DONATE_MULTIPLIER, multiplier));
    return state.donateMultiplier;
}

export function moderationSummary(state: HostModerationState): string {
    return `HOST · DONATE ${Math.round(state.donateMultiplier * 100)}% · TẮT ${state.disabledDonateEffects.size} · BAN ${state.bannedPlayerIds.size}`;
}

function donateEffect(value: string): DonateEffect {
    const aliases: Record<string, DonateEffect> = { CO: 'flag', TRAM: 'station', BOSS: 'giant' };
    return aliases[value] ?? value.toLowerCase() as DonateEffect;
}

function normalize(raw: string): string {
    return raw.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
