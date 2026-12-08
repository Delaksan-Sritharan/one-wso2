// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.setConfig({ testTimeout: 20_000 });

const mocks = vi.hoisted(() => ({ remove: vi.fn(), onNotice: vi.fn() }));
vi.mock("./useStructureAdmin", () => ({ useDeleteSection: () => ({ mutateAsync: mocks.remove, isPending: false }) }));
vi.mock("./useHomeUsage", () => ({ useHomeUsage: () => ({ isPending: false, isError: false, data: [] }) }));
vi.mock("./ContentEditorDialog", () => ({ default: (p: { fixedSection?: { id: number; label: string } }) => <div>{`Add content dialog for ${p.fixedSection?.label} (${p.fixedSection?.id})`}</div> }));
vi.mock("./SectionContentsOrder", () => ({ default: (p: { section: { title: string; sectionId: number }; onClose: () => void }) => <div>{`Reorder dialog for ${p.section.title} (${p.section.sectionId})`}<button type="button" onClick={p.onClose}>close reorder</button></div> }));
vi.mock("./SectionDialog", () => ({ default: (p: { section: { title: string } | null; routeId: number }) => <div>{`Edit section dialog for ${p.section?.title} on page ${p.routeId}`}</div> }));

import SectionAdminRow from "./SectionAdminRow";
import type { FlightDeckSection } from "../api/flightDeckTypes";

const section = (over: Partial<FlightDeckSection> = {}): FlightDeckSection => ({ sectionId: 7, title: "Decks", sectionType: "section", sectionOrder: 1, ...over });
const renderRow = (s = section()) => render(<SectionAdminRow section={s} admin={{ routeId: 3, pageName: "Products", onNotice: mocks.onNotice }} />);

beforeEach(() => {
  [mocks.remove, mocks.onNotice].forEach((m) => m.mockReset());
  mocks.remove.mockResolvedValue(undefined);
});

describe("the admin row of a section", () => {
  it("adds a content to this section, with the section already chosen", async () => {
    renderRow();
    await userEvent.click(screen.getByRole("button", { name: "Add content to Decks" }));
    expect(screen.getByText("Add content dialog for Decks (7)")).toBeInTheDocument();
  });

  it("puts the contents of this section in order, with the section already chosen", async () => {
    renderRow();
    await userEvent.click(screen.getByRole("button", { name: "Reorder the contents of Decks" }));
    expect(screen.getByText("Reorder dialog for Decks (7)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "close reorder" }));
    expect(screen.queryByText(/Reorder dialog for/)).not.toBeInTheDocument();
  });

  it("edits the section, which is on the page it was given", async () => {
    renderRow();
    await userEvent.click(screen.getByRole("button", { name: "Edit the section Decks" }));
    expect(screen.getByText("Edit section dialog for Decks on page 3")).toBeInTheDocument();
  });

  it("doesn't offer to add content to an image section, which has none", () => {
    renderRow(section({ sectionType: "image" }));
    expect(screen.queryByRole("button", { name: /Add content/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reorder the contents/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit the section Decks" })).toBeInTheDocument();
  });

  it("asks before deleting, then deletes and says so", async () => {
    renderRow();
    await userEvent.click(screen.getByRole("button", { name: "Delete the section Decks" }));
    expect(screen.getByText(/“Decks” will be deleted, with every content in it\./)).toBeInTheDocument();
    expect(mocks.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(mocks.remove).toHaveBeenCalledWith({ sectionId: 7 });
    await waitFor(() => expect(mocks.onNotice).toHaveBeenCalledWith("Section deleted.", "success"));
  });

  it("stays open and says why when the delete is refused", async () => {
    mocks.remove.mockRejectedValueOnce(new Error("nope"));
    renderRow();
    await userEvent.click(screen.getByRole("button", { name: "Delete the section Decks" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Couldn't delete it. Try again.")).toBeInTheDocument();
    expect(mocks.onNotice).not.toHaveBeenCalled();
  });
});
