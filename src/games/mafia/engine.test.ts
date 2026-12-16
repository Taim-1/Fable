import { describe, expect, it } from "vitest";
import { serializeGameState } from "@/core/game-engine";
import type { GameViewer, Seat } from "@/core/seat";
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
    const target = initial.aliveIds.find(id => id !== detective)!;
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
    expect(JSON.stringify(playerView)).not.toContain(target);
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
    const initial = create(7, "external", counts({ regularMafia: 1, silencerMafia: 1 }));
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
        .toMatchObject({ ok: false, error: { code: "not-authoriz  it("lets the Good Leader privately confirm a verbal reveal on any ballot without being targeted", () => {
    const initial = create(6, "pass", counts({ goodLeaders: 1 }));
    const leader = initial.assignments.find(item => item.role === "good-leader")!.playerId;
    const citizens = initial.assignments.filter(item => item.role === "citizen").map(item => item.playerId);
    const mafiaBoss = initial.assignments.find(item => item.role === "mafia-boss")!.playerId;
    const voterIds = voters(initial);
    let current: MafiaState = {
      ...initial,
      phase: "vote-handoff",
      voterIds: [],
      voteTargetIds: [],
      voterIndex: 0,
    };

    for (let index = 0; index < voterIds.length; index += 1) {
      const voter = voterIds[index]!;
      const handoff = act(current, { type: "advance-handoff" }, voter, 600 + index * 2);
      if (!handoff.ok) throw new Error(handoff.error.message);
      current = handoff.value;

      if (voter === leader) {
        const leaderView = mafiaEngine.view(current, viewFor(seatFor(current, leader)));
        const otherPlayer = voterIds.find(id => id !== leader)!;
        const otherView = mafiaEngine.view(current, viewFor(seatFor(current, otherPlayer)));
        expect(leaderView).toMatchObject({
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
      }

      const targetId = voter === leader || voter === citizens[0] ? mafiaBoss : citizens[0]!;
      const result = act(current, {
        type: "submit-day-vote",
        targetId,
        ...(voter === leader ? { declaredGoodLeaderAloud: true } : {}),
      }, voter, 601 + index * 2);
      if (!result.ok) throw new Error(result.error.message);
      current = result.value;
      if (voter === leader) {
        expect(current.revealedGoodLeaderIds).toContain(leader);
        expect(current.phase === "leader-reveal" || current.phase === "leader-handoff").toBe(false);
      }
    }

    expect(current.voteOutcome).toMatchObject({ winnerId: mafiaBoss, tied: false });
    expect(current.revealedGoodLeaderIds).toEqual([leader]);
    expect(current.winner).toBe("town");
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
      const targetId = voter === leader || voter === citizens[3] ? citizens[0]! : leader;
      const result = mafiaEngine.reduce(current, { type: "submit-day-vote", targetId }, {
        seat: current.moderatorSeat!,
        now: 700 + current.voterIndex,
      });
      if (!result.ok) throw new Error(result.error.message);
      current = result.value;
    }

    expect(current.phase).toBe("vote-result");
    expect(current.voteOutcome).toMatchObject({ winnerId: leader, tied: false });
    expect(current.revealedGoodLeaderIds).toEqual([]);
  });

  it("keeps a voluntary Good Leader declaration active in later rounds without revealing again", () => {
    const initial = create(6, "pass", counts({ goodLeaders: 1 }));
    const leader = initial.assignments.find(item => item.role === "good-leader")!.playerId;
    const citizens = initial.assignments.filter(item => item.role === "citizen").map(item => item.playerId);
    const mafiaBoss = initial.assignments.find(item => item.role === "mafia-boss")!.playerId;
    const voterIds = voters(initial);
    let firstRound: MafiaState = {
      ...initial,
      phase: "vote-handoff",
      voterIds: [],
      voteTargetIds: [],
      voterIndex: 0,
    };

    for (const voter of voterIds) {
      const handoff = act(firstRound, { type: "advance-handoff" }, voter, 800 + firstRound.voterIndex * 2);
      if (!handoff.ok) throw new Error(handoff.error.message);
      const vote = act(handoff.value, {
        type: "submit-day-vote",
        targetId: NO_ELIMINATION_TARGET,
        ...(voter === leader ? { declaredGoodLeaderAloud: true } : {}),
      }, voter, 801 + firstRound.voterIndex * 2);
      if (!vote.ok) throw new Error(vote.error.message);
      firstRound = vote.value;
    }
    expect(firstRound).toMatchObject({
      phase: "vote-result",
      voteOutcome: { noElimination: true },
      revealedGoodLeaderIds: [leader],
    });

    const nextNight = roomAct(firstRound, { type: "advance-vote-result" }, 850);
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
      const handoff = act(secondRound, { type: "advance-handoff" }, voter, 900 + secondRound.voterIndex * 2);
      if (!handoff.ok) throw new Error(handoff.error.message);
      if (voter === leader) {
        const leaderView = mafiaEngine.view(handoff.value, viewFor(seatFor(handoff.value, leader)));
        expect(leaderView).toMatchObject({
          canDeclareGoodLeaderAloud: false,
          goodLeaderDeclarationConfirmed: true,
        });
      }
      const targetId = voter === leader || voter === citizens[0] ? mafiaBoss : citizens[0]!;
      const vote = act(handoff.value, { type: "submit-day-vote", targetId }, voter, 901 + secondRound.voterIndex * 2);
      if (!vote.ok) throw new Error(vote.error.message);
      secondRound = vote.value;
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
    expect(moderatorView.moderator).not.toHaveProperty("voterIds");
    expect(moderatorView.moderator).not.toHaveProperty("voteTargetIds");
    expect(moderatorView.voteProgress).toBe(1);
  });

     },
    });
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
        phase: "good-boy-action",
        pendingEliminations: [{ playerId: goodBoy, ability: "good-boy" }],
      },
    });
    if (!revenge.ok) return;
    const noFollowUp = roomAct(revenge.value, { type: "resolve-elimination", targetId: null });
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
});
