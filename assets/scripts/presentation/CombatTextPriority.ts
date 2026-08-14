export type CombatTextKind = 'damage' | 'critical' | 'heal' | 'status' | 'ability' | 'kill';

export const COMBAT_TEXT_PRIORITY: Readonly<Record<CombatTextKind, number>> = {
    damage: 1,
    critical: 2,
    heal: 2,
    status: 3,
    ability: 3,
    kill: 4,
};

export interface CombatTextSlotState {
    active: boolean;
    priority: number;
    sequence: number;
}

export function selectCombatTextSlot(
    slots: readonly CombatTextSlotState[],
    incomingPriority: number,
    capacity: number,
): number {
    const limit = Math.max(0, Math.min(slots.length, Math.floor(capacity)));
    for (let index = 0; index < limit; index += 1) {
        if (!slots[index].active) return index;
    }
    let selected = -1;
    for (let index = 0; index < limit; index += 1) {
        const candidate = slots[index];
        const current = selected >= 0 ? slots[selected] : undefined;
        if (!current
            || candidate.priority < current.priority
            || (candidate.priority === current.priority && candidate.sequence < current.sequence)) {
            selected = index;
        }
    }
    if (selected < 0 || slots[selected].priority > incomingPriority) return -1;
    return selected;
}
