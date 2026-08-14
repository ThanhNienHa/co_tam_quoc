import { cellOf } from '../core/BoardConfig';

export type MapId = 'classic' | 'river' | 'fortress';

export interface MapSpec {
    id: MapId;
    displayName: string;
    aliases: readonly string[];
    blockedCells: readonly number[];
    accent: readonly [number, number, number];
}

export const MAPS: Readonly<Record<MapId, MapSpec>> = {
    classic: {
        id: 'classic',
        displayName: 'Tam Lộ Cổ Điển',
        aliases: ['classic', 'co dien', 'tam lo'],
        blockedCells: [],
        accent: [235, 181, 62],
    },
    river: {
        id: 'river',
        displayName: 'Song Tuyến',
        aliases: ['river', 'song', 'song tuyen'],
        blockedCells: [cellOf(0, 4), cellOf(3, 4), cellOf(6, 4), cellOf(9, 4)],
        accent: [55, 190, 205],
    },
    fortress: {
        id: 'fortress',
        displayName: 'Pháo Đài Ba Điểm',
        aliases: ['fortress', 'phao dai', 'ba diem'],
        blockedCells: [cellOf(1, 3), cellOf(1, 6), cellOf(5, 3), cellOf(5, 6), cellOf(8, 3), cellOf(8, 6)],
        accent: [181, 121, 235],
    },
};

export const MAP_LIST: readonly MapSpec[] = [MAPS.classic, MAPS.river, MAPS.fortress];
