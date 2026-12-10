import { describe, expect, it } from "vitest";
import {
  getCapabilitiesForRole,
  isValidSharePermission,
  resolveDocumentPermissions,
} from "@/lib/permissions";

describe("resolveDocumentPermissions", () => {
  const ownerId = "11111111-1111-4111-8111-111111111111";
  const otherUserId = "22222222-2222-4222-8222-222222222222";

  it("grants full owner capabilities when userId matches ownerId", () => {
    const caps = resolveDocumentPermissions({
      userId: ownerId,
      ownerId,
      sharePermission: null,
    });

    expect(caps).toEqual({
      role: "owner",
      canRead: true,
      canEdit: true,
      canShare: true,
      canDelete: true,
      isOwner: true,
    });
  });

  it("keeps owner capabilities even if a lower sharePermission is passed", () => {
    const caps = resolveDocumentPermissions({
      userId: ownerId,
      ownerId,
      sharePermission: "viewer",
    });

    expect(caps.role).toBe("owner");
    expect(caps.canShare).toBe(true);
    expect(caps.canDelete).toBe(true);
  });

  it("grants read/edit but denies share/delete for editor role", () => {
    const caps = resolveDocumentPermissions({
      userId: otherUserId,
      ownerId,
      sharePermission: "editor",
    });

    expect(caps).toEqual({
      role: "editor",
      canRead: true,
      canEdit: true,
      canShare: false,
      canDelete: false,
      isOwner: false,
    });
  });

  it("grants read-only capabilities for viewer role", () => {
    const caps = resolveDocumentPermissions({
      userId: otherUserId,
      ownerId,
      sharePermission: "viewer",
    });

    expect(caps).toEqual({
      role: "viewer",
      canRead: true,
      canEdit: false,
      canShare: false,
      canDelete: false,
      isOwner: false,
    });
  });

  it("denies all capabilities for unauthorized users without a share", () => {
    const caps = resolveDocumentPermissions({
      userId: otherUserId,
      ownerId,
      sharePermission: null,
    });

    expect(caps).toEqual({
      role: "none",
      canRead: false,
      canEdit: false,
      canShare: false,
      canDelete: false,
      isOwner: false,
    });
  });

  it("denies all capabilities for invalid permission strings or missing IDs", () => {
    expect(
      resolveDocumentPermissions({
        userId: otherUserId,
        ownerId,
        sharePermission: "admin",
      }).role
    ).toBe("none");

    expect(
      resolveDocumentPermissions({
        userId: null,
        ownerId,
        sharePermission: "editor",
      }).role
    ).toBe("none");

    expect(
      resolveDocumentPermissions({
        userId: otherUserId,
        ownerId: undefined,
        sharePermission: "editor",
      }).role
    ).toBe("none");
  });

  it("validates share permission strings and maps role capabilities", () => {
    expect(isValidSharePermission("viewer")).toBe(true);
    expect(isValidSharePermission("editor")).toBe(true);
    expect(isValidSharePermission("owner")).toBe(false);
    expect(isValidSharePermission("admin")).toBe(false);

    expect(getCapabilitiesForRole("viewer").canEdit).toBe(false);
    expect(getCapabilitiesForRole("editor").canEdit).toBe(true);
    expect(getCapabilitiesForRole("none").canRead).toBe(false);
  });
});
