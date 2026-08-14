import { BLUE_BASE_CELL, gridDistance, RED_BASE_CELL } from '../core/BoardConfig';
import { parseCommentCommand } from '../core/CommentParser';
import type { AbilityKey, DonateEffect, Team, UnitState } from '../core/GameTypes';
import { MAPS } from '../config/MapCatalog';
import { DEFAULT_ROSTER, ROLE_STATS, actorKeyForTeamRole, configureUnitRole, createUnitState, type UnitSpawnSpec } from '../config/RosterConfig';
import { REINFORCEMENTS } from '../config/ReinforcementCatalog';
import { SUPPLY_GAIN_BY_EFFECT } from '../config/SupplyConfig';
import { applyHostAction, parseHostCommand } from './HostControlSystem';
import { parseHostMapCommand, selectHostMap } from './HostMapSystem';
import {
    banPlayer,
    createHostModerationState,
    isDonateEnabled,
    isPlayerBanned,
    parseHostModerationCommand,
    setDonateEnabled,
    setDonateMultiplier,
    unbanPlayer,
} from './HostModerationSystem';
import { CommandAdmission } from './CommandAdmission';
import { CommandQueue, type QueuedCommand } from './CommandQueue';
import { createAuthoritySnapshot, restoreAuthoritySnapshot, type AuthorityCommandEnvelope, type AuthoritySnapshot } from './AuthorityProtocol';
import { applyNeutralHostCommand, parseNeutralHostCommand } from './NeutralEventController';
import { routePhaseCommand } from './PhaseCommandRouter';
import { resolveAbility, type AbilityStatus } from '../simulation/AbilitySystem';
import { applyDamage, updateBaseHealth, updateCapturePoints } from '../simulation/BattleSystems';
import { planBotOrders } from '../simulation/BotSystem';
import { planBotAbility } from '../simulation/BotAbilitySystem';
import { energyRecoveryMultiplier, tickComebackState, updateUnderdogBalance } from '../simulation/ComebackSystem';
import { recoverSkillEnergy } from '../simulation/SkillEnergySystem';
import { ENERGY_FROM_DAMAGE_DEALT, ENERGY_FROM_DAMAGE_TAKEN } from '../config/SkillEnergyConfig';
import { DonateBudgetTracker } from '../simulation/DonateBudgetSystem';
import { resolveDonate } from '../simulation/DonateSystem';
import { planAutomaticDeployment } from '../simulation/DeploymentSystem';
import {
    applyGiantBeastCallImpact,
    applyGiantKillReward,
    requestGiantBeast,
    tickGiantBeasts,
} from '../simulation/GiantBeastSystem';
import {
    beginOvertime,
    createMatchState,
    determineWinner,
    finishMatch,
    isCombatPhase,
    tickMatchTimers,
    tickPreBattlePhase,
    type MatchState,
} from '../simulation/MatchState';
import {
    findNearestFreeCell,
    occupiedCells,
    planUnitPath,
    refreshBlockedPath,
    resolveLivingCellOverlaps,
} from '../simulation/MovementSystem';
import { tickNeutralEvent } from '../simulation/NeutralEventSystem';
import {
    basicAttackDamageMultiplier,
    basicAttackSpeedMultiplier,
    movementSpeedMultiplier,
    recordBasicAttack,
    updateRolePassiveState,
} from '../simulation/PassiveSystem';
import { addContribution } from '../simulation/ProgressionSystem';
import {
    createRecruitmentState,
    removePlayer,
    type RecruitmentState,
} from '../simulation/RecruitmentSystem';
import { changeRoleWhileDead } from '../simulation/RoleChangeSystem';
import { contributeSoul, selectSoulTeam } from '../simulation/SoulSystem';
import { damageStructure, findAttackableStructure, placeStructure, updateStructures, type StructureState } from '../simulation/StructureSystem';
import { addSupply, castSupplyVote, tickSupply } from '../simulation/SupplySystem';
import { selectCombatTarget } from '../simulation/TargetingSystem';

export interface HeadlessMatchRoomOptions {
    hostPlayerIds?: readonly string[];
    maxCommandsPerTick?: number;
    initialRoster?: readonly UnitSpawnSpec[];
    initialSnapshot?: AuthoritySnapshot;
}

export interface RoomCommandResult {
    accepted: boolean;
    reason?: 'banned' | 'unauthorized' | 'stale' | 'future' | 'move-rate-limit' | 'duplicate' | 'overflow' | 'empty';
}

export class HeadlessMatchRoom {
    readonly match: MatchState = createMatchState();
    recruitment: RecruitmentState;
    readonly units: UnitState[] = [];
    structures: StructureState[] = [];
    readonly notices: string[] = [];
    private readonly queue = new CommandQueue();
    private readonly admission = new CommandAdmission();
    private readonly donateBudget = new DonateBudgetTracker();
    private readonly moderation = createHostModerationState();
    private readonly hostPlayerIds: Set<string>;
    private readonly initialRoster: readonly UnitSpawnSpec[];
    private readonly maxCommandsPerTick: number;
    private snapshotSequence = 0;
    private entitySequence = 0;
    private nowMs = 0;

    constructor(readonly matchId: string, options: HeadlessMatchRoomOptions = {}) {
        this.hostPlayerIds = new Set(options.hostPlayerIds ?? ['player']);
        this.maxCommandsPerTick = Math.max(1, Math.min(32, options.maxCommandsPerTick ?? 8));
        this.initialRoster = [...(options.initialRoster ?? DEFAULT_ROSTER)];
        if (options.initialSnapshot) {
            const restored = restoreAuthoritySnapshot(options.initialSnapshot);
            Object.assign(this.match, restored.match);
            this.recruitment = restored.recruitment;
            this.units.push(...restored.units);
            this.structures = restored.structures;
            this.snapshotSequence = options.initialSnapshot.sequence + 1;
            this.entitySequence = this.units.length + this.structures.length + 1;
            this.nowMs = options.initialSnapshot.serverTimeMs;
            this.notice(`Đã khôi phục authority checkpoint sequence ${options.initialSnapshot.sequence}.`);
            return;
        }
        const roster = this.initialRoster;
        this.recruitment = createRecruitmentState(roster.map((spec) => ({
            playerId: spec.id,
            displayName: spec.displayName,
            team: spec.team,
            role: spec.role,
        })));
        roster.forEach((spec) => this.spawnUnit(
            spec.id,
            spec.displayName,
            spec.actorKey,
            spec.team,
            spec.role,
            spec.cell,
            spec.isLocalPlayer ?? false,
            spec.isLocalPlayer ? 'local' : 'bot',
        ));
    }

    enqueue(command: AuthorityCommandEnvelope, receivedAtMs: number): RoomCommandResult {
        if (isPlayerBanned(this.moderation, command.playerId)) return { accepted: false, reason: 'banned' };
        if (command.sentAtMs > receivedAtMs + 1_000) return { accepted: false, reason: 'future' };
        const queued: QueuedCommand = {
            id: command.commandId,
            playerId: command.playerId,
            raw: command.raw,
            source: 'tiktok',
            receivedAtMs: command.sentAtMs,
        };
        const admitted = this.admission.admit(queued, receivedAtMs);
        if (!admitted.accepted) return admitted;
        return this.queue.enqueue(admitted.command);
    }

    tick(dt: number, nowMs: number): void {
        const safeDt = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
        this.nowMs = Math.max(this.nowMs, Number.isFinite(nowMs) ? nowMs : this.nowMs);
        this.queue.drain(this.maxCommandsPerTick).forEach((command) => this.processCommand(command));
        const transition = tickPreBattlePhase(this.match, safeDt);
        if (transition?.to === 'battle') this.applyAutomaticDeployment();
        tickMatchTimers(this.match, safeDt);
        if (this.match.paused || !isCombatPhase(this.match) || this.match.ended) return;

        updateUnderdogBalance(this.match.comeback, this.units);
        tickComebackState(this.match.comeback, this.match.baseHp, safeDt);
        const structureTick = updateStructures(this.structures, this.units, safeDt);
        this.structures = structureTick.structures;
        tickSupply(this.match.supply, this.units, safeDt);
        const neutralTick = tickNeutralEvent(this.match.neutral, this.units, safeDt);
        neutralTick.hazardDamage.forEach(({ target, amount }) => this.damage(target, amount));
        if (neutralTick.bossAttack) this.damage(neutralTick.bossAttack.target, neutralTick.bossAttack.amount);
        tickGiantBeasts(this.match.giantBeasts, safeDt).forEach(({ team, laneCell }) => this.spawnReinforcement(team, 'giant-beast', laneCell));
        resolveLivingCellOverlaps(this.units, MAPS[this.match.mapId].blockedCells);

        for (const unit of [...this.units]) {
            this.updateRespawn(unit, safeDt);
            if (unit.hp <= 0) continue;
            this.updateStatuses(unit, safeDt);
            updateRolePassiveState(unit, this.units, safeDt);
            const botOrder = planBotAbility(unit, this.units);
            if (botOrder) {
                unit.botAbilityThinkCooldown = 0.8;
                this.castAbility(unit, botOrder.ability, botOrder.cell);
            } else if (unit.botAbilityThinkCooldown <= 0) {
                unit.botAbilityThinkCooldown = 0.3;
            }
            this.updateMovement(unit);
            if (!botOrder) this.updateCombat(unit);
        }
        if (this.match.aiCooldown <= 0) {
            this.match.aiCooldown = 1.2;
            planBotOrders(this.units, this.match).forEach(({ unit, destination }) => this.moveUnit(unit, destination));
        }
        updateCapturePoints(this.match, this.units, safeDt);
        updateBaseHealth(this.match, this.units, safeDt);
        if (this.match.baseHp.blue <= 0 || this.match.baseHp.red <= 0) this.finish();
        else if (this.match.timeRemaining <= 0 && this.match.phase === 'battle') beginOvertime(this.match);
        else if (this.match.timeRemaining <= 0 && this.match.phase === 'overtime') this.finish();
    }

    snapshot(serverTimeMs: number): AuthoritySnapshot {
        return createAuthoritySnapshot(
            this.matchId,
            this.snapshotSequence++,
            serverTimeMs,
            this.match,
            this.recruitment,
            this.units,
            this.structures,
        );
    }

    private processCommand(command: QueuedCommand): void {
        const hostLike = command.raw.trim().toLowerCase().startsWith('host ');
        if (hostLike && !this.hostPlayerIds.has(command.playerId)) {
            this.notice(`Từ chối lệnh host trái phép từ ${command.playerId}.`);
            return;
        }
        if (hostLike && this.processHostCommand(command)) return;
        const parsed = parseCommentCommand(command.raw);
        if (parsed.kind === 'soul-contribution') {
            const team = selectSoulTeam(this.match.soul, this.units, command.playerId, parsed.team);
            contributeSoul(this.match.soul, this.units, command.playerId, team, command.receivedAtMs);
            return;
        }
        const owned = this.units.find((unit) => unit.id === command.playerId);
        // A viewer may only drive the hero keyed to their own id. Falling back to the
        // local/first unit would let any unrecruited account move someone else's hero.
        // Combat is the one exception: routePhaseCommand accepts a role declaration
        // and returns a bounded recruitment result so the viewer can join live.
        if (!owned) {
            if (this.match.phase === 'deployment') {
                this.notice('Khán giả chưa có nhân vật chỉ có thể hỗ trợ bằng +, xanh+ hoặc do+.');
                return;
            }
        }
        const controlled = owned;
        const team = this.recruitment.players[command.playerId]?.team ?? controlled?.team ?? 'blue';
        const action = routePhaseCommand(this.match, this.recruitment, team, command);
        if (action.kind === 'rejected') {
            this.notice(action.message);
            return;
        }
        if (action.kind === 'waitlisted') {
            this.recruitment = action.recruitment;
            return;
        }
        if (action.kind === 'recruited') {
            this.recruitment = action.recruitment;
            let unit = this.units.find((candidate) => candidate.id === action.player.playerId);
            if (!unit) {
                const spawnCell = findNearestFreeCell(
                    action.player.team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL,
                    this.units,
                    undefined,
                    MAPS[this.match.mapId].blockedCells,
                ) ?? (action.player.team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL);
                unit = this.spawnUnit(
                    action.player.playerId,
                    action.player.displayName,
                    actorKeyForTeamRole(
                        action.player.team,
                        action.player.role,
                        this.units.filter((candidate) => candidate.team === action.player.team && candidate.role === action.player.role).length,
                    ),
                    action.player.team,
                    action.player.role,
                    spawnCell,
                    false,
                    'viewer',
                );
            } else {
                unit.team = action.player.team;
                configureUnitRole(unit, action.player.role);
            }
            unit.controller = 'viewer';
            unit.isOnline = true;
            unit.deploymentChosen = isCombatPhase(this.match);
            unit.spawnProtectionRemaining = isCombatPhase(this.match) ? 2 : unit.spawnProtectionRemaining;
            if (action.followUpRaw && isCombatPhase(this.match)) this.issueBattleCommand(unit, action.followUpRaw);
            return;
        }
        if (!controlled) return;
        if (action.kind === 'deployed') {
            if (this.blockedCells(controlled).has(action.cell)) return;
            controlled.cell = action.cell;
            controlled.destination = action.cell;
            controlled.path = [];
            controlled.deploymentChosen = true;
            return;
        }
        this.issueBattleCommand(controlled, action.raw);
    }

    private processHostCommand(command: QueuedCommand): boolean {
        const mapId = parseHostMapCommand(command.raw);
        if (mapId) {
            this.notice(selectHostMap(this.match, mapId).message);
            return true;
        }
        const moderation = parseHostModerationCommand(command.raw);
        if (moderation) {
            if (moderation.kind === 'set-donate-enabled') setDonateEnabled(this.moderation, moderation.effect, moderation.enabled);
            if (moderation.kind === 'set-donate-multiplier') setDonateMultiplier(this.moderation, moderation.multiplier);
            if (moderation.kind === 'unban') unbanPlayer(this.moderation, moderation.playerId);
            if (moderation.kind === 'ban') banPlayer(this.moderation, moderation.playerId);
            if (moderation.kind === 'kick' || moderation.kind === 'ban') this.removePlayer(moderation.playerId);
            return true;
        }
        const neutral = parseNeutralHostCommand(command.raw);
        if (neutral) {
            this.notice(applyNeutralHostCommand(this.match, neutral).message);
            return true;
        }
        const action = parseHostCommand(command.raw);
        if (!action) return false;
        const result = applyHostAction(this.match, action);
        if (result.accepted && (action === 'new-match' || (action === 'start-match' && result.from === 'result'))) {
            this.resetRosterForNewMatch();
        }
        if (result.accepted && result.to === 'battle' && (result.from === 'deployment' || action === 'start-match')) {
            this.applyAutomaticDeployment();
        }
        this.notice(result.message);
        return true;
    }

    private issueBattleCommand(unit: UnitState, raw: string): void {
        const command = parseCommentCommand(raw);
        if (command.kind === 'move') this.moveUnit(unit, command.cell);
        if (command.kind === 'retreat') this.moveUnit(unit, unit.team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL);
        if (command.kind === 'hold') {
            unit.path = [];
            unit.holdPosition = true;
        }
        if (command.kind === 'change-role') changeRoleWhileDead(unit, command.role);
        if (command.kind === 'supply-vote') castSupplyVote(this.match.supply, unit.team, unit.id, command.choice);
        if (command.kind === 'ability') this.castAbility(unit, command.ability, command.cell);
        if (command.kind === 'donate') this.applyDonate(unit, command.effect, command.cell);
    }

    private castAbility(caster: UnitState, ability: AbilityKey, cell?: number): boolean {
        const resolution = resolveAbility(ability, caster, this.units, cell ?? caster.cell);
        if (!resolution.accepted) return false;
        if (resolution.energyCost) caster.energy = Math.max(0, caster.energy - resolution.energyCost);
        if (resolution.movement) {
            const destination = resolution.movement.destination;
            caster.destination = destination;
            caster.path = planUnitPath(caster, destination, this.units, MAPS[this.match.mapId].blockedCells)
                .slice(0, resolution.movement.maxSteps);
        }
        resolution.statuses.forEach((status) => this.applyAbilityStatus(status));
        resolution.damage.forEach(({ target, amount }) => this.damage(target, amount, caster));
        resolution.healing.forEach(({ target, amount }) => { target.hp = Math.min(target.maxHp, target.hp + amount); });
        resolution.shields.forEach(({ target, amount }) => { target.shield = Math.max(target.shield, amount); });
        return true;
    }

    private applyAbilityStatus(status: AbilityStatus): void {
        const unit = status.target;
        if (status.kind === 'stun') unit.stunRemaining = Math.max(unit.stunRemaining, status.duration);
        if (status.kind === 'slow') unit.slowRemaining = Math.max(unit.slowRemaining, status.duration);
        if (status.kind === 'damage-reduction') {
            unit.damageReduction = Math.max(unit.damageReduction, status.value ?? 0);
            unit.damageReductionRemaining = Math.max(unit.damageReductionRemaining, status.duration);
        }
        if (status.kind === 'frenzy') {
            unit.attackSpeedMultiplier = Math.max(unit.attackSpeedMultiplier, status.value ?? 1.35);
            unit.lifeSteal = Math.max(unit.lifeSteal, 0.2);
            unit.combatBuffRemaining = Math.max(unit.combatBuffRemaining, status.duration);
        }
        if (status.kind === 'taunt') {
            unit.tauntedById = status.sourceId;
            unit.tauntRemaining = Math.max(unit.tauntRemaining, status.duration);
        }
        if (status.kind === 'cleanse') {
            unit.stunRemaining = 0;
            unit.slowRemaining = 0;
        }
        if (status.kind === 'sanctuary') {
            unit.sanctuaryRemaining = Math.max(unit.sanctuaryRemaining, status.duration);
            unit.sanctuarySaveAvailable = true;
        }
    }

    private applyDonate(donor: UnitState, effect: DonateEffect, targetCell?: number): void {
        if (!isDonateEnabled(this.moderation, effect)) return;
        const cell = targetCell ?? donor.cell;
        if ((effect === 'flag' || effect === 'station') && MAPS[this.match.mapId].blockedCells.includes(cell)) return;
        const resolution = resolveDonate(this.units, donor, effect, targetCell, {
            budget: this.donateBudget,
            nowMs: this.nowMs,
            effectiveness: this.moderation.donateMultiplier,
        });
        if (!resolution.accepted) return;
        if (resolution.giantCell !== undefined) {
            requestGiantBeast(this.match.giantBeasts, this.units, donor.team, resolution.giantCell);
            return;
        }
        if (resolution.structureType) {
            if (this.structures.some((structure) => structure.team === donor.team && structure.type === resolution.structureType)) return;
            this.structures = placeStructure(
                this.structures,
                `structure-${this.entitySequence++}`,
                resolution.structureType,
                donor.team,
                cell,
            );
            this.donateBudget.recordStructure(donor.team, resolution.structureType, this.nowMs);
        }
        if (resolution.summonCell !== undefined && resolution.reinforcementType) {
            this.spawnReinforcement(donor.team, resolution.reinforcementType, resolution.summonCell);
        }
        addSupply(this.match.supply, donor.team, SUPPLY_GAIN_BY_EFFECT[effect]);
    }

    private spawnReinforcement(team: Team, type: NonNullable<UnitState['reinforcementType']>, destination: number): void {
        const spec = REINFORCEMENTS[type];
        const spawnCell = findNearestFreeCell(
            spec.deployAtTarget ? destination : team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL,
            this.units,
            undefined,
            MAPS[this.match.mapId].blockedCells,
        );
        if (spawnCell === null) return;
        const unit = this.spawnUnit(
            `summon-${this.entitySequence++}`,
            spec.displayNameByTeam?.[team] ?? spec.displayName,
            spec.actorByTeam[team],
            team,
            spec.role,
            spawnCell,
            false,
            'summon',
        );
        unit.reinforcementType = type;
        unit.maxHp *= spec.hpMultiplier;
        unit.hp = unit.maxHp;
        unit.attackDamage = ROLE_STATS.fighter.attackDamage * spec.damageMultiplier;
        unit.expiresRemaining = spec.durationSeconds;
        if (type === 'giant-beast') applyGiantBeastCallImpact(this.units, team, destination);
        this.moveUnit(unit, destination);
    }

    private moveUnit(unit: UnitState, destination: number): void {
        if (MAPS[this.match.mapId].blockedCells.includes(destination)) return;
        unit.destination = destination;
        unit.holdPosition = false;
        unit.path = planUnitPath(unit, destination, this.units, MAPS[this.match.mapId].blockedCells);
    }

    private updateMovement(unit: UnitState): void {
        if (unit.stunRemaining > 0 || unit.moveCooldown > 0 || unit.path.length === 0) return;
        const blocked = this.blockedCells(unit);
        const next = unit.path[0];
        if (blocked.has(next)) {
            unit.path = refreshBlockedPath(unit, this.units, MAPS[this.match.mapId].blockedCells);
            return;
        }
        unit.path.shift();
        unit.cell = next;
        unit.moveCooldown = (unit.role === 'tank' ? 0.42 : 0.32)
            * (unit.slowRemaining > 0 ? 1.5 : 1)
            / Math.max(0.1, movementSpeedMultiplier(unit, this.units) * unit.auraMoveSpeed);
    }

    private updateCombat(unit: UnitState): void {
        if (unit.stunRemaining > 0 || unit.attackCooldown > 0) return;
        const enemy = selectCombatTarget(this.units, unit, unit.attackRange);
        if (enemy) {
            unit.path = [];
            recordBasicAttack(unit, enemy);
            unit.attackCooldown = (unit.role === 'marksman' ? 1.05 : 1.3)
                / Math.max(0.1, unit.attackSpeedMultiplier * basicAttackSpeedMultiplier(unit));
            this.damage(
                enemy,
                unit.attackDamage * (1 + unit.buffDamage + unit.auraDamageBuff) * basicAttackDamageMultiplier(unit, this.units),
                unit,
            );
            return;
        }
        const structure = findAttackableStructure(this.structures, unit);
        if (!structure) return;
        unit.path = [];
        unit.attackCooldown = unit.role === 'marksman' ? 1.05 : 1.3;
        this.structures = damageStructure(this.structures, structure.id, unit.attackDamage).structures;
    }

    private damage(target: UnitState, amount: number, source?: UnitState): void {
        const result = applyDamage(target, amount);
        const applied = result.hpDamage + result.absorbed;
        target.energy = Math.min(100, target.energy + applied * ENERGY_FROM_DAMAGE_TAKEN);
        if (source) {
            source.energy = Math.min(100, source.energy + applied * ENERGY_FROM_DAMAGE_DEALT);
            addContribution(source, applied * 0.5 + (result.killed ? 25 : 0));
        }
        if (!result.killed) return;
        if (source) this.match.kills[source.team] += 1;
        if (target.reinforcementType === 'giant-beast' && source) applyGiantKillReward(this.units, source.team);
        target.path = [];
        target.deaths += 1;
        target.respawnRemaining = target.controller === 'summon'
            ? 1_000_000
            : ([5, 8, 12, 17, 23, 30][Math.min(target.deaths - 1, 5)] ?? 35) * (this.match.phase === 'overtime' ? 1.5 : 1);
    }

    private updateStatuses(unit: UnitState, dt: number): void {
        unit.stunRemaining = Math.max(0, unit.stunRemaining - dt);
        unit.slowRemaining = Math.max(0, unit.slowRemaining - dt);
        unit.damageReductionRemaining = Math.max(0, unit.damageReductionRemaining - dt);
        if (unit.damageReductionRemaining <= 0) unit.damageReduction = 0;
        unit.combatBuffRemaining = Math.max(0, unit.combatBuffRemaining - dt);
        if (unit.combatBuffRemaining <= 0) {
            unit.attackSpeedMultiplier = 1;
            unit.lifeSteal = 0;
        }
        unit.tauntRemaining = Math.max(0, unit.tauntRemaining - dt);
        if (unit.tauntRemaining <= 0) unit.tauntedById = undefined;
        unit.sanctuaryRemaining = Math.max(0, unit.sanctuaryRemaining - dt);
        unit.buffRemaining = Math.max(0, unit.buffRemaining - dt);
        if (unit.buffRemaining <= 0) unit.buffDamage = 0;
        unit.spawnProtectionRemaining = Math.max(0, unit.spawnProtectionRemaining - dt);
        unit.abilityCooldowns.Q = Math.max(0, unit.abilityCooldowns.Q - dt);
        unit.abilityCooldowns.E = Math.max(0, unit.abilityCooldowns.E - dt);
        unit.botAbilityThinkCooldown = Math.max(0, unit.botAbilityThinkCooldown - dt);
        unit.targetLockRemaining = Math.max(0, unit.targetLockRemaining - dt);
        unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
        unit.moveCooldown = Math.max(0, unit.moveCooldown - dt);
        recoverSkillEnergy(unit, dt, energyRecoveryMultiplier(this.match.comeback, unit.team));
        if (unit.controller === 'summon') {
            unit.expiresRemaining = Math.max(0, unit.expiresRemaining - dt);
            if (unit.expiresRemaining <= 0) unit.hp = 0;
        }
    }

    private updateRespawn(unit: UnitState, dt: number): void {
        if (unit.hp > 0 || !Number.isFinite(unit.respawnRemaining) || unit.respawnRemaining <= 0) return;
        unit.respawnRemaining = Math.max(0, unit.respawnRemaining - dt);
        if (unit.respawnRemaining > 0) return;
        unit.hp = unit.maxHp;
        unit.spawnProtectionRemaining = 2;
        unit.botAbilityThinkCooldown = 0.45;
        unit.energy = Math.max(0, unit.energy - 25);
        const respawnCell = findNearestFreeCell(
            unit.team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL,
            this.units,
            unit,
            MAPS[this.match.mapId].blockedCells,
        );
        if (respawnCell === null) {
            unit.respawnRemaining = 0.1;
            unit.hp = 0;
            return;
        }
        unit.cell = respawnCell;
        unit.path = [];
    }

    private blockedCells(except: UnitState): Set<number> {
        const blocked = occupiedCells(this.units, except);
        MAPS[this.match.mapId].blockedCells.forEach((cell) => blocked.add(cell));
        return blocked;
    }

    private applyAutomaticDeployment(): void {
        planAutomaticDeployment(this.units).forEach(({ unit, cell }) => {
            unit.cell = cell;
            unit.destination = cell;
            unit.path = [];
        });
    }

    private resetRosterForNewMatch(): void {
        this.units.length = 0;
        this.structures = [];
        this.recruitment = createRecruitmentState(this.initialRoster.map((spec) => ({
            playerId: spec.id,
            displayName: spec.displayName,
            team: spec.team,
            role: spec.role,
        })));
        this.initialRoster.forEach((spec) => this.spawnUnit(
            spec.id,
            spec.displayName,
            spec.actorKey,
            spec.team,
            spec.role,
            spec.cell,
            spec.isLocalPlayer ?? false,
            spec.controller ?? (spec.isLocalPlayer ? 'local' : 'bot'),
        ));
    }

    private spawnUnit(
        id: string,
        displayName: string,
        actorKey: string,
        team: Team,
        role: UnitState['role'],
        cell: number,
        isLocalPlayer: boolean,
        controller: UnitState['controller'],
    ): UnitState {
        const unit = createUnitState({ id, displayName, actorKey, team, role, cell, isLocalPlayer, controller });
        unit.attackCooldown = 0;
        this.units.push(unit);
        return unit;
    }

    private removePlayer(playerId: string): void {
        const index = this.units.findIndex((unit) => unit.id === playerId);
        if (index >= 0) this.units.splice(index, 1);
        this.recruitment = removePlayer(this.recruitment, playerId);
        this.queue.removePlayer(playerId);
    }

    private finish(): void {
        finishMatch(this.match);
        this.notice(`Kết quả authority: ${determineWinner(this.match) ?? 'draw'}.`);
    }

    private notice(message: string): void {
        this.notices.push(message);
        while (this.notices.length > 32) this.notices.shift();
    }
}
