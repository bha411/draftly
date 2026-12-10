export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

export interface AutosaveState {
  latestRevision: number;
  lastSavedRevision: number;
  inFlightRevisions: number[];
  status: AutosaveStatus;
  errorMessage: string | null;
  lastSavedAt: string | null;
}

export function createInitialAutosaveState(
  initialUpdatedAt: string | null = null
): AutosaveState {
  return {
    latestRevision: 0,
    lastSavedRevision: 0,
    inFlightRevisions: [],
    status: "idle",
    errorMessage: null,
    lastSavedAt: initialUpdatedAt,
  };
}

export function hasPendingUnsavedChanges(state: AutosaveState): boolean {
  return state.latestRevision > state.lastSavedRevision;
}

/**
 * Marks local state dirty with a new monotonically increasing revision.
 */
export function markRevisionDirty(state: AutosaveState): {
  state: AutosaveState;
  revision: number;
} {
  const nextRevision = state.latestRevision + 1;
  return {
    revision: nextRevision,
    state: {
      ...state,
      latestRevision: nextRevision,
      status: "saving",
      errorMessage: null,
    },
  };
}

/**
 * Records that a network save for `revision` has started.
 */
export function startSaveRevision(
  state: AutosaveState,
  revision: number
): AutosaveState {
  const inFlight = state.inFlightRevisions.includes(revision)
    ? state.inFlightRevisions
    : [...state.inFlightRevisions, revision];

  return {
    ...state,
    inFlightRevisions: inFlight,
    status: "saving",
    errorMessage: null,
  };
}

/**
 * Records a successful save response for `revision`.
 * If a newer revision is already pending or in-flight, keeps status as `saving`
 * and prevents older responses from overwriting a newer `lastSavedAt` timestamp.
 */
export function completeSaveRevision(
  state: AutosaveState,
  revision: number,
  updatedAt?: string | null
): AutosaveState {
  const remainingInFlight = state.inFlightRevisions.filter((r) => r !== revision);
  const isNewerCompletion = revision > state.lastSavedRevision;
  const nextLastSavedRevision = Math.max(state.lastSavedRevision, revision);

  const nextLastSavedAt =
    isNewerCompletion && updatedAt ? updatedAt : state.lastSavedAt;

  const allCaughtUp = nextLastSavedRevision >= state.latestRevision;

  let nextStatus: AutosaveStatus;
  if (allCaughtUp) {
    nextStatus = "saved";
  } else if (state.status === "error" && remainingInFlight.length === 0 && !isNewerCompletion) {
    nextStatus = "error";
  } else {
    nextStatus = "saving";
  }

  return {
    ...state,
    inFlightRevisions: remainingInFlight,
    lastSavedRevision: nextLastSavedRevision,
    lastSavedAt: nextLastSavedAt,
    status: nextStatus,
    errorMessage: allCaughtUp ? null : state.errorMessage,
  };
}

/**
 * Records a failed save attempt for `revision`.
 * Stale failures (when a newer revision has already saved or is still in-flight)
 * are ignored so they do not clobber newer saved/saving state.
 */
export function failSaveRevision(
  state: AutosaveState,
  revision: number,
  errorMessage: string
): AutosaveState {
  const remainingInFlight = state.inFlightRevisions.filter((r) => r !== revision);

  // If a newer revision already succeeded, ignore this stale failure.
  if (revision <= state.lastSavedRevision) {
    const isCaughtUp = state.lastSavedRevision >= state.latestRevision;
    return {
      ...state,
      inFlightRevisions: remainingInFlight,
      status: isCaughtUp ? "saved" : state.status,
      errorMessage: isCaughtUp ? null : state.errorMessage,
    };
  }

  // If a newer revision is still in-flight, keep saving status until it settles.
  const hasNewerInFlight = remainingInFlight.some((r) => r > revision);
  if (hasNewerInFlight) {
    return {
      ...state,
      inFlightRevisions: remainingInFlight,
      status: "saving",
    };
  }

  return {
    ...state,
    inFlightRevisions: remainingInFlight,
    status: "error",
    errorMessage: errorMessage || "Failed to save changes.",
  };
}
