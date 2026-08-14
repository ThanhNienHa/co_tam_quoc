import type { AbilityKey } from '../core/GameTypes';

export interface PrioritizedItem {
    priority: number;
}

export function abilityOverlayPriority(ability: AbilityKey): number {
    return ability === 'R' ? 3 : ability === 'E' ? 2 : 1;
}

export function oldestLowestPriorityIndex(items: readonly PrioritizedItem[]): number {
    if (items.length === 0) return -1;
    let selectedIndex = 0;
    let selectedPriority = items[0].priority;
    for (let index = 1; index < items.length; index += 1) {
        if (items[index].priority >= selectedPriority) continue;
        selectedIndex = index;
        selectedPriority = items[index].priority;
    }
    return selectedIndex;
}
