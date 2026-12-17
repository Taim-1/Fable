import { describe, expect, it } from "vitest";
import { serializeGameState } from "@/core/game-engine";
import { createViewerForDevice } from "@/core/seat";
import type { GameViewer, Seat } from "@/core/seat";
import { DevTransport } from "@/core/dev-transport";
import { mafiaEngine, type MafiaAction, type MafiaState } from "./engine";
import { defaultMafiaRoleCounts, NO_ELIMINATION_TARGET, type MafiaRoleCounts } from "./rules";

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, index) => ({ id: "p" + (index + 1), name: "Player " + (index + 1) }));
}
function makeSeats(count: number, deviceId = "shared-device"): Seat[] {
  return Array.from({ length: count }, (_, index) => ({ id: "seat-" + (index + 1), playerId: "p" + (index + 1), deviceId }));
}
function counts(overrides: Partial<MafiaRoleCounts> = {}): MafiaRoleCounts {
  return { regularMafia: 0, silencerMafia: 0, doctors: 0, detectives: 0, snipers: 0, goodLeaders: 0, goodBoys: 0, ...overrides };
}
function create(count = 5, mode: "pass" | "external" = "pass", roles = counts(), rng = () => 0) {
  const result = mafiaEngine.init({
    players: makePlayers(count),
    seats: makeSeats(count),
    moderatorMode: mode,
    roleCounts: roles,
    ...(mode === "external" ? { moderatorSeat: { id: "moderator", playerId: "moderator", deviceId: "host-device" } } : {}),
  }, rng);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function seatFor(state: MafiaState, playerId: string): Seat {
  return state.seats.find(seat => seat.playerId === playerId)!;
}
function viewFor(seat: Seat): GameViewer {
  return { deviceId: seat.deviceId, seatIds: [seat.id], activeSeatId: seat.id };
}
function act(state: MafiaState, action: MafiaAction, playerId = state.seats[0]!.playerId, now = 100) {
  return mafiaEngine.reduce(state, action, { seat: seatFor(state, playerId), now });
}
function roomAct(state: MafiaState, action: MafiaAction, now = 100) {
  const seat = state.moderatorMode === "external" ? state.moderatorSeat! : state.seats[0]!;
  return mafiaEngine.reduce(state, action, { seat, now });
}
function must(result: ReturnType<typeof mafiaEngine.reduce>): MafiaState {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function playAllRoleCards(initial: MafiaState): MafiaState {
  const start = roomAct(initial, { type: "start-match" });
  if (!start.ok) throw new Error(start.error.message);
  let state = start.value;
  while (state.phase === "role-handoff") {
    const playerId = state.players[state.roleIndex]!.id;
    const reveal = act(state, { type: "reveal-role" }, playerId);
    if (!reveal.ok) throw new Error(reveal.error.message);
    const confirm = act(reveal.value, { type: "confirm-role" }, playerId);
    if (!confirm.ok) throw new Error(confirm.error.message);
    const advance = act(confirm.value, { type: "advance-role-card" }, playerId);
    if (!advance.ok) throw new Error(advance.error.message);
    state = advance.value;
  }
  return state;
}
function handoffAndAct(state: MafiaState, action: MafiaAction, playerId: string): MafiaState {
  const handoff = act(state, { type: "advance-handoff" }, playerId);
  if (!handoff.ok) throw new Error(handoff.error.message);
  const result = act(handoff.value, action, playerId, 101);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function mafiaIds(state: MafiaState): string[] {
  return state.assignments.filter(item =>
    item.role === "mafia-boss" || item.role === "mafia" || item.role === "silencer-mafia",
  ).map(item => item.playerId);
}
function voters(state: MafiaState): string[] {
  return state.aliveIds.filter(id => {
    const role = state.assignments.find(item => item.playerId === id)!.role;
    return role === "citizen" || role === "good-leader";
  });
}
function votersForPrivacy(state: MafiaState): string[] {
  return voters(state);
}

describe("Mafia pure engine", () => {
  it("creates deterministic assignments and validates four to twenty players", () => {
    const roleCounts = defaultMafiaRoleCounts(8);
    const first = create(8, "pass", roleCounts, () => 0.25);
    const second = create(8, "pass", roleCounts, () => 0.25);
    expect(first.assignments).toEqual(second.assignments);
    expect(mafiaEngine.init({
      players: makePlayers(3), seats: makeSeats(3), moderatorMode: "pass", roleCounts: counts(),
    }, () => 0)).toMatchObject({ ok: false, error: { code: "invalid-config" } });
    expect(mafiaEngine.init({
      players: makePlayers(21), seats: makeSeats(21), moderatorMode: "pass", roleCounts: counts(),
    }, () => 0)).toMatchObject({ ok: false, error: { code: "invalid-config" } });
  });

  it("supports Pass & Play and External Moderator modes", () => {
    const pass = create();
    const external = create(5, "external");
    expect(roomAct(pass, { type: "start-match" })).toMatchObject({ ok: true, value: { phase: "role-handoff" } });
    expect(roomAct(external, { type: "start-match" })).toMatchObject({ ok: true, value: { phase: "moderator-setup" } });
    expect(mafiaEngine.reduce(external, { type: "continue-moderator-setup" }, { seat: external.seats[0]!, now: 1 }))
      .toMatchObject({ ok: false, error: { code: "not-authorized" } });
  });

  it("supports private Mafia role handoffs when Android and iOS swap host and joining roles", () => {
    for (const hostDeviceId of ["android-device", "ios-device"] as const) {
      const joiningDeviceId = hostDeviceId === "android-device" ? "ios-device" : "android-device";
      const players = makePlayers(5);
      const distributedSeats = makeSeats(players.length).map((seat, index) => ({
        ...seat,
        deviceId: index === 0 ? hostDeviceId : joiningDeviceId,
      }));
      const roleCounts = counts();
      const expectedState = mafiaEngine.init({
        players,
        seats: distributedSeats,
        moderatorMode: "pass",
        roleCounts,
      }, () => 0.42);
      if (!expectedState.ok) throw new Error(expectedState.error.message);
      const transport = new DevTransport(
        mafiaEngine,
        {
          players,
          seats: distributedSeats,
          moderatorMode: "pass" as const,
          roleCounts,
        },
        () => 0.42,
        distributedSeats,
      );
      const host = transport.createEndpoint(hostDeviceId);
      const joining = transport.createEndpoint(joiningDeviceId);
      const hostSeat = distributedSeats[0]!;
      const joiningSeat = distributedSeats[1]!;
      const hostViewer = createViewerForDevice(distributedSeats, hostDeviceId, hostSeat.id);
      const joiningViewer = createViewerForDevice(distributedSeats, joiningDeviceId, joiningSeat.id);
      expect(host.dispatch(hostSeat.id, { type: "start-match" }, 10).ok).toBe(true);
      expect(host.getView(hostViewer)).toMatchObject({
        ok: true,
        value: { phase: "role-handoff", currentActorId: hostSeat.playerId },
      });
      expect(joining.getView(joiningViewer)).toMatchObject({
        ok: true,
        value: {
          phase: "waiting-role",
          currentActorId: null,
          privateRole: null,
          privateMafiaTeammateIds: [],
        },
      });

      expect(host.dispatch(hostSeat.id, { type: "reveal-role" }, 11).ok).toBe(true);
      expect(host.dispatch(hostSeat.id, { type: "confirm-role" }, 12).ok).toBe(true);
      const privateHostView = host.getView(hostViewer);
      expect(privateHostView).toMatchObject({ ok: true, value: { phase: "role-card" } });
      if (!privateHostView.ok) throw new Error(privateHostView.error.message);
      expect(privateHostView.value.privateRole).toBe(
        expectedState.value.assignments.find(item => item.playerId === hostSeat.playerId)!.role,
      );

      expect(joining.getView(joiningViewer)).toMatchObject({
        ok: true,
        value: { phase: "waiting-role", privateRole: null, privateMafiaTeammateIds: [] },
      });
      expect(host.dispatch(hostSeat.id, { type: "advance-role-card" }, 13).ok).toBe(true);

      expect(joining.getView(joiningViewer)).toMatchObject({
        ok: true,
        value: { phase: "role-handoff", currentActorId: joiningSeat.playerId },
      });
      expect(host.dispatch(joiningSeat.id, { type: "reveal-role" }, 14).ok).toBe(false);
      expect(joining.dispatch(joiningSeat.id, { type: "reveal-role" }, 15).ok).toBe(true);
      expect(joining.dispatch(joiningSeat.id, { type: "confirm-role" }, 16).ok).toBe(true);
      const privateJoiningView = joining.getView(joiningViewer);
      expect(privateJoiningView).toMatchObject({ ok: true, value: { phase: "role-card" } });
      if (!privateJoiningView.ok) throw new Error(privateJoiningView.error.message);
      expect(privateJoiningView.value.privateRole).toBe(
        expectedState.value.assignments.find(item => item.playerId === joiningSeat.playerId)!.role,
      );
      expect(host.getView(hostViewer)).toMatchObject({
        ok: true,
        value: { phase: "waiting-role", currentActorId: null, privateRole: null },
      });
    }
  });

  it("keeps night targets private when Mafia and Doctor act on different simulated devices", () => {
    for (const hostDeviceId of ["android-device", "ios-device"] as const) {
      const joiningDeviceId = hostDeviceId === "android-device" ? "ios-device" : "android-device";
      const players = makePlayers(6);
      const roleCounts = counts({ doctors: 1 });
      const distributedSeats = makeSeats(players.length).map((seat, index) => ({
        ...seat,
        deviceId: index === 0 ? hostDeviceId : joiningDeviceId,
      }));
      const expected = mafiaEngine.init({
        players,
        seats: distributedSeats,
        moderatorMode: "pass",
        roleCounts,
      }, () => 0.37);
      if (!expected.ok) throw new Error(expected.error.message);
      const bossId = expected.value.assignments.find(item => item.role === "mafia-boss")!.playerId;
      const doctorId = expected.value.assignments.find(item => item.role === "doctor")!.playerId;
      const transport = new DevTransport(
        mafiaEngine,
        { players, seats: distributedSeats, moderatorMode: "pass" as const, roleCounts },
        () => 0.37,
        distributedSeats,
      );
      const host = transport.createEndpoint(hostDeviceId);
      const joining = transport.createEndpoint(joiningDeviceId);
      const endpointFor = (seat: Seat) => seat.deviceId === hostDeviceId ? host : joining;
      const roomController = distributedSeats[0]!;

      expect(host.dispatch(roomController.id, { type: "start-match" }, 100).ok).toBe(true);
      for (let index = 0; index < distributedSeats.length; index += 1) {
        const seat = distributedSeats[index]!;
        const endpoint = endpointFor(seat);
        expect(endpoint.dispatch(seat.id, { type: "reveal-role" }, 110 + index * 3).ok).toBe(true);
        expect(endpoint.dispatch(seat.id, { type: "confirm-role" }, 111 + index * 3).ok).toBe(true);
        expect(endpoint.dispatch(seat.id, { type: "advance-role-card" }, 112 + index * 3).ok).toBe(true);
      }
      expect(host.dispatch(roomController.id, { type: "begin-night" }, 200).ok).toBe(true);

      const bossSeat = distributedSeats.find(seat => seat.playerId === bossId)!;
      const bossEndpoint = endpointFor(bossSeat);
      const bossViewer = createViewerForDevice(distributedSeats, bossSeat.deviceId, bossSeat.id);
      expect(bossEndpoint.getView(bossViewer)).toMatchObject({
        ok: true,
        value: { phase: "mafia-handoff", currentActorId: bossId },
      });

      const nonBossSeat = distributedSeats.find(seat => seat.deviceId !== bossSeat.deviceId)!;
      const nonBossEndpoint = endpointFor(nonBossSeat);
      const nonBossViewer = createViewerForDevice(distributedSeats, nonBossSeat.deviceId, nonBossSeat.id);
      expect(nonBossEndpoint.getView(nonBossViewer)).toMatchObject({
        ok: true,
        value: {
          phase: "waiting-night",
          currentActorId: null,
          currentActorRole: null,
          availableTargetIds: [],
          moderator: null,
        },
      });

      expect(bossEndpoint.dispatch(bossSeat.id, { type: "advance-handoff" }, 201).ok).toBe(true);
      expect(bossEndpoint.dispatch(bossSeat.id, { type: "submit-mafia-kill", targetId: doctorId }, 202).ok).toBe(true);

      const doctorSeat = distributedSeats.find(seat => seat.playerId === doctorId)!;
      const doctorEndpoint = endpointFor(doctorSeat);
      const doctorViewer = createViewerForDevice(distributedSeats, doctorSeat.deviceId, doctorSeat.id);
      expect(doctorEndpoint.getView(doctorViewer)).toMatchObject({
        ok: true,
        value: { phase: "doctor-handoff", currentActorId: doctorId },
      });

      const observerSeat = distributedSeats.find(seat => seat.deviceId !== doctorSeat.deviceId)!;
      const observerEndpoint = endpointFor(observerSeat);
      const observerViewer = createViewerForDevice(distributedSeats, observerSeat.deviceId, observerSeat.id);
      const observerProjection = observerEndpoint.getView(observerViewer);
      expect(observerProjection).toMatchObject({
        ok: true,
        value: {
          phase: "waiting-night",
          currentActorId: null,
          currentActorRole: null,
          availableTargetIds: [],
          moderator: null,
          publicRoleAssignments: null,
        },
      });
      if (observerProjection.ok) {
        expect(observerProjection.value).not.toHaveProperty("mafiaTargetId");
        expect(observerProjection.value).not.toHaveProperty("doctorTargetIds");
      }
    }
  });

  it("routes private town ballots between Android and iOS endpoints without leaking targets or progress", () => {
    for (const hostDeviceId of ["android-device", "ios-device"] as const) {
      const joiningDeviceId = hostDeviceId === "android-device" ? "ios-device" : "android-device";
      const players = makePlayers(7);
      const roleCounts = counts({ goodLeaders: 1 });
      const distributedSeats = makeSeats(players.length).map((seat, index) => ({
        ...seat,
        deviceId: index % 2 === 0 ? hostDeviceId : joiningDeviceId,
      }));
      const config = {
        players,
        seats: distributedSeats,
        moderatorMode: "pass" as const,
        roleCounts,
      };
      const expected = mafiaEngine.init(config, () => 0.41);
      if (!expected.ok) throw new Error(expected.error.message);
      const leaderId = expected.value.assignments.find(item => item.role === "good-leader")!.playerId;
      const mafiaBossId = expected.value.assignments.find(item => item.role === "mafia-boss")!.playerId;
      const firstNightTargetId = expected.value.assignments.find(item => item.role === "citizen")!.playerId;
      const eligible = expected.value.aliveIds.filter(id => {
        const role = expected.value.assignments.find(item => item.playerId === id)!.role;
        return id !== firstNightTargetId && (role === "citizen" || role === "good-leader");
      });
      const transport = new DevTransport(mafiaEngine, config, () => 0.41, distributedSeats);
      const host = transport.createEndpoint(hostDeviceId);
      const joining = transport.createEndpoint(joiningDeviceId);
      const endpointFor = (seat: Seat) => seat.deviceId === hostDeviceId ? host : joining;
      const viewerFor = (seat: Seat) => createViewerForDevice(distributedSeats, seat.deviceId, seat.id);
      const roomController = distributedSeats[0]!;

      expect(host.dispatch(roomController.id, { type: "start-match" }, 10).ok).toBe(true);
      for (let index = 0; index < distributedSeats.length; index += 1) {
        const seat = distributedSeats[index]!;
        const endpoint = endpointFor(seat);
        expect(endpoint.dispatch(seat.id, { type: "reveal-role" }, 20 + index * 3).ok).toBe(true);
        expect(endpoint.dispatch(seat.id, { type: "confirm-role" }, 21 + index * 3).ok).toBe(true);
        expect(endpoint.dispatch(seat.id, { type: "advance-role-card" }, 22 + index * 3).ok).toBe(true);
      }
      expect(host.dispatch(roomController.id, { type: "begin-night" }, 100).ok).toBe(true);
      const bossSeat = distributedSeats.find(seat => seat.playerId === mafiaBossId)!;
      const bossEndpoint = endpointFor(bossSeat);
      const bossView = bossEndpoint.getView(viewerFor(bossSeat));
      if (bossView.ok && bossView.value.phase === "mafia-handoff") {
        expect(bossEndpoint.dispatch(bossSeat.id, { type: "advance-handoff" }, 101).ok).toBe(true);
      }
      expect(bossEndpoint.dispatch(bossSeat.id, {
        type: "submit-mafia-kill",
        targetId: firstNightTargetId,
      }, 102).ok).toBe(true);
      expect(host.dispatch(roomController.id, { type: "advance-day-report" }, 103).ok).toBe(true);
      expect(host.dispatch(roomController.id, { type: "start-day-vote" }, 104).ok).toBe(true);

      let now = 105;
      let previousVoterSeat: Seat | null = null;
      for (const voterId of eligible) {
        const voterSeat = distributedSeats.find(seat => seat.playerId === voterId)!;
        const voterEndpoint = endpointFor(voterSeat);
        const voterViewer = viewerFor(voterSeat);
        const observerSeat = distributedSeats.find(seat => seat.deviceId !== voterSeat.deviceId)!;
        const observerEndpoint = endpointFor(observerSeat);
        const observerViewer = viewerFor(observerSeat);
        const activeView = voterEndpoint.getView(voterViewer);
        expect(activeView).toMatchObject({
          ok: true,
          value: { phase: "vote-handoff", currentActorId: voterId },
        });
        expect(observerEndpoint.getView(observerViewer)).toMatchObject({
          ok: true,
          value: {
            phase: "waiting-day",
            currentActorId: null,
            voteProgress: 0,
            requiredVotes: 0,
          },
        });

        if (previousVoterSeat) {
          expect(endpointFor(previousVoterSeat).dispatch(
            previousVoterSeat.id,
            { type: "submit-day-vote", targetId: NO_ELIMINATION_TARGET },
            now,
          ).ok).toBe(false);
        }

        expect(voterEndpoint.dispatch(voterSeat.id, { type: "advance-handoff" }, now++)).toMatchObject({
          ok: true,
        });
        expect(voterEndpoint.dispatch(voterSeat.id, {
          type: "submit-day-vote",
          targetId: NO_ELIMINATION_TARGET,
          ...(voterId === leaderId ? { declaredGoodLeaderAloud: true } : {}),
        }, now++)).toMatchObject({ ok: true });

        const observerProjection = observerEndpoint.getView(observerViewer);
        expect(observerProjection).toMatchObject({
          ok: true,
          value: voterId === eligible[eligible.length - 1]
            ? {
              phase: "vote-result",
              currentActorId: null,
              voteProgress: eligible.length,
              requiredVotes: eligible.length,
              voteOutcome: { noElimination: true },
            }
            : {
              phase: "waiting-day",
              currentActorId: null,
              currentActorRole: null,
              voteProgress: 0,
              requiredVotes: 0,
            },
        });
        if (observerProjection.ok) {
          expect(observerProjection.value).not.toHaveProperty("voteTargetIds");
          expect(observerProjection.value).not.toHaveProperty("voterIds");
          expect(JSON.stringify(observerProjection.value)).not.toContain(NO_ELIMINATION_TARGET);
        }
        previousVoterSeat = voterSeat;
      }

      const finalView = host.getView(viewerFor(roomController));
      expect(finalView).toMatchObject({
        ok: true,
        value: {
          phase: "vote-result",
          voteOutcome: { noElimination: true },
          voteProgress: eligible.length,
          requiredVotes: eligible.length,
        },
      });
      expect(transport.revision).toBeGreaterThan(eligible.length);
    }
  });

  it("keeps the External Moderator console and secret night target off player devices", () => {
    const hostDeviceId = "android-device";
    const joiningDeviceId = "ios-device";
    const players = makePlayers(6);
    const roleCounts = counts({ doctors: 1 });
    const playerSeats = makeSeats(players.length).map((seat, index) => ({
      ...seat,
      deviceId: index === 0 ? hostDeviceId : joiningDeviceId,
    }));
    const moderatorSeat: Seat = {
      id: "external-moderator-seat",
      playerId: "external-moderator",
      deviceId: hostDeviceId,
    };
    const viewerSeats = [...playerSeats, moderatorSeat];
    const config = {
      players,
      seats: playerSeats,
      moderatorMode: "external" as const,
      roleCounts,
      moderatorSeat,
    };
    const expected = mafiaEngine.init(config, () => 0.37);
    if (!expected.ok) throw new Error(expected.error.message);
    const targetId = expected.value.assignments.find(item => item.role === "doctor")!.playerId;
    const transport = new DevTransport(mafiaEngine, config, () => 0.37, viewerSeats);
    const host = transport.createEndpoint(hostDeviceId);
    const joining = transport.createEndpoint(joiningDeviceId);
    const moderatorViewer = createViewerForDevice(viewerSeats, hostDeviceId, moderatorSeat.id);
    const playerSeat = playerSeats[1]!;
    const playerViewer = createViewerForDevice(viewerSeats, joiningDeviceId, playerSeat.id);

    expect(host.dispatch(moderatorSeat.id, { type: "start-match" }, 10).ok).toBe(true);
    const setupModeratorView = host.getView(moderatorViewer);
    expect(setupModeratorView).toMatchObject({
      ok: true,
      value: { phase: "moderator-setup", isModerator: true },
    });
    if (setupModeratorView.ok) {
      expect(setupModeratorView.value.publicRoleAssignments).toEqual(expected.value.assignments);
    }
    expect(joining.getView(playerViewer)).toMatchObject({
      ok: true,
      value: {
        phase: "waiting-role",
        isModerator: false,
        moderator: null,
        publicRoleAssignments: null,
        privateRole: null,
      },
    });

    expect(host.dispatch(moderatorSeat.id, { type: "continue-moderator-setup" }, 11).ok).toBe(true);
    expect(host.dispatch(moderatorSeat.id, { type: "begin-night" }, 12).ok).toBe(true);
    expect(host.dispatch(moderatorSeat.id, { type: "submit-mafia-kill", targetId }, 13).ok).toBe(true);

    const moderatorDuringDoctor = host.getView(moderatorViewer);
    expect(moderatorDuringDoctor).toMatchObject({
      ok: true,
      value: {
        phase: "doctor-action",
        isModerator: true,
        currentActorRole: "doctor",
        moderator: { mafiaTargetId: targetId },
      },
    });
    const playerDuringDoctor = joining.getView(playerViewer);
    expect(playerDuringDoctor).toMatchObject({
      ok: true,
      value: {
        phase: "waiting-night",
        currentActorId: null,
        currentActorRole: null,
        privateRole: null,
        privateInvestigationRole: null,
        availableTargetIds: [],
        moderator: null,
        publicRoleAssignments: null,
      },
    });
    if (playerDuringDoctor.ok) {
      expect(playerDuringDoctor.value).not.toHaveProperty("mafiaTargetId");
      expect(playerDuringDoctor.value).not.toHaveProperty("doctorTargetIds");
      expect(JSON.stringify(playerDuringDoctor.value)).not.toContain("doctor");
    }
  });

  it("reveals role cards only to the active player", () => {
    let state = must(roomAct(create(), { type: "start-match" }));
    state = must(act(state, { type: "reveal-role" }, "p1"));
    state = must(act(state, { type: "confirm-role" }, "p1"));
    const active = mafiaEngine.view(state, viewFor(seatFor(state, "p1")));
    const other = mafiaEngine.view(state, viewFor(seatFor(state, "p2")));
    expect(active.privateRole).toBe(state.assignments.find(item => item.playerId === "p1")!.role);
    expect(other.privateRole).toBeNull();
    expect(other.privateMafiaTeammateIds).toEqual([]);
    expect(other.currentActorRole).toBeNull();
    expect(other.currentActorId).toBeNull();
    expect(other.phase).toBe("waiting-role");
  });

  it("does not expose external moderator actions to the active player device", () => {
    const initial = create(5, "external", counts({ detectives: 1 }));
    const detective = initial.assignments.find(item => item.role === "detective")!.playerId;
    const privateActionState = {
      ...initial,
      phase: "detective-action" as const,
      detectiveIndex: 0,
    };
    const playerView = mafiaEngine.view(privateActionState as MafiaState, viewFor(seatFor(privateActionState as MafiaState, detective)));
    const moderatorView: GameViewer = {
      deviceId: initial.moderatorSeat!.deviceId,
      seatIds: [initial.moderatorSeat!.id],
      activeSeatId: initial.moderatorSeat!.id,
    };
    expect(playerView.phase).toBe("waiting-night");
    expect(playerView.currentActorId).toBeNull();
    expect(playerView.currentActorRole).toBeNull();
    expect(playerView.availableTargetIds).toEqual([]);
    expect(playerView.privateInvestigationRole).toBeNull();
    expect(playerView.moderator).toBeNull();
    expect(mafiaEngine.view(privateActionState as MafiaState, moderatorView)).toMatchObject({
      phase: "detective-action",
      isModerator: true,
      availableTargetIds: privateActionState.aliveIds.filter(id => id !== detective),
    });
  });

  it("keeps all role assignments visible only to the explicit external moderator", () => {
    const state = create(5, "external");
    const moderator: GameViewer = {
      deviceId: state.moderatorSeat!.deviceId,
      seatIds: [state.moderatorSeat!.id],
      activeSeatId: state.moderatorSeat!.id,
    };
    expect(mafiaEngine.view(state, viewFor(seatFor(state, "p1"))).publicRoleAssignments).toBeNull();
    expect(mafiaEngine.view(state, moderator)).toMatchObject({ isModerator: true, publicRoleAssignments: state.assignments });
  });

  it("keeps the kill, Silencer, Doctor and Detective stages in their existing order", () => {
    let state = playAllRoleCards(create(8, "pass", counts({
      silencerMafia: 1, doctors: 1, detectives: 1, snipers: 1,
    }), () => 0.25));
    const begin = roomAct(state, { type: "begin-night" });
    if (!begin.ok) throw new Error(begin.error.message);
    state = begin.value;
    expect(state.phase).toBe("mafia-handoff");
    const killer = state.nightKillerId!;
    const killTarget = state.aliveIds.find(id => !mafiaIds(state).includes(id) &&
      state.assignments.find(item => item.playerId === id)!.role === "citizen")!;
    state = handoffAndAct(state, { type: "submit-mafia-kill", targetId: killTarget }, killer);
    expect(state.phase).toBe("silencer-handoff");
    const silencer = state.assignments.find(item => item.role === "silencer-mafia")!.playerId;
    const silenceTarget = state.aliveIds.find(id => id !== silencer)!;
    state = handoffAndAct(state, { type: "submit-silencer-target", targetId: silenceTarget }, silencer);
    expect(state.phase).toBe("doctor-handoff");
    const doctor = state.assignments.find(item => item.role === "doctor")!.playerId;
    state = handoffAndAct(state, { type: "submit-doctor-target", targetId: state.aliveIds[0]! }, doctor);
    expect(state.phase).toBe("detective-handoff");
    const detective = state.assignments.find(item => item.role === "detective")!.playerId;
    const target = state.aliveIds.find(id => id !== detective)!;
    state = handoffAndAct(state, { type: "submit-detective-target", targetId: target }, detective);
    expect(state.phase).toBe("detective-result");
    expect(mafiaEngine.view(state, viewFor(seatFor(state, detective))).privateInvestigationRole)
      .toBe(state.assignments.find(item => item.playerId === target)!.role);
    const unrelated = state.players.find(player => player.id !== detective)!.id;
    expect(mafiaEngine.view(state, viewFor(seatFor(state, unrelated))).privateInvestigationRole).toBeNull();
  });

  it("hands night-kill priority from Boss to regular Mafia to the Silencer", () => {
    const initial = { ...create(7, "external", counts({ regularMafia: 1, silencerMafia: 1 })), phase: "night-intro" as const };
    const boss = initial.assignments.find(item => item.role === "mafia-boss")!.playerId;
    const regular = initial.assignments.find(item => item.role === "mafia")!.playerId;
    const silencer = initial.assignments.find(item => item.role === "silencer-mafia")!.playerId;
    expect(roomAct(initial, { type: "begin-night" })).toMatchObject({
      ok: true,
      value: { nightKillerId: boss, phase: "mafia-action" },
    });

    const bossEliminated = {
      ...initial,
      phase: "night-intro" as const,
      aliveIds: initial.aliveIds.filter(id => id !== boss),
      round: 2,
    };
    expect(roomAct(bossEliminated as MafiaState, { type: "begin-night" })).toMatchObject({
      ok: true,
      value: { nightKillerId: regular, phase: "mafia-action" },
    });

    const standardMafiaEliminated = {
      ...bossEliminated,
      aliveIds: bossEliminated.aliveIds.filter(id => id !== regular),
      round: 3,
    };
    expect(roomAct(standardMafiaEliminated as MafiaState, { type: "begin-night" })).toMatchObject({
      ok: true,
      value: { nightKillerId: silencer, phase: "mafia-action" },
    });
  });

  it("lets a living Silencer both kill and silence when the Boss and regular Mafia are gone", () => {
    const initial = create(5, "external", counts({ silencerMafia: 1 }));
    const boss = initial.assignments.find(item => item.role === "mafia-boss")!.playerId;
    const silencer = initial.assignments.find(item => item.role === "silencer-mafia")!.playerId;
    const alive = initial.aliveIds.filter(id => id !== boss);
    const setup = { ...initial, phase: "night-intro" as const, aliveIds: alive };
    const begun = roomAct(setup as MafiaState, { type: "begin-night" });
    expect(begun).toMatchObject({ ok: true, value: { phase: "mafia-action", nightKillerId: silencer } });
    if (!begun.ok) return;
    const target = alive.find(id => id !== silencer)!;
    const killed = mafiaEngine.reduce(begun.value, { type: "submit-mafia-kill", targetId: target }, { seat: begun.value.moderatorSeat!, now: 102 });
    expect(killed).toMatchObject({ ok: true, value: { phase: "silencer-action", mafiaTargetId: target } });
  });

  it("lets Snipers skip without spending their single shot", () => {
    const initial = create(8, "pass", counts({ snipers: 1 }));
    const sniper = initial.assignments.find(item => item.role === "sniper")!.playerId;
    const setup = { ...initial, phase: "sniper-action" as const, sniperIdsForNight: [sniper], sniperIndex: 0 };
    const skipped = act(setup as MafiaState, { type: "skip-sniper-shot" }, sniper);
    expect(skipped).toMatchObject({ ok: true, value: { sniperUsedIds: [] } });
  });

  it("rejects self-votes and votes from players outside the eligible town roles", () => {
    const initial = create(6, "pass", counts({ doctors: 1 }));
    const eligible = voters(initial);
    const voter = eligible[0]!;
    const forced = { ...initial, phase: "vote" as const, voterIds: [], voteTargetIds: [], voterIndex: 0 };
    expect(act(forced as MafiaState, { type: "submit-day-vote", targetId: voter }, voter))
      .toMatchObject({ ok: false, error: { code: "invalid-action" } });
    const ineligible = initial.assignments.find(item => item.role === "doctor")!.playerId;
    if (ineligible !== voter) {
      expect(act(forced as MafiaState, { type: "submit-day-vote", targetId: eligible[1]! }, ineligible))
        .toMatchObject({ ok: false, error: { code: "not-authorized" } });
    }
  });

  it("allows a voluntary verbal reveal at any ballot and weights only the Good Leader's vote as three", () => {
    const initial = create(6, "external", counts({ goodLeaders: 1 }));
    const leader = initial.assignments.find(item => item.role === "good-leader")!.playerId;
    const citizens = initial.assignments.filter(item => item.role === "citizen").map(item => item.playerId);
    const mafiaBoss = initial.assignments.find(item => item.role === "mafia-boss")!.playerId;
    const voterIds = voters(initial);
    let current: MafiaState = {
      ...initial,
      phase: "vote",
      voterIds: [],
      voteTargetIds: [],
      voterIndex: 0,
    };

    for (const voter of voterIds) {
      if (current.phase === "vote-handoff") {
        current = must(roomAct(current, { type: "advance-handoff" }));
      }
      const targetId = voter === leader || voter === citizens[0] ? mafiaBoss : citizens[0]!;
      const action: MafiaAction = {
        type: "submit-day-vote",
        targetId,
        ...(voter === leader ? { declaredGoodLeaderAloud: true } : {}),
      };
      const result = mafiaEngine.reduce(current, action, {
        seat: current.moderatorSeat!,
        now: 1000 + current.voterIndex,
      });
      if (!result.ok) throw new Error(result.error.message);
      current = result.value;
    }

    expect(current.voteOutcome).toMatchObject({ winnerId: mafiaBoss, tied: false });
    expect(current.revealedGoodLeaderIds).toEqual([leader]);
  });

  it("shows the verbal declaration choice only to the active Good Leader", () => {
    const initial = create(6, "pass", counts({ goodLeaders: 1 }));
    const leader = initial.assignments.find(item => item.role === "good-leader")!.playerId;
    const mafiaBoss = initial.assignments.find(item => item.role === "mafia-boss")!.playerId;
    const voterIds = voters(initial);
    const leaderIndex = voterIds.indexOf(leader);
    const state: MafiaState = {
      ...initial,
      phase: "vote",
      voterIds: voterIds.slice(0, leaderIndex),
      voteTargetIds: voterIds.slice(0, leaderIndex).map(() => mafiaBoss),
      voterIndex: leaderIndex,
    };

    const ownView = mafiaEngine.view(state, viewFor(seatFor(state, leader)));
    const otherPlayer = voterIds.find(id => id !== leader)!;
    const otherView = mafiaEngine.view(state, viewFor(seatFor(state, otherPlayer)));
    expect(ownView).toMatchObject({
      phase: "vote",
      currentActorRole: "good-leader",
      canDeclareGoodLeaderAloud: true,
      goodLeaderDeclarationConfirmed: false,
    });
    expect(otherView).toMatchObject({
      phase: "waiting-day",
      currentActorId: null,
      currentActorRole: null,
      canDeclareGoodLeaderAloud: false,
      goodLeaderDeclarationConfirmed: false,
    });
    expect(otherView).not.toHaveProperty("revealedGoodLeaderIds");
    expect(otherView).not.toHaveProperty("availableVoterIds");

    const result = act(state, {
      type: "submit-day-vote",
      targetId: mafiaBoss,
      declaredGoodLeaderAloud: true,
    }, leader);
    expect(result).toMatchObject({ ok: true, value: { revealedGoodLeaderIds: [leader] } });
  });

  it("keeps the Good Leader's vote at one when they do not declare, even if they are targeted", () => {
    const initial = create(6, "external", counts({ goodLeaders: 1 }));
    const leader = initial.assignments.find(item => item.role === "good-leader")!.playerId;
    const citizens = initial.assignments.filter(item => item.role === "citizen").map(item => item.playerId);
    const voterIds = voters(initial);
    let current: MafiaState = {
      ...initial,
      phase: "vote",
      voterIds: [],
      voteTargetIds: [],
      voterIndex: 0,
    };

    for (const voter of voterIds) {
      if (current.phase === "vote-handoff") {
        current = must(roomAct(current, { type: "advance-handoff" }));
      }
      const targetId = voter === leader || voter === citizens[3] ? citizens[0]! : leader;
      const result = mafiaEngine.reduce(current, { type: "submit-day-vote", targetId }, {
        seat: current.moderatorSeat!,
        now: 1100 + current.voterIndex,
      });
      if (!result.ok) throw new Error(result.error.message);
      current = result.value;
    }

    expect(current.phase).toBe("moderator-return");
    expect(current.voteOutcome).toMatchObject({ winnerId: leader, tied: false });
    expect(current.revealedGoodLeaderIds).toEqual([]);
  });

  it("retains the voluntary declaration in later rounds without asking the Good Leader to announce again", () => {
    const initial = create(6, "external", counts({ goodLeaders: 1 }));
    const leader = initial.assignments.find(item => item.role === "good-leader")!.playerId;
    const citizens = initial.assignments.filter(item => item.role === "citizen").map(item => item.playerId);
    const mafiaBoss = initial.assignments.find(item => item.role === "mafia-boss")!.playerId;
    const voterIds = voters(initial);
    let firstRound: MafiaState = {
      ...initial,
      phase: "vote",
      voterIds: [],
      voteTargetIds: [],
      voterIndex: 0,
    };

    for (const voter of voterIds) {
      if (firstRound.phase === "vote-handoff") {
        firstRound = must(roomAct(firstRound, { type: "advance-handoff" }));
      }
      const result = mafiaEngine.reduce(firstRound, {
        type: "submit-day-vote",
        targetId: NO_ELIMINATION_TARGET,
        ...(voter === leader ? { declaredGoodLeaderAloud: true } : {}),
      }, {
        seat: firstRound.moderatorSeat!,
        now: 1200 + firstRound.voterIndex,
      });
      if (!result.ok) throw new Error(result.error.message);
      firstRound = result.value;
    }
    expect(firstRound).toMatchObject({
      phase: "moderator-return",
      moderatorReturnDestination: "vote-result",
      voteOutcome: { noElimination: true },
      revealedGoodLeaderIds: [leader],
    });

    const returned = roomAct(firstRound, { type: "complete-moderator-return" }, 1249);
    if (!returned.ok) throw new Error(returned.error.message);
    const nextNight = roomAct(returned.value, { type: "advance-vote-result" }, 1250);
    if (!nextNight.ok) throw new Error(nextNight.error.message);
    expect(nextNight.value.revealedGoodLeaderIds).toEqual([leader]);

    let secondRound: MafiaState = {
      ...nextNight.value,
      phase: "vote-handoff",
      voterIds: [],
      voteTargetIds: [],
      voterIndex: 0,
    };
    for (const voter of voterIds) {
      if (secondRound.phase === "vote-handoff") {
        secondRound = must(roomAct(secondRound, { type: "advance-handoff" }));
      }
      const targetId = voter === leader || voter === citizens[0] ? mafiaBoss : citizens[0]!;
      const result = mafiaEngine.reduce(secondRound, { type: "submit-day-vote", targetId }, {
        seat: secondRound.moderatorSeat!,
        now: 1300 + secondRound.voterIndex,
      });
      if (!result.ok) throw new Error(result.error.message);
      secondRound = result.value;
    }
    expect(secondRound.voteOutcome).toMatchObject({ winnerId: mafiaBoss, tied: false });
  });

  it("rejects a verbal Good Leader declaration from any other role", () => {
    const initial = create(6, "pass", counts({ goodLeaders: 1 }));
    const eligible = voters(initial);
    const leader = initial.assignments.find(item => item.role === "good-leader")!.playerId;
    const citizen = initial.assignments.find(item => item.role === "citizen")!.playerId;
    const voterIndex = eligible.indexOf(citizen);
    const state: MafiaState = {
      ...initial,
      phase: "vote",
      voterIds: eligible.slice(0, voterIndex),
      voteTargetIds: eligible.slice(0, voterIndex).map(() => leader),
      voterIndex,
    };
    expect(act(state, {
      type: "submit-day-vote",
      targetId: leader,
      declaredGoodLeaderAloud: true,
    }, citizen)).toMatchObject({ ok: false, error: { code: "invalid-action" } });
  });

  it("never exposes individual secret ballots to the external moderator projection", () => {
    const initial = create(6, "external", counts({ goodLeaders: 1 }));
    const eligible = voters(initial);
    const leader = initial.assignments.find(item => item.role === "good-leader")!.playerId;
    const target = initial.players.find(player => player.id !== leader)!.id;
    const partialVote: MafiaState = {
      ...initial,
      phase: "vote",
      voterIds: [eligible[0]!],
      voteTargetIds: [target],
      voterIndex: 1,
    };
    const moderatorViewer: GameViewer = {
      deviceId: initial.moderatorSeat!.deviceId,
      seatIds: [initial.moderatorSeat!.id],
      activeSeatId: initial.moderatorSeat!.id,
    };
    const moderatorView = mafiaEngine.view(partialVote, moderatorViewer);
    expect(moderatorView.moderator).toBeNull();
    expect(moderatorView.publicRoleAssignments).toBeNull();
    expect(moderatorView.currentActorRole).toBeNull();
    expect(moderatorView.voteProgress).toBe(0);
    expect(moderatorView.requiredVotes).toBe(0);
  });
  it("privately hands every External Moderator ballot to its voter and withholds results until phone return", () => {
    const initial = create(6, "external", counts({ goodLeaders: 1 }));
    const eligible = voters(initial);
    const moderatorViewer: GameViewer = {
      deviceId: initial.moderatorSeat!.deviceId,
      seatIds: [initial.moderatorSeat!.id],
      activeSeatId: initial.moderatorSeat!.id,
    };
    let state: MafiaState = { ...initial, phase: "day-discussion" };
    state = must(roomAct(state, { type: "start-day-vote" }));
    expect(state.phase).toBe("vote-handoff");

    for (let index = 0; index < eligible.length; index += 1) {
      const currentView = mafiaEngine.view(state, moderatorViewer);
      expect(currentView.phase).toBe(state.phase);
      expect(currentView.moderator).toBeNull();
      expect(currentView.publicRoleAssignments).toBeNull();
      expect(currentView.voteProgress).toBe(0);
      expect(currentView.requiredVotes).toBe(0);
      if (state.phase === "vote-handoff") state = must(roomAct(state, { type: "advance-handoff" }));
      expect(state.phase).toBe("vote");
      state = must(roomAct(state, { type: "submit-day-vote", targetId: NO_ELIMINATION_TARGET }));
      if (index < eligible.length - 1) expect(state.phase).toBe("vote-handoff");
    }

    expect(state.phase).toBe("moderator-return");
    expect(state.moderatorReturnDestination).toBe("vote-result");
    const concealed = mafiaEngine.view(state, moderatorViewer);
    expect(concealed).toMatchObject({
      phase: "moderator-return",
      voteOutcome: null,
      winner: null,
      winnerAwardPlayerIds: [],
      publicRoleAssignments: null,
      moderator: null,
      eliminatedIds: [],
    });
    expect(concealed.aliveIds).toEqual(initial.aliveIds);

    state = must(roomAct(state, { type: "complete-moderator-return" }));
    expect(state.phase).toBe("vote-result");
    expect(state.moderatorReturnDestination).toBeNull();
    expect(mafiaEngine.view(state, moderatorViewer).voteOutcome).toEqual({
      winnerId: null,
      tied: false,
      noElimination: true,
    });
  });

  it("withholds every private Mafia phase from unrelated Pass & Play seats", () => {
    const initial = create(9, "pass", counts({
      regularMafia: 1,
      silencerMafia: 1,
      doctors: 1,
      detectives: 1,
      snipers: 1,
      goodLeaders: 1,
      goodBoys: 1,
    }), () => 0.42);
    const idFor = (role: string) => initial.assignments.find(item => item.role === role)!.playerId;
    const indexFor = (playerId: string) => initial.players.findIndex(player => player.id === playerId);
    const boss = idFor("mafia-boss");
    const silencer = idFor("silencer-mafia");
    const doctor = idFor("doctor");
    const detective = idFor("detective");
    const sniper = idFor("sniper");
    const leader = idFor("good-leader");
    const goodBoy = idFor("good-boy");
    const voters = votersForPrivacy(initial);
    const leaderVoterIndex = voters.indexOf(leader);
    const targetForInvestigation = initial.players.find(player => player.id !== detective)!.id;

    const cases: { state: MafiaState; expectedPhase: string; actorId: string }[] = [
      { state: { ...initial, phase: "role-handoff", roleIndex: indexFor(leader) }, expectedPhase: "waiting-role", actorId: leader },
      { state: { ...initial, phase: "role-confirm", roleIndex: indexFor(leader) }, expectedPhase: "waiting-role", actorId: leader },
      { state: { ...initial, phase: "role-card", roleIndex: indexFor(leader) }, expectedPhase: "waiting-role", actorId: leader },
      { state: { ...initial, phase: "mafia-handoff", nightKillerId: boss }, expectedPhase: "waiting-night", actorId: boss },
      { state: { ...initial, phase: "mafia-action", nightKillerId: boss }, expectedPhase: "waiting-night", actorId: boss },
      { state: { ...initial, phase: "silencer-handoff", silencerIndex: 0 }, expectedPhase: "waiting-night", actorId: silencer },
      { state: { ...initial, phase: "silencer-action", silencerIndex: 0 }, expectedPhase: "waiting-night", actorId: silencer },
      { state: { ...initial, phase: "doctor-handoff", doctorIndex: 0 }, expectedPhase: "waiting-night", actorId: doctor },
      { state: { ...initial, phase: "doctor-action", doctorIndex: 0 }, expectedPhase: "waiting-night", actorId: doctor },
      { state: { ...initial, phase: "detective-handoff", detectiveIndex: 0 }, expectedPhase: "waiting-night", actorId: detective },
      { state: { ...initial, phase: "detective-action", detectiveIndex: 0 }, expectedPhase: "waiting-night", actorId: detective },
      { state: { ...initial, phase: "detective-result", detectiveIndex: 0, detectiveTargetId: targetForInvestigation }, expectedPhase: "waiting-night", actorId: detective },
      { state: { ...initial, phase: "sniper-handoff", sniperIdsForNight: [sniper], sniperIndex: 0 }, expectedPhase: "waiting-night", actorId: sniper },
      { state: { ...initial, phase: "sniper-action", sniperIdsForNight: [sniper], sniperIndex: 0 }, expectedPhase: "waiting-night", actorId: sniper },
      { state: { ...initial, phase: "leader-handoff", leaderPromptIds: [leader], leaderPromptIndex: 0 }, expectedPhase: "waiting-day", actorId: leader },
      { state: { ...initial, phase: "leader-reveal", leaderPromptIds: [leader], leaderPromptIndex: 0 }, expectedPhase: "waiting-day", actorId: leader },
      { state: { ...initial, phase: "vote-handoff", voterIndex: leaderVoterIndex }, expectedPhase: "waiting-day", actorId: leader },
      { state: { ...initial, phase: "vote", voterIndex: leaderVoterIndex }, expectedPhase: "waiting-day", actorId: leader },
      {
        state: {
          ...initial,
          phase: "boss-revenge-action",
          aliveIds: initial.aliveIds.filter(id => id !== boss),
          pendingEliminations: [{ playerId: boss, ability: "boss-revenge" }],
          lastEliminatedIds: [boss],
          eliminationContinuation: "day-report",
        },
        expectedPhase: "waiting-night",
        actorId: boss,
      },
      {
        state: {
          ...initial,
          phase: "good-boy-action",
          aliveIds: initial.aliveIds.filter(id => id !== goodBoy),
          pendingEliminations: [{ playerId: goodBoy, ability: "good-boy" }],
          lastEliminatedIds: [goodBoy],
          eliminationContinuation: "day-report",
        },
        expectedPhase: "waiting-night",
        actorId: goodBoy,
      },
    ];

    for (const testCase of cases) {
      const spectatorId = initial.players.find(player => player.id !== testCase.actorId)!.id;
      const projection = mafiaEngine.view(testCase.state, viewFor(seatFor(testCase.state, spectatorId)));
      expect(projection.phase, testCase.state.phase).toBe(testCase.expectedPhase);
      expect(projection.currentActorId, testCase.state.phase).toBeNull();
      expect(projection.currentActorRole, testCase.state.phase).toBeNull();
      expect(projection.privateRole, testCase.state.phase).toBeNull();
      expect(projection.privateMafiaTeammateIds, testCase.state.phase).toEqual([]);
      expect(projection.privateInvestigationRole, testCase.state.phase).toBeNull();
      expect(projection.availableTargetIds, testCase.state.phase).toEqual([]);
      expect(projection.moderator, testCase.state.phase).toBeNull();
      expect(projection.publicRoleAssignments, testCase.state.phase).toBeNull();
      expect(JSON.stringify(projection), testCase.state.phase).not.toContain("good-leader");
      expect(JSON.stringify(projection), testCase.state.phase).not.toContain("detective-result");
    }
  });

  it("withholds external moderator projections during private voting and elimination handoffs", () => {
    const initial = create(9, "external", counts({
      regularMafia: 1,
      silencerMafia: 1,
      doctors: 1,
      detectives: 1,
      snipers: 1,
      goodLeaders: 1,
      goodBoys: 1,
    }), () => 0.42);
    const idFor = (role: string) => initial.assignments.find(item => item.role === role)!.playerId;
    const boss = idFor("mafia-boss");
    const goodBoy = idFor("good-boy");
    const leader = idFor("good-leader");
    const detective = idFor("detective");
    const voters = votersForPrivacy(initial);
    const leaderVoterIndex = voters.indexOf(leader);
    const moderatorSeat = initial.moderatorSeat!;
    const moderatorViewer: GameViewer = {
      deviceId: moderatorSeat.deviceId,
      seatIds: [moderatorSeat.id],
      activeSeatId: moderatorSeat.id,
    };

    const cases: { state: MafiaState; expectedPlayerPhase: string }[] = [
      { state: { ...initial, phase: "leader-handoff", leaderPromptIds: [leader], leaderPromptIndex: 0 }, expectedPlayerPhase: "waiting-day" },
      { state: { ...initial, phase: "leader-reveal", leaderPromptIds: [leader], leaderPromptIndex: 0 }, expectedPlayerPhase: "waiting-day" },
      { state: { ...initial, phase: "vote-handoff", voterIndex: leaderVoterIndex }, expectedPlayerPhase: "waiting-day" },
      { state: { ...initial, phase: "vote", voterIndex: leaderVoterIndex }, expectedPlayerPhase: "waiting-day" },
      {
        state: {
          ...initial,
          phase: "boss-revenge-handoff",
          aliveIds: initial.aliveIds.filter(id => id !== boss),
          pendingEliminations: [{ playerId: boss, ability: "boss-revenge" }],
          lastEliminatedIds: [boss],
          eliminationContinuation: "vote-result",
        },
        expectedPlayerPhase: "waiting-day",
      },
      {
        state: {
          ...initial,
          phase: "boss-revenge-action",
          aliveIds: initial.aliveIds.filter(id => id !== boss),
          pendingEliminations: [{ playerId: boss, ability: "boss-revenge" }],
          lastEliminatedIds: [boss],
          eliminationContinuation: "vote-result",
        },
        expectedPlayerPhase: "waiting-day",
      },
      {
        state: {
          ...initial,
          phase: "good-boy-handoff",
          aliveIds: initial.aliveIds.filter(id => id !== goodBoy),
          pendingEliminations: [{ playerId: goodBoy, ability: "good-boy" }],
          lastEliminatedIds: [goodBoy],
          eliminationContinuation: "vote-result",
        },
        expectedPlayerPhase: "waiting-day",
      },
      {
        state: {
          ...initial,
          phase: "good-boy-action",
          aliveIds: initial.aliveIds.filter(id => id !== goodBoy),
          pendingEliminations: [{ playerId: goodBoy, ability: "good-boy" }],
          lastEliminatedIds: [goodBoy],
          eliminationContinuation: "vote-result",
        },
        expectedPlayerPhase: "waiting-day",
      },
      {
        state: {
          ...initial,
          phase: "moderator-return",
          moderatorReturnDestination: "vote-result",
          voterIds: voters,
          voteTargetIds: voters.map(() => NO_ELIMINATION_TARGET),
          voterIndex: voters.length,
          lastEliminatedIds: [detective],
        },
        expectedPlayerPhase: "waiting-day",
      },
    ];

    for (const testCase of cases) {
      const currentActor = testCase.state.phase === "leader-handoff" || testCase.state.phase === "leader-reveal"
        ? leader
        : testCase.state.phase === "vote-handoff" || testCase.state.phase === "vote"
          ? leader
          : testCase.state.phase.startsWith("boss-revenge")
            ? boss
            : testCase.state.phase.startsWith("good-boy")
              ? goodBoy
              : null;
      const spectatorId = initial.players.find(player => player.id !== currentActor)!.id;
      const playerProjection = mafiaEngine.view(testCase.state, viewFor(seatFor(testCase.state, spectatorId)));
      expect(playerProjection.phase, testCase.state.phase).toBe(testCase.expectedPlayerPhase);
      expect(playerProjection.currentActorId, testCase.state.phase).toBeNull();
      expect(playerProjection.currentActorRole, testCase.state.phase).toBeNull();
      expect(playerProjection.availableTargetIds, testCase.state.phase).toEqual([]);
      expect(playerProjection.publicRoleAssignments, testCase.state.phase).toBeNull();

      const moderatorProjection = mafiaEngine.view(testCase.state, moderatorViewer);
      expect(moderatorProjection.phase).toBe(testCase.state.phase);
      expect(moderatorProjection.moderator).toBeNull();
      expect(moderatorProjection.currentActorRole).toBeNull();
      expect(moderatorProjection.publicRoleAssignments).toBeNull();
      expect(moderatorProjection.voteProgress).toBe(0);
      expect(moderatorProjection.requiredVotes).toBe(0);
      if (testCase.state.phase === "moderator-return") {
        expect(moderatorProjection.voteOutcome).toBeNull();
        expect(moderatorProjection.winner).toBeNull();
        expect(moderatorProjection.eliminatedIds).toEqual([]);
      }
    }
  });

  it("keeps a Mafia kill target alive when a Doctor protects that player", () => {
    let state = playAllRoleCards(create(6, "pass", counts({ doctors: 1 }), () => 0.21));
    const begin = roomAct(state, { type: "begin-night" });
    if (!begin.ok) throw new Error(begin.error.message);
    state = begin.value;
    const killer = state.nightKillerId!;
    const target = state.aliveIds.find(id => !mafiaIds(state).includes(id))!;
    state = handoffAndAct(state, { type: "submit-mafia-kill", targetId: target }, killer);
    expect(state.phase).toBe("doctor-handoff");
    const doctor = state.assignments.find(item => item.role === "doctor")!.playerId;
    state = handoffAndAct(state, { type: "submit-doctor-target", targetId: target }, doctor);
    expect(state.phase).toBe("day-report");
    expect(state.aliveIds).toContain(target);
    expect(state.nightSaved).toBe(true);
  });

  it("removes both the Sniper and a non-Mafia target when the shot is wrong", () => {
    const initial = create(6, "pass", counts({ snipers: 1 }), () => 0.31);
    const sniper = initial.assignments.find(item => item.role === "sniper")!.playerId;
    const target = initial.players.find(player =>
      player.id !== sniper && !mafiaIds(initial).includes(player.id),
    )!.id;
    const shotState: MafiaState = {
      ...initial,
      phase: "sniper-action",
      sniperIdsForNight: [sniper],
      sniperIndex: 0,
    };
    const result = act(shotState, { type: "submit-sniper-shot", targetId: target }, sniper);
    expect(result).toMatchObject({ ok: true, value: { phase: "day-report", nightSaved: false } });
    if (!result.ok) return;
    expect(result.value.aliveIds).not.toContain(sniper);
    expect(result.value.aliveIds).not.toContain(target);
    expect(result.value.sniperUsedIds).toContain(sniper);
  });

  it("chains the Boss revenge into the Good Boy choice and allows no follow-up elimination", () => {
    const initial = create(6, "external", counts({ goodBoys: 1 }));
    const boss = initial.assignments.find(item => item.role === "mafia-boss")!.playerId;
    const goodBoy = initial.assignments.find(item => item.role === "good-boy")!.playerId;
    const alive = initial.aliveIds.filter(id => id !== boss);
    const pending: MafiaState = {
      ...initial,
      phase: "boss-revenge-action",
      aliveIds: alive,
      pendingEliminations: [{ playerId: boss, ability: "boss-revenge" }],
      eliminationContinuation: "day-report",
      lastEliminatedIds: [boss],
    };
    const revenge = roomAct(pending, { type: "resolve-elimination", targetId: goodBoy });
    expect(revenge).toMatchObject({
      ok: true,
      value: {
        phase: "good-boy-handoff",
        pendingEliminations: [{ playerId: goodBoy, ability: "good-boy" }],
      },
    });
    if (!revenge.ok) return;
    const goodBoyReady = roomAct(revenge.value, { type: "advance-handoff" });
    if (!goodBoyReady.ok) throw new Error(goodBoyReady.error.message);
    const noFollowUp = roomAct(goodBoyReady.value, { type: "resolve-elimination", targetId: null });
    expect(noFollowUp).toMatchObject({
      ok: true,
      value: {
        phase: "result",
        winner: "town",
        aliveIds: alive.filter(id => id !== goodBoy),
      },
    });
  });

  it("claims the winning side's award only once and keeps state JSON-compatible", () => {
    const initial = create(5);
    const winnerIds = initial.assignments.filter(item =>
      item.role === "mafia-boss" || item.role === "mafia" || item.role === "silencer-mafia",
    ).map(item => item.playerId);
    const ended = { ...initial, phase: "result" as const, winner: "mafia" as const, winnerAwardPlayerIds: winnerIds };
    const claimed = act(ended as MafiaState, { type: "claim-winner-award" });
    expect(claimed).toMatchObject({ ok: true, value: { winnerAwardClaimed: true } });
    if (!claimed.ok) return;
    expect(act(claimed.value, { type: "claim-winner-award" })).toMatchObject({ ok: false, error: { code: "conflict" } });
    expect(serializeGameState(claimed.value)).toMatchObject({ ok: true });
  });
  it("keeps the full night ability chain private across Android and iOS endpoints", () => {
    const hostDeviceId = "android-device";
    const joiningDeviceId = "ios-device";
    const players = makePlayers(10);
    const roleCounts = counts({
      regularMafia: 1,
      silencerMafia: 1,
      doctors: 1,
      detectives: 1,
      snipers: 1,
      goodBoys: 1,
    });
    const distributedSeats = makeSeats(players.length).map((seat, index) => ({
      ...seat,
      deviceId: index % 2 === 0 ? hostDeviceId : joiningDeviceId,
    }));
    const config = {
      players,
      seats: distributedSeats,
      moderatorMode: "pass" as const,
      roleCounts,
    };
    const expected = mafiaEngine.init(config, () => 0.37);
    if (!expected.ok) throw new Error(expected.error.message);

    const playerForRole = (role: string) =>
      expected.value.assignments.find(item => item.role === role)!.playerId;
    const bossId = playerForRole("mafia-boss");
    const silencerId = playerForRole("silencer-mafia");
    const doctorId = playerForRole("doctor");
    const detectiveId = playerForRole("detective");
    const sniperId = playerForRole("sniper");
    const goodBoyId = playerForRole("good-boy");
    const citizens = expected.value.assignments
      .filter(item => item.role === "citizen")
      .map(item => item.playerId);
    const protectedCitizenId = citizens[0]!;
    const silencedCitizenId = citizens[1]!;

    const transport = new DevTransport(mafiaEngine, config, () => 0.37, distributedSeats);
    const host = transport.createEndpoint(hostDeviceId);
    const joining = transport.createEndpoint(joiningDeviceId);
    const endpointFor = (seat: Seat) => seat.deviceId === hostDeviceId ? host : joining;
    const viewerFor = (seat: Seat) => createViewerForDevice(distributedSeats, seat.deviceId, seat.id);
    const roomController = distributedSeats[0]!;
    let now = 10;

    const dispatch = (seat: Seat, action: MafiaAction) =>
      endpointFor(seat).dispatch(seat.id, action, now++);

    function expectOtherDeviceToSeeOnlyWaitingNight(currentActorId: string) {
      const currentActorSeat = distributedSeats.find(seat => seat.playerId === currentActorId)!;
      const observerSeat = distributedSeats.find(seat => seat.deviceId !== currentActorSeat.deviceId)!;
      const projection = endpointFor(observerSeat).getView(viewerFor(observerSeat));
      expect(projection).toMatchObject({
        ok: true,
        value: {
          phase: "waiting-night",
          currentActorId: null,
          currentActorRole: null,
          privateRole: null,
          privateMafiaTeammateIds: [],
          privateInvestigationRole: null,
          availableTargetIds: [],
          moderator: null,
          publicRoleAssignments: null,
        },
      });
      if (projection.ok) {
        expect(projection.value).not.toHaveProperty("mafiaTargetId");
        expect(projection.value).not.toHaveProperty("silencedTargetIds");
        expect(projection.value).not.toHaveProperty("doctorTargetIds");
        expect(projection.value).not.toHaveProperty("investigationLog");
        expect(projection.value).not.toHaveProperty("sniperShots");
        expect(projection.value).not.toHaveProperty("pendingEliminations");
        expect(projection.value).not.toHaveProperty("voteTargetIds");
        expect(projection.value).not.toHaveProperty("voterIds");
      }
    }

    function submitPrivateNightAction(
      playerId: string,
      nextActorId: string,
      handoffPhase: string,
      actionPhase: string,
      action: MafiaAction,
    ) {
      const actorSeat = distributedSeats.find(seat => seat.playerId === playerId)!;
      const endpoint = endpointFor(actorSeat);
      const viewer = viewerFor(actorSeat);
      expect(endpoint.getView(viewer)).toMatchObject({
        ok: true,
        value: { phase: handoffPhase, currentActorId: playerId },
      });
      expectOtherDeviceToSeeOnlyWaitingNight(actorSeat);

      expect(dispatch(actorSeat, { type: "advance-handoff" })).toMatchObject({ ok: true });
      expect(endpoint.getView(viewer)).toMatchObject({
        ok: true,
        value: { phase: actionPhase, currentActorId: playerId, canSubmitAction: true },
      });
      expectOtherDeviceToSeeOnlyWaitingNight(actorSeat);

      expect(dispatch(actorSeat, action)).toMatchObject({ ok: true });
      expectOtherDeviceToSeeOnlyWaitingNight(nextActorId);
    }

    expect(dispatch(roomController, { type: "start-match" })).toMatchObject({ ok: true });
    for (const seat of distributedSeats) {
      expect(dispatch(seat, { type: "reveal-role" })).toMatchObject({ ok: true });
      expect(dispatch(seat, { type: "confirm-role" })).toMatchObject({ ok: true });
      expect(dispatch(seat, { type: "advance-role-card" })).toMatchObject({ ok: true });
    }
    expect(dispatch(roomController, { type: "begin-night" })).toMatchObject({ ok: true });

    submitPrivateNightAction(
      bossId,
      silencerId,
      "mafia-handoff",
      "mafia-action",
      { type: "submit-mafia-kill", targetId: protectedCitizenId },
    );
    submitPrivateNightAction(
      silencerId,
      doctorId,
      "silencer-handoff",
      "silencer-action",
      { type: "submit-silencer-target", targetId: silencedCitizenId },
    );
    submitPrivateNightAction(
      doctorId,
      detectiveId,
      "doctor-handoff",
      "doctor-action",
      { type: "submit-doctor-target", targetId: protectedCitizenId },
    );

    const detectiveSeat = distributedSeats.find(seat => seat.playerId === detectiveId)!;
    const detectiveEndpoint = endpointFor(detectiveSeat);
    const detectiveViewer = viewerFor(detectiveSeat);
    expect(detectiveEndpoint.getView(detectiveViewer)).toMatchObject({
      ok: true,
      value: { phase: "detective-handoff", currentActorId: detectiveId },
    });
    expectOtherDeviceToSeeOnlyWaitingNight(detectiveId);
    expect(dispatch(detectiveSeat, { type: "advance-handoff" })).toMatchObject({ ok: true });
    expect(detectiveEndpoint.getView(detectiveViewer)).toMatchObject({
      ok: true,
      value: { phase: "detective-action", currentActorId: detectiveId },
    });
    expect(dispatch(detectiveSeat, {
      type: "submit-detective-target",
      targetId: bossId,
    })).toMatchObject({ ok: true });
    expect(detectiveEndpoint.getView(detectiveViewer)).toMatchObject({
      ok: true,
      value: {
        phase: "detective-result",
        currentActorId: detectiveId,
        privateInvestigationRole: "mafia-boss",
      },
    });
    expectOtherDeviceToSeeOnlyWaitingNight(detectiveId);
    expect(dispatch(detectiveSeat, { type: "close-investigation" })).toMatchObject({ ok: true });
    expectOtherDeviceToSeeOnlyWaitingNight(sniperId);

    submitPrivateNightAction(
      sniperId,
      bossId,
      "sniper-handoff",
      "sniper-action",
      { type: "submit-sniper-shot", targetId: bossId },
    );

    const bossSeat = distributedSeats.find(seat => seat.playerId === bossId)!;
    const bossEndpoint = endpointFor(bossSeat);
    const bossViewer = viewerFor(bossSeat);
    expect(bossEndpoint.getView(bossViewer)).toMatchObject({
      ok: true,
      value: { phase: "boss-revenge-handoff", currentActorId: bossId },
    });
    expectOtherDeviceToSeeOnlyWaitingNight(bossId);
    expect(dispatch(bossSeat, { type: "advance-handoff" })).toMatchObject({ ok: true });
    expect(bossEndpoint.getView(bossViewer)).toMatchObject({
      ok: true,
      value: { phase: "boss-revenge-action", currentActorId: bossId },
    });
    expectOtherDeviceToSeeOnlyWaitingNight(bossId);
    expect(dispatch(bossSeat, {
      type: "resolve-elimination",
      targetId: goodBoyId,
    })).toMatchObject({ ok: true });
    expectOtherDeviceToSeeOnlyWaitingNight(goodBoyId);

    const goodBoySeat = distributedSeats.find(seat => seat.playerId === goodBoyId)!;
    const goodBoyEndpoint = endpointFor(goodBoySeat);
    const goodBoyViewer = viewerFor(goodBoySeat);
    expect(goodBoyEndpoint.getView(goodBoyViewer)).toMatchObject({
      ok: true,
      value: { phase: "good-boy-handoff", currentActorId: goodBoyId },
    });
    expectOtherDeviceToSeeOnlyWaitingNight(goodBoyId);
    expect(dispatch(goodBoySeat, { type: "advance-handoff" })).toMatchObject({ ok: true });
    expect(goodBoyEndpoint.getView(goodBoyViewer)).toMatchObject({
      ok: true,
      value: { phase: "good-boy-action", currentActorId: goodBoyId },
    });
    expectOtherDeviceToSeeOnlyWaitingNight(goodBoyId);
    expect(dispatch(goodBoySeat, {
      type: "resolve-elimination",
      targetId: null,
    })).toMatchObject({ ok: true });

    const finalView = host.getView(viewerFor(roomController));
    expect(finalView).toMatchObject({
      ok: true,
      value: {
        phase: "day-report",
        nightSaved: true,
        currentActorId: null,
      },
    });
    if (finalView.ok) {
      expect(finalView.value.aliveIds).toContain(protectedCitizenId);
      expect(finalView.value.aliveIds).not.toContain(bossId);
      expect(finalView.value.aliveIds).not.toContain(goodBoyId);
      expect(finalView.value.eliminatedIds).toContain(bossId);
      expect(finalView.value.eliminatedIds).toContain(goodBoyId);
    }
    expect(transport.revision).toBeGreaterThan(20);
  });

});
