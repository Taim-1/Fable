export interface Seat {
  readonly id: string;
  readonly playerId: string;
  readonly deviceId: string;
}

/**
 * Identifies the current local viewer. A device may own multiple seats;
 * activeSeatId selects which seat's private information is currently shown.
 */
export interface GameViewer {
  readonly deviceId: string;
  readonly seatIds: readonly string[];
  readonly activeSeatId?: string;
}

export type SeatValidation =
  | { readonly ok: true; readonly value: readonly Seat[] }
  | { readonly ok: false; readonly error: string };

export function validateSeatAssignments(seats: readonly Seat[]): SeatValidation {
  if (!Array.isArray(seats) || seats.length === 0) {
    return { ok: false, error: "At least one seat is required." };
  }

  const seatIds = new Set<string>();
  const playerIds = new Set<string>();
  for (const seat of seats) {
    if (
      !seat ||
      typeof seat.id !== "string" ||
      !seat.id.trim() ||
      typeof seat.playerId !== "string" ||
      !seat.playerId.trim() ||
      typeof seat.deviceId !== "string" ||
      !seat.deviceId.trim()
    ) {
      return { ok: false, error: "Every seat requires an id, player id, and device id." };
    }
    if (seatIds.has(seat.id) || playerIds.has(seat.playerId)) {
      return { ok: false, error: "Seat ids and player ids must be unique." };
    }
    seatIds.add(seat.id);
    playerIds.add(seat.playerId);
  }

  return {
    ok: true,
    value: seats.map(seat => Object.freeze({ ...seat })),
  };
}

export function createViewerForDevice(
  seats: readonly Seat[],
  deviceId: string,
  activeSeatId?: string,
): GameViewer {
  const seatIds = seats
    .filter(seat => seat.deviceId === deviceId)
    .map(seat => seat.id);

  return {
    deviceId,
    seatIds,
    ...(activeSeatId === undefined ? {} : { activeSeatId }),
  };
}

/**
 * Verifies that a viewer describes exactly the seats assigned to one device.
 * The check deliberately does not grant extra privileges to a host device.
 */
export function isViewerAuthorized(
  viewer: GameViewer,
  seats: readonly Seat[],
  expectedDeviceId: string,
): boolean {
  if (
    !viewer ||
    viewer.deviceId !== expectedDeviceId ||
    !Array.isArray(viewer.seatIds) ||
    !viewer.seatIds.every(id => typeof id === "string")
  ) {
    return false;
  }

  const expected = seats
    .filter(seat => seat.deviceId === expectedDeviceId)
    .map(seat => seat.id)
    .sort();
  const actual = [...viewer.seatIds].sort();

  if (
    actual.length !== expected.length ||
    new Set(actual).size !== actual.length ||
    actual.some((id, index) => id !== expected[index])
  ) {
    return false;
  }

  return viewer.activeSeatId === undefined || actual.includes(viewer.activeSeatId);
}
