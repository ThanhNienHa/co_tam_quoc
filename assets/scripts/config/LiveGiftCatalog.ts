export interface LiveGiftCommandSpec {
    aliases: readonly string[];
    command: string;
}

export const LIVE_GIFT_COMMANDS: readonly LiveGiftCommandSpec[] = [
    { aliases: ['rose', 'hoa hong', '5655'], command: 'heal' },
    { aliases: ['heart', 'heart me', 'trai tim'], command: 'mana' },
    { aliases: ['shield', 'khien'], command: 'shield' },
    { aliases: ['fire', 'lua'], command: 'buff' },
    { aliases: ['lion', 'su tu'], command: 'summon giua' },
    { aliases: ['dragon', 'rong', 'goi rong', 'long vuong', 'boss'], command: 'boss giua' },
];

export function commandForLiveGift(giftId: string, giftName?: string): string | undefined {
    const candidates = [giftId, giftName ?? ''].map(normalizeGiftKey).filter(Boolean);
    return LIVE_GIFT_COMMANDS.find((spec) => (
        spec.aliases.some((alias) => candidates.indexOf(normalizeGiftKey(alias)) >= 0)
    ))?.command;
}

function normalizeGiftKey(value: string): string {
    return value
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}
