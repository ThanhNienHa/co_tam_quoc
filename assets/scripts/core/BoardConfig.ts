export const BOARD_COLS = 10;
export const BOARD_ROWS = 10;
export const BOARD_CELLS = BOARD_COLS * BOARD_ROWS;
export const BOARD_CELL_SIZE = 68;
export const BOARD_CELL_HEIGHT = 100;

export const BLUE_BASE_CELL = 51;
export const RED_BASE_CELL = 60;
export const CONTROL_CELLS = [cellOf(2, 2), cellOf(5, 5), cellOf(8, 8)] as const;
export const MVP_CONTROL_CELL = 56;

export function rowOf(cell: number): number {
    return Math.floor((cell - 1) / BOARD_COLS);
}

export function colOf(cell: number): number {
    return (cell - 1) % BOARD_COLS;
}

export function cellOf(row: number, col: number): number {
    return row * BOARD_COLS + col + 1;
}

export function isValidCell(cell: number): boolean {
    return Number.isInteger(cell) && cell >= 1 && cell <= BOARD_CELLS;
}

export function gridDistance(a: number, b: number): number {
    return Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b));
}

export function neighborsOf(cell: number): number[] {
    const row = rowOf(cell);
    const col = colOf(cell);
    const candidates = [
        [row - 1, col],
        [row + 1, col],
        [row, col - 1],
        [row, col + 1],
    ];

    return candidates
        .filter(([candidateRow, candidateCol]) => (
            candidateRow >= 0
            && candidateRow < BOARD_ROWS
            && candidateCol >= 0
            && candidateCol < BOARD_COLS
        ))
        .map(([candidateRow, candidateCol]) => cellOf(candidateRow, candidateCol));
}
