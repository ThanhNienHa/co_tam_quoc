export type EffectKey = 'spawn' | 'death' | 'attack' | 'heal' | 'shield' | 'station'
    | 'stun' | 'freeze' | 'attack-buff' | 'immunity' | 'level-up';

export interface EffectAssetSpec {
    key: EffectKey;
    skeletonPath: string;
    texturePath: string;
    textureName: string;
    scale: number;
    duration: number;
    loop: boolean;
    attachOffsetY: number;
    priority: number;
}

function effect(
    key: EffectKey,
    folder: string,
    file: string,
    scale: number,
    duration: number,
    loop = false,
    attachOffsetY = -4,
    priority = 2,
): EffectAssetSpec {
    return {
        key,
        skeletonPath: `effects/${folder}/${file}`,
        texturePath: `effects/${folder}/${file}/texture`,
        textureName: `${file}.png`,
        scale,
        duration,
        loop,
        attachOffsetY,
        priority,
    };
}

export const EFFECT_ASSETS: Readonly<Record<EffectKey, EffectAssetSpec>> = {
    spawn: effect('spawn', 'spawn', 'BattleSpawn', 0.22, 1.2, false, -6, 2),
    death: effect('death', 'death', 'BattleDeath', 0.22, 1.2, false, -6, 4),
    attack: effect('attack', 'attack', 'BasicAttack', 0.30, 0.7, false, -4, 1),
    heal: effect('heal', 'heal', 'HealBuff', 0.15, 1.3, false, -8, 2),
    shield: effect('shield', 'shield', 'ShieldLoop', 0.30, 6, true, -4, 3),
    station: effect('station', 'station', 'HealingStation', 0.18, 12, true, -10, 3),
    stun: effect('stun', 'stun', 'StunStatus', 0.15, 1.2, false, 28, 3),
    freeze: effect('freeze', 'freeze', 'FreezeLoop', 0.14, 3, true, -10, 3),
    'attack-buff': effect('attack-buff', 'attack-buff', 'AttackBuffLoop', 0.13, 4, true, -8, 3),
    immunity: effect('immunity', 'immunity', 'ControlImmunity', 0.14, 2, false, 10, 3),
    'level-up': effect('level-up', 'level-up', 'LevelUp', 0.13, 1.5, false, -8, 2),
};
