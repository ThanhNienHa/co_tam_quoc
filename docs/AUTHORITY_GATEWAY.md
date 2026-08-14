# Match authority gateway contract

The Cocos build supports two explicit modes:

- Offline mode (default): the current client-side deterministic simulation remains available for development and livestream rehearsals.
- Server-authority mode: append `authorityGateway=<ws-or-wss-url>` to the game URL. Cocos stops all local match simulation, sends commands to the server and renders accepted snapshots only.

Example:

```text
https://game.example/song-phe/?authorityGateway=wss%3A%2F%2Fapi.example%2Frooms%2Fstreamer-42
```

Provider credentials, signing secrets and moderation keys must stay on the trusted backend. The browser URL contains only the public room WebSocket endpoint.

## Client command

```json
{
  "type": "command",
  "schemaVersion": 1,
  "commandId": "client-1042",
  "playerId": "viewer-7",
  "raw": "Q32",
  "sentAtMs": 1784889247407
}
```

IDs are required and bounded to 128 characters. `raw` is required and bounded to 96 characters. The Cocos client keeps at most 64 commands during reconnect and deduplicates queued commands by `commandId`.

The backend must authenticate the connection, derive trusted player/host identity instead of trusting `playerId`, apply admission/rate-limit rules, then enqueue the normalized command in authoritative sequence order.

## Server snapshot

Every accepted frame has:

```json
{
  "type": "snapshot",
  "schemaVersion": 1,
  "matchId": "room-42-match-8",
  "sequence": 1204,
  "serverTimeMs": 1784889247450,
  "match": {},
  "recruitment": {},
  "units": [],
  "structures": []
}
```

`match` contains phase/timers/map, bases, capture points, Supply, Soul, neutral events, giant-beast warnings/cooldowns and comeback state. `recruitment` contains active players and the bounded waitlist. Unit records use the shared `UnitState` contract. Structure records contain type/team/cell/time/HP.

The client rejects:

- unknown schema versions;
- malformed or out-of-range state;
- duplicate unit/structure IDs;
- more than 64 units or eight structures;
- frames larger than 256 KiB;
- a snapshot whose sequence is not newer than the latest accepted sequence.

Snapshots should normally be published at 10–15 Hz. Movement is visually interpolated by Cocos; gameplay time, damage, pathfinding, cooldowns, energy, targeting and win conditions never advance locally in authority mode.

## Reconnect and recovery

The client reconnects with capped exponential backoff (1–15 seconds). Commands remain in the bounded outbox until the socket reopens. After reconnect, the server should send a fresh full snapshot before deltas or event cosmetics. A new `matchId` should begin with a fresh monotonic sequence.

The current protocol deliberately uses full snapshots. A future delta version must use a new `schemaVersion` or an explicit base sequence and must preserve the same validation and ordering guarantees.

## Local end-to-end runner

Start the headless room from the project root:

```text
npm run authority:local
```

It listens on `127.0.0.1:8790` by default, exposes `/health`, and upgrades `/room` to WebSocket. Then open the Cocos preview/build with:

```text
?authorityGateway=ws%3A%2F%2F127.0.0.1%3A8790%2Froom
```

`SONG_PHE_AUTHORITY_HOST` and `SONG_PHE_AUTHORITY_PORT` override the local bind address. The runner deliberately has no TikTok credentials, database or production authentication; keep it behind localhost during development.

### Local restart persistence

Set `SONG_PHE_AUTHORITY_DATA_DIR` to enable versioned file checkpoints and a rotating JSONL audit, and set `SONG_PHE_AUTHORITY_ROOM_ID` to a stable 1-64 character room key. The runner checkpoints once per second and on graceful shutdown. On restart it restores the latest valid snapshot and continues its match/entity/snapshot sequences. `/health` reports `persistence` and `recovered`.

This file store is a development/single-worker adapter. Checkpoints are capped at 512 KiB, audit records at 4 KiB and audit files rotate at 8 MiB. A corrupt checkpoint is renamed with a `.corrupt-*` suffix instead of being loaded. Production deployment still requires authenticated identity, exclusive room ownership and a transactional database or equivalent durable store.

## Trusted backend responsibilities

The production room worker must own all rules listed by GDD section 52: identity/team, parsing, cooldown/spam admission, queue order, movement/pathfinding, health/damage, energy, targets, respawn, capture, donate, reinforcements and victory. It must also persist match/audit data, perform host authorization, receive TikTok provider events server-side and emit the snapshots above.
