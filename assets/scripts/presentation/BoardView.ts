import { Color, Graphics, Label, Node, tween, UIOpacity, UITransform, Vec3 } from 'cc';
import { BLUE_BASE_CELL, BOARD_CELL_HEIGHT, BOARD_CELL_SIZE, BOARD_COLS, BOARD_ROWS, colOf, RED_BASE_CELL, rowOf } from '../core/BoardConfig';
import { CONTROL_CELLS, type MatchState } from '../simulation/MatchState';
import type { StructureState } from '../simulation/StructureSystem';
import type { NeutralEventState } from '../simulation/NeutralEventSystem';
import type { GiantBeastState } from '../simulation/GiantBeastSystem';
import { STRUCTURES } from '../config/StructureCatalog';
import type { MapSpec } from '../config/MapCatalog';
import type { AbilityKey, Team } from '../core/GameTypes';
import { skillTelegraphDuration } from '../config/SkillTelegraphConfig';
import { abilityOverlayPriority } from './SkillOverlayPriority';
import { CameraFeedbackGate } from './CameraFeedbackGate';
import { createRecoveredTexture } from './RecoveredUiTexture';
import { UI_TEXTURE_ASSETS } from '../config/UiTextureCatalog';

const CELL_WIDTH = BOARD_CELL_SIZE;
const CELL_HEIGHT = BOARD_CELL_HEIGHT;
const BOARD_Y = -100;
const CELL_INDEX_BACKPLATE_WIDTH = 42;
const CELL_INDEX_BACKPLATE_HEIGHT = 24;
const CELL_INDEX_LABEL_FONT_SIZE = 17;

function twoDigits(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}

export class BoardView {
    readonly node: Node;
    readonly unitsNode: Node;
    readonly neutralActorsNode: Node;
    readonly basicProjectilesNode: Node;
    readonly skillEffectsNode: Node;
    readonly skillEffectsFrontNode: Node;
    readonly width = BOARD_COLS * CELL_WIDTH;
    readonly height = BOARD_ROWS * CELL_HEIGHT;
    private readonly feedbackGraphics: Graphics;
    private readonly skillTelegraphGraphics: Graphics;
    private readonly skillTelegraphOpacity: UIOpacity;
    private readonly captureGraphics: Graphics;
    private readonly structureGraphics: Graphics;
    private readonly mapGraphics: Graphics;
    private readonly neutralGraphics: Graphics;
    private readonly neutralPulseOpacity: UIOpacity;
    private readonly commandArrow: Graphics;
    private readonly commandGlyph: Label;
    private readonly commandGlyphBackground: Graphics;
    private readonly tacticalPulseGraphics: Graphics;
    private readonly tacticalPulseOpacity: UIOpacity;
    private feedbackRemaining = 0;
    private feedbackDuration = 0.8;
    private skillTelegraphRemaining = 0;
    private skillTelegraphDuration = 0;
    private skillTelegraphPriority = 0;
    private tacticalPulseElapsed = 0;
    private readonly cellPositions = new Map<number, Vec3>();
    private captureRenderKey = '';
    private structureRenderKey = '';
    private neutralRenderKey = '';
    private neutralPulseMode: 'none' | 'rain' | 'hazard' | 'portal' | 'boss' | 'giant' = 'none';
    private readonly cameraFeedbackGate = new CameraFeedbackGate();

    constructor(parent: Node, onCell: (cell: number) => void) {
        this.node = this.createNode('Board', parent, this.width, this.height);
        this.node.setPosition(0, BOARD_Y);
        this.drawShadow();
        this.drawPlate();
        createRecoveredTexture(this.node, {
            name: 'GeneratedTacticalGridBackdrop',
            texturePath: UI_TEXTURE_ASSETS['generated-tactical-grid'].texturePath,
            width: this.width - 12,
            height: this.height - 12,
            position: Vec3.ZERO,
            // Let the recovered board artwork carry the visual weight. The
            // procedural layer below is only for live state/cell readability.
            color: new Color(255, 255, 255, 255),
        });
        this.draw(onCell);
        const tacticalPulseNode = this.createNode('TacticalObjectivePulse', this.node, this.width, this.height);
        this.tacticalPulseGraphics = tacticalPulseNode.addComponent(Graphics);
        this.tacticalPulseOpacity = tacticalPulseNode.addComponent(UIOpacity);
        this.drawTacticalPulse();
        const mapNode = this.createNode('MapTerrain', this.node, this.width, this.height);
        this.mapGraphics = mapNode.addComponent(Graphics);
        const captureNode = this.createNode('CaptureFeedback', this.node, this.width, this.height);
        this.captureGraphics = captureNode.addComponent(Graphics);
        const structureNode = this.createNode('Structures', this.node, this.width, this.height);
        this.structureGraphics = structureNode.addComponent(Graphics);
        const neutralNode = this.createNode('NeutralEvents', this.node, this.width, this.height);
        this.neutralGraphics = neutralNode.addComponent(Graphics);
        this.neutralPulseOpacity = neutralNode.addComponent(UIOpacity);
        const feedbackNode = this.createNode('CommandFeedback', this.node, CELL_WIDTH, CELL_HEIGHT);
        this.feedbackGraphics = feedbackNode.addComponent(Graphics);
        const telegraphNode = this.createNode('SkillTelegraph', this.node, this.width, this.height);
        this.skillTelegraphGraphics = telegraphNode.addComponent(Graphics);
        this.skillTelegraphOpacity = telegraphNode.addComponent(UIOpacity);
        telegraphNode.active = false;
        // Large recovered skill overlays stay above the tactical grid but below heroes,
        // preserving character silhouettes and nameplates on narrow phone screens.
        this.skillEffectsNode = this.createNode('SkillEffects', this.node, this.width, this.height);
        this.unitsNode = this.createNode('Units', this.node, this.width, this.height);
        this.skillEffectsFrontNode = this.createNode('SkillEffectsFront', this.node, this.width, this.height);
        this.neutralActorsNode = this.createNode('NeutralActors', this.node, this.width, this.height);
        const commandArrowNode = this.createNode('CommandArrow', this.node, this.width, this.height);
        this.commandArrow = commandArrowNode.addComponent(Graphics);
        const commandGlyphBackgroundNode = this.createNode('CommandGlyphBackground', this.node, 58, 52);
        this.commandGlyphBackground = commandGlyphBackgroundNode.addComponent(Graphics);
        commandGlyphBackgroundNode.active = false;
        this.commandGlyph = this.createLabel('', this.node, 34, new Color(255, 255, 255, 255), 58, 52);
        this.commandGlyph.node.name = 'CommandGlyph';
        this.commandGlyph.node.active = false;
        this.basicProjectilesNode = this.createNode('BasicProjectiles', this.node, this.width, this.height);
    }

    renderMap(map: MapSpec): void {
        this.cameraFeedbackGate.reset();
        tween(this.node).stop();
        this.node.setPosition(0, BOARD_Y, 0);
        this.node.setScale(Vec3.ONE);
        const graphics = this.mapGraphics;
        graphics.clear();
        const accent = new Color(map.accent[0], map.accent[1], map.accent[2], 255);
        map.blockedCells.forEach((cell) => {
            const position = this.cellPosition(cell);
            graphics.fillColor = new Color(accent.r, accent.g, accent.b, 72);
            graphics.roundRect(position.x - CELL_WIDTH / 2 + 5, position.y - CELL_HEIGHT / 2 + 5, CELL_WIDTH - 10, CELL_HEIGHT - 10, 9);
            graphics.fill();
            graphics.strokeColor = new Color(accent.r, accent.g, accent.b, 225);
            graphics.lineWidth = 5;
            graphics.moveTo(position.x - 22, position.y - 35);
            graphics.lineTo(position.x + 22, position.y + 35);
            graphics.moveTo(position.x + 22, position.y - 35);
            graphics.lineTo(position.x - 22, position.y + 35);
            graphics.stroke();
        });
    }

    cellPosition(cell: number): Vec3 {
        const cached = this.cellPositions.get(cell);
        if (cached) return cached;
        const x = -this.width / 2 + (colOf(cell) + 0.5) * CELL_WIDTH;
        const y = this.height / 2 - (rowOf(cell) + 0.5) * CELL_HEIGHT;
        const position = new Vec3(x, y, 0);
        this.cellPositions.set(cell, position);
        return position;
    }

    flashCell(cell: number, accepted: boolean): void {
        const graphics = this.feedbackGraphics;
        graphics.node.setPosition(this.cellPosition(cell));
        graphics.clear();
        graphics.fillColor = accepted
            ? new Color(45, 205, 255, 55)
            : new Color(255, 74, 90, 65);
        graphics.roundRect(-CELL_WIDTH / 2 + 3, -CELL_HEIGHT / 2 + 3, CELL_WIDTH - 6, CELL_HEIGHT - 6, 9);
        graphics.fill();
        graphics.strokeColor = accepted
            ? new Color(89, 226, 255, 245)
            : new Color(255, 92, 105, 245);
        graphics.lineWidth = 5;
        graphics.roundRect(-CELL_WIDTH / 2 + 5, -CELL_HEIGHT / 2 + 5, CELL_WIDTH - 10, CELL_HEIGHT - 10, 8);
        graphics.stroke();
        graphics.node.setScale(new Vec3(0.82, 0.82, 1));
        this.feedbackRemaining = 0.8;
    }

    showMoveArrow(fromCell: number, toCell: number): void {
        const startCell = this.cellPosition(fromCell);
        const targetCell = this.cellPosition(toCell);
        const dx = targetCell.x - startCell.x;
        const dy = targetCell.y - startCell.y;
        const length = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const ux = dx / length;
        const uy = dy / length;
        const startX = startCell.x + ux * 24;
        const startY = startCell.y + uy * 24;
        const endX = targetCell.x - ux * 28;
        const endY = targetCell.y - uy * 28;
        const sideX = -uy;
        const sideY = ux;
        this.commandGlyph.node.active = false;
        this.commandGlyphBackground.node.active = false;
        this.commandArrow.clear();
        this.commandArrow.strokeColor = new Color(89, 226, 255, 235);
        this.commandArrow.lineWidth = 6;
        this.commandArrow.moveTo(startX, startY);
        this.commandArrow.lineTo(endX, endY);
        this.commandArrow.moveTo(endX, endY);
        this.commandArrow.lineTo(endX - ux * 18 + sideX * 11, endY - uy * 18 + sideY * 11);
        this.commandArrow.moveTo(endX, endY);
        this.commandArrow.lineTo(endX - ux * 18 - sideX * 11, endY - uy * 18 - sideY * 11);
        this.commandArrow.stroke();
        this.feedbackDuration = 0.8;
        this.feedbackRemaining = this.feedbackDuration;
    }

    showCommandGlyph(cell: number, glyph: string, accepted: boolean): void {
        this.commandArrow.clear();
        this.commandGlyphBackground.node.active = true;
        this.commandGlyphBackground.node.setPosition(this.cellPosition(cell));
        this.commandGlyphBackground.clear();
        this.commandGlyphBackground.fillColor = new Color(9, 17, 24, 220);
        this.commandGlyphBackground.circle(0, 0, 23);
        this.commandGlyphBackground.fill();
        this.commandGlyphBackground.strokeColor = accepted
            ? new Color(255, 224, 105, 245)
            : new Color(255, 92, 105, 245);
        this.commandGlyphBackground.lineWidth = 4;
        this.commandGlyphBackground.circle(0, 0, 22);
        this.commandGlyphBackground.stroke();
        this.commandGlyph.node.active = true;
        this.commandGlyph.node.setPosition(this.cellPosition(cell));
        this.commandGlyph.string = accepted ? glyph : 'X';
        this.commandGlyph.color = accepted
            ? new Color(255, 224, 105, 255)
            : new Color(255, 92, 105, 255);
        // The marker only needs to cover the telegraph and the first hit frame.
        // Let the recovered impact VFX own the cell after that instead of
        // leaving a large Q/E/R badge over the damage and target silhouette.
        this.feedbackDuration = accepted
            ? glyph === 'R' ? 0.58 : glyph === 'E' ? 0.64 : 0.70
            : 0.8;
        this.feedbackRemaining = this.feedbackDuration;
    }

    showSkillTelegraph(
        cells: readonly number[],
        ability: AbilityKey,
        impactDelay: number,
        team: Team,
        originCell?: number,
        showRangeLine = false,
    ): void {
        if (cells.length === 0) return;
        const priority = abilityOverlayPriority(ability);
        if (this.skillTelegraphRemaining > 0 && this.skillTelegraphPriority > priority) return;
        const graphics = this.skillTelegraphGraphics;
        const color = ability === 'R'
            ? new Color(255, 202, 64, 255)
            : ability === 'E'
                ? new Color(174, 108, 255, 255)
                : new Color(72, 196, 255, 255);
        graphics.node.active = true;
        graphics.clear();
        if (showRangeLine && Number.isInteger(originCell) && originCell !== cells[0]) {
            const origin = this.cellPosition(originCell as number);
            const target = this.cellPosition(cells[0]);
            const dx = target.x - origin.x;
            const dy = target.y - origin.y;
            const length = Math.max(1, Math.sqrt(dx * dx + dy * dy));
            const ux = dx / length;
            const uy = dy / length;
            const sideX = -uy * 3;
            const sideY = ux * 3;
            // The line is intentionally translucent and sits under the
            // recovered overlay/actors; it communicates the three-cell
            // backline lane without turning the telegraph into a beam VFX.
            graphics.strokeColor = team === 'blue'
                ? new Color(106, 218, 255, 112)
                : new Color(255, 120, 142, 112);
            graphics.lineWidth = 3;
            graphics.moveTo(origin.x + sideX, origin.y + sideY);
            graphics.lineTo(target.x + sideX, target.y + sideY);
            graphics.moveTo(origin.x - sideX, origin.y - sideY);
            graphics.lineTo(target.x - sideX, target.y - sideY);
            graphics.stroke();
        }
        cells.forEach((cell, index) => {
            const position = this.cellPosition(cell);
            graphics.fillColor = new Color(color.r, color.g, color.b, ability === 'R' ? 64 : 42);
            graphics.roundRect(position.x - CELL_WIDTH / 2 + 4, position.y - CELL_HEIGHT / 2 + 4, CELL_WIDTH - 8, CELL_HEIGHT - 8, 10);
            graphics.fill();
            graphics.strokeColor = new Color(color.r, color.g, color.b, 235);
            graphics.lineWidth = ability === 'R' ? 6 : ability === 'E' ? 4 : 3;
            graphics.roundRect(position.x - CELL_WIDTH / 2 + 6, position.y - CELL_HEIGHT / 2 + 6, CELL_WIDTH - 12, CELL_HEIGHT - 12, 9);
            graphics.stroke();
            graphics.strokeColor = team === 'blue'
                ? new Color(110, 218, 255, 170)
                : new Color(255, 112, 130, 170);
            graphics.lineWidth = 2;
            graphics.circle(position.x, position.y, ability === 'R' ? 29 : 24);
            graphics.stroke();
            if (index === 0) {
                // Target cell gets a compact reticle so the selected destination remains
                // readable even when an ultimate covers several neighboring cells.
                graphics.strokeColor = new Color(255, 255, 238, 235);
                graphics.lineWidth = ability === 'R' ? 3.5 : 2.5;
                graphics.moveTo(position.x - 13, position.y);
                graphics.lineTo(position.x + 13, position.y);
                graphics.moveTo(position.x, position.y - 13);
                graphics.lineTo(position.x, position.y + 13);
                graphics.circle(position.x, position.y, ability === 'R' ? 13 : 10);
                graphics.stroke();
            }
        });
        this.skillTelegraphDuration = skillTelegraphDuration(ability, impactDelay);
        this.skillTelegraphRemaining = this.skillTelegraphDuration;
        this.skillTelegraphPriority = priority;
        this.skillTelegraphOpacity.opacity = 210;
    }

    update(dt: number): void {
        const safeDt = Math.max(0, dt);
        this.tacticalPulseElapsed += safeDt;
        // One shared Graphics node keeps the three objectives alive without
        // per-cell tweens or particle systems on the phone view.
        const pulse = 0.5 + 0.5 * Math.sin(this.tacticalPulseElapsed * Math.PI * 1.8);
        this.tacticalPulseOpacity.opacity = Math.round(86 + pulse * 66);
        const neutralPulse = 0.5 + 0.5 * Math.sin(this.tacticalPulseElapsed * Math.PI * 2.4);
        const neutralAmplitude = this.neutralPulseMode === 'hazard' || this.neutralPulseMode === 'giant'
            ? 78
            : this.neutralPulseMode === 'boss'
                ? 54
                : this.neutralPulseMode === 'none'
                    ? 0
                    : 34;
        this.neutralPulseOpacity.opacity = Math.round(255 - neutralAmplitude * 0.45 + neutralPulse * neutralAmplitude);
        this.cameraFeedbackGate.tick(safeDt);
        if (this.feedbackRemaining > 0) {
            this.feedbackRemaining -= safeDt;
            const progress = 1 - Math.max(0, this.feedbackRemaining) / Math.max(0.01, this.feedbackDuration);
            const pulse = 0.92 + progress * 0.16 + Math.sin(progress * Math.PI * 3) * 0.05;
            this.feedbackGraphics.node.setScale(new Vec3(pulse, pulse, 1));
            if (this.commandGlyph.node.active) {
                const glyphScale = 0.86 + Math.min(1, progress * 5) * 0.22;
                this.commandGlyph.node.setScale(new Vec3(glyphScale, glyphScale, 1));
                this.commandGlyphBackground.node.setScale(new Vec3(glyphScale, glyphScale, 1));
            }
            if (this.feedbackRemaining <= 0) {
                this.feedbackGraphics.clear();
                this.feedbackGraphics.node.setScale(Vec3.ONE);
                this.commandArrow.clear();
                this.commandGlyphBackground.node.active = false;
                this.commandGlyph.node.active = false;
                this.feedbackDuration = 0.8;
            }
        }
        if (this.skillTelegraphRemaining > 0) {
            this.skillTelegraphRemaining -= safeDt;
            const progress = 1 - Math.max(0, this.skillTelegraphRemaining) / Math.max(0.01, this.skillTelegraphDuration);
            this.skillTelegraphOpacity.opacity = Math.round(125 + Math.sin(progress * Math.PI * 4) * 55 + progress * 55);
            if (this.skillTelegraphRemaining <= 0) {
                this.skillTelegraphGraphics.clear();
                this.skillTelegraphGraphics.node.active = false;
                this.skillTelegraphPriority = 0;
            }
        }
    }

    emphasizeImpact(intensity = 1): void {
        if (!this.cameraFeedbackGate.admit(intensity, 0.18)) return;
        const amount = Math.max(0.5, Math.min(1.5, intensity)) * 5;
        const origin = new Vec3(0, BOARD_Y, 0);
        tween(this.node).stop();
        this.node.setPosition(origin);
        tween(this.node)
            .to(0.035, { position: new Vec3(-amount, BOARD_Y + amount * 0.45, 0), scale: new Vec3(1.008, 0.994, 1) })
            .to(0.04, { position: new Vec3(amount * 0.8, BOARD_Y - amount * 0.35, 0), scale: new Vec3(0.996, 1.006, 1) })
            .to(0.045, { position: new Vec3(-amount * 0.35, BOARD_Y, 0), scale: Vec3.ONE })
            .to(0.06, { position: origin, scale: Vec3.ONE }, { easing: 'quadOut' })
            .start();
    }

    /**
     * Pull the board toward a selected cell, then release just before the
     * authored impact. The optional releaseDelay keeps delayed ranged skills
     * (especially mage R) framed until their recovered Spine cue lands.
     */
    focusCell(cell: number, intensity = 1, releaseDelay = 0.10): void {
        if (!this.cameraFeedbackGate.admit(intensity, 0.39)) return;
        const strength = Math.max(0.5, Math.min(1.25, intensity));
        const target = this.cellPosition(cell);
        const origin = new Vec3(0, BOARD_Y, 0);
        const focused = new Vec3(-target.x * 0.025 * strength, BOARD_Y - target.y * 0.025 * strength, 0);
        const zoom = 1 + 0.012 * strength;
        const safeReleaseDelay = Math.max(0.04, Math.min(0.42, releaseDelay));
        tween(this.node).stop();
        this.node.setPosition(origin);
        this.node.setScale(Vec3.ONE);
        tween(this.node)
            .to(0.09, { position: focused, scale: new Vec3(zoom, zoom, 1) }, { easing: 'quadOut' })
            .delay(safeReleaseDelay)
            .to(0.20, { position: origin, scale: Vec3.ONE }, { easing: 'sineOut' })
            .start();
    }

    renderCapturePoints(match: MatchState): void {
        const renderKey = [
            ...Array.from(match.capturePoints.values(), (point) => (
                `${point.cell}:${point.owner ?? '-'}:${Math.round(point.progress * 100)}:${point.lockRemaining > 0 ? 1 : 0}`
            )),
            `b${match.comeback.lastStand.blue.remaining > 0 ? 1 : 0}`,
            `r${match.comeback.lastStand.red.remaining > 0 ? 1 : 0}`,
        ].join('|');
        if (renderKey === this.captureRenderKey) return;
        this.captureRenderKey = renderKey;
        const graphics = this.captureGraphics;
        graphics.clear();
        match.capturePoints.forEach((point) => {
            const position = this.cellPosition(point.cell);
            const ownerColor = point.owner === 'blue'
                ? new Color(58, 155, 255, 245)
                : point.owner === 'red'
                    ? new Color(255, 84, 98, 245)
                    : new Color(235, 181, 62, 220);
            graphics.strokeColor = ownerColor;
            graphics.lineWidth = 5;
            graphics.circle(position.x, position.y, 35);
            graphics.stroke();
            const progressWidth = 56 * Math.min(1, Math.abs(point.progress) / 3);
            if (progressWidth > 0) {
                graphics.fillColor = point.progress > 0
                    ? new Color(58, 155, 255, 220)
                    : new Color(255, 84, 98, 220);
                graphics.roundRect(position.x - 28, position.y - 42, progressWidth, 6, 3);
                graphics.fill();
            }
            if (point.lockRemaining > 0) {
                graphics.strokeColor = new Color(255, 224, 105, 245);
                graphics.lineWidth = 3;
                graphics.circle(position.x, position.y, 40);
                graphics.stroke();
            }
        });
        (['blue', 'red'] as const).forEach((team) => {
            if (match.comeback.lastStand[team].remaining <= 0) return;
            const position = this.cellPosition(team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL);
            graphics.fillColor = new Color(110, 218, 255, 42);
            graphics.circle(position.x, position.y, 43);
            graphics.fill();
            graphics.strokeColor = new Color(120, 225, 255, 245);
            graphics.lineWidth = 6;
            graphics.circle(position.x, position.y, 41);
            graphics.stroke();
        });
    }

    renderStructures(structures: readonly StructureState[]): void {
        const renderKey = structures.map((structure) => (
            `${structure.id}:${structure.cell}:${Math.round(structure.remaining * 4)}:${Math.round(structure.hp * 10)}`
        )).join('|');
        if (renderKey === this.structureRenderKey) return;
        this.structureRenderKey = renderKey;
        const graphics = this.structureGraphics;
        graphics.clear();
        structures.forEach((structure) => {
            const spec = STRUCTURES[structure.type];
            const position = this.cellPosition(structure.cell);
            const color = structure.team === 'blue'
                ? new Color(62, 160, 255, 245)
                : new Color(255, 82, 99, 245);
            if (structure.type === 'flag') {
                graphics.strokeColor = new Color(230, 237, 243, 245);
                graphics.lineWidth = 4;
                graphics.moveTo(position.x - 12, position.y - 27);
                graphics.lineTo(position.x - 12, position.y + 28);
                graphics.stroke();
                graphics.fillColor = color;
                graphics.moveTo(position.x - 10, position.y + 27);
                graphics.lineTo(position.x + 26, position.y + 15);
                graphics.lineTo(position.x - 10, position.y + 3);
                graphics.close();
                graphics.fill();
            } else {
                graphics.fillColor = new Color(color.r, color.g, color.b, 85);
                graphics.circle(position.x, position.y, 28);
                graphics.fill();
                graphics.strokeColor = color;
                graphics.lineWidth = 6;
                graphics.moveTo(position.x - 14, position.y);
                graphics.lineTo(position.x + 14, position.y);
                graphics.moveTo(position.x, position.y - 14);
                graphics.lineTo(position.x, position.y + 14);
                graphics.stroke();
            }
            graphics.fillColor = color;
            graphics.roundRect(position.x - 30, position.y - 39, 60 * structure.remaining / spec.durationSeconds, 4, 2);
            graphics.fill();
            graphics.fillColor = new Color(35, 42, 49, 230);
            graphics.roundRect(position.x - 30, position.y - 33, 60, 5, 2);
            graphics.fill();
            graphics.fillColor = structure.hp / structure.maxHp > 0.35
                ? new Color(84, 220, 128, 245)
                : new Color(255, 91, 91, 245);
            graphics.roundRect(position.x - 30, position.y - 33, 60 * structure.hp / structure.maxHp, 5, 2);
            graphics.fill();
        });
    }

    renderNeutralEvents(state: NeutralEventState, giantState?: GiantBeastState): void {
        const pendingGiants = giantState
            ? (['blue', 'red'] as Team[])
                .map((team) => giantState.pending[team])
                .filter((entry) => entry !== null)
            : [];
        const renderKey = [
            state.rain ? 'rain' : '-',
            state.hazard ? `hazard:${state.hazard.warningRemaining > 0 ? 1 : 0}:${state.hazard.cells.join(',')}` : '-',
            state.portal ? `portal:${state.portal.cells.join(',')}` : '-',
            state.boss ? `boss:${state.boss.cell}` : '-',
            pendingGiants.length > 0
                ? pendingGiants.map((pending) => `giant:${pending?.team}:${pending?.laneCell}`).join(',')
                : '-',
        ].join('|');
        this.neutralPulseMode = state.boss
            ? 'boss'
            : state.hazard
                ? 'hazard'
                : state.portal
                    ? 'portal'
                    : state.rain
                        ? 'rain'
                        : pendingGiants.length > 0
                            ? 'giant'
                            : 'none';
        if (renderKey === this.neutralRenderKey) return;
        this.neutralRenderKey = renderKey;
        const graphics = this.neutralGraphics;
        graphics.clear();
        if (state.rain) {
            for (const cell of CONTROL_CELLS) {
                const position = this.cellPosition(cell);
                graphics.fillColor = new Color(66, 214, 157, 45);
                graphics.circle(position.x, position.y, 72);
                graphics.fill();
                graphics.strokeColor = new Color(92, 235, 181, 210);
                graphics.lineWidth = 4;
                graphics.circle(position.x, position.y, 68);
                graphics.stroke();
            }
        }
        if (state.hazard) {
            const warning = state.hazard.warningRemaining > 0;
            for (const cell of state.hazard.cells) {
                const position = this.cellPosition(cell);
                graphics.fillColor = warning ? new Color(255, 199, 70, 45) : new Color(255, 67, 80, 75);
                graphics.roundRect(position.x - CELL_WIDTH / 2 + 3, position.y - CELL_HEIGHT / 2 + 3, CELL_WIDTH - 6, CELL_HEIGHT - 6, 8);
                graphics.fill();
                graphics.strokeColor = warning ? new Color(255, 224, 105, 235) : new Color(255, 82, 96, 245);
                graphics.lineWidth = warning ? 3 : 5;
                graphics.roundRect(position.x - CELL_WIDTH / 2 + 5, position.y - CELL_HEIGHT / 2 + 5, CELL_WIDTH - 10, CELL_HEIGHT - 10, 7);
                graphics.stroke();
            }
        }
        if (state.portal) {
            const [first, second] = state.portal.cells.map((cell) => this.cellPosition(cell));
            graphics.strokeColor = new Color(176, 99, 255, 210);
            graphics.lineWidth = 3;
            graphics.moveTo(first.x, first.y);
            graphics.lineTo(second.x, second.y);
            graphics.stroke();
            for (const position of [first, second]) {
                graphics.fillColor = new Color(145, 79, 255, 55);
                graphics.circle(position.x, position.y, 34);
                graphics.fill();
                graphics.strokeColor = new Color(207, 151, 255, 245);
                graphics.lineWidth = 5;
                graphics.circle(position.x, position.y, 31);
                graphics.stroke();
            }
        }
        if (state.boss) {
            const position = this.cellPosition(state.boss.cell);
            graphics.fillColor = new Color(235, 181, 62, 40);
            graphics.circle(position.x, position.y, 52);
            graphics.fill();
        }
        if (giantState) this.renderGiantWarnings(giantState);
    }

    renderGiantWarnings(state: GiantBeastState): void {
        const graphics = this.neutralGraphics;
        (['blue', 'red'] as Team[]).forEach((team) => {
            const pending = state.pending[team];
            if (!pending) return;
            const color = team === 'blue'
                ? new Color(66, 199, 255, 245)
                : new Color(255, 86, 106, 245);
            const laneRow = rowOf(pending.laneCell);
            for (let col = 0; col < BOARD_COLS; col += 1) {
                const position = this.cellPosition(laneRow * BOARD_COLS + col + 1);
                graphics.fillColor = new Color(color.r, color.g, color.b, 24);
                graphics.roundRect(position.x - CELL_WIDTH / 2 + 5, position.y - CELL_HEIGHT / 2 + 5, CELL_WIDTH - 10, CELL_HEIGHT - 10, 8);
                graphics.fill();
                graphics.strokeColor = new Color(color.r, color.g, color.b, 118);
                graphics.lineWidth = 2;
                graphics.roundRect(position.x - CELL_WIDTH / 2 + 7, position.y - CELL_HEIGHT / 2 + 7, CELL_WIDTH - 14, CELL_HEIGHT - 14, 7);
                graphics.stroke();
            }
            // The selected tactical cell carries the strong summoning seal;
            // the rest of the row stays subtle so the 100 board numbers and
            // combat silhouettes remain readable on the phone viewport.
            const target = this.cellPosition(pending.laneCell);
            graphics.fillColor = new Color(color.r, color.g, color.b, 62);
            graphics.circle(target.x, target.y, 44);
            graphics.fill();
            graphics.strokeColor = color;
            graphics.lineWidth = 5;
            graphics.circle(target.x, target.y, 39);
            graphics.stroke();
            graphics.strokeColor = new Color(255, 232, 151, 235);
            graphics.lineWidth = 2.5;
            graphics.circle(target.x, target.y, 28);
            for (let ray = 0; ray < 8; ray += 1) {
                const angle = ray * Math.PI / 4;
                const inner = 31;
                const outer = 46;
                graphics.moveTo(target.x + Math.cos(angle) * inner, target.y + Math.sin(angle) * inner);
                graphics.lineTo(target.x + Math.cos(angle) * outer, target.y + Math.sin(angle) * outer);
            }
            graphics.stroke();
        });
    }

    private draw(onCell: (cell: number) => void): void {
        const gridNode = this.createNode('TacticalGrid', this.node, this.width, this.height);
        const graphics = gridNode.addComponent(Graphics);
        const left = -this.width / 2;
        const top = this.height / 2;
        const cellIndexGraphicsNode = this.createNode('CellIndexBackplates', this.node, this.width, this.height);
        const cellIndexGraphics = cellIndexGraphicsNode.addComponent(Graphics);
        const numberColor = new Color(224, 238, 248, 235);

        for (let cell = 1; cell <= BOARD_COLS * BOARD_ROWS; cell += 1) {
            const row = rowOf(cell);
            const col = colOf(cell);
            const x = left + col * CELL_WIDTH;
            const y = top - (row + 1) * CELL_HEIGHT;

            const middleLeft = Math.floor((BOARD_COLS - 1) / 2);
            const middleRight = Math.ceil((BOARD_COLS - 1) / 2);
            let color = col === middleLeft || col === middleRight
                ? new Color(8, 20, 31, 38)
                : new Color(5, 17, 28, 28);
            if (col <= 1) color = new Color(13, 83, 142, 42);
            if (col >= BOARD_COLS - 2) color = new Color(146, 31, 54, 42);
            const isControlCell = CONTROL_CELLS.indexOf(cell as typeof CONTROL_CELLS[number]) >= 0;
            if (isControlCell) color = new Color(121, 87, 20, 58);
            if (cell === BLUE_BASE_CELL) color = new Color(18, 113, 190, 96);
            if (cell === RED_BASE_CELL) color = new Color(190, 40, 63, 96);

            graphics.fillColor = color;
            graphics.roundRect(x + 3, y + 3, CELL_WIDTH - 6, CELL_HEIGHT - 6, 10);
            graphics.fill();
            graphics.strokeColor = col <= 1
                ? new Color(86, 181, 255, 125)
                : col >= BOARD_COLS - 2
                    ? new Color(255, 104, 123, 125)
                    : new Color(155, 177, 194, 75);
            graphics.lineWidth = 1.5;
            graphics.roundRect(x + 3, y + 3, CELL_WIDTH - 6, CELL_HEIGHT - 6, 10);
            graphics.stroke();

            graphics.strokeColor = new Color(230, 241, 250, 35);
            graphics.lineWidth = 1;
            graphics.moveTo(x + 12, y + CELL_HEIGHT - 8);
            graphics.lineTo(x + CELL_WIDTH - 12, y + CELL_HEIGHT - 8);
            graphics.stroke();

            const indexFill = isControlCell
                ? new Color(76, 49, 12, 225)
                : col <= 1
                    ? new Color(7, 39, 67, 218)
                    : col >= BOARD_COLS - 2
                        ? new Color(67, 18, 28, 218)
                        : new Color(4, 12, 20, 205);
            const indexStroke = isControlCell
                ? new Color(255, 211, 92, 235)
                : col <= 1
                    ? new Color(87, 190, 255, 190)
                    : col >= BOARD_COLS - 2
                        ? new Color(255, 110, 129, 190)
                        : new Color(169, 201, 221, 118);
            cellIndexGraphics.fillColor = indexFill;
            cellIndexGraphics.roundRect(
                x + 6,
                y + CELL_HEIGHT - 32,
                CELL_INDEX_BACKPLATE_WIDTH,
                CELL_INDEX_BACKPLATE_HEIGHT,
                6,
            );
            cellIndexGraphics.fill();
            cellIndexGraphics.strokeColor = indexStroke;
            cellIndexGraphics.lineWidth = isControlCell ? 1.8 : 1;
            cellIndexGraphics.roundRect(
                x + 6.5,
                y + CELL_HEIGHT - 31.5,
                CELL_INDEX_BACKPLATE_WIDTH - 1,
                CELL_INDEX_BACKPLATE_HEIGHT - 1,
                5.5,
            );
            cellIndexGraphics.stroke();

            const label = this.createLabel(
                twoDigits(cell),
                this.node,
                CELL_INDEX_LABEL_FONT_SIZE,
                isControlCell ? new Color(255, 224, 125, 255) : numberColor,
                CELL_INDEX_BACKPLATE_WIDTH,
                CELL_INDEX_BACKPLATE_HEIGHT,
            );
            label.isBold = true;
            label.enableOutline = true;
            label.outlineColor = new Color(0, 5, 9, 235);
            label.outlineWidth = 1.75;
            label.node.setPosition(x + 27, y + CELL_HEIGHT - 20);

            const hit = this.createNode(`Cell-${cell}`, this.node, CELL_WIDTH, CELL_HEIGHT);
            hit.setPosition(x + CELL_WIDTH / 2, y + CELL_HEIGHT / 2);
            hit.on(Node.EventType.TOUCH_END, () => onCell(cell));
        }

        // Emphasize the three tactical objectives as one diagonal route. This keeps
        // the topology legible on the phone-sized board without adding animated or
        // per-frame particles to the static grid.
        const controlPositions = CONTROL_CELLS.map((cell) => this.cellPosition(cell));
        graphics.strokeColor = new Color(255, 205, 75, 78);
        graphics.lineWidth = 4;
        controlPositions.forEach((position, index) => {
            if (index === 0) graphics.moveTo(position.x, position.y);
            else graphics.lineTo(position.x, position.y);
        });
        graphics.stroke();
        controlPositions.forEach((position) => {
            graphics.fillColor = new Color(255, 205, 75, 28);
            graphics.circle(position.x, position.y, 30);
            graphics.fill();
            graphics.strokeColor = new Color(255, 218, 112, 172);
            graphics.lineWidth = 3;
            graphics.circle(position.x, position.y, 28);
            graphics.stroke();
        });
        const blueBase = this.cellPosition(BLUE_BASE_CELL);
        const redBase = this.cellPosition(RED_BASE_CELL);
        graphics.strokeColor = new Color(75, 190, 255, 190);
        graphics.lineWidth = 6;
        graphics.circle(blueBase.x, blueBase.y, 39);
        graphics.stroke();
        graphics.strokeColor = new Color(255, 87, 108, 190);
        graphics.circle(redBase.x, redBase.y, 39);
        graphics.stroke();
    }

    private drawTacticalPulse(): void {
        const graphics = this.tacticalPulseGraphics;
        graphics.clear();
        CONTROL_CELLS.forEach((cell) => {
            const position = this.cellPosition(cell);
            graphics.strokeColor = new Color(255, 224, 125, 185);
            graphics.lineWidth = 2.5;
            graphics.circle(position.x, position.y, 34);
            graphics.stroke();
            graphics.strokeColor = new Color(255, 241, 178, 120);
            graphics.lineWidth = 1.5;
            graphics.circle(position.x, position.y, 40);
            graphics.stroke();
        });
    }

    private drawShadow(): void {
        const node = this.createNode('BoardShadow', this.node, this.width + 34, this.height + 34);
        node.setPosition(0, -10);
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = new Color(0, 0, 0, 150);
        graphics.roundRect(-(this.width + 34) / 2, -(this.height + 34) / 2, this.width + 34, this.height + 34, 30);
        graphics.fill();
    }

    private drawPlate(): void {
        const node = this.createNode('BoardPlate', this.node, this.width + 18, this.height + 18);
        const graphics = node.addComponent(Graphics);
        graphics.fillColor = new Color(4, 12, 19, 170);
        graphics.roundRect(-(this.width + 18) / 2, -(this.height + 18) / 2, this.width + 18, this.height + 18, 24);
        graphics.fill();
        graphics.strokeColor = new Color(237, 193, 91, 135);
        graphics.lineWidth = 3;
        graphics.roundRect(-(this.width + 14) / 2, -(this.height + 14) / 2, this.width + 14, this.height + 14, 22);
        graphics.stroke();

        graphics.strokeColor = new Color(74, 183, 255, 190);
        graphics.lineWidth = 5;
        graphics.moveTo(-this.width / 2 - 5, this.height / 2 - 34);
        graphics.lineTo(-this.width / 2 - 5, -this.height / 2 + 34);
        graphics.stroke();
        graphics.strokeColor = new Color(255, 87, 108, 190);
        graphics.moveTo(this.width / 2 + 5, this.height / 2 - 34);
        graphics.lineTo(this.width / 2 + 5, -this.height / 2 + 34);
        graphics.stroke();
    }

    private createNode(name: string, parent: Node, width: number, height: number): Node {
        const node = new Node(name);
        parent.addChild(node);
        node.layer = parent.layer;
        node.addComponent(UITransform).setContentSize(width, height);
        return node;
    }

    private createLabel(text: string, parent: Node, fontSize: number, color: Color, width: number, height: number): Label {
        const node = this.createNode(`Label-${text}`, parent, width, height);
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = Math.ceil(fontSize * 1.25);
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.SHRINK;
        return label;
    }
}
