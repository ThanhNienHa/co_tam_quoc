import { DONATE_BALANCE } from '../config/DonateBalanceConfig';
import { STRUCTURES, type StructureType } from '../config/StructureCatalog';
import type { DonateEffect, Team, UnitState } from '../core/GameTypes';

interface TimedAmount {
    atMs: number;
    amount: number;
}

export class DonateBudgetTracker {
    private readonly healByUnit = new Map<string, TimedAmount[]>();
    private readonly manaByUnit = new Map<string, TimedAmount[]>();
    private readonly recentEffectsByTeam = new Map<string, number[]>();
    private readonly summonAtByTeam = new Map<Team, number>();
    private readonly structureAtByTeam = new Map<string, number>();

    beginEffect(team: Team, effect: DonateEffect, nowMs: number): number {
        const key = `${team}:${effect}`;
        const history = this.recentEffectsByTeam.get(key) ?? [];
        const recent = history.filter((atMs) => nowMs - atMs < DONATE_BALANCE.spam.recoveryWindowMs);
        const multiplier = Math.max(
            DONATE_BALANCE.spam.minimumMultiplier,
            1 - recent.length * DONATE_BALANCE.spam.reductionPerRecentUse,
        );
        recent.push(nowMs);
        this.recentEffectsByTeam.set(key, recent.slice(-8));
        return multiplier;
    }

    applyHeal(unit: UnitState, effectiveness: number, nowMs: number): number {
        const config = DONATE_BALANCE.heal;
        const history = this.prune(this.healByUnit.get(unit.id), nowMs);
        const tenSecondUsed = this.sumSince(history, nowMs - 10_000);
        const sixtySecondUsed = this.sumSince(history, nowMs - 60_000);
        const requested = unit.maxHp * config.fractionPerUse * Math.max(0, effectiveness);
        const allowed = Math.max(0, Math.min(
            requested,
            unit.maxHp - unit.hp,
            unit.maxHp * config.tenSecondFractionCap - tenSecondUsed,
            unit.maxHp * config.sixtySecondFractionCap - sixtySecondUsed,
        ));
        if (allowed > 0) {
            unit.hp += allowed;
            history.push({ atMs: nowMs, amount: allowed });
            this.healByUnit.set(unit.id, history.slice(-16));
        }
        return allowed;
    }

    applyMana(unit: UnitState, effectiveness: number, nowMs: number): number {
        const config = DONATE_BALANCE.mana;
        const history = this.prune(this.manaByUnit.get(unit.id), nowMs);
        const tenSecondUsed = this.sumSince(history, nowMs - 10_000);
        const sixtySecondUsed = this.sumSince(history, nowMs - 60_000);
        const requested = config.amountPerUse * Math.max(0, effectiveness);
        const allowed = Math.max(0, Math.min(
            requested,
            100 - unit.energy,
            config.tenSecondCap - tenSecondUsed,
            config.sixtySecondCap - sixtySecondUsed,
        ));
        if (allowed > 0) {
            unit.energy += allowed;
            history.push({ atMs: nowMs, amount: allowed });
            this.manaByUnit.set(unit.id, history.slice(-16));
        }
        return allowed;
    }

    canSummon(team: Team, nowMs: number): boolean {
        const previous = this.summonAtByTeam.get(team);
        return previous === undefined || nowMs - previous >= DONATE_BALANCE.summon.teamCooldownMs;
    }

    recordSummon(team: Team, nowMs: number): void {
        this.summonAtByTeam.set(team, nowMs);
    }

    structureCooldownRemainingSeconds(team: Team, type: StructureType, nowMs: number): number {
        const previous = this.structureAtByTeam.get(`${team}:${type}`);
        if (previous === undefined) return 0;
        return Math.max(0, STRUCTURES[type].teamCooldownSeconds - (nowMs - previous) / 1000);
    }

    recordStructure(team: Team, type: StructureType, nowMs: number): void {
        this.structureAtByTeam.set(`${team}:${type}`, nowMs);
    }

    clear(): void {
        this.healByUnit.clear();
        this.manaByUnit.clear();
        this.recentEffectsByTeam.clear();
        this.summonAtByTeam.clear();
        this.structureAtByTeam.clear();
    }

    private prune(history: TimedAmount[] | undefined, nowMs: number): TimedAmount[] {
        return (history ?? []).filter((entry) => nowMs - entry.atMs < 60_000);
    }

    private sumSince(history: readonly TimedAmount[], cutoffMs: number): number {
        return history.reduce((total, entry) => total + (entry.atMs >= cutoffMs ? entry.amount : 0), 0);
    }
}
