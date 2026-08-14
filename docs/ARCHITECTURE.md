# Song Phe architecture

The project is being migrated from a single-scene prototype to a layered Cocos application. The current build keeps the same playable behavior while moving deterministic rules out of Cocos components.

## Runtime layers

```text
Input adapters
  CommentParser / CommentSimulator / TikTokGateway
          |
          v
Bounded CommandQueue
          |
          v
GameBootstrap (application coordinator)
          |
          v
Simulation
  MatchState
  BattleSystems
  AbilitySystem
  MovementSystem
  BotSystem
  RecruitmentSystem
  DeploymentSystem
  DonateSystem
  GameEventBus
          |
          v
Cocos presentation
  Nodes / Graphics / Spine / AudioSource
```

## Module responsibilities

- `config/ActorCatalog.ts`: Cocos resource paths, visual scale and on-demand loading policy for recovered Spine actors.
- `config/EffectCatalog.ts`: centralized resource paths, scale, lifetime and loop policy for recovered Spine effects.
- `config/RosterConfig.ts`: data-driven initial roster and role stats; creates `UnitState` without scene dependencies.
- `core/`: board math, command parsing, pathfinding and shared domain types.
- `simulation/MatchState.ts`: match clock, bases, cooldowns and control-point ownership.
- `simulation/MatchState.ts` also records capture locks, control time, base damage and kills for deterministic GDD tie-breaks.
- `simulation/BattleSystems.ts`: pure targeting, damage, capture and base-health rules.
- `simulation/AbilitySystem.ts`: deterministic ability validation and resolution; returns damage/movement instructions and the authored recovered Spine animation without touching Cocos. `GameBootstrap` forwards that animation unchanged to `UnitView`.
- `config/AbilityCatalog.ts`: stable IDs, localized names, cooldowns, energy costs and tuning values for all fifteen role abilities.
- `simulation/AbilitySystem.ts`: resolves distinct Tank, Fighter, Marksman, Mage and Support Q/E/R instructions for damage, movement, healing, shields and statuses.
- `simulation/MovementSystem.ts`: occupancy and path planning rules shared by player and bots.
- `simulation/BotSystem.ts`: deterministic bot objective selection and movement orders.
- `simulation/TargetingSystem.ts`: role-weighted threat scoring, deterministic selection and two-second target locks with the GDD's 25% early-switch threshold.
- `simulation/ChaseSystem.ts`: records combat origin/previous order, enforces the five-cell leash and returns units to their assigned task.
- `simulation/PassiveSystem.ts`: Tank protection, Fighter focus stacks, Marksman spacing, Support movement and shared passive timers.
- `simulation/ProgressionSystem.ts`: awards contribution, caps in-match level at five and reapplies role stats with four-percent growth per level.
- `simulation/RecruitmentSystem.ts`: immutable viewer assignment, capacity and two-player balance enforcement.
- `simulation/DeploymentSystem.ts`: validates team-specific starting columns.
- `simulation/DeploymentSystem.ts` also plans collision-free automatic formations by role across all three lanes while preserving manually chosen cells.
- `simulation/DonateSystem.ts`: pure donate resolution; it mutates domain state but does not create Cocos nodes.
- `simulation/DonateBudgetSystem.ts`: deterministic rolling 10/60-second heal and mana caps, 20-second spam decay and per-team summon cooldowns.
- `simulation/StructureSystem.ts`: timed one-per-team battle flags and healing stations, aura projection and bounded three-target healing ticks.
- `simulation/SupplySystem.ts`: per-team 0–100 meter, five-second one-player-one-vote windows and deterministic heal/shield/speed activation.
- `simulation/SoulSystem.ts`: bounded spectator affinity/cooldowns and deterministic 100-point team shield/speed activations.
- `simulation/NeutralEventSystem.ts`: host-triggered neutral Boss, Healing Rain, warned hazards, portals and the Boss capture-speed reward; all timers and outcomes are deterministic.
- `simulation/GiantBeastSystem.ts`: five-second team warnings, 120-second cooldowns, Stomp/push, one-time Roar, control scaling and opponent kill rewards for the special donate beast.
- `simulation/ComebackSystem.ts`: deterministic roster-size Underdog bonuses and one-use Last Stand timers/multipliers without adding direct damage.
- `config/ComebackConfig.ts`: explicit 3%/12%, 25%-HP and 15-second comeback tuning.
- `config/GiantBeastConfig.ts`: explicit seconds/ratios/caps for the Niên Thú vertical slice.
- `config/UnitHudConfig.ts`: role badge symbols/colors, compact-name/status limits and phone-readable HP/mana bar geometry without scene-owned state.
- `config/NeutralEventConfig.ts`: validated-unit timing, damage, healing, Boss and reward tuning for neutral events.
- `config/SupplyConfig.ts`: donate-to-supply gains and vote timing.
- `config/DonateBalanceConfig.ts`: validated-unit tuning values for donate caps, decay and cooldowns.
- `config/ReinforcementCatalog.ts`: lane mapping, recovered monster actor selection, battlefield deployment, entrance animation, stats and lifetimes for Stone Guardian, War Wolf, Healing Spirit and the two team dragons.
- `simulation/RoleChangeSystem.ts`: enforces the one-use, dead-only role change rule without reviving the unit early.
- `simulation/GameEvents.ts`: boundary between simulation/application messages and presentation reactions.
- `application/CommandQueue.ts`: bounded, ordered and deduplicated ingress shared by local, simulator and future TikTok commands.
- `application/CommandAdmission.ts`: drops commands older than four seconds, rate-limits movement per viewer and marks pending movement for destination coalescing.
- `application/CommentSimulator.ts`: deterministic offline livestream event source used for gameplay and presentation testing.
- `application/PhaseCommandRouter.ts`: phase-aware command routing; Recruitment, Deployment and combat decisions stay outside Cocos components. During Battle/Overtime it can admit a new viewer by role (or default a first valid action to marksman) without granting ownership of another unit.
- `application/HostControlSystem.ts`: privileged Lobby-to-Result transitions, one-tap `start-match`, pause/resume, forced Overtime/finish and normalized local host commands.
- `application/HostModerationSystem.ts`: bounded bans, kick/unban parsing, donate-type policy and clamped host tuning independent of provider payloads.
- `application/NeutralEventController.ts`: normalized privileged commands and phase validation for host-controlled fair events.
- `application/LiveEvent.ts`: validates provider-neutral gateway payloads and maps comments/gifts into deduplicated queue commands.
- `config/LiveGiftCatalog.ts`: data-driven aliases from provider gift IDs/names to safe game commands.
- `infrastructure/TikTokGateway.ts`: credential-free WebSocket client with bounded messages and capped reconnect backoff.
- `application/AuthorityProtocol.ts`: versioned JSON-safe full snapshots, strict bounds/identity validation and restoration into presentation-compatible state.
- `application/HeadlessMatchRoom.ts`: deterministic non-Cocos room coordinator for bounded commands, authorized host actions, phase flow, core combat/objectives and full snapshot publishing.
- `application/HeadlessMatchRoom.ts` can restore a validated full snapshot, including match/recruitment/unit/structure state, and resumes entity and snapshot sequences without reusing IDs.
- `infrastructure/AuthorityGateway.ts`: optional server-authority transport with monotonic snapshot sequencing, a bounded reconnect command outbox and no provider secrets.
- `server/FileRoomStore.js`: server-only versioned checkpoint and audit adapter. Checkpoints are capped at 512 KiB and replaced atomically; audits cap records at 4 KiB and rotate at 8 MiB; corrupt checkpoints are quarantined.
- `presentation/GameAudio.ts`: owns recovered BGM/SFX resource loading and Cocos `AudioSource` nodes.
- `presentation/BoardView.ts`: owns board rendering, numbered cells, hit regions and grid-to-world positioning; ranged skill telegraphs may add one bounded origin-to-target lane without allocating VFX nodes. Team-coloured summon seals share the neutral Graphics layer and can represent simultaneous blue/red dragon warnings without hiding the 100 cell numbers.
- `presentation/BoardView.ts` also renders short green/red target-cell feedback for accepted and rejected commands.
- `presentation/HudView.ts`: renders authoritative match, recruitment and local-player state without owning gameplay rules; the phase rail keeps its pure model for tests but renders no host/status pill, while `RespawnQueueView` owns the bounded pooled row below it.
- `presentation/RespawnQueueView.ts`: renders at most four blue and four red dead non-summon units in separate tinted halves as larger lightweight team/role avatar tokens with a rounded respawn countdown, avoiding extra Spine nodes on the phone HUD.
- `presentation/MatchResultView.ts`: renders the bounded phone result card, including authoritative blue/red base-HP bars, winner ribbon/panel emphasis, team summaries and the data-driven MVP.
- `presentation/EffectView.ts`: asynchronously loads eleven recovered Spine effects and reuses the bounded 12-node realtime pool for attack, death, spawn, heal, shield and status feedback.
- `presentation/BasicProjectileView.ts`, `SkillOverlayView.ts` and `CombatFxView.ts` stop all target tweens when pooled visuals are recycled or evicted so burst traffic cannot retain stale transforms.
- `presentation/CombatFxView.ts` exposes the pooled three-ring ultimate impact accent used under recovered R overlays; it shares the adaptive procedural budget rather than allocating particles.
- `config/SkillReceiveFeedbackCatalog.ts` keeps received-skill shockwave/rune/bloom selection data-driven by role and Q/E/R, while `CombatFxView` only renders the bounded cue.
- `presentation/EffectView.ts` also renders the recovered continuous-heal Spine used by Healing Stations.
- `config/StructureCatalog.ts` owns all medium-structure tuning; `simulation/StructureSystem.ts` applies bounded auras/healing, enemy target selection and immutable structure damage without Cocos dependencies.
- `config/MapCatalog.ts` defines stable map IDs, aliases and bounded terrain cells; `application/HostMapSystem.ts` owns lobby-only selection while movement consumes the active map without coupling domain rules to Cocos nodes.
- `simulation/RecruitmentSystem.ts` owns immutable team assignment, the bounded waitlist and deterministic promotion; `application/PlayerConnectionSystem.ts` owns provider-neutral online/offline grace transitions while `GameBootstrap` only performs Cocos spawning/removal feedback.
- `presentation/UnitView.ts`: owns recovered actor loading, visual creation, health/team rendering, movement tweening, per-actor animation fallback, a tiny phase-shifted idle breath with reaction locks, bounded primary-target nameplate priority/accent, and a separate compact nameplate scale parent with collision-free 2D placement and compact secondary names for dense phone clusters. `ActorVisualRoot` now fans only the recovered Spine child by a bounded presentation offset, leaving the unit node, cell anchor, hit region and reservation untouched. On-demand summons retain their queued recovered entrance animation and reinforcement scale while Spine data loads.
- `presentation/NameplateLayout.ts`: resolves deterministic nameplate placements, crowd tiers and bounded actor-fan offsets from presentation anchors; the pure layout helpers are covered by simulation tests so dense readability tuning cannot alter authoritative occupancy.
- `presentation/GiantBeastFeedbackPolicy.ts`: keeps simultaneous team-dragon attached VFX bounded to two readable ally shields and one enemy control cue per call while authoritative buffs/disruption still affect every valid unit, leaving pool headroom for attacks already in flight.
- `config/PresentationScaleConfig.ts`: keeps phone readability tuning (including the recovered 1.72 actor silhouette multiplier, bounded 0.92/0.78 secondary-cluster factors, 24px actor-fan cap, per-reinforcement 1.30–1.56 multipliers and large-monster edge insets) outside the renderer so visual scale can be tuned without touching cell logic or collision rules. `UnitView` applies the density factor only to low-priority secondary silhouettes in dense clusters and compresses their HUD chrome.
- `presentation/UnitHudModel.ts`: pure projection from authoritative `UnitState` to shortened name, role, energy, deaths and prioritized status badges.
- `presentation/UnitHudModel.ts`: also projects bounded Q/E/R mana progress so the phone HUD can render charge without owning energy rules.
- `presentation/NeutralEventView.ts`: demand-loads the recovered Long Vương Boss only when needed, renders its authoritative health/animation state, and owns the bounded defeat hold/fade/scale cinematic before pooled reset.
- `presentation/SpineRuntimeWarmup.ts`: centralizes recovered texture binding, setup-pose reset and runtime-data prewarm so every Spine pool shares the same cache semantics.
- `presentation/BoardView.ts`: keeps neutral-event pulse feedback on one bounded Graphics/UIOpacity layer rather than allocating per-event particles.
- `presentation/CombatFocusView.ts`: owns one bounded, stateless combat-focus strip below the board for local/high-value skill readability, including a preallocated Q/E/R badge, caster/target HP bars and impact-delay progress accent; it never duplicates actors or owns gameplay state.
- `presentation/CombatVfxBudgetCoordinator.ts`: applies one adaptive quality tier across all bounded presentation pools and returns only simulation/ambient cadence to the lifecycle coordinator.
- `presentation/RuntimeFrameProbe.ts`: keeps a bounded rolling frame-time/FPS/slow-frame window and reads browser heap usage when available; `GameBootstrap.getPerformanceDiagnostics()` exposes it alongside the VFX counters for Preview profiling. A read-only `__SONG_PHE_DIAGNOSTICS__` hook and a compact document-title profile are installed only for an explicit local `?debug=1` URL.
- `presentation/BoundedFeedbackScheduler.ts`: owns delayed combat callbacks with priority-aware eviction, diagnostics and reset cancellation; adaptive VFX tiers also cap this queue.
- `presentation/VisualCellReservationTracker.ts`: keeps short-lived visual occupancy separate from authoritative movement, expiring reservations per frame so death/push/respawn tweens cannot overlap later actors.
- Browser Preview stress is driven against the live `GameBootstrap` runtime (not a mock scene): it reads readiness/pool diagnostics, triggers recovered Q/E/R kits, captures the focus strip, and verifies reset invariants before each visual milestone.
- `GameBootstrap.ts`: owns the Cocos lifecycle, routes commands and renders the current state.
- When `authorityGateway` is configured, `GameBootstrap` stops before every local simulation transition, routes all UI commands to the server and only reconciles UnitView/BoardView/HUD from accepted snapshots.
- `tools/run-authority-server.js`: dependency-free local HTTP/WebSocket runner around `HeadlessMatchRoom`, with masked-frame validation, 256-KiB limits, 16-client cap, 20-Hz simulation and 10-Hz snapshots. Optional file persistence checkpoints every second and on graceful shutdown. It remains a development runner, not the production TLS/auth/database layer.

Viewer ownership is keyed by the normalized `playerId`. Recruitment creates or updates that viewer's unit, live-join commands spawn it safely at a free base cell, deployment and battle commands resolve back to the same unit, viewer-controlled units are excluded from bot planning, and Q/E cooldowns live on each `UnitState` rather than globally on the match. Viewers without a character cannot fall back to controlling the local hero; their first valid combat action creates a bounded marksman by default, while Support Soul remains available to characterless spectators.

The authoritative match flow is `Lobby → Recruitment → Deployment → Battle → Overtime → Result`. Recruitment and Deployment use the GDD's 50/20-second defaults but host controls may advance early; pause freezes timers and simulation without blocking UI control.

Respawned units receive two seconds of damage immunity, cancelled by attacking or casting. Summoned reinforcements are tagged separately so capture and base-damage systems can exclude them as required by the GDD.

## Dependency rule

`core`, `config/RosterConfig` and `simulation` must not import Cocos presentation classes. `GameBootstrap` may depend on all lower layers. `ActorCatalog` is the only config module allowed to use Cocos vector types because it describes presentation assets.

## Next extraction targets

1. Extract command/effect coordination from `GameBootstrap` into smaller application coordinators.
2. Replace the remaining programmatic UI shell with reusable Cocos prefabs while keeping presentation views stateless.
3. Add an optional bounded close-up combat window without covering numbered cells.
4. Implement the trusted server-side TikTok connector against `docs/LIVE_GATEWAY.md`; the Cocos gateway and shared bounded queue are complete.

## Automated checks

Run `node tools/run-simulation-tests.js` (or `npm run test:simulation`) to exercise command parsing, shield/damage boundaries, capture, ability validation, donate targeting and bot orders against the real TypeScript modules. The runner uses the TypeScript compiler bundled with Cocos Creator, so it does not add a second compiler dependency.
