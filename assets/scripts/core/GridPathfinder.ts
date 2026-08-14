import { gridDistance, neighborsOf } from './BoardConfig';

export function findGridPath(
    start: number,
    goal: number,
    blocked: ReadonlySet<number>,
): number[] {
    if (start === goal) return [];

    const queue: number[] = [start];
    const previous = new Map<number, number | null>([[start, null]]);
    let closest = start;

    while (queue.length > 0) {
        const current = queue.shift()!;
        for (const next of neighborsOf(current)) {
            if (previous.has(next)) continue;
            if (blocked.has(next)) continue;

            previous.set(next, current);
            const nextDistance = gridDistance(next, goal);
            const closestDistance = gridDistance(closest, goal);
            if (nextDistance < closestDistance || (nextDistance === closestDistance && next < closest)) closest = next;
            if (next === goal) {
                return reconstructPath(previous, start, next);
            }
            queue.push(next);
        }
    }

    return reconstructPath(previous, start, closest);
}

function reconstructPath(previous: ReadonlyMap<number, number | null>, start: number, end: number): number[] {
    if (end === start) return [];
    const path: number[] = [];
    let cursor: number | null = end;
    while (cursor !== null && cursor !== start) {
        path.unshift(cursor);
        cursor = previous.get(cursor) ?? null;
    }
    return cursor === start ? path : [];
}
