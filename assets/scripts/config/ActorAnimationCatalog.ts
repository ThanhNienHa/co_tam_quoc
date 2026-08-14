export type ActorAnimationIntent = 'Stand' | 'Run' | 'Attack' | 'Die' | 'Spawn' | 'AbilityQ' | 'AbilityE' | 'AbilityR' | 'Win';

type ActorAnimationMap = Readonly<Partial<Record<ActorAnimationIntent, string>>>;

export const ACTOR_ANIMATIONS: Readonly<Record<string, ActorAnimationMap>> = {
    'liu-bei': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack2', AbilityE: 'Attack', AbilityR: 'Attack2' },
    'guan-yu': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack2', AbilityE: 'Attack2_X', AbilityR: 'Attack2_XX', Win: 'Win2' },
    'zhang-fei': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack_X', AbilityE: 'Attack', AbilityR: 'Attack_X' },
    'cao-cao': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Skill1', AbilityE: 'Skill2', AbilityR: 'WindAttack' },
    'lu-bu': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Weapon1', AbilityE: 'Weapon1_X', AbilityR: 'Weapon1_XX' },
    'sun-shang-xiang': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack', AbilityE: 'Attack', AbilityR: 'Attack' },
    'zhao-yun': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack2', AbilityE: 'Jump', AbilityR: 'Attack2_XX' },
    'zhuge-liang': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack_1', AbilityE: 'Attack', AbilityR: 'Attack_1' },
    'hua-tuo': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Skill1', AbilityE: 'Skill2', AbilityR: 'Skill3' },
    'diao-chan': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack2', AbilityE: 'Attack', AbilityR: 'Attack2' },
    'sun-ce': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack2', AbilityE: 'Attack', AbilityR: 'Attack2' },
    'zhou-yu': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Die: 'Die', AbilityQ: 'Attack2', AbilityE: 'Attack3', AbilityR: 'Attack2' },
    'neutral-boss': { Stand: 'Stand', Attack: 'Attack', Spawn: 'Birth', AbilityQ: 'Skill2', AbilityE: 'Skill10', AbilityR: 'Skill24', Die: 'Die' },
    'giant-beast': { Stand: 'Stand', Run: 'Run', Attack: 'Attack', Spawn: 'Birth', AbilityQ: 'Skill2', AbilityE: 'Skill4', AbilityR: 'Skill7', Die: 'Die' },
    // Boss variants are on-demand assets; every intent maps to an authored Spine timeline.
    'ao-shun': { Stand: 'Stand', Run: 'Stand', Attack: 'Attack', Spawn: 'Birth', AbilityQ: 'Skill3', AbilityE: 'Skill10', AbilityR: 'Skill19', Die: 'Die' },
    'ghostfire-qilin': { Stand: 'Stand', Run: 'Run', Attack: 'Skill1', Spawn: 'Skill1_X', AbilityQ: 'Skill2', AbilityE: 'Skill4', AbilityR: 'Skill6', Die: 'Die' },
    'ao-qin': { Stand: 'Stand', Run: 'Stand', Attack: 'Attack', Spawn: 'Birth', AbilityQ: 'Skill5', AbilityE: 'Skill16', AbilityR: 'Skill32', Die: 'Die' },
};

export function actorAnimation(actorKey: string, intent: string): string | undefined {
    return ACTOR_ANIMATIONS[actorKey]?.[intent as ActorAnimationIntent];
}
