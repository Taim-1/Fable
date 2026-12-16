# FABLE Local Wi-Fi Protocol

## Status

Design document only. No LAN socket implementation is included in the current phase.

## Topology

One Android device is the authoritative host. Client devices connect directly over the same local network or a player-hosted hotspot. There is no remote server, account, matchmaking, or internet dependency.

The host owns the complete engine state. Clients send seat-scoped intents and receive viewer-specific projections only.

## Message envelope

Every message uses a versioned JSON envelope:

```ts
interface MessageEnvelope<TType extends string, TPayload> {
  protocolVersion: number;
  type: TType;
  sequence: number;
  sentAt: number;
  payload: TPayload;
}
```

The concrete schema, maximum encoded message size, and per-message rate limits must be frozen before implementation.

## Handshake

1. Client sends `hello` with protocol version, app version, device identifier, display name, and optional reconnect token.
2. Host validates compatibility and capacity.
3. Host sends `welcome` with assigned seat identifiers, reconnect token, and a viewer-safe snapshot.
4. Version mismatch returns a structured error; it never falls back to an unsafe message format.

## Runtime messages

- `intent`: client request to perform a game action.
- `view`: host-issued projection for the receiving viewer.
- `heartbeat`: connection liveness.
- `snapshot`: recovery snapshot scoped to the viewer.
- `error`: structured, non-sensitive failure.
- `reconnect`: resume using a valid reconnect token.

Sequence numbers support duplicate suppression and ordered recovery. The host validates seat ownership and game phase before applying every intent.

## Liveness and recovery

- Target heartbeat interval: approximately 2 seconds.
- Initial disconnect timeout target: 10 seconds, to be validated on real devices.
- Reconnect window target: 60 seconds.
- The host persists state after accepted actions.
- On host process restart, the host restores the saved match and accepts reconnecting clients.
- Host migration is out of scope for the first release because transferring authority could expose hidden information.

## Discovery and fallback

- Android NSD service type: `_fable._tcp`.
- Discovery is convenience only, not authentication.
- QR and manual address/code entry remain available when NSD fails.
- Hotspot addressing must be validated on supported Android devices; do not assume one gateway address works on every OEM.
- The host locks new joins after the game starts, except authenticated reconnects.

## Drawing events

Drawing uses normalized logical coordinates in the range 0..1. Events are ordered as stroke start, point batches, and stroke end/commit. Rendering may smooth points locally, but the committed logical points remain authoritative.

## Security requirements

- Validate every inbound message against a strict runtime schema.
- Reject oversized, malformed, out-of-order, unauthorized, or over-rate messages.
- Never broadcast full engine state or hidden words/roles.
- Do not trust client clocks for game deadlines.
- Do not accept client-supplied scores or role assignments.
- Do not connect to external network addresses.
