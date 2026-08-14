# Song Phe – Chiến Trường Bình Luận

Project target: **Cocos Creator 3.8.8** (asset runtime recovered from a Cocos Creator 3.8.7 Android build).

The design resolution is **720×1558**, matching the current portrait livestream layout and the exported phone build.

Architecture and module boundaries are documented in `docs/ARCHITECTURE.md`.
Current requirement coverage and remaining GDD gaps are tracked in `docs/GDD_STATUS.md`.
The provider-neutral TikTok WebSocket contract is documented in `docs/LIVE_GATEWAY.md`.
The read-only Cocos/server-authority contract is documented in `docs/AUTHORITY_GATEWAY.md`.

## What is included

- `assets/Scene/Main.scene`: a runnable 2D scene with the Song Phe MVP bootstrap component.
- `assets/scripts/`: board coordinates, comment parsing, pathfinding, battle loop and UI bootstrap.
- `assets/resources/spine/`: twelve verified Spine 3.8.99 heroes, the active Long Vương/Niên Thú bosses, and three additional on-demand boss variants recovered from the APK.
- `assets/resources/audio/`: recovered battle music plus move, ability-impact and donate-reward sound effects.
- `assets/resources/effects/`: eleven recovered Spine 3.8.99 effects for spawn, death, basic attack, heal, shield, status and continuous-heal feedback.
- `recovered-runtime/`: the original recovered runtime bundle tree, retained for on-demand loading.
- `docs/recovered-actor-catalog.json`: a generated, read-only index of 107 hero and 11 boss Spine families from the recovered APK, including source path/UUID, dimensions and animation names. It is the selection list for future demand-loaded monsters; the full 688 MiB bundle is not packaged into the game.
- `tools/`: catalog and post-build helpers for the full recovered asset pool.
- `tools/recover-actor-spines.js`: repeatable extractor for the named hero and boss Spine sets from the APK bundle.
- `tools/build-recovered-actor-catalog.js`: rebuilds the actor index after refreshing `recovered-runtime/Actor`.
- `tools/recover-game-audio.js`: repeatable extractor for the selected original APK audio clips.
- `tools/recover-effect-spines.js`: repeatable extractor for the selected original APK battle-effect Spine sets.

## MVP controls

- Recruitment commands: `xanh tank`, `do dau si`, `xa thu`, `phap su`, `ho tro`. Teamless commands auto-balance.
- During Deployment, enter a cell inside the selected team's two starting columns.
- A number (`56`, `23`, `89`) moves the local character to that board cell.
- `Q`, `E`, `R` activate the three ability slots; target an area with `Q32`, `E11`, or `R53`.
- `ve` retreats to the blue base; `giu` holds position.
- Donate commands: `heal 56`, `mana 23`, `shield 89`, `buff`, `summon tren|giua|duoi`.
- `LIVE GIẢ LẬP` starts a deterministic stream of named viewer comments through the same bounded command queue intended for the TikTok adapter.
- A real gateway can be enabled with the URL query parameter `tiktokGateway`; comments and mapped gifts use the same validated, bounded and deduplicated command path as the simulator.
- Each recruited TikTok viewer receives a persistent unit keyed by their user ID; their deployment, movement and skill commands control that unit only, with independent Q/E cooldowns.
- Add `authorityGateway=<encoded ws/wss URL>` to switch Cocos into server-authority mode. The client then sends commands, accepts only newer validated snapshots and does not advance gameplay locally.
- Run `npm run authority:local` for the localhost headless room at `ws://127.0.0.1:8790/room`; this exercises the real Cocos authority path without provider credentials.
- Set `SONG_PHE_AUTHORITY_DATA_DIR` and a stable `SONG_PHE_AUTHORITY_ROOM_ID` to checkpoint that local room, retain a bounded rotating audit and recover the active match after a restart; `/health` exposes whether recovery occurred.
- Commands older than four seconds and movement spam above one command per second are rejected; pending destinations coalesce and accepted target cells flash visibly on the board.
- Every visible hero now shows a colored role badge, HP and ultimate-energy bars, death count and up to three active status badges; commands briefly outline the viewer name and render movement arrows, Q/E/R glyphs or a rejected X.
- Respawns grant two seconds of attack-cancelled protection; dead viewers may use `doi tank`, `doi xa thu`, or another role once per match. Summoned reinforcements cannot capture points or damage bases.
- Combat contribution drives levels 1–5 at 100 points per level, with four-percent health and attack growth; the local HUD shows both level and contribution.
- Viewers who skip Deployment are placed automatically in collision-free three-lane formations: tanks/fighters forward, support and ranged roles behind; manual choices are preserved.
- Donate healing and mana obey rolling per-unit 10/60-second caps; repeated effects decay to a 55% floor and recover after 20 seconds. Reinforcements have a 60-second team cooldown and one-active-unit limit.
- Matches now start in a host-controlled Lobby. The in-game host button advances Recruitment (50s), Deployment (20s), Battle and pause/resume; local commands also support `host hiep phu` and `host ket thuc`.
- Host moderation commands include `host kick <id>`, `host ban <id>`, `host unban <id>`, `host qua tat|bat <type>` and `host donate 80` (clamped to 50–150%).
- All five roles now have distinct data-driven Q/E/R kits: Tank control/mitigation, Fighter charge/frenzy/sweep, Marksman piercing/retreat/rain, Mage area damage/slow/meteor and Support heal/cleanse/sanctuary.
- `co 56`, `tram 89` and `cleanse 56` add timed Battle Flags, recovered-Spine Healing Stations and area cleanse; structures have visible HP, bounded team cooldowns, one-per-team/type and can be destroyed by enemies in attack range.
- `host map co dien`, `host map song` or `host map phao dai` selects one of three maps while in the lobby; marked terrain cells are impassable and pathfinding routes around them.
- Full teams place viewers into a bounded waitlist. `host offline <id>` and `host online <id>` exercise the provider-neutral reconnect flow: AI takes over for 15 seconds before a same-team waitlisted replacement is promoted.
- `summon tren|giua|duoi` selects War Wolf, Stone Guardian or Healing Spirit, materializes the recovered Ghostfire Qilin/AoShun/AoQin monster at the chosen tactical cell, and applies its distinct AI priority for a 15–18 second lifetime.
- `boss tren|giua|duoi` warns for five seconds with a team-coloured summoning seal, then materializes recovered AoGuang for red or NianShou for blue for at most 30 seconds with Stomp, Roar and the opponent comeback reward.
- Donate fills each team's Supply meter; at 100, viewers have five seconds to use `vote heal`, `vote shield`, or `vote speed` before the winning team effect activates.
- Characterless viewers support with `+`, `xanh+` or `do+`; one point per account per ten seconds builds the team Support Soul activation.
- During combat the host can use `host boss`, `host boss qilin`, `host boss ao-shun`, `host boss ao-qin`, `host mua`, `host nguy hang 5`/`host nguy cot 4`, or `host cong 23 89` to start one fair neutral event at a time; bare `host boss` keeps the default AoGuang visual.
- The demo includes automatic attacks, pathfinding, target selection, all three control points (23, 56, 89), GDD base shielding, base damage, respawn and a basic heal-gift action.
- Combat, abilities and donate actions render recovered attack, death, spawn, heal and shield effects through a bounded presentation pool.
- If neither base falls in eight minutes, a 90-second Overtime removes both base shields and increases respawn time by 50%.
- A team down players receives 3% max HP and energy recovery per missing slot (max 12%, no damage); below 25% base HP it triggers one 15-second Last Stand with respawn-area speed and light base protection.

## Open and build

1. Open the project folder in Cocos Creator 3.8.8.
2. Open `assets/Scene/Main.scene`.
3. Let the editor finish importing the recovered Spine files.
4. Preview the scene in portrait mode.

The original `.jsc` gameplay code is intentionally not used. It is compiled runtime code; the new gameplay layer is TypeScript and follows the GDD's server-authoritative model so TikTok comments and gifts can later be connected through a gateway. The active 12-unit match uses 12 recovered hero skeletons instead of reusing one character.

For a repeatable web fallback, run `npm run web:preview` after a web build. The Windows profile is `tools/windows-build-config.json`; `npm run windows:build` validates that Cocos actually produced a fresh x64 binary instead of accepting a fallback web build. Native Windows compilation requires a compatible MSVC/CMake toolchain visible to Cocos Creator 3.8.8.

## Asset strategy

The full APK tree is kept outside the active scene so the game does not load every icon, UI atlas and audio file into memory at startup. Use `RuntimeBundleRegistry.loadRecoveredBundle()` for demand-loaded bundles, then release them with `assetManager.releaseBundle()` when an event or match ends.
