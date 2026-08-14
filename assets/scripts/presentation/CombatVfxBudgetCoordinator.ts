import { ADAPTIVE_VFX_BUDGET } from '../config/PerformanceBudget';
import type { VfxQualityTier } from './PerformanceGovernor';
import { BasicProjectileView } from './BasicProjectileView';
import { CombatFxView } from './CombatFxView';
import { EffectView } from './EffectView';
import { SkillOverlayView } from './SkillOverlayView';
import { UnitView } from './UnitView';
import { BoundedFeedbackScheduler } from './BoundedFeedbackScheduler';

export interface CombatVfxBudgetViews {
    effects: EffectView;
    skillOverlays: SkillOverlayView;
    basicProjectiles: BasicProjectileView;
    combatFx: CombatFxView;
    unitView: UnitView;
    feedbackScheduler: BoundedFeedbackScheduler;
}

export interface CombatVfxTiming {
    simulationRefreshSeconds: number;
    ambientRefreshSeconds: number;
}

/**
 * Applies one adaptive VFX tier to every presentation pool as a single
 * bounded operation. Gameplay orchestration only receives the two timing
 * values it needs; it does not know individual pool capacities.
 */
export class CombatVfxBudgetCoordinator {
    constructor(private readonly views: CombatVfxBudgetViews) {}

    apply(tier: VfxQualityTier): CombatVfxTiming {
        const budget = ADAPTIVE_VFX_BUDGET[tier];
        this.views.effects.setRuntimeCapacity(budget.attachedEffects);
        this.views.skillOverlays.setRuntimeCapacity(budget.skillOverlays, budget.pendingSkillOverlays);
        this.views.basicProjectiles.setRuntimeCapacity(budget.basicProjectiles);
        this.views.combatFx.setRuntimeCapacity(budget.proceduralEffects, budget.combatTexts);
        this.views.unitView.setAmbientRefreshSeconds(budget.ambientRefreshSeconds);
        this.views.feedbackScheduler.setRuntimeCapacity(budget.feedbackCallbacks);
        return {
            simulationRefreshSeconds: budget.simulationRefreshSeconds,
            ambientRefreshSeconds: budget.ambientRefreshSeconds,
        };
    }
}
