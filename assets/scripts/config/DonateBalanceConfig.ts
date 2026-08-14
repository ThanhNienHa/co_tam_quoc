export const DONATE_BALANCE = {
    heal: {
        fractionPerUse: 0.10,
        tenSecondFractionCap: 0.10,
        sixtySecondFractionCap: 0.25,
    },
    mana: {
        amountPerUse: 6,
        tenSecondCap: 15,
        sixtySecondCap: 30,
    },
    spam: {
        recoveryWindowMs: 20_000,
        reductionPerRecentUse: 0.15,
        minimumMultiplier: 0.55,
    },
    summon: {
        teamCooldownMs: 60_000,
    },
} as const;
