import type { Role } from '../core/GameTypes';

export interface RoleHudSpec {
    symbol: string;
    color: readonly [number, number, number];
}

export const ROLE_HUD: Readonly<Record<Role, RoleHudSpec>> = {
    tank: { symbol: 'T', color: [78, 181, 255] },
    fighter: { symbol: 'F', color: [255, 132, 72] },
    marksman: { symbol: 'AD', color: [255, 211, 72] },
    mage: { symbol: 'M', color: [182, 112, 255] },
    support: { symbol: 'S', color: [80, 218, 156] },
};

export const UNIT_HUD_MAX_NAME_LENGTH = 10;
export const UNIT_HUD_MAX_STATUSES = 3;

// Presentation-only tuning for the portrait board. Keep the bars inside the
// existing 76px nameplate while giving HP and mana enough thickness to survive
// the 720x1558 design scaling down to a phone viewport.
export const UNIT_HUD_BAR_WIDTH = 70;
export const UNIT_HUD_HP_BAR_Y = 36.5;
export const UNIT_HUD_HP_BAR_HEIGHT = 8;
export const UNIT_HUD_ENERGY_BAR_Y = 29;
export const UNIT_HUD_ENERGY_BAR_HEIGHT = 7;
export const UNIT_HUD_SKILL_GLOW_PADDING = 4;
export const UNIT_HUD_SKILL_GLOW_ALPHA = 96;
export const UNIT_HUD_SKILL_GLOW_STROKE_ALPHA = 180;
