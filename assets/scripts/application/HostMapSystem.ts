import { MAP_LIST, type MapId } from '../config/MapCatalog';
import type { MatchState } from '../simulation/MatchState';

export interface HostMapResult {
    accepted: boolean;
    mapId: MapId;
    message: string;
}

export function parseHostMapCommand(raw: string): MapId | null {
    const command = raw.trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .toLowerCase();
    const match = command.match(/^host\s+(?:map|ban do)\s+(.{1,32})$/);
    if (!match) return null;
    const requested = match[1].trim();
    return MAP_LIST.find((map) => map.id === requested || map.aliases.includes(requested))?.id ?? null;
}

export function selectHostMap(state: MatchState, mapId: MapId): HostMapResult {
    if (state.phase !== 'lobby') {
        return { accepted: false, mapId: state.mapId, message: 'Chỉ được đổi bản đồ khi đang ở Sảnh chờ.' };
    }
    state.mapId = mapId;
    const map = MAP_LIST.find((candidate) => candidate.id === mapId)!;
    return { accepted: true, mapId, message: `Host đã chọn bản đồ ${map.displayName}.` };
}
