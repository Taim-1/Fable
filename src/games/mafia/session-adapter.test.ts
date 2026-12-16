import { describe, expect, it } from "vitest";
import type { Player } from "@/domain/types";
import { serializeGameState } from "@/core/game-engine";
import {
  createMafiaSession,
  dispatchMafiaAction,
  getMafiaSessionView,
  restoreMafiaSession,
} from "./session-adapter";
import { defaultMafiaRoleCounts, type MafiaRoleCounts } from "./rules";

const playerList: readonly Player[] = Array.from({ length: 6 }, (_, index) => ({
  id: "p" + (index + 1),
  name: "Player " + (index + 1),
}));

function counts(overrides: Partial<MafiaRoleCounts> = {}): MafiaRoleCounts {
  return { regularMafia: 0, silencerMafia: 0, doctors: 0, detectives: 0, snipers: 0, goodLeaders: 0, goodBoys: 0, ...overrides };
}

describe("Mafia session adapter", () => {
  it("creates Pass & Play seats for every player on one device", () => {
    const created = createMafiaSession(playerList, "pass", defaultMafiaRoleCounts(playerList.length), () => 0.3);
    expect(created).toMatchObject({
      ok: true,
      value: {
        phase: "intro",
        moderatorSeat: null,
      },
    });
    if (!created.ok) return;
    expect(created.value.seats).toHaveLength(playerList.length);
    expect(created.value.seats.map(seat => seat.playerId)).toEqual(playerList.map(player => player.id));
    expect(created.value.seats.every(seat => seat.deviceId === "fable-pass-and-play")).toBe(true);
  });

  it("creates a distinct explicit moderator seat in External mode", () => {
    const created = createMafiaSession(playerList, "external", counts(), () => 0.3);
    expect(created).toMatchObject({
      ok: true,
      value: {
        moderatorMode: "external",
        moderatorSeat: {
          id: "fable-external-moderator-seat",
          playerId: "fable-external-moderator",
          deviceId: "fable-pass-and-play",
        },
      },
    });
  });

  it("restores a legacy private Detective checkpoint without rerolling roles", () => {
    const roleCounts = counts({ detectives: 1 });
    const seed = () => 0.37;
    const initial = createMafiaSession(playerList, "pass", roleCounts, seed);
    if (!initial.ok) throw new Error(initial.error.message);
    const detective = initial.value.assignments.find(item => item.role === "detective")!.playerId;
    const target = playerList.find(player => player.id !== detective)!.id;
    const restored = restoreMafiaSession(playerList, "pass", roleCounts, seed, {
      phase: "detective-result",
      round: 2,
      roleIndex: 5,
      alive: playerList.map(player => player.id),
      mafiaTarget: "p2",
      silencedTargets: ["p3"],
      silencerIndex: 0,
      doctorTargets: ["p4"],
      doctorIndex: 0,
      detectiveTarget: target,
      detectiveIndex: 0,
      investigationLog: [],
      sniperShots: [],
      sniperUsedIds: [],
      snipersForNight: [],
      sniperIndex: 0,
      revealedGoodLeaderIds: [],
      leaderPromptIds: [],
      leaderPromptIndex: 0,
      pendingLeaderVote: null,
      pendingEliminations: [],
      eliminationContinuation: "day-report",
      voterIndex: 0,
      votes: [],
      voteVoters: [],
      winner: null,
      awardClaimed: false,
    });
    expect(restored).toMatchObject({
      ok: true,
      value: {
        phase: "detective-result",
        round: 2,
        detectiveTargetId: target,
        mafiaTargetId: "p2",
        silencedTargetIds: ["p3"],
        doctorTargetIds: ["p4"],
      },
    });
    if (!restored.ok) return;
    expect(restored.value.assignments).toEqual(initial.value.assignments);
    const detectiveSeat = restored.value.seats.find(seat => seat.playerId === detective)!;
    const otherSeat = restored.value.seats.find(seat => seat.playerId !== detective)!;
    expect(getMafiaSessionView(restored.value, detectiveSeat).privateInvestigationRole)
      .toBe(restored.value.assignments.find(item => item.playerId === target)!.role);
    expect(getMafiaSessionView(restored.value, otherSeat).privateInvestigationRole).toBeNull();
    expect(serializeGameState(restored.value)).toMatchObject({ ok: true });
  });

  it("rejects unknown players and mismatched vote arrays in legacy checkpoints", () => {
    const invalid = restoreMafiaSession(playerList, "pass", counts(), () => 0, {
      phase: "vote",
      round: 1,
      roleIndex: 0,
      alive: playerList.map(player => player.id),
      mafiaTarget: "",
      silencedTargets: [],
      silencerIndex: 0,
      doctorTargets: [],
      doctorIndex: 0,
      detectiveTarget: "",
      detectiveIndex: 0,
      investigationLog: [],
      sniperShots: [],
      sniperUsedIds: [],
      snipersForNight: [],
      sniperIndex: 0,
      revealedGoodLeaderIds: [],
      leaderPromptIds: [],
      leaderPromptIndex: 0,
      pendingLeaderVote: null,
      pendingEliminations: [],
      eliminationContinuation: "day-report",
      voterIndex: 1,
      votes: ["unknown"],
      voteVoters: [],
      winner: null,
      awardClaimed: false,
    });
    expect(invalid).toMatchObject({ ok: false, error: { code: "invalid-state" } });
  });

  it("restores the no-elimination ballot and its result", () => {
    const restored = restoreMafiaSession(playerList, "pass", counts(), () => 0, {
      phase: "vote-result",
      round: 1,
      roleIndex: 0,
      alive: playerList.map(player => player.id),
      mafiaTarget: "",
      silencedTargets: [],
      silencerIndex: 0,
      doctorTargets: [],
      doctorIndex: 0,
      detectiveTarget: "",
      detectiveIndex: 0,
      investigationLog: [],
      sniperShots: [],
      sniperUsedIds: [],
      snipersForNight: [],
      sniperIndex: 0,
      revealedGoodLeaderIds: [],
      leaderPromptIds: [],
      leaderPromptIndex: 0,
      pendingLeaderVote: null,
      pendingEliminations: [],
      eliminationContinuation: "vote-result",
      voterIndex: playerList.length,
      votes: Array.from({ length: playerList.length }, () => "__fable_no_elimination__"),
      voteVoters: playerList.map(player => player.id),
      winner: null,
      awardClaimed: false,
    });
    expect(restored).toMatchObject({
      ok: true,
      value: {
        phase: "vote-result",
        voteOutcome: { winnerId: null, tied: false, noElimination: true },
      },
    });
  });

  it("restores a pending External Moderator phone-return checkpoint", () => {
    const restored = restoreMafiaSession(playerList, "external", counts(), () => 0, {
      phase: "moderator-return",
      round: 2,
      roleIndex: 0,
      alive: playerList.map(player => player.id),
      mafiaTarget: "",
      silencedTargets: [],
      silencerIndex: 0,
      doctorTargets: [],
      doctorIndex: 0,
      detectiveTarget: "",
      detectiveIndex: 0,
      investigationLog: [],
      sniperShots: [],
      sniperUsedIds: [],
      snipersForNight: [],
      sniperIndex: 0,
      revealedGoodLeaderIds: [],
      leaderPromptIds: [],
      leaderPromptIndex: 0,
      pendingLeaderVote: null,
      pendingEliminations: [],
      eliminationContinuation: "vote-result",
      moderatorReturnDestination: "result",
      voterIndex: playerList.length,
      votes: Array.from({ length: playerList.length }, () => "__fable_no_elimination__"),
      voteVoters: playerList.map(player => player.id),
      winner: "town",
      awardClaimed: false,
    });
    expect(restored).toMatchObject({
      ok: true,
      value: {
        phase: "moderator-return",
        moderatorReturnDestination: "result",
        winner: "town",
      },
    });
  });

  it("dispatches a role-card action through the engine and keeps the player's view private", () => {
    const created = createMafiaSession(playerList, "pass", counts(), () => 0);
    if (!created.ok) return;
    const started = dispatchMafiaAction(created.value, created.value.seats[0]!, { type: "start-match" }, 10);
    if (!started.ok) return;
    const revealed = dispatchMafiaAction(started.value, started.value.seats[0]!, { type: "reveal-role" }, 11);
    if (!revealed.ok) return;
    const confirmed = dispatchMafiaAction(revealed.value, revealed.value.seats[0]!, { type: "confirm-role" }, 12);
    if (!confirmed.ok) return;
    const active = getMafiaSessionView(confirmed.value, confirmed.value.seats[0]!);
    const other = getMafiaSessionView(confirmed.value, confirmed.value.seats[1]!);
    expect(active.privateRole).toBe(confirmed.value.assignments[0]!.role);
    expect(other.privateRole).toBeNull();
    expect(JSON.stringify(other)).not.toContain(confirmed.value.assignments[0]!.role);
  });
});
