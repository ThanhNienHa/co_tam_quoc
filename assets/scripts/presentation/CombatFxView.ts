import { Color, Graphics, Label, Node, Tween, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import type { DonateEffect, Team } from '../core/GameTypes';
import {
    COMBAT_RENDER_BUDGET,
    COMBAT_TEXT_TUNING,
    type CombatTextDiagnostics,
    type VfxPoolDiagnostics,
} from '../config/PerformanceBudget';
import { COMBAT_TEXT_PRIORITY, selectCombatTextSlot } from './CombatTextPriority';
import type { SkillReceiveFeedbackCue } from '../config/SkillReceiveFeedbackCatalog';

const HEAL_COLOR = new Color(88, 247, 164, 255);
const SHIELD_COLOR = new Color(102, 222, 255, 255);
const MANA_COLOR = new Color(192, 108, 255, 255);
const BLUE_ULTIMATE_COLOR = new Color(72, 192, 255, 255);
const RED_ULTIMATE_COLOR = new Color(255, 83, 105, 255);
const DAMAGE_COLOR = new Color(255, 246, 238, 255);
const CRITICAL_COLOR = new Color(255, 220, 92, 255);
const HEAL_NUMBER_COLOR = new Color(93, 242, 156, 255);
const STATUS_COLORS = {
    stun: new Color(255, 204, 61, 255),
    slow: new Color(92, 155, 255, 255),
    'damage-reduction': new Color(84, 221, 255, 255),
    frenzy: new Color(255, 84, 66, 255),
    taunt: new Color(255, 126, 76, 255),
    cleanse: new Color(104, 244, 177, 255),
    sanctuary: new Color(255, 235, 132, 255),
} as const;
type CombatStatusKind = keyof typeof STATUS_COLORS;
const STATUS_LABELS: Readonly<Record<CombatStatusKind, string>> = {
    stun: 'CHOÁNG',
    slow: 'CHẬM',
    'damage-reduction': 'PHÒNG THỦ',
    frenzy: 'CUỒNG NỘ',
    taunt: 'KHIÊU KHÍCH',
    cleanse: 'THANH TẨY',
    sanctuary: 'BẤT TỬ',
};
const STATUS_TEXT_LANES = [
    { x: -80, y: 8 },
    { x: 80, y: 8 },
    { x: -80, y: 72 },
    { x: 80, y: 72 },
    // Dense center-lane fights can exhaust the four close lanes. These wider
    // and lower/upper fallbacks keep status words away from each other and
    // from damage numbers without creating new nodes or particles.
    { x: -144, y: 8 },
    { x: 144, y: 8 },
    { x: -144, y: 72 },
    { x: 144, y: 72 },
    { x: -80, y: -56 },
    { x: 80, y: -56 },
    { x: -80, y: 120 },
    { x: 80, y: 120 },
] as const;
const STATUS_TEXT_WIDTH = 64;
const STATUS_TEXT_HEIGHT = 28;
const STATUS_TEXT_GAP = 8;
const ABILITY_TEXT_WIDTH = 148;
const ABILITY_TEXT_HEIGHT = 30;
const ABILITY_TEXT_GAP = 8;
const COMBAT_TEXT_WIDTH = 90;
const COMBAT_TEXT_HEIGHT = 42;
const COMBAT_TEXT_GAP = 8;
const DAMAGE_TEXT_LANES = [
    { x: 0, y: 30 },
    { x: -52, y: 30 },
    { x: 52, y: 30 },
    { x: 0, y: 78 },
    { x: -52, y: 78 },
    { x: 52, y: 78 },
    { x: 0, y: 126 },
    { x: -52, y: 126 },
    { x: 52, y: 126 },
    { x: 0, y: -18 },
] as const;
const ABILITY_TEXT_LANES = [
    { x: 0, y: 94 },
    { x: -74, y: 94 },
    { x: 74, y: 94 },
    { x: 0, y: 128 },
    { x: -74, y: 128 },
    { x: 74, y: 128 },
] as const;

interface FxSlot {
    node: Node;
    graphics: Graphics;
    opacity: UIOpacity;
}

interface TextSlot {
    node: Node;
    label: Label;
    opacity: UIOpacity;
    active: boolean;
    priority: number;
    sequence: number;
    mergeKind?: 'damage' | 'critical' | 'heal';
    mergeAtMs: number;
    mergeX: number;
    mergeY: number;
}

export class CombatFxView {
    private readonly slots: FxSlot[];
    private cursor = 0;
    private readonly textSlots: TextSlot[];
    private textSequence = 0;
    private lastKillLabelAtMs = Number.NEGATIVE_INFINITY;
    private runtimeCapacity: number;
    private runtimeTextCapacity: number;
    private peakProceduralCount = 0;
    private peakTextCount = 0;
    private droppedTextCount = 0;
    private evictedProceduralCount = 0;
    private evictedTextCount = 0;

    constructor(private readonly root: Node, capacity = COMBAT_RENDER_BUDGET.proceduralEffects) {
        this.slots = Array.from({ length: capacity }, (_, index) => this.createSlot(index));
        this.textSlots = Array.from({ length: COMBAT_RENDER_BUDGET.combatTexts }, (_, index) => this.createTextSlot(index));
        this.runtimeCapacity = this.slots.length;
        this.runtimeTextCapacity = this.textSlots.length;
    }

    get diagnostics(): { procedural: VfxPoolDiagnostics; combatText: CombatTextDiagnostics } {
        const activeProcedural = this.slots
            .slice(0, this.runtimeCapacity)
            .filter((slot) => slot.node.active).length;
        const activeText = this.textSlots
            .slice(0, this.runtimeTextCapacity)
            .filter((slot) => slot.active && slot.node.active).length;
        return {
            procedural: {
                active: activeProcedural,
                capacity: this.runtimeCapacity,
                peakActive: this.peakProceduralCount,
                idle: Math.max(0, this.runtimeCapacity - activeProcedural),
                dropped: 0,
                evicted: this.evictedProceduralCount,
            },
            combatText: {
                active: activeText,
                capacity: this.runtimeTextCapacity,
                peakActive: this.peakTextCount,
                dropped: this.droppedTextCount,
                evicted: this.evictedTextCount,
            },
        };
    }

    setRuntimeCapacity(proceduralEffects: number, combatTexts: number): void {
        this.runtimeCapacity = Math.max(1, Math.min(this.slots.length, Math.floor(proceduralEffects)));
        this.runtimeTextCapacity = Math.max(1, Math.min(this.textSlots.length, Math.floor(combatTexts)));
        this.cursor %= this.runtimeCapacity;
        for (let index = this.runtimeCapacity; index < this.slots.length; index += 1) {
            const slot = this.slots[index];
            if (slot.node.active) this.evictedProceduralCount += 1;
            Tween.stopAllByTarget(slot.node);
            Tween.stopAllByTarget(slot.opacity);
            slot.node.active = false;
        }
        for (let index = this.runtimeTextCapacity; index < this.textSlots.length; index += 1) {
            const slot = this.textSlots[index];
            if (slot.active && slot.node.active) this.evictedTextCount += 1;
            Tween.stopAllByTarget(slot.node);
            Tween.stopAllByTarget(slot.opacity);
            slot.node.active = false;
            slot.active = false;
            slot.priority = 0;
        }
    }

    playDonate(effect: DonateEffect, position: Vec3, team: Team): void {
        if (effect === 'heal' || effect === 'cleanse') {
            this.playBloom(position, HEAL_COLOR);
            return;
        }
        if (effect === 'shield' || effect === 'flag' || effect === 'station') {
            this.playShockwave(position, SHIELD_COLOR, 1.45);
            return;
        }
        if (effect === 'mana' || effect === 'buff') {
            this.playRune(position, MANA_COLOR);
            return;
        }
        if (effect === 'summon' || effect === 'giant') {
            this.playUltimateBurst(position, team);
        }
    }

    playDamageNumber(position: Vec3, amount: number, critical = false): void {
        const roundedAmount = Math.max(1, Math.round(amount));
        const mergeKind = critical ? 'critical' : 'damage';
        const merged = this.findMergeableText(position, mergeKind);
        if (merged) {
            const current = Number(merged.label.string.replace(/[^0-9]/g, '')) || 0;
            this.animateDamageNumber(
                merged,
                position,
                Math.min(9999, current + roundedAmount),
                critical,
                mergeKind,
                true,
            );
            return;
        }
        const slot = this.acquireText(position, critical ? COMBAT_TEXT_PRIORITY.critical : COMBAT_TEXT_PRIORITY.damage);
        if (!slot) return;
        this.animateDamageNumber(slot, position, roundedAmount, critical, mergeKind, false);
    }

    private animateDamageNumber(
        slot: TextSlot,
        position: Vec3,
        amount: number,
        critical: boolean,
        mergeKind: 'damage' | 'critical',
        merged: boolean,
    ): void {
        slot.label.string = `-${amount}`;
        slot.label.fontSize = critical ? 27 : 21;
        slot.label.color = critical ? CRITICAL_COLOR : DAMAGE_COLOR;
        slot.mergeKind = mergeKind;
        slot.mergeAtMs = Date.now();
        slot.mergeX = position.x;
        slot.mergeY = position.y;
        // Damage bursts can resolve several targets in one frame. Allocate a
        // real lane around the impact so critical/normal numbers do not collapse
        // into the same 20px column or cover a status word.
        const lane = merged
            ? { x: slot.node.position.x - position.x, y: slot.node.position.y - position.y }
            : this.selectDamageLane(position, slot, critical);
        const start = new Vec3(position.x + lane.x, position.y + lane.y, position.z);
        const end = new Vec3(start.x, start.y + (critical ? 34 : 32), start.z);
        Tween.stopAllByTarget(slot.node);
        Tween.stopAllByTarget(slot.opacity);
        slot.node.setPosition(start);
        slot.node.active = true;
        slot.opacity.opacity = 255;
        tween(slot.node).to(0.48, { position: end, scale: new Vec3(critical ? 1.14 : 0.96, critical ? 1.14 : 0.96, 1) }, { easing: 'quadOut' }).start();
        tween(slot.opacity)
            .delay(0.18)
            .to(0.30, { opacity: 0 })
            .call(() => this.hideText(slot))
            .start();
    }

    playHealNumber(position: Vec3, amount: number): void {
        const roundedAmount = Math.max(1, Math.round(amount));
        const merged = this.findMergeableText(position, 'heal');
        if (merged) {
            const current = Number(merged.label.string.replace(/[^0-9]/g, '')) || 0;
            this.animateHealNumber(merged, position, Math.min(9999, current + roundedAmount), true);
            return;
        }
        const slot = this.acquireText(position, COMBAT_TEXT_PRIORITY.heal);
        if (!slot) return;
        this.animateHealNumber(slot, position, roundedAmount, false);
    }

    private animateHealNumber(slot: TextSlot, position: Vec3, amount: number, merged: boolean): void {
        slot.label.string = `+${amount}`;
        slot.label.fontSize = 21;
        slot.label.color = HEAL_NUMBER_COLOR;
        slot.mergeKind = 'heal';
        slot.mergeAtMs = Date.now();
        slot.mergeX = position.x;
        slot.mergeY = position.y;
        const lane = merged
            ? { x: slot.node.position.x - position.x, y: slot.node.position.y - position.y }
            : this.selectDamageLane(position, slot, false);
        const start = new Vec3(position.x + lane.x, position.y + lane.y, position.z);
        const end = new Vec3(start.x, start.y + 34, start.z);
        Tween.stopAllByTarget(slot.node);
        Tween.stopAllByTarget(slot.opacity);
        slot.node.setPosition(start);
        slot.node.active = true;
        slot.opacity.opacity = 255;
        tween(slot.node).to(0.54, { position: end, scale: new Vec3(1.02, 1.02, 1) }, { easing: 'sineOut' }).start();
        tween(slot.opacity)
            .delay(0.24)
            .to(0.30, { opacity: 0 })
            .call(() => this.hideText(slot))
            .start();
    }

    playKillLabel(position: Vec3, team: Team): void {
        const now = Date.now();
        if (now - this.lastKillLabelAtMs < 220) return;
        const slot = this.acquireText(position, COMBAT_TEXT_PRIORITY.kill);
        if (!slot) return;
        this.lastKillLabelAtMs = now;
        const color = team === 'blue'
            ? new Color(92, 205, 255, 255)
            : new Color(255, 96, 116, 255);
        slot.node.setPosition(position.x, position.y + 32, position.z);
        slot.label.string = 'HẠ GỤC!';
        slot.label.fontSize = 25;
        slot.label.color = color;
        slot.node.setScale(new Vec3(0.72, 0.72, 1));
        tween(slot.node)
            .to(0.12, { scale: new Vec3(1.22, 1.22, 1) }, { easing: 'backOut' })
            .to(0.42, { position: new Vec3(position.x, position.y + 76, position.z), scale: Vec3.ONE }, { easing: 'sineOut' })
            .start();
        tween(slot.opacity)
            .delay(0.34)
            .to(0.28, { opacity: 0 })
            .call(() => this.hideText(slot))
            .start();
    }

    playStatus(position: Vec3, kind: CombatStatusKind): void {
        const slot = this.acquire(position);
        const color = STATUS_COLORS[kind];
        slot.graphics.strokeColor = color;
        slot.graphics.lineWidth = kind === 'stun' || kind === 'taunt' ? 7 : 5;
        slot.graphics.circle(0, -3, 38);
        slot.graphics.stroke();
        slot.graphics.fillColor = new Color(color.r, color.g, color.b, 210);
        const points = kind === 'stun' ? 5 : kind === 'frenzy' ? 8 : 4;
        for (let index = 0; index < points; index += 1) {
            const angle = index * Math.PI * 2 / points;
            slot.graphics.circle(Math.cos(angle) * 47, Math.sin(angle) * 20 + 15, kind === 'stun' ? 5 : 3);
            slot.graphics.fill();
        }
        slot.node.setScale(0.55, 0.55, 1);
        this.animate(slot, kind === 'sanctuary' ? 0.65 : 0.45, new Vec3(1.45, 1.45, 1));
    }

    playStatusLabel(position: Vec3, kind: CombatStatusKind): void {
        const slot = this.acquireText(position, COMBAT_TEXT_PRIORITY.status);
        if (!slot) return;
        const lane = this.selectStatusLane(position, slot);
        slot.node.getComponent(UITransform)?.setContentSize(STATUS_TEXT_WIDTH, STATUS_TEXT_HEIGHT);
        slot.label.lineHeight = 20;
        const start = new Vec3(position.x + lane.x, position.y + lane.y, position.z);
        const end = new Vec3(position.x + lane.x, position.y + lane.y + 26, position.z);
        slot.node.setPosition(start);
        slot.label.string = STATUS_LABELS[kind];
        slot.label.fontSize = kind === 'taunt' || kind === 'damage-reduction' ? 13 : 14;
        slot.label.color = STATUS_COLORS[kind];
        slot.node.setScale(new Vec3(0.82, 0.82, 1));
        tween(slot.node)
            .to(0.10, { scale: Vec3.ONE }, { easing: 'backOut' })
            .to(0.48, { position: end }, { easing: 'sineOut' })
            .start();
        tween(slot.opacity)
            .delay(0.28)
            .to(0.30, { opacity: 0 })
            .call(() => this.hideText(slot))
            .start();
    }

    /**
     * Briefly names the recovered actor skill at the caster. The label is
     * intentionally short-lived and shares the bounded combat-text pool, so
     * a dense phone fight never creates an unbounded UI queue.
     */
    playAbilityLabel(position: Vec3, ability: string, team: Team, key: 'Q' | 'E' | 'R'): void {
        const slot = this.acquireText(position, COMBAT_TEXT_PRIORITY.ability);
        if (!slot) return;
        const accent = key === 'R'
            ? new Color(255, 220, 110, 255)
            : key === 'E'
                ? new Color(199, 156, 255, 255)
                : team === 'blue'
                    ? new Color(119, 222, 255, 255)
                    : new Color(255, 137, 151, 255);
        const lane = this.selectAbilityLane(position, slot);
        const transform = slot.node.getComponent(UITransform);
        transform?.setContentSize(ABILITY_TEXT_WIDTH, ABILITY_TEXT_HEIGHT);
        slot.label.lineHeight = 22;
        slot.label.fontSize = key === 'R' ? 14 : 13;
        slot.label.string = `${key}  ${ability}`.trim();
        slot.label.color = accent;
        const start = new Vec3(position.x + lane.x, position.y + lane.y, position.z);
        const end = new Vec3(start.x, start.y + 26, start.z);
        slot.node.setPosition(start);
        slot.node.setScale(new Vec3(0.78, 0.78, 1));
        tween(slot.node)
            .to(0.10, { scale: Vec3.ONE }, { easing: 'backOut' })
            .to(0.44, { position: end }, { easing: 'sineOut' })
            .start();
        tween(slot.opacity)
            .delay(0.30)
            .to(0.24, { opacity: 0 })
            .call(() => this.hideText(slot))
            .start();
    }

    private selectStatusLane(position: Vec3, slot: TextSlot): { x: number; y: number } {
        const startIndex = slot.sequence % STATUS_TEXT_LANES.length;
        const edgeDirection = position.x > 220 ? -1 : position.x < -220 ? 1 : 0;
        for (let offset = 0; offset < STATUS_TEXT_LANES.length; offset += 1) {
            const candidate = STATUS_TEXT_LANES[(startIndex + offset) % STATUS_TEXT_LANES.length];
            const x = edgeDirection === 0 ? candidate.x : Math.abs(candidate.x) * edgeDirection;
            const y = position.y + candidate.y;
            const overlaps = this.textSlotOverlaps(
                position.x + x,
                y,
                STATUS_TEXT_WIDTH,
                STATUS_TEXT_HEIGHT,
                slot,
                STATUS_TEXT_GAP,
            );
            if (!overlaps) return { x, y: candidate.y };
        }
        const fallback = STATUS_TEXT_LANES[startIndex];
        return {
            x: edgeDirection === 0 ? fallback.x : Math.abs(fallback.x) * edgeDirection,
            y: fallback.y,
        };
    }

    private selectAbilityLane(position: Vec3, slot: TextSlot): { x: number; y: number } {
        const startIndex = slot.sequence % ABILITY_TEXT_LANES.length;
        const edgeDirection = position.x > 220 ? -1 : position.x < -220 ? 1 : 0;
        for (let offset = 0; offset < ABILITY_TEXT_LANES.length; offset += 1) {
            const candidate = ABILITY_TEXT_LANES[(startIndex + offset) % ABILITY_TEXT_LANES.length];
            const x = edgeDirection === 0 ? candidate.x : Math.abs(candidate.x) * edgeDirection;
            if (!this.textSlotOverlaps(
                position.x + x,
                position.y + candidate.y,
                ABILITY_TEXT_WIDTH,
                ABILITY_TEXT_HEIGHT,
                slot,
                ABILITY_TEXT_GAP,
            )) return { x, y: candidate.y };
        }
        const fallback = ABILITY_TEXT_LANES[startIndex];
        return {
            x: edgeDirection === 0 ? fallback.x : Math.abs(fallback.x) * edgeDirection,
            y: fallback.y,
        };
    }

    private selectDamageLane(position: Vec3, slot: TextSlot, critical: boolean): { x: number; y: number } {
        const startIndex = critical ? 0 : slot.sequence % DAMAGE_TEXT_LANES.length;
        for (let offset = 0; offset < DAMAGE_TEXT_LANES.length; offset += 1) {
            const candidate = DAMAGE_TEXT_LANES[(startIndex + offset) % DAMAGE_TEXT_LANES.length];
            if (!this.textSlotOverlaps(
                position.x + candidate.x,
                position.y + candidate.y,
                COMBAT_TEXT_WIDTH,
                COMBAT_TEXT_HEIGHT,
                slot,
                COMBAT_TEXT_GAP,
            )) return candidate;
        }
        return DAMAGE_TEXT_LANES[startIndex];
    }

    private textSlotOverlaps(
        x: number,
        y: number,
        width: number,
        height: number,
        ignored: TextSlot,
        gap: number,
    ): boolean {
        return this.textSlots.some((other) => {
            if (other === ignored || !other.active || !other.node.active) return false;
            const otherWidth = other.priority === COMBAT_TEXT_PRIORITY.status
                ? STATUS_TEXT_WIDTH
                : other.priority === COMBAT_TEXT_PRIORITY.ability
                    ? ABILITY_TEXT_WIDTH
                : COMBAT_TEXT_WIDTH;
            const otherHeight = other.priority === COMBAT_TEXT_PRIORITY.status
                ? STATUS_TEXT_HEIGHT
                : other.priority === COMBAT_TEXT_PRIORITY.ability
                    ? ABILITY_TEXT_HEIGHT
                : COMBAT_TEXT_HEIGHT;
            const otherPosition = other.node.position;
            return Math.abs(otherPosition.x - x) < (width + otherWidth) * 0.5 + gap
                && Math.abs(otherPosition.y - y) < (height + otherHeight) * 0.5 + gap;
        });
    }

    clear(): void {
        this.slots.forEach((slot) => {
            Tween.stopAllByTarget(slot.node);
            Tween.stopAllByTarget(slot.opacity);
            slot.node.active = false;
        });
        this.textSlots.forEach((slot) => {
            Tween.stopAllByTarget(slot.node);
            Tween.stopAllByTarget(slot.opacity);
            slot.node.active = false;
            slot.active = false;
            slot.priority = 0;
        });
        this.peakProceduralCount = 0;
        this.peakTextCount = 0;
        this.droppedTextCount = 0;
        this.evictedProceduralCount = 0;
        this.evictedTextCount = 0;
        this.cursor = 0;
        this.textSequence = 0;
        this.lastKillLabelAtMs = Number.NEGATIVE_INFINITY;
    }

    private playShockwave(target: Vec3, color: Color, scale: number): void {
        const slot = this.acquire(target);
        slot.graphics.fillColor = new Color(color.r, color.g, color.b, 36);
        slot.graphics.circle(0, 0, 34);
        slot.graphics.fill();
        slot.graphics.strokeColor = color;
        slot.graphics.lineWidth = 9;
        slot.graphics.circle(0, 0, 37);
        slot.graphics.stroke();
        slot.node.setScale(0.3, 0.3, 1);
        this.animate(slot, 0.42, new Vec3(scale, scale, 1));
    }

    private playRune(target: Vec3, color: Color): void {
        const slot = this.acquire(target);
        slot.graphics.strokeColor = color;
        slot.graphics.lineWidth = 5;
        slot.graphics.circle(0, 0, 43);
        slot.graphics.stroke();
        for (let index = 0; index < 6; index += 1) {
            const first = index * Math.PI / 3;
            const second = first + Math.PI * 2 / 3;
            slot.graphics.moveTo(Math.cos(first) * 38, Math.sin(first) * 38);
            slot.graphics.lineTo(Math.cos(second) * 38, Math.sin(second) * 38);
        }
        slot.graphics.stroke();
        slot.node.setScale(0.35, 0.35, 1);
        this.animate(slot, 0.5, new Vec3(1.55, 1.55, 1));
    }

    private playBloom(target: Vec3, color: Color): void {
        const slot = this.acquire(target);
        slot.graphics.fillColor = new Color(color.r, color.g, color.b, 190);
        for (let petal = 0; petal < 8; petal += 1) {
            const angle = petal * Math.PI / 4;
            slot.graphics.circle(Math.cos(angle) * 29, Math.sin(angle) * 29, 11);
            slot.graphics.fill();
        }
        slot.graphics.fillColor = new Color(255, 255, 225, 235);
        slot.graphics.circle(0, 0, 13);
        slot.graphics.fill();
        slot.node.setScale(0.25, 0.25, 1);
        this.animate(slot, 0.55, new Vec3(1.45, 1.45, 1));
    }

    private playUltimate(target: Vec3, color: Color): void {
        for (let ring = 0; ring < 3; ring += 1) {
            const slot = this.acquire(target);
            slot.graphics.fillColor = new Color(color.r, color.g, color.b, 34);
            slot.graphics.circle(0, 0, 30 + ring * 14);
            slot.graphics.fill();
            slot.graphics.strokeColor = new Color(color.r, color.g, color.b, 245 - ring * 45);
            slot.graphics.lineWidth = 7 - ring;
            slot.graphics.circle(0, 0, 30 + ring * 14);
            slot.graphics.stroke();
            slot.node.setScale(0.35, 0.35, 1);
            tween(slot.node).delay(ring * 0.06).to(0.38, { scale: new Vec3(1.7, 1.7, 1) }, { easing: 'expoOut' }).start();
            tween(slot.opacity)
                .delay(0.14 + ring * 0.06)
                .to(0.28, { opacity: 0 })
                .call(() => { slot.node.active = false; })
                .start();
        }
    }

    /**
     * Adds a short, team-coloured impact frame under the recovered R overlay.
     * The Spine cue remains the authored skill; these three pooled rings only
     * give a phone viewer an immediate target beat when the delayed timeline
     * starts, without allocating a new particle system.
     */
    playUltimateBurst(target: Vec3, team: Team): void {
        this.playUltimate(target, team === 'blue' ? BLUE_ULTIMATE_COLOR : RED_ULTIMATE_COLOR);
    }

    /**
     * Give a received Q/E hit one immediate target beat before the recovered
     * Spine impact finishes. R already owns the three-ring ultimate frame, so
     * it is intentionally not duplicated here. The same bounded procedural
     * pool is reused; no per-hit node or particle allocation is introduced.
     */
    playSkillReceive(target: Vec3, cue: SkillReceiveFeedbackCue, team: Team): void {
        if (cue === 'ultimate') return;
        if (cue === 'shockwave') {
            this.playShockwave(
                target,
                team === 'blue' ? BLUE_ULTIMATE_COLOR : RED_ULTIMATE_COLOR,
                1.02,
            );
            return;
        }
        if (cue === 'rune') {
            this.playRune(target, new Color(205, 155, 255, 255));
            return;
        }
        this.playBloom(target, team === 'blue' ? new Color(95, 214, 255, 255) : new Color(255, 132, 169, 255));
    }

    private animate(slot: FxSlot, duration: number, scale: Vec3): void {
        tween(slot.node).to(duration, { scale }, { easing: 'quadOut' }).start();
        tween(slot.opacity)
            .delay(duration * 0.35)
            .to(duration * 0.65, { opacity: 0 })
            .call(() => { slot.node.active = false; })
            .start();
    }

    private acquire(position: Vec3): FxSlot {
        const index = this.cursor;
        let slot = this.slots[index];
        if (!slot.node.isValid) {
            slot = this.createSlot(index);
            this.slots[index] = slot;
        }
        if (slot.node.active) this.evictedProceduralCount += 1;
        this.cursor = (this.cursor + 1) % this.runtimeCapacity;
        Tween.stopAllByTarget(slot.node);
        Tween.stopAllByTarget(slot.opacity);
        slot.node.active = true;
        slot.node.setPosition(position);
        slot.node.setScale(Vec3.ONE);
        slot.node.setRotationFromEuler(0, 0, 0);
        slot.opacity.opacity = 255;
        slot.graphics.clear();
        slot.node.setSiblingIndex(Math.max(0, this.root.children.length - 1));
        this.peakProceduralCount = Math.max(
            this.peakProceduralCount,
            this.slots.slice(0, this.runtimeCapacity).filter((candidate) => candidate.node.active).length,
        );
        return slot;
    }

    private createSlot(index: number): FxSlot {
        const node = new Node(`CombatFx-${index}`);
        this.root.addChild(node);
        node.layer = this.root.layer;
        node.addComponent(UITransform).setContentSize(140, 140);
        const graphics = node.addComponent(Graphics);
        const opacity = node.addComponent(UIOpacity);
        node.active = false;
        return { node, graphics, opacity };
    }

    private acquireText(position: Vec3, priority: number): TextSlot | null {
        const index = selectCombatTextSlot(
            this.textSlots,
            priority,
            this.runtimeTextCapacity,
        );
        if (index < 0) {
            this.droppedTextCount += 1;
            return null;
        }
        let slot = this.textSlots[index];
        if (!slot.node.isValid) {
            slot = this.createTextSlot(index);
            this.textSlots[index] = slot;
        }
        if (slot.active && slot.node.active) this.evictedTextCount += 1;
        this.textSequence += 1;
        slot.active = true;
        slot.priority = priority;
        slot.sequence = this.textSequence;
        slot.mergeKind = undefined;
        slot.mergeAtMs = 0;
        slot.mergeX = position.x;
        slot.mergeY = position.y;
        Tween.stopAllByTarget(slot.node);
        Tween.stopAllByTarget(slot.opacity);
        slot.node.active = true;
        slot.node.setPosition(position.x, position.y + 14, position.z);
        slot.node.setScale(Vec3.ONE);
        slot.node.getComponent(UITransform)?.setContentSize(90, 42);
        slot.label.lineHeight = 29;
        slot.opacity.opacity = 255;
        slot.node.setSiblingIndex(Math.max(0, this.root.children.length - 1));
        this.peakTextCount = Math.max(
            this.peakTextCount,
            this.textSlots.slice(0, this.runtimeTextCapacity).filter((candidate) => candidate.active && candidate.node.active).length,
        );
        return slot;
    }

    private hideText(slot: TextSlot): void {
        slot.node.active = false;
        slot.active = false;
        slot.priority = 0;
        slot.mergeKind = undefined;
        slot.mergeAtMs = 0;
    }

    private findMergeableText(position: Vec3, kind: 'damage' | 'critical' | 'heal'): TextSlot | null {
        const now = Date.now();
        const maxAge = COMBAT_TEXT_TUNING.mergeWindowMs;
        const maxDistance = COMBAT_TEXT_TUNING.mergeDistance;
        const maxDistanceSquared = maxDistance * maxDistance;
        let candidate: TextSlot | null = null;
        for (const slot of this.textSlots.slice(0, this.runtimeTextCapacity)) {
            if (!slot.active || !slot.node.active || slot.mergeKind !== kind) continue;
            if (now - slot.mergeAtMs > maxAge) continue;
            const dx = slot.mergeX - position.x;
            const dy = slot.mergeY - position.y;
            if (dx * dx + dy * dy > maxDistanceSquared) continue;
            if (!candidate || slot.sequence > candidate.sequence) candidate = slot;
        }
        return candidate;
    }

    private createTextSlot(index: number): TextSlot {
        const node = new Node(`DamageText-${index}`);
        this.root.addChild(node);
        node.layer = this.root.layer;
        node.addComponent(UITransform).setContentSize(90, 42);
        const label = node.addComponent(Label);
        label.fontSize = 21;
        label.lineHeight = 29;
        label.isBold = true;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.enableOutline = true;
        label.outlineColor = new Color(18, 10, 10, 245);
        label.outlineWidth = 2;
        const opacity = node.addComponent(UIOpacity);
        node.active = false;
        return {
            node,
            label,
            opacity,
            active: false,
            priority: 0,
            sequence: 0,
            mergeAtMs: 0,
            mergeX: 0,
            mergeY: 0,
        };
    }
}
