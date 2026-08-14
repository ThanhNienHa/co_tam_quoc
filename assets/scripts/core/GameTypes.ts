export type Team = 'blue' | 'red';
export type Role = 'tank' | 'fighter' | 'marksman' | 'mage' | 'support';
export type AbilityKey = 'Q' | 'E' | 'R';
export type DonateEffect = 'heal' | 'mana' | 'shield' | 'buff' | 'cleanse' | 'flag' | 'station' | 'summon' | 'giant';
export type UnitController = 'local' | 'viewer' | 'bot' | 'summon';
export type ReinforcementType = 'stone-guardian' | 'war-wolf' | 'healing-spirit' | 'giant-beast';
export type SupplyChoice = 'heal' | 'shield' | 'speed';

export interface UnitState {
    id: string;
    displayName: string;
    actorKey: string;
    team: Team;
    role: Role;
    cell: number;
    destination: number;
    path: number[];
    hp: number;
    maxHp: number;
    shield: number;
    buffDamage: number;
    buffRemaining: number;
    energy: number;
    abilityCooldowns: { Q: number; E: number };
    botAbilityThinkCooldown: number;
    attackRange: number;
    attackDamage: number;
    attackCooldown: number;
    targetId?: string;
    targetLockRemaining: number;
    combatOriginCell?: number;
    returnDestination?: number;
    damageReduction: number;
    damageReductionRemaining: number;
    stunRemaining: number;
    slowRemaining: number;
    attackSpeedMultiplier: number;
    combatBuffRemaining: number;
    lifeSteal: number;
    tauntedById?: string;
    tauntRemaining: number;
    sanctuaryRemaining: number;
    sanctuarySaveAvailable: boolean;
    passiveDamageReduction: number;
    fighterComboTargetId?: string;
    fighterComboStacks: number;
    fighterComboRemaining: number;
    auraDamageBuff: number;
    auraDamageReduction: number;
    auraMoveSpeed: number;
    moveCooldown: number;
    deaths: number;
    respawnRemaining: number;
    spawnProtectionRemaining: number;
    roleChangesRemaining: number;
    contribution: number;
    level: number;
    holdPosition: boolean;
    isLocalPlayer: boolean;
    controller: UnitController;
    deploymentChosen: boolean;
    reinforcementType?: ReinforcementType;
    expiresRemaining: number;
    summonAbilityCooldown: number;
    supplySpeedRemaining: number;
    soulSpeedRemaining: number;
    giantRoarUsed: boolean;
    underdogHealthBonus: number;
    isOnline: boolean;
    disconnectRemaining: number;
}

export type ParsedCommand =
    | { kind: 'move'; cell: number }
    | { kind: 'ability'; ability: AbilityKey; cell?: number }
    | { kind: 'retreat' }
    | { kind: 'hold' }
    | { kind: 'follow-tank' }
    | { kind: 'protect' }
    | { kind: 'recruit'; team?: Team; role: Role }
    | { kind: 'change-role'; role: Role }
    | { kind: 'supply-vote'; choice: SupplyChoice }
    | { kind: 'soul-contribution'; team?: Team }
    | { kind: 'donate'; effect: DonateEffect; cell?: number }
    | { kind: 'invalid'; reason: string };
