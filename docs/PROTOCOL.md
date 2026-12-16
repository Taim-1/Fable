# FABLE Local Wi-Fi Protocol

## Status

Design document only. The shared TypeScript contracts and Pass & Play transport exist, but no LAN socket implementation is included yet.

## Interoperability promise

A room has one authoritative host, but the host may be an Android or an iOS device. Any supported Android device may join an iOS-hosted room, and any supported iPhone/iPad may join an Android-hosted room. The same applies in reverse for clients and hosts. There is no Android-only host mode, iOS-only client mode, or separate platform protocol.

There is no remote server, account, matchmaking, or internet dependency. The room uses the local network only.

## Topology and authority

The host owns the complete engine state. Clients send seat-scoped intents and receive viewer-specific projections only. A host device may also own one or more player seats, but host status does not grant automatic access to other players' secrets.

Host migration is out of scope for the first release because transferring authority could expose hidden information. If the host app exits, the saved host match may be restored by that same device and clients can reconnect within the configured window. Switching authority to another device is not supported in the first release.

## Message envelope

Every message uses a versioned JSON envelope:

```ts
interface MessageEnvelope<TType extends string, TPayload> {
  protocolVersion: number;
  type: TType;
  roomId: string;
  messageId: string;
  sequence: number;
  sentAt: number;
  payload: TPayload;
}
```

All messages use UTF-8 JSON with a strict runtime schema. Unknown fields are rejected unless explicitly allowed by the active protocol version. The first implementation must freeze the maximum encoded message size, per-message rate limits, and allowed numeric ranges before opening sockets.

## Handshake

1. Client sends `hello` with protocol version, app version, device identifier, display name, and optional reconnect token.
2. Host validates protocol compatibility, app compatibility, room state, capacity, and token where applicable.
3. Host sends `welcome` with assigned seat identifiers, a per-device reconnect token, and a viewer-safe snapshot.
4. Version mismatch returns a structured error; it never falls back to an unsafe message format.

The four-digit room code is a discoverability/confirmation aid, not a cryptographic secret. QR contains the address, port, room ID, and a cryptographically random session secret. Manual joining requires host confirmation and rate limiting.

## Runtime messages

- `intent`: client request to perform a game action.
- `view`: host-issued projection for the receiving device.
- `heartbeat`: connection liveness.
- `snapshot`: recovery snapshot scoped to the viewer.
- `error`: structured, non-sensitive failure.
- `reconnect`: resume using a valid reconnect token.
- `stroke-start`, `stroke-points`, and `stroke-commit`: bounded drawing updates for vector boards.

Sequence numbers support duplicate suppression and ordered recovery. The host validates seat ownership and game phase before applying every intent. Clients cannot submit scores, role assignments, timers, or authoritative state.

## Liveness and recovery

- Target heartbeat interval: approximately 2 seconds.
- Initial disconnect timeout target: 10 seconds, to be validated on real devices.
- Reconnect window target: 60 seconds.
- The host persists state after accepted actions.
- On host process restart, the host restores the saved match and accepts reconnecting clients.
- Host migration remains disabled for the first release.

## Discovery and fallback

- Bonjour/Android NSD service type: `_fable._tcp`.
- Discovery is convenience only, not authentication.
- QR and manual address/code entry remain available when service discovery fails.
- Host address discovery must be validated on real routers and personal hotspots on both operating systems. Do not assume one fixed gateway address works on every OEM or hotspot implementation.
- The host locks new joins after the game starts, except authenticated reconnects.

iOS requires the Local Network usage description and a Bonjour declaration for the service type. Android requirements depend on target SDK; Android 17/API 37 and above require the new local-network permission for direct LAN access unless a supported system-mediated picker flow applies.

## Drawing events

Drawing uses normalized logical coordinates in the range 0..1. Events are ordered as stroke start, point batches, and stroke end/commit. Rendering may smooth points locally, but the committed logical points remain authoritative. The protocol is the same when an Android or iOS device hosts.

## Security requirements

- Validate every inbound message against a strict runtime schema.
- Reject oversized, malformed, out-of-order, unauthorized, or over-rate messages.
- Never broadcast full engine state or hidden words/roles.
- Do not trust client clocks for game deadlines.
- Do not accept client-supplied scores or role assignments.
- Authenticate each device separately; never reuse one room secret as every player's reconnect token.
- Do not connect to external network addresses.
- Platform discovery is not authentication; QR/token validation remains mandatory.
