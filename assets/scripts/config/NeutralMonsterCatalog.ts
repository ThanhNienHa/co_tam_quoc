/**
 * Pure data for neutral boss/dragon visuals.  The simulation owns only the
 * selected key; Cocos presentation resolves the matching recovered Spine
 * asset through ActorCatalog.  Keeping this list engine-free also lets the
 * headless authority validate host commands and snapshots identically.
 */
export const NEUTRAL_MONSTER_ACTOR_KEYS = [
    'neutral-boss',
    'ao-shun',
    'ghostfire-qilin',
    'ao-qin',
] as const;

export type NeutralMonsterActorKey = typeof NEUTRAL_MONSTER_ACTOR_KEYS[number];

export interface NeutralMonsterSpec {
    key: NeutralMonsterActorKey;
    displayName: string;
    aliases: readonly string[];
}

export const DEFAULT_NEUTRAL_MONSTER_ACTOR: NeutralMonsterActorKey = 'neutral-boss';

export const NEUTRAL_MONSTERS: Readonly<Record<NeutralMonsterActorKey, NeutralMonsterSpec>> = {
    'neutral-boss': {
        key: 'neutral-boss',
        displayName: 'BOSS TRUNG TÂM',
        aliases: ['boss', 'ao guang', 'ao-guang', 'long vuong'],
    },
    'ao-shun': {
        key: 'ao-shun',
        displayName: 'LONG BĂNG AO THUẬN',
        aliases: ['ao shun', 'ao-shun', 'long bang', 'bang long'],
    },
    'ghostfire-qilin': {
        key: 'ghostfire-qilin',
        displayName: 'KỲ LÂN U HỎA',
        aliases: ['qilin', 'ky lan', 'ky lan u hoa', 'ghostfire', 'ghostfire qilin'],
    },
    'ao-qin': {
        key: 'ao-qin',
        displayName: 'HỎA LONG AO KHÂM',
        aliases: ['ao qin', 'ao-qin', 'hoa long', 'hoa long ao kham'],
    },
};

export function isNeutralMonsterActor(value: unknown): value is NeutralMonsterActorKey {
    return typeof value === 'string' && (NEUTRAL_MONSTER_ACTOR_KEYS as readonly string[]).includes(value);
}

export function neutralMonsterActorFromAlias(value: string): NeutralMonsterActorKey | null {
    const normalized = value.trim().toLowerCase().replace(/\s+/g, ' ');
    for (const spec of Object.values(NEUTRAL_MONSTERS)) {
        if (spec.aliases.includes(normalized)) return spec.key;
    }
    return null;
}
