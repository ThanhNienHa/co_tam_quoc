import type { AbilityKey, Role } from '../core/GameTypes';

export type AbilityTargetSelector = 'self' | 'enemy-nearest' | 'enemy-radius' | 'enemy-line' | 'ally-lowest' | 'ally-radius';
export type ActorAbilityStatusKind = 'stun' | 'slow' | 'damage-reduction' | 'frenzy' | 'taunt' | 'cleanse' | 'sanctuary';

export interface ActorAbilityEffectSpec {
    target: AbilityTargetSelector;
    center?: 'caster' | 'target';
    radius?: number;
    maxTargets?: number;
    damage?: number;
    executeBelow?: number;
    executeMultiplier?: number;
    healingFraction?: number;
    shieldFraction?: number;
    status?: { kind: ActorAbilityStatusKind; duration: number; value?: number };
    movementSteps?: number;
}

export interface ActorAbilitySpec {
    id: string;
    name: string;
    cooldownSeconds?: number;
    energyCost?: number;
    animation: string;
    effects: readonly ActorAbilityEffectSpec[];
}

type ActorKit = Readonly<Record<AbilityKey, ActorAbilitySpec>>;

const skill = (
    id: string,
    name: string,
    animation: string,
    effects: readonly ActorAbilityEffectSpec[],
    cooldownSeconds?: number,
    energyCost?: number,
): ActorAbilitySpec => ({ id, name, animation, effects, cooldownSeconds, energyCost });

export const ACTOR_ABILITY_CATALOG: Readonly<Record<string, ActorKit>> = {
    'liu-bei': {
        Q: skill('liu-bei-q', 'Nhân Đức Kiếm', 'Attack2', [
            { target: 'enemy-line', damage: 32, maxTargets: 2, status: { kind: 'slow', duration: 0.8, value: 0.8 } },
        ], 7),
        E: skill('liu-bei-e', 'Chiêu Hiền', 'Attack', [
            { target: 'self', shieldFraction: 0.10, status: { kind: 'damage-reduction', duration: 3, value: 0.20 } },
        ], 12),
        R: skill('liu-bei-r', 'Đế Nghiệp Hưng Hán', 'Attack2', [
            { target: 'enemy-radius', radius: 1, damage: 54 },
            { target: 'ally-radius', center: 'caster', radius: 1, shieldFraction: 0.06 },
        ], undefined, 100),
    },
    'guan-yu': {
        Q: skill('guan-yu-q', 'Thanh Long Trảm', 'Attack2', [
            { target: 'enemy-nearest', radius: 1, damage: 40, status: { kind: 'stun', duration: 0.5 }, movementSteps: 2 },
        ], 6),
        E: skill('guan-yu-e', 'Võ Thánh', 'Attack2_X', [
            { target: 'self', shieldFraction: 0.07, status: { kind: 'frenzy', duration: 5, value: 1.35 } },
        ], 12),
        R: skill('guan-yu-r', 'Yển Nguyệt Luân Trảm', 'Attack2_XX', [
            { target: 'enemy-radius', center: 'caster', radius: 1, damage: 50, executeBelow: 0.30, executeMultiplier: 1.35 },
        ], undefined, 100),
    },
    'zhang-fei': {
        Q: skill('zhang-fei-q', 'Xà Mâu Chấn', 'Attack_X', [
            { target: 'enemy-nearest', radius: 1, damage: 28, status: { kind: 'stun', duration: 1 }, movementSteps: 1 },
        ], 8),
        E: skill('zhang-fei-e', 'Hổ Tướng Trấn Thủ', 'Attack', [
            { target: 'self', status: { kind: 'damage-reduction', duration: 4, value: 0.40 } },
            { target: 'ally-radius', center: 'caster', radius: 1, shieldFraction: 0.05 },
        ], 14),
        R: skill('zhang-fei-r', 'Trường Bản Nộ Hống', 'Attack_X', [
            { target: 'enemy-radius', center: 'caster', radius: 2, damage: 32, status: { kind: 'taunt', duration: 3 } },
        ], undefined, 100),
    },
    'zhao-yun': {
        Q: skill('zhao-yun-q', 'Long Thương Đột Kích', 'Attack2', [
            { target: 'enemy-nearest', radius: 1, damage: 42, movementSteps: 2 },
        ], 6),
        E: skill('zhao-yun-e', 'Thất Tiến Thất Xuất', 'Jump', [
            { target: 'enemy-nearest', radius: 1, damage: 32 },
            { target: 'self', status: { kind: 'frenzy', duration: 3, value: 1.40 } },
        ], 11),
        R: skill('zhao-yun-r', 'Long Đảm Phá Quân', 'Attack2_XX', [
            { target: 'enemy-radius', center: 'caster', radius: 1, damage: 62 },
        ], undefined, 100),
    },
    'zhuge-liang': {
        Q: skill('zhuge-liang-q', 'Bát Quái Hỏa', 'Attack_1', [{ target: 'enemy-radius', radius: 1, damage: 42 }], 7),
        E: skill('zhuge-liang-e', 'Đông Phong Băng Trận', 'Attack', [
            { target: 'enemy-radius', radius: 1, status: { kind: 'slow', duration: 3, value: 0.5 } },
        ], 13),
        R: skill('zhuge-liang-r', 'Thiên Hỏa Kỳ Môn', 'Attack_1', [{ target: 'enemy-radius', radius: 1, damage: 70 }], undefined, 100),
    },
    'hua-tuo': {
        Q: skill('hua-tuo-q', 'Thanh Nang Thuật', 'Skill1', [{ target: 'ally-lowest', radius: 3, healingFraction: 0.15 }], 6),
        E: skill('hua-tuo-e', 'Ngũ Cầm Hộ Thể', 'Skill2', [
            { target: 'ally-radius', radius: 1, shieldFraction: 0.10, status: { kind: 'cleanse', duration: 0 } },
        ], 12),
        R: skill('hua-tuo-r', 'Hồi Xuân Đại Pháp', 'Skill3', [
            { target: 'ally-radius', radius: 2, healingFraction: 0.12, status: { kind: 'sanctuary', duration: 5 } },
        ], undefined, 100),
    },
    'lu-bu': {
        Q: skill('lu-bu-q', 'Phương Thiên Kích', 'Weapon1', [{ target: 'enemy-nearest', radius: 1, damage: 44, movementSteps: 1 }], 6),
        E: skill('lu-bu-e', 'Vô Song Cuồng Chiến', 'Weapon1_X', [{ target: 'self', status: { kind: 'frenzy', duration: 5, value: 1.50 } }], 12),
        R: skill('lu-bu-r', 'Thiên Hạ Vô Song', 'Weapon1_XX', [
            { target: 'enemy-radius', center: 'caster', radius: 1, damage: 48, executeBelow: 0.30, executeMultiplier: 1.50 },
        ], undefined, 100),
    },
    'sun-shang-xiang': {
        Q: skill('sun-shang-xiang-q', 'Liên Nỗ Xuyên Tâm', 'Attack', [{ target: 'enemy-line', damage: 36, maxTargets: 2 }], 7),
        E: skill('sun-shang-xiang-e', 'Yến Phản', 'Attack', [{ target: 'self', movementSteps: 2 }], 11),
        R: skill('sun-shang-xiang-r', 'Vạn Tiễn Tề Phát', 'Attack', [{ target: 'enemy-radius', radius: 1, damage: 60 }], undefined, 100),
    },
    'cao-cao': {
        Q: skill('cao-cao-q', 'Kiếm Khí Gian Hùng', 'Skill1', [{ target: 'enemy-radius', radius: 1, damage: 38 }], 7),
        E: skill('cao-cao-e', 'Phong Vân Quỷ Kế', 'Skill2', [
            { target: 'enemy-radius', radius: 1, damage: 20, status: { kind: 'slow', duration: 2, value: 0.65 } },
        ], 12),
        R: skill('cao-cao-r', 'Bá Nghiệp Thiên Hạ', 'WindAttack', [
            { target: 'enemy-radius', radius: 1, damage: 64, status: { kind: 'stun', duration: 0.6 } },
        ], undefined, 100),
    },
    'diao-chan': {
        Q: skill('diao-chan-q', 'Liên Hoa Vũ', 'Attack2', [
            { target: 'ally-lowest', radius: 3, healingFraction: 0.14 },
            { target: 'enemy-nearest', radius: 1, status: { kind: 'slow', duration: 1.6, value: 0.75 } },
        ], 6),
        E: skill('diao-chan-e', 'Khuynh Thành Hộ Tâm', 'Attack', [
            { target: 'ally-radius', radius: 1, shieldFraction: 0.09, status: { kind: 'cleanse', duration: 0 } },
        ], 12),
        R: skill('diao-chan-r', 'Bế Nguyệt Lạc Hoa', 'Attack2', [
            { target: 'ally-radius', radius: 1, healingFraction: 0.10, status: { kind: 'sanctuary', duration: 4.5 } },
            { target: 'enemy-radius', radius: 1, status: { kind: 'slow', duration: 2.5, value: 0.6 } },
        ], undefined, 100),
    },
    'sun-ce': {
        Q: skill('sun-ce-q', 'Tiểu Bá Vương Xung Phong', 'Attack2', [
            { target: 'enemy-nearest', radius: 1, damage: 30, status: { kind: 'stun', duration: 0.4 }, movementSteps: 1 },
        ], 7),
        E: skill('sun-ce-e', 'Giang Đông Thiết Bích', 'Attack', [
            { target: 'self', status: { kind: 'damage-reduction', duration: 4, value: 0.35 } },
            { target: 'ally-radius', center: 'caster', radius: 1, shieldFraction: 0.05 },
        ], 13),
        R: skill('sun-ce-r', 'Bá Vương Đạp Lãng', 'Attack2', [
            { target: 'enemy-radius', center: 'caster', radius: 2, damage: 36, status: { kind: 'taunt', duration: 2.5 } },
        ], undefined, 100),
    },
    'zhou-yu': {
        Q: skill('zhou-yu-q', 'Xích Diễm Hỏa Cầu', 'Attack2', [{ target: 'enemy-radius', radius: 1, damage: 40 }], 8),
        E: skill('zhou-yu-e', 'Hỏa Thiêu Liên Doanh', 'Attack3', [
            { target: 'enemy-radius', radius: 1, damage: 22, status: { kind: 'slow', duration: 1, value: 0.8 } },
        ], 14),
        R: skill('zhou-yu-r', 'Đại Hỏa Xích Bích', 'Attack2', [{ target: 'enemy-radius', radius: 1, damage: 60 }], undefined, 100),
    },
};

export function actorAbilitySpec(actorKey: string, key: AbilityKey): ActorAbilitySpec | undefined {
    return ACTOR_ABILITY_CATALOG[actorKey]?.[key];
}

export function hasActorAbilityKit(actorKey: string): boolean {
    return Boolean(ACTOR_ABILITY_CATALOG[actorKey]);
}

export const ACTOR_ABILITY_KEYS = Object.keys(ACTOR_ABILITY_CATALOG);

export function expectedRoleForActor(actorKey: string): Role | undefined {
    const roles: Readonly<Record<string, Role>> = {
        'liu-bei': 'marksman', 'guan-yu': 'fighter', 'zhang-fei': 'tank', 'zhao-yun': 'fighter',
        'zhuge-liang': 'mage', 'hua-tuo': 'support', 'lu-bu': 'fighter', 'sun-shang-xiang': 'marksman',
        'cao-cao': 'mage', 'diao-chan': 'support', 'sun-ce': 'tank', 'zhou-yu': 'mage',
    };
    return roles[actorKey];
}
