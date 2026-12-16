import { describe, expect, it } from "vitest";
import { createViewerForDevice } from "@/core/seat";
import { drawEngine, type DrawState } from "./engine";

const makeSeats = (count: number) => Array.from({ length: count }, (_, index) => ({
  id: "seat-" + (index + 1),
  playerId: "player-" + (index + 1),
  deviceId: "device-" + (index + 1),
}));

function createState(count = 3, rng: () => number = () => 0): DrawState {
  const result = drawEngine.init({ seats: makeSeats(count) }, rng);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function act(
  state: DrawState,
  action: Parameters<typeof drawEngine.reduce>[1],
  now = 100,
) {
  const artist = state.seats[state.artistSeatIndex]!;
  return drawEngine.reduce(state, action, { seat: artist, now });
}

describe("Draw & Guess engine", () => {
  it("chooses a valid artist and avoids choosing the previous artist again", () => {
    expect(createState(4, () => 0).artistSeatIndex).toBe(0);
    const next = drawEngine.init({
      seats: makeSeats(4),
      previousArtistSeatIndex: 0,
    }, () => 0);
    expect(next).toMatchObject({ ok: true, value: { artistSeatIndex: 1 } });
    const finalEligible = drawEngine.init({
      seats: makeSeats(4),
      previousArtistSeatIndex: 0,
    }, () => 0.999999);
    expect(finalEligible).toMatchObject({ ok: true, value: { artistSeatIndex: 3 } });
  });

  it("supports the catalog roster range and rejects invalid player counts", () => {
    expect(drawEngine.init({ seats: makeSeats(3) }, () => 0).ok).toBe(true);
    expect(drawEngine.init({ seats: makeSeats(18) }, () => 0).ok).toBe(true);
    expect(drawEngine.init({ seats: makeSeats(2) }, () => 0)).toMatchObject({
      ok: false, error: { code: "invalid-config" },
    });
    expect(drawEngine.init({ seats: makeSeats(19) }, () => 0)).toMatchObject({
      ok: false, error: { code: "invalid-config" },
    });
  });

  it("clamps finite random samples and safely handles non-finite samples", () => {
    expect(createState(3, () => -1).artistSeatIndex).toBe(0);
    expect(createState(3, () => 2).artistSeatIndex).toBe(2);
    expect(createState(3, () => Number.NaN).artistSeatIndex).toBe(0);
  });

  it("requires the selected artist to start, finish, and resolve the drawing", () => {
    const state = createState();
    const wrongSeat = state.seats[(state.artistSeatIndex + 1) % state.seats.length]!;
    expect(drawEngine.reduce(state, { type: "start-drawing" }, { seat: wrongSeat, now: 100 })).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    const started = act(state, { type: "start-drawing" });
    expect(started).toMatchObject({ ok: true, value: { phase: "drawing" } });
    if (!started.ok) return;
    expect(drawEngine.reduce(
      started.value,
      { type: "finish-drawing" },
      { seat: wrongSeat, now: 150 },
    )).toMatchObject({
      ok: false, error: { code: "not-authorized" },
    });
    const finished = act(started.value, { type: "finish-drawing" }, 200);
    expect(finished).toMatchObject({ ok: true, value: { phase: "review" } });
    if (!finished.ok) return;
    expect(act(finished.value, { type: "resolve-drawing", guessed: true }, 300)).toMatchObject({
      ok: true,
      value: {
        phase: "ended",
        score: 1,
        lastResult: { guessed: true, points: 1 },
      },
    });
  });

  it("awards exactly one point for a guessed drawing and zero otherwise", () => {
    const resolveOutcome = (guessed: boolean) => {
      const started = act(createState(), { type: "start-drawing" });
      expect(started.ok).toBe(true);
      if (!started.ok) return started;
      const finished = act(started.value, { type: "finish-drawing" });
      expect(finished.ok).toBe(true);
      if (!finished.ok) return finished;
      return act(finished.value, { type: "resolve-drawing", guessed });
    };

    expect(resolveOutcome(true)).toMatchObject({
      ok: true, value: { score: 1, lastResult: { guessed: true, points: 1 } },
    });
    expect(resolveOutcome(false)).toMatchObject({
      ok: true, value: { score: 0, lastResult: { guessed: false, points: 0 } },
    });
  });

  it("rejects duplicate phase transitions and invalid outcomes", () => {
    const state = createState();
    expect(act(state, { type: "finish-drawing" })).toMatchObject({
      ok: false, error: { code: "conflict" },
    });
    const started = act(state, { type: "start-drawing" });
    if (!started.ok) return;
    expect(act(started.value, { type: "start-drawing" })).toMatchObject({
      ok: false, error: { code: "conflict" },
    });
    const finished = act(started.value, { type: "finish-drawing" });
    if (!finished.ok) return;
    const result = act(finished.value, { type: "resolve-drawing", guessed: false });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(act(result.value, { type: "resolve-drawing", guessed: true })).toMatchObject({
      ok: false, error: { code: "conflict" },
    });
    expect(act(state, { type: "start-drawing" }, -1)).toMatchObject({
      ok: false, error: { code: "invalid-action" },
    });
  });

  it("returns only artist and round metadata without storing the prompt or canvas image", () => {
    const state = createState();
    const viewer = createViewerForDevice(state.seats, state.seats[state.artistSeatIndex]!.deviceId, state.seats[state.artistSeatIndex]!.id);
    const view = drawEngine.view(state, viewer);
    expect(view).toMatchObject({
      phase: "ready",
      artistSeatIndex: 0,
      isArtist: true,
      score: 0,
      canStart: true,
    });
    expect(JSON.stringify(view)).not.toContain("prompt");
    expect(JSON.stringify(state)).not.toContain("data:image");
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  it("does not grant artist controls to a different device with a forged seat id", () => {
    const state = createState();
    const artistSeat = state.seats[state.artistSeatIndex]!;
    const forgedViewer = {
      deviceId: "another-device",
      seatIds: [artistSeat.id],
      activeSeatId: artistSeat.id,
    };
    expect(drawEngine.view(state, forgedViewer)).toMatchObject({
      isArtist: false,
      canStart: false,
      canFinish: false,
      canResolve: false,
    });
  });
});
