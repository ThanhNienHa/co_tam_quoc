import { gridDistance } from '../core/BoardConfig';
import type { DonateEffect, ReinforcementType, UnitState } from '../core/GameTypes';
import { reinforcementForLaneCell } from '../config/ReinforcementCatalog';
import type { DonateBudgetTracker } from './DonateBudgetSystem';
import { canPlaceStructure, type StructureType } from './StructureSystem';

export interface DonateResolution {
    accepted: boolean;
    affected: UnitState[];
    message: string;
    totalApplied: number;
    summonCell?: number;
    structureType?: StructureType;
    reinforcementType?: ReinforcementType;
    giantCell?: number;
}

export interface DonateResolutionOptions {
    budget?: DonateBudgetTracker;
    nowMs?: number;
    effectiveness?: number;
}

export function resolveDonate(
    units: readonly UnitState[],
    donor: UnitState,
    effect: DonateEffect,
    targetCell?: number,
    options: DonateResolutionOptions = {},
): DonateResolution {
    const cell = targetCell ?? donor.cell;
    const nowMs = options.nowMs ?? 0;
    const baseEffectiveness = Math.max(0, options.effectiveness ?? 1);
    const spamMultiplier = effect === 'summon' || effect === 'giant'
        ? 1
        : options.budget?.beginEffect(donor.team, effect, nowMs) ?? 1;
    const effectiveness = baseEffectiveness * spamMultiplier;
    const nearby = units.filter((unit) => (
        unit.team === donor.team
        && unit.hp > 0
        && unit.controller !== 'summon'
        && gridDistance(unit.cell, cell) <= 1
    ));
    const fallback = nearby.length > 0 ? nearby : donor.hp > 0 ? [donor] : [];

    if (effect === 'heal') {
        const candidates = [...fallback]
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
            .slice(0, 5);
        const amounts = candidates.map((unit) => {
            if (options.budget) return options.budget.applyHeal(unit, effectiveness, nowMs);
            const amount = Math.min(unit.maxHp - unit.hp, unit.maxHp * 0.1 * effectiveness);
            unit.hp += amount;
            return amount;
        });
        const affected = candidates.filter((_, index) => amounts[index] > 0);
        const totalApplied = amounts.reduce((sum, amount) => sum + amount, 0);
        return {
            accepted: totalApplied > 0,
            affected,
            totalApplied,
            message: totalApplied > 0
                ? `Donate HEAL tại ô ${cell}: hồi ${Math.ceil(totalApplied)} máu cho ${affected.length} đồng minh.`
                : `Donate HEAL tại ô ${cell} không còn mục tiêu trong ngân sách hồi máu.`,
        };
    }

    if (effect === 'mana') {
        const candidates = [...fallback].sort((a, b) => b.energy - a.energy).slice(0, 3);
        const amounts = candidates.map((unit) => {
            if (options.budget) return options.budget.applyMana(unit, effectiveness, nowMs);
            const amount = Math.min(100 - unit.energy, 6 * effectiveness);
            unit.energy += amount;
            return amount;
        });
        const affected = candidates.filter((_, index) => amounts[index] > 0);
        const totalApplied = amounts.reduce((sum, amount) => sum + amount, 0);
        return {
            accepted: totalApplied > 0,
            affected,
            totalApplied,
            message: totalApplied > 0
                ? `Donate MANA tại ô ${cell}: thêm ${Math.ceil(totalApplied)} năng lượng.`
                : `Donate MANA tại ô ${cell} đã chạm giới hạn nhận năng lượng.`,
        };
    }

    if (effect === 'shield') {
        const affected = [...fallback].slice(0, 5);
        let totalApplied = 0;
        affected.forEach((unit) => {
            const before = unit.shield;
            unit.shield = Math.max(unit.shield, unit.maxHp * 0.05 * effectiveness);
            totalApplied += unit.shield - before;
        });
        return {
            accepted: totalApplied > 0,
            affected: affected.filter((unit) => unit.shield > 0),
            totalApplied,
            message: `Donate SHIELD tại ô ${cell}: tạo khiên cho ${affected.length} tướng.`,
        };
    }

    if (effect === 'buff') {
        const affected = [...fallback].slice(0, 5);
        affected.forEach((unit) => {
            unit.buffDamage = Math.max(unit.buffDamage, 0.06 * effectiveness);
            unit.buffRemaining = 8;
        });
        return {
            accepted: affected.length > 0,
            affected,
            totalApplied: affected.length * 0.06 * effectiveness,
            message: `Donate BUFF tại ô ${cell}: tăng sát thương trong 8 giây.`,
        };
    }

    if (effect === 'cleanse') {
        const affected = [...fallback].slice(0, 5);
        affected.forEach((unit) => {
            unit.slowRemaining = 0;
            unit.stunRemaining *= 0.5;
        });
        return {
            accepted: affected.length > 0,
            affected,
            totalApplied: affected.length,
            message: `Donate CLEANSE tại ô ${cell}: thanh tẩy ${affected.length} đồng minh.`,
        };
    }

    if (effect === 'flag' || effect === 'station') {
        if (!canPlaceStructure(cell)) {
            return {
                accepted: false,
                affected: [],
                totalApplied: 0,
                message: 'Không thể đặt công trình sát nhà chính.',
            };
        }
        const cooldown = options.budget?.structureCooldownRemainingSeconds(donor.team, effect, nowMs) ?? 0;
        if (cooldown > 0) {
            return {
                accepted: false,
                affected: [],
                totalApplied: 0,
                message: `Công trình này còn hồi ${Math.ceil(cooldown)} giây.`,
            };
        }
        return {
            accepted: true,
            affected: [],
            totalApplied: 0,
            structureType: effect,
            message: effect === 'flag'
                ? `Cờ Chiến Đấu được dựng tại ô ${cell}.`
                : `Trạm Hồi Phục được dựng tại ô ${cell}.`,
        };
    }

    if (effect === 'giant') {
        return {
            accepted: true,
            affected: [],
            totalApplied: 0,
            giantCell: cell,
            message: `Đang chuẩn bị Chiến Thú Khổng Lồ tại đường ${cell}.`,
        };
    }

    const existingSummon = units.some((unit) => (
        unit.team === donor.team
        && unit.controller === 'summon'
        && unit.reinforcementType !== 'giant-beast'
        && unit.hp > 0
    ));
    if (existingSummon || (options.budget && !options.budget.canSummon(donor.team, nowMs))) {
        return {
            accepted: false,
            affected: [],
            totalApplied: 0,
            message: existingSummon
                ? 'Phe đã có một quân tiếp viện đang hoạt động.'
                : 'Quân tiếp viện của phe đang hồi chiêu.',
        };
    }
    options.budget?.recordSummon(donor.team, nowMs);
    return {
        accepted: true,
        affected: [],
        totalApplied: 0,
        summonCell: cell,
        reinforcementType: reinforcementForLaneCell(cell),
        message: `QUÂN TIẾP VIỆN xuất hiện và tiến tới ô ${cell}.`,
    };
}
