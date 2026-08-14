# GDD implementation status

This file tracks runtime evidence against the supplied Game Design Document. `Complete` means the current playable path implements the rule; `Partial` means a usable subset exists but named GDD behavior remains.

## Complete core systems

- 10×10 numbered tactical board, two horizontal factions, blue/red headquarters and diagonal control points 23/56/89.
- One-tap host flow now commits Lobby directly to Battle (the same lifecycle remains available to the authority room); the phone HUD exposes only `BẮT ĐẦU` before a match and hides the host control during combat.
- Viewers can join an already-running Battle/Overtime with a role command (or their first valid movement/skill command, which safely defaults to marksman); team balance and the bounded waitlist still apply, and the unit spawns in an unoccupied base cell with two seconds of protection.
- 50-second Recruitment, 20-second Deployment, balance difference ≤2 and collision-free role-based automatic deployment.
- Per-viewer ownership keyed by TikTok user ID, bounded/deduplicated/stale/rate-limited command ingress and offline LIVE simulation.
- Pathfinding, occupancy, automatic combat, role-weighted threat, two-second target locks, death/respawn scaling and queued movement while dead; visual cell reservations prevent tween/push/respawn actors from appearing on top of one another.
- Five roles with distinct data-driven Q/E/R kits, independent cooldowns and ultimate energy.
- Five role passives and a five-cell combat-origin chase leash with return-to-order behavior.
- Three capture points, eight-second post-capture locks, base shield reduction by owned points and Overtime shield removal.
- Tie-break order: base health, control time, base damage and kills.
- Heal/mana/shield/buff/summon donate commands, rolling heal/mana caps, spam decay and reinforcement cooldown/one-active limit.
- Battle Flag, Healing Station and area Cleanse donate commands with timed structure rendering, team cooldowns, enemy counterplay/destruction, HP feedback and recovered continuous-heal Spine.
- Three lane-selected reinforcement variants now materialize at the chosen tactical cell and use the recovered Ghostfire Qilin, AoShun and AoQin boss Spine sets instead of renamed hero silhouettes; War Wolf, Stone Guardian and Healing Spirit keep distinct AI behavior.
- Special `boss tren|giua|duoi` team dragon with a five-second team-coloured summoning seal, 235%-Tank health, 30-second lifetime, five-second Stomp/push, one-time Roar, half control duration, 120-second team cooldown and counterplay rewards. Red remains recovered AoGuang and blue remains recovered NianShou; simultaneous calls from both teams remain readable.
- Team Supply 0–100, donate gains, five-second per-account voting and team heal/shield/speed activations.
- Support Soul commands (`+`, `xanh+`, `do+`), one point per account per ten seconds, bounded tracking and 100-point team shield/speed activation.
- Host-triggered neutral Boss, Healing Rain, five-second warned row/column hazards and paired neutral-cell portals; Boss uses a recovered APK Long Vương Spine and grants the defeating team shield/capture speed.
- Contribution levels 1–5, four-percent stat growth, one dead-only role change and two-second respawn protection.
- Recovered APK Spine actors, effects and audio; 17 demand-loaded skill overlays now cover role and actor kits, including Sun Ce's blue sword wave and Zhang Liang's red fireball for actor-specific variants. Delayed recovered timelines (Pang Tong's two-layer ultimate, Ice Spike, Tank Ground and Mage Lightning) seek in realtime only, while the remaining overlays stay on the shared cache for phone performance.
- Ability resolution now carries each actor kit's authored Q/E/R Spine timeline directly into presentation; the renderer no longer re-derives a second ability-animation mapping, preventing skill effects from drifting away from the recovered actor data.
- Recovered skill impacts now use a dedicated front VFX layer for target/travel cues, with authored Spine anchor calibration for Mage Wave, Mage Lightning and Marksman Burst. Marksman Burst and Mage Lightning run realtime because their recovered attachment timelines are not safe in the shared cache.
- Every R cast now adds a short three-ring team-colour impact frame from the existing bounded procedural pool beneath its actor-specific recovered Spine overlay, making delayed ultimates readable on the phone without adding a particle system.
- Received Q/E damage now gets one role/skill-mapped pooled target shockwave, rune or bloom at the authoritative impact frame before the recovered Spine hit finishes; R keeps its dedicated three-ring frame to avoid duplicate clutter.
- Basic ranged attacks use pooled recovered Spine projectiles for marksman, mage and support; the small pool stays on realtime Spine playback so attachment-only shots keep their vertices, and pooled skeleton data is cleared before a role swap to prevent stale cache/texture reuse during burst combat. The catalog now seeks SupportWave past its authored empty wind-up and gives all three shots a phone-readable minimum travel window/scale.
- Basic projectile shots now carry a very small role-coloured release streak behind the recovered Spine silhouette; the streak is preallocated with each projectile slot, bounded by the same phone VFX pool and never created for melee attacks.
- Recovered attached effects (hit, death, heal, shield and status) use the bounded realtime effect pool so their attachment-only frames remain visible instead of falling back to zero-vertex shared-cache entries.
- Recovered Spine assets share one texture-bind/reset/prewarm path across actors, effects, skill overlays, projectiles and neutral actors; cache and heap audits remain stable across repeated match resets.
- Skill overlay bursts coalesce only when key, animation variant, anchor and impact area match; different recovered variants remain visible while duplicate pending cues are bounded before the phone VFX pool is reached.
- Runtime VFX diagnostics expose bounded active/peak/pending/drop/eviction counters for Preview stress checks without retaining engine objects; reset clears all counters and pooled visuals.
- Browser Preview stress now drives the real `GameBootstrap`: all 43 combat assets warm to ready, a 12-cast burst keeps every pool within its adaptive caps, the R focus strip remains visible, console/page errors stay at zero, and the combat snapshot retains 12 living heroes on unique cells.
- Combat asset warm-up is staggered across the first 1.12 seconds (actors, effects, overlays, projectiles, then audio); the deployment gate still waits for 100% readiness, while the portrait startup hitch is removed from the first frame.
- Recovered actor silhouettes now have a tiny deterministic idle-breath offset, phase-shifted per unit and automatically suspended during attack, cast and hit reactions so the phone board feels alive without adding nodes or VFX allocations.
- Adaptive VFX tier application is centralized in a presentation coordinator, so pool capacities and phone refresh cadence stay data-driven without expanding `GameBootstrap` ownership.
- Delayed combat feedback (impact, status, audio and visual-cell release callbacks) now uses a bounded priority scheduler with match-reset cancellation; sustained burst traffic cannot grow Cocos' global callback queue or leak stale work across rounds.
- Projectile, recovered skill-overlay and procedural combat pools stop all target tweens on recycle/eviction, preventing stale motion or opacity writes during burst reuse.
- Visual cell reservations are now a bounded, frame-driven presentation tracker; death/push/move tween occupancy expires without extra global timers, so later actors never render on top of a reserved cell.
- Neutral Boss, Healing Rain, hazards and portals use a shared low-cost pulse layer on the numbered board so event feedback remains visible on the portrait viewport without per-event particle allocation.
- Neutral Boss defeat keeps the recovered `Die` animation readable for 0.86 seconds with a bounded scale/fade cinematic, then resets its pooled node cleanly before the next event.
- High-value casts and the local player's Q/E/R now surface a single bounded combat-focus strip below the board, showing the recovered skill name and caster → target without covering numbered cells.
- The combat-focus strip now has a preallocated Q/E/R ability badge and a shortened impact-progress lane, preserving the phone-safe panel while making the cast identity readable at a glance.
- Close-up focus now adds two tiny caster/target HP bars inside that same bounded strip, using the authoritative ratios and team colours without duplicating recovered actors or covering cells.
- Result card now adds compact blue/red base-HP bars above the team summaries, so the phone result screen communicates the decisive state before the text stats are read.
- Phone phase rail keeps only the lifecycle segments and bounded pulsing active glow (red pause or purple overtime tone); its former host/status pill has been removed from the rendered HUD.
- Before combat, the two top team bars switch from irrelevant base HP to live blue/red roster capacity, so lobby and recruitment communicate how full each side is before the host advances.
- Winner result cards now add a compact winner ribbon, animate the winning team panel in first, and dim the losing panel slightly while preserving the authoritative HP/stat bars.
- Preview governor stress crosses high → balanced → low under sustained slow frames, caps every pool at the low-tier budget, and returns to high after stable frames without dropping a primary visual.
- Runtime Preview diagnostics now expose a bounded rolling frame window (average/worst FPS, slow-frame ratio and Chromium heap when available) next to the existing VFX pool counters through an explicit local `?debug=1` hook; match reset clears the window so each stress run is isolated.
- Live Browser Preview profile is recorded in `docs/PERFORMANCE_PROFILE.md`: the vertical slice holds roughly 55–57 FPS with no primary VFX drops; only secondary combat-text pressure remains a bounded CONCERNS item.
- Ranged Q/E/R telegraphs now add one translucent origin-to-target lane for marksman, mage and support casts; melee telegraphs stay cell-only, so the three-cell backline reach reads without extra particles.
- Combat readiness probes are cold-start safe for MCP/Preview inspection and return bounded zero-progress parts until the presentation loaders exist, avoiding pre-start diagnostic exceptions.
- Primary target lock now raises the locked enemy's nameplate to a bounded priority tier so its name and Q/E/R row remain readable under dense combat feedback; the tier is released with the lock.
- The same target lock adds a preallocated four-corner gold accent around the target nameplate, keeping the selected enemy identifiable even when the board reticle is covered by a recovered impact overlay.
- Per-unit shortened TikTok name, team ring, role badge, HP/ultimate-energy bars, death count and three prioritized status badges; commands add name outlines, movement arrows, Q/E/R glyphs or a rejected X. Dense phone clusters use deterministic 2D nameplate placements that stack vertically first, fan secondary cards sideways when needed, and preserve the local/target hero priority; low-priority clustered plates compress their secondary chrome and use a shorter name while keeping all three Q/E/R slots readable. Q/E/R readiness has its own high-contrast square row above the name, tuned to 24px design slots with bold nameplates for the portrait viewport, and the primary target lock uses an overlaid bracket reticle so skill telegraphs and control-point rings stay distinguishable on the phone layout. Damage, heal and status callouts use bounded deterministic lanes; status labels fan to four edge lanes so simultaneous state feedback does not collapse over the target cell.
- The former phase-rail host/status strip is removed from the HUD tree; a pooled eight-slot respawn row reuses the band as clearly separated blue/red halves (four slots per side) with larger team-coloured initials, role glyphs and remaining seconds for dead non-summon players.
- Recovered hero silhouettes use a 1.72 presentation multiplier on the portrait board; summoned monsters add a data-driven 1.30–1.56 multiplier that survives on-demand Spine loading, plus a wider presentation-only edge inset so large bosses stay inside the board near cells 23/89. Logical cells, nameplate anchors, hit regions and occupancy reservations remain unchanged. Dense secondary clusters apply bounded 0.92/0.78 presentation factors, compress secondary HUD chrome and fan only the recovered Spine child by a capped 24px presentation offset, without changing authoritative cells.
- Skill readiness squares now also show a restrained per-skill mana fill while a skill is charging; the existing full-color glow remains reserved for skills that can actually fire.
- Underdog balance grants the smaller team +3% max HP and energy recovery per missing hero up to 12% without damage; one-time Last Stand adds 15-second respawn-area speed and light base protection below 25% HP.
- Host moderation supports kick/ban/unban, bounded ban storage, queued-command cleanup, per-gift enable/disable, a clamped 50–150% donate effectiveness control and lobby-only map selection.
- Three data-driven maps (classic, river and fortress) use distinct bounded terrain blockers that affect pathfinding and receive visible board feedback.
- Recruitment redirects players when one faction is full, keeps a bounded deduplicated 64-player waitlist, and promotes a preferred-faction replacement after a disconnected viewer's 15-second AI-takeover grace period.
- Provider-neutral WebSocket gateway contract without client-side TikTok credentials.
- Versioned authority snapshot/command protocol with bounded validation, monotonic sequence rejection, reconnect outbox and a Cocos read-only rendering mode that disables local simulation when configured.
- Headless authority room outside Cocos owns bounded ingress, host authorization, lifecycle, recruitment/deployment, pathfinding, combat, respawn, capture/base damage, donate structures/reinforcements and snapshot publication; a dependency-free local WebSocket runner proves Cocos-to-room operation.
- Local authority persistence uses versioned atomic checkpoints, restart recovery and bounded rotating JSONL command audits; recovered rooms preserve match identity, map, phase, units and monotonic snapshot sequencing.
- Grid pathfinding terminates safely for sealed/occupied goals and returns the nearest reachable cell instead of recursively retrying.

## Partial systems

- Host controls: lifecycle, moderation, donate tuning, neutral-event controls and multiple-map selection exist.
- Server authority: the headless room core, local transport and durable single-room file persistence exist; production database storage, multi-room orchestration and provider authentication remain.
- Three additional recovered boss variants (AoShun, Ghostfire Qilin and AoQin) now have complete Spine JSON/atlas/PNG assets, on-demand ActorCatalog entries and validated `host boss qilin|ao-shun|ao-qin` selection. Browser authority smoke on 2026-08-08 observed all three actor keys at cell 56 during Battle; the current red/blue dragon mapping stays unchanged.

## Not yet implemented

- Cosmetics, titles, seasons, guilds, streamer-versus-streamer and tournament systems.
- Production database backend, analytics and TikTok provider connector.

## Verification gates

- Run `node tools/run-simulation-tests.js` for deterministic domain/application coverage.
- Run `npm run typecheck` for project-scoped Cocos TypeScript diagnostics; generated native/build trees are excluded.
- Run `npm run audit:skills` after any Q/E/R, recovered overlay or ranged projectile change; it checks all 36 actor skills, 17 overlay families and three projectile families against the recovered manifests.
- Use Cocos MCP `run_script_diagnostics`, `validate_scene` and browser Preview after each milestone.
- Build Web Desktop with `tools/build-web.ps1` and smoke-test the emitted canvas with runtime console capture.
