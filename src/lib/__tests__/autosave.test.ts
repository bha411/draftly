import { describe, expect, it } from "vitest";
import {
  completeSaveRevision,
  createInitialAutosaveState,
  failSaveRevision,
  hasPendingUnsavedChanges,
  markRevisionDirty,
  startSaveRevision,
} from "@/lib/autosave";

describe("monotonic revision autosave race-condition state machine", () => {
  it("does not flip to Saved when an older save finishes while a newer revision is pending or in-flight", () => {
    let state = createInitialAutosaveState("2026-01-01T00:00:00.000Z");

    // Edit 1 -> rev 1 starts saving
    const dirty1 = markRevisionDirty(state);
    state = startSaveRevision(dirty1.state, dirty1.revision);
    expect(state.latestRevision).toBe(1);
    expect(state.status).toBe("saving");
    expect(hasPendingUnsavedChanges(state)).toBe(true);

    // Edit 2 happens while rev 1 is still in-flight
    const dirty2 = markRevisionDirty(state);
    state = startSaveRevision(dirty2.state, dirty2.revision);
    expect(state.latestRevision).toBe(2);
    expect(state.inFlightRevisions).toEqual([1, 2]);

    // Rev 1 resolves first -> status MUST remain 'saving'
    state = completeSaveRevision(state, 1, "2026-01-01T00:00:01.000Z");
    expect(state.lastSavedRevision).toBe(1);
    expect(state.status).toBe("saving");
    expect(hasPendingUnsavedChanges(state)).toBe(true);

    // Rev 2 resolves -> now all caught up -> status becomes 'saved'
    state = completeSaveRevision(state, 2, "2026-01-01T00:00:02.000Z");
    expect(state.lastSavedRevision).toBe(2);
    expect(state.lastSavedAt).toBe("2026-01-01T00:00:02.000Z");
    expect(state.status).toBe("saved");
    expect(hasPendingUnsavedChanges(state)).toBe(false);
  });

  it("ignores stale older responses (success or failure) after a newer revision already saved", () => {
    let state = createInitialAutosaveState("2026-01-01T00:00:00.000Z");

    const d1 = markRevisionDirty(state);
    state = startSaveRevision(d1.state, d1.revision);

    const d2 = markRevisionDirty(state);
    state = startSaveRevision(d2.state, d2.revision);

    // Rev 2 finishes FIRST
    state = completeSaveRevision(state, 2, "2026-01-01T00:00:05.000Z");
    expect(state.lastSavedRevision).toBe(2);
    expect(state.lastSavedAt).toBe("2026-01-01T00:00:05.000Z");
    // Still waiting for rev 1 to settle in-flight, or if rev 1 arrives late:
    // Rev 1 resolves LATE with an older timestamp -> MUST NOT overwrite newer timestamp
    state = completeSaveRevision(state, 1, "2026-01-01T00:00:01.000Z");
    expect(state.lastSavedRevision).toBe(2);
    expect(state.lastSavedAt).toBe("2026-01-01T00:00:05.000Z");
    expect(state.status).toBe("saved");

    // Simulate another pair where rev 3 fails late after rev 4 already succeeded
    const d3 = markRevisionDirty(state);
    state = startSaveRevision(d3.state, d3.revision);
    const d4 = markRevisionDirty(state);
    state = startSaveRevision(d4.state, d4.revision);

    state = completeSaveRevision(state, 4, "2026-01-01T00:00:10.000Z");
    state = failSaveRevision(state, 3, "Timed out");

    expect(state.lastSavedRevision).toBe(4);
    expect(state.status).toBe("saved");
    expect(state.errorMessage).toBeNull();
  });

  it("surfaces error state on latest failure, preserves dirty state, and recovers on retry", () => {
    let state = createInitialAutosaveState("2026-01-01T00:00:00.000Z");

    const d1 = markRevisionDirty(state);
    state = startSaveRevision(d1.state, d1.revision);
    state = failSaveRevision(state, 1, "Network disconnected");

    expect(state.status).toBe("error");
    expect(state.errorMessage).toBe("Network disconnected");
    expect(hasPendingUnsavedChanges(state)).toBe(true);

    // Retry rev 1
    state = startSaveRevision(state, 1);
    expect(state.status).toBe("saving");
    state = completeSaveRevision(state, 1, "2026-01-01T00:00:08.000Z");
    expect(state.status).toBe("saved");
    expect(state.errorMessage).toBeNull();
    expect(hasPendingUnsavedChanges(state)).toBe(false);
  });
});
