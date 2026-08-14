# TikTok LIVE gateway contract

The game never connects to TikTok with provider credentials. A trusted backend receives provider events, validates them and exposes the small WebSocket contract below. This keeps secrets, signatures and provider-specific SDK changes outside the Cocos client.

## Connect

Append a URL-encoded WebSocket endpoint to the game URL:

```text
?tiktokGateway=wss%3A%2F%2Flive.example.com%2Fsong-phe
```

Without this parameter the gateway stays disabled and the offline `LIVE GIẢ LẬP` source remains available.

## Server messages

Send either one event or an envelope containing up to 32 events:

```json
{
  "events": [
    {
      "type": "comment",
      "id": "provider-event-101",
      "user": { "id": "viewer-7", "name": "Anh Live" },
      "text": "xanh tank",
      "timestampMs": 1784880000000
    },
    {
      "type": "gift",
      "id": "provider-event-102",
      "user": { "id": "viewer-8", "name": "Linh" },
      "gift": { "id": "rose", "name": "Rose", "repeatCount": 1 },
      "timestampMs": 1784880000100
    }
  ]
}
```

Flattened fields such as `eventId`, `playerId`, `displayName`, `giftId` and `giftName` are also accepted. Event and player IDs are required. Comment length is capped at 96 characters, display names at 48, messages at 64 KB and batches at 32 events.

## Gift mapping

Gift aliases and commands live in `assets/scripts/config/LiveGiftCatalog.ts`. The current defaults are:

- Rose → `heal`
- Heart → `mana`
- Shield → `shield`
- Fire → `buff`
- Lion → `summon giua`

One aggregated provider gift event creates at most one game command. Repeat counts are retained for future economy/analytics work but do not multiply combat power.

## Reliability

The client reconnects with capped exponential backoff. Provider event IDs become queue IDs, so retries are deduplicated. Invalid/unknown payloads and unmapped gifts are ignored. The shared queue remains bounded and processes at most two commands per frame.
