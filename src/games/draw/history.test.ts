import { describe, expect, it } from "vitest";
import { appendDrawingHistory, DRAWING_HISTORY_LIMIT } from "./history";

describe("drawing history memory bound", () => {
  it("keeps only the newest eight full-canvas snapshots", () => {
    const history: number[] = [];
    for (let snapshot = 1; snapshot <= 12; snapshot += 1) {
      appendDrawingHistory(history, snapshot);
    }
    expect(DRAWING_HISTORY_LIMIT).toBe(8);
    expect(history).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
  });
});
