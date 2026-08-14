import { BOARD_CELLS } from '../core/BoardConfig';

export interface VisualCellReservation {
    unitId: string;
    remaining: number;
}

/**
 * Tracks short-lived visual occupancy while actors tween out of a cell.
 * Authoritative movement remains in the simulation; this presentation-side
 * tracker only prevents a later visual node from entering the same cell until
 * the earlier death/push/move tween has finished.
 */
export class VisualCellReservationTracker {
    private readonly reservations = new Map<number, VisualCellReservation>();

    constructor(private readonly cellCount = BOARD_CELLS) {}

    reserve(cell: number, unitId: string, duration: number): boolean {
        if (!Number.isInteger(cell) || cell < 1 || cell > this.cellCount || !unitId) return false;
        const safeDuration = Number.isFinite(duration) ? Math.max(0.08, duration) : 0.08;
        const current = this.reservations.get(cell);
        if (current && current.unitId !== unitId) return false;
        this.reservations.set(cell, {
            unitId,
            remaining: Math.max(current?.remaining ?? 0, safeDuration),
        });
        return true;
    }

    update(dt: number): void {
        const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
        if (safeDt <= 0) return;
        this.reservations.forEach((reservation, cell) => {
            reservation.remaining -= safeDt;
            if (reservation.remaining <= 0) this.reservations.delete(cell);
        });
    }

    isReserved(cell: number, exceptUnitId?: string): boolean {
        const reservation = this.reservations.get(cell);
        return reservation !== undefined && reservation.unitId !== exceptUnitId;
    }

    forEach(callback: (cell: number, reservation: VisualCellReservation) => void): void {
        this.reservations.forEach((reservation, cell) => callback(cell, reservation));
    }

    clear(): void {
        this.reservations.clear();
    }

    get size(): number {
        return this.reservations.size;
    }
}
