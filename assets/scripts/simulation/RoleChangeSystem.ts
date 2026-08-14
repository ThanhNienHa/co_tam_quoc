import { configureUnitRole } from '../config/RosterConfig';
import type { Role, UnitState } from '../core/GameTypes';

export type RoleChangeResult =
    | { accepted: true; message: string }
    | { accepted: false; reason: 'alive' | 'used'; message: string };

export function changeRoleWhileDead(unit: UnitState, role: Role): RoleChangeResult {
    if (unit.hp > 0) {
        return { accepted: false, reason: 'alive', message: 'Chỉ được đổi vai trò khi đang chờ hồi sinh.' };
    }
    if (unit.roleChangesRemaining <= 0) {
        return { accepted: false, reason: 'used', message: 'Bạn đã dùng lượt đổi vai trò trong trận này.' };
    }
    configureUnitRole(unit, role);
    unit.energy = 0;
    unit.roleChangesRemaining -= 1;
    return { accepted: true, message: `Đã đổi sang ${role}; áp dụng khi hồi sinh.` };
}
