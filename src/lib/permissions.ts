import type { DocumentCapabilities, DocumentRole, SharePermission } from "./types";

export interface PermissionResolutionInput {
  userId: string | null | undefined;
  ownerId: string | null | undefined;
  sharePermission?: SharePermission | string | null | undefined;
}

const CAPABILITIES_BY_ROLE: Record<DocumentRole, DocumentCapabilities> = {
  owner: {
    role: "owner",
    canRead: true,
    canEdit: true,
    canShare: true,
    canDelete: true,
    isOwner: true,
  },
  editor: {
    role: "editor",
    canRead: true,
    canEdit: true,
    canShare: false,
    canDelete: false,
    isOwner: false,
  },
  viewer: {
    role: "viewer",
    canRead: true,
    canEdit: false,
    canShare: false,
    canDelete: false,
    isOwner: false,
  },
  none: {
    role: "none",
    canRead: false,
    canEdit: false,
    canShare: false,
    canDelete: false,
    isOwner: false,
  },
};

export function isValidSharePermission(value: unknown): value is SharePermission {
  return value === "viewer" || value === "editor";
}

/**
 * Single source of truth for document access capabilities across server actions,
 * route handlers, and client UI. Mirrors PostgreSQL RLS policies 1:1.
 */
export function resolveDocumentPermissions({
  userId,
  ownerId,
  sharePermission,
}: PermissionResolutionInput): DocumentCapabilities {
  if (!userId || !ownerId) {
    return CAPABILITIES_BY_ROLE.none;
  }

  if (userId === ownerId) {
    return CAPABILITIES_BY_ROLE.owner;
  }

  if (isValidSharePermission(sharePermission)) {
    return CAPABILITIES_BY_ROLE[sharePermission];
  }

  return CAPABILITIES_BY_ROLE.none;
}

export function getCapabilitiesForRole(role: DocumentRole): DocumentCapabilities {
  return CAPABILITIES_BY_ROLE[role];
}
