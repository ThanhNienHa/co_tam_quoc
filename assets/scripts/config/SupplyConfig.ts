import type { DonateEffect } from '../core/GameTypes';

export const SUPPLY_GAIN_BY_EFFECT: Readonly<Record<DonateEffect, number>> = {
    heal: 5,
    mana: 5,
    shield: 8,
    buff: 8,
    cleanse: 8,
    flag: 15,
    station: 15,
    summon: 25,
    giant: 25,
};

export const SUPPLY_VOTE_DURATION_SECONDS = 5;
