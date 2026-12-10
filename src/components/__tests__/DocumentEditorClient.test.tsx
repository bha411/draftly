import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DocumentEditorClient } from "@/components/DocumentEditorClient";
import { getCapabilitiesForRole } from "@/lib/permissions";
import type { DocumentRecord } from "@/lib/types";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: vi.fn(),
  }),
}));

const sampleDocument: DocumentRecord = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  title: "Architecture Spec",
  content: {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Initial document body" }],
      },
    ],
  },
  owner_id: "11111111-1111-4111-8111-111111111111",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

describe("DocumentEditorClient role enforcement & dirty navigation guard", () => {
  beforeEach(() => {
    pushMock.mockReset();
  });

  it("enforces read-only mode for viewer role (no toolbar, no title input, no Share/Save buttons)", () => {
    render(
      <DocumentEditorClient
        initialDocument={sampleDocument}
        capabilities={getCapabilitiesForRole("viewer")}
        ownerProfile={{
          id: sampleDocument.owner_id,
          email: "owner@example.com",
          full_name: "Doc Owner",
        }}
      />
    );

    expect(
      screen.getByText(/View-only access — you can read this document/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Document title")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Share/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Save$/i })).not.toBeInTheDocument();
  });

  it("renders editor controls for owner and prompts confirmation on back-navigation when dirty", () => {
    render(
      <DocumentEditorClient
        initialDocument={sampleDocument}
        capabilities={getCapabilitiesForRole("owner")}
        ownerProfile={{
          id: sampleDocument.owner_id,
          email: "owner@example.com",
          full_name: "Doc Owner",
        }}
      />
    );

    expect(screen.getByRole("toolbar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Share/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Save$/i })).toBeInTheDocument();

    const titleInput = screen.getByLabelText("Document title");
    fireEvent.change(titleInput, { target: { value: "Updated Spec" } });

    expect(screen.getByText("Saving...")).toBeInTheDocument();

    // Clicking Dashboard while dirty opens confirmation modal instead of navigating away
    fireEvent.click(screen.getByRole("button", { name: /Dashboard/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });
});
