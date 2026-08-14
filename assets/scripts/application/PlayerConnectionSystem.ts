import type { UnitState } from '../core/GameTypes';

export const DISCONNECT_GRACE_SECONDS = 15;

export type HostConnectionCommand = { kind: 'offline' | 'online'; playerId: string };

export function parseHostConnectionCommand(raw: string): HostConnectionCommand | null {
    const command = raw.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const match = command.match(/^host\s+(offline|online)\s+(.{1,64})$/);
    return match ? { kind: match[1] as 'offline' | 'online', playerId: match[2].trim() } : null;
}

export function markDisconnected(unit: UnitState): boolean {
    if (unit.controller !== 'viewer' || !unit.isOnline) return false;
    unit.isOnline = false;
    unit.disconnectRemaining = DISCONNECT_GRACE_SECONDS;
    return true;
}

export function markReconnected(unit: UnitState): boolean {
    if (unit.controller !== 'viewer' || unit.isOnline) return false;
    unit.isOnline = true;
    unit.disconnectRemaining = 0;
    return true;
}

export function tickDisconnectedPlayers(units: readonly UnitState[], dt: number): UnitState[] {
    const expired: UnitState[] = [];
    const safeDt = Math.max(0, dt);
    units.forEach((unit) => {
        if (unit.controller !== 'viewer' || unit.isOnline || unit.disconnectRemaining <= 0) return;
        unit.disconnectRemaining = Math.max(0, unit.disconnectRemaining - safeDt);
        if (unit.disconnectRemaining <= 0) expired.push(unit);
    });
    return expired;
}
