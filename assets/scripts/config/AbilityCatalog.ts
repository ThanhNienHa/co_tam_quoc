import type { AbilityKey, Role } from '../core/GameTypes';

export interface AbilitySpec {
    id: string;
    name: string;
    cooldownSeconds?: number;
    energyCost?: number;
    damage?: number;
    radius?: number;
    durationSeconds?: number;
    animation: string;
}

type RoleAbilityCatalog = Readonly<Record<AbilityKey, AbilitySpec>>;

export const ABILITY_CATALOG: Readonly<Record<Role, RoleAbilityCatalog>> = {
    tank: {
        Q: { id: 'tank-shield-bash', name: 'Khiên Chấn', cooldownSeconds: 8, damage: 26, radius: 0, durationSeconds: 0.8, animation: 'Attack2' },
        E: { id: 'tank-fortress', name: 'Thành Trì', cooldownSeconds: 14, durationSeconds: 4, animation: 'Stand' },
        R: { id: 'tank-immovable', name: 'Không Thể Lay Chuyển', energyCost: 100, radius: 2, durationSeconds: 3, animation: 'Win' },
    },
    fighter: {
        Q: { id: 'fighter-charge', name: 'Xung Kích', cooldownSeconds: 6, damage: 36, radius: 0, animation: 'Attack2' },
        E: { id: 'fighter-frenzy', name: 'Cuồng Chiến', cooldownSeconds: 12, durationSeconds: 4, animation: 'Win' },
        R: { id: 'fighter-sweep', name: 'Càn Quét', energyCost: 100, damage: 42, radius: 1, animation: 'Attack2' },
    },
    marksman: {
        Q: { id: 'marksman-piercing-shot', name: 'Xuyên Tâm', cooldownSeconds: 7, damage: 34, radius: 0, animation: 'Attack2' },
        E: { id: 'marksman-retreat', name: 'Lùi Chiến Thuật', cooldownSeconds: 11, animation: 'Run' },
        R: { id: 'marksman-arrow-rain', name: 'Mưa Tên', energyCost: 100, damage: 58, radius: 1, animation: 'Win' },
    },
    mage: {
        Q: { id: 'mage-fireball', name: 'Hỏa Cầu', cooldownSeconds: 7, damage: 40, radius: 1, animation: 'Attack2' },
        E: { id: 'mage-frost-field', name: 'Băng Vực', cooldownSeconds: 13, radius: 1, durationSeconds: 3, animation: 'Attack2' },
        R: { id: 'mage-meteor', name: 'Thiên Thạch', energyCost: 100, damage: 68, radius: 1, animation: 'Win' },
    },
    support: {
        Q: { id: 'support-restore', name: 'Hồi Phục', cooldownSeconds: 6, animation: 'Attack2' },
        E: { id: 'support-cleanse', name: 'Thanh Tẩy', cooldownSeconds: 12, radius: 1, animation: 'Attack2' },
        R: { id: 'support-sanctuary', name: 'Thánh Địa', energyCost: 100, radius: 1, durationSeconds: 5, animation: 'Win' },
    },
};

export function abilitySpec(role: Role, key: AbilityKey): AbilitySpec {
    return ABILITY_CATALOG[role][key];
}
