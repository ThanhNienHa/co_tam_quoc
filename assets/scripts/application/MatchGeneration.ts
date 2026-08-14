export function isCurrentMatchGeneration(captured: number, current: number): boolean {
    return Number.isFinite(captured) && Number.isFinite(current) && captured === current;
}
