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

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Journey } from "../journey/journeyTypes";

// Stand-ins for the data hooks: they pull Asgardeo in, which does not resolve under vitest's ESM loader.
const mocks = vi.hoisted(() => ({
  gate: { isAdmin: false, isError: false, retry: vi.fn() },
  query: { isPending: false, isError: false, data: null as unknown, refetch: () => undefined },
  editor: {
    pending: false, error: null as Error | null, reset: () => undefined,
    saveSections: vi.fn(() => Promise.resolve()), addStage: vi.fn(() => Promise.resolve()), updateStage: vi.fn(() => Promise.resolve()),
    removeStage: vi.fn(() => Promise.resolve()), orderStages: vi.fn(() => Promise.resolve()), setMaterials: vi.fn(() => Promise.resolve()), setStatus: vi.fn(() => Promise.resolve()),
  },
}));
vi.mock("../admin/useFlightDeckAdminGate", () => ({ useFlightDeckAdminGate: () => mocks.gate }));
vi.mock("../api/useJourney", () => ({ useJourney: () => mocks.query, useJourneyEditor: () => mocks.editor }));
vi.mock("../admin/useAdminContent", () => ({ useAdminContentPicker: () => ({ isPending: false, isError: false, data: { pages: [{ items: [{ contentId: 7, description: "Sample deck", contentType: "slides" }] }] }, hasNextPage: false }) }));

import JourneyPage from "./JourneyPage";

const stage = (key: string, over = {}) => ({ key, number: "1", title: key, question: null, summary: null, internalOnly: false, materials: [], sections: [], ...over });
const journey: Journey = {
  code: "sample", name: "Sample product", status: "PUBLISHED",
  stages: [
    stage("overview", { title: "Overview", number: "1.1", question: "What is it?", materials: [{ contentId: 7, name: "Sample deck", contentType: "slides", contentLink: "https://x.test/d", note: null }],
      sections: [{ id: 1, title: "In brief", block: { type: "text", paragraphs: ["Short."] } }, { id: 2, title: "Check", block: { type: "callout", kind: "gap", text: "No pricing yet." } }] }),
    stage("pricing", { title: "Pricing", number: "8" }),
  ],
};

const at = (url: string) => render(
  <MemoryRouter initialEntries={[url]}><Routes><Route path="/journey/:product/:stage?" element={<JourneyPage />} /><Route path="/sales/flight-deck/journey/:product/:stage?" element={<JourneyPage />} /></Routes></MemoryRouter>,
);

beforeEach(() => {
  mocks.gate.isAdmin = false;
  mocks.gate.isError = false;
  mocks.query = { isPending: false, isError: false, data: journey, refetch: () => undefined };
  mocks.editor.pending = false;
  mocks.editor.error = null;
  for (const f of [mocks.editor.saveSections, mocks.editor.addStage, mocks.editor.removeStage, mocks.editor.orderStages, mocks.editor.setMaterials]) f.mockClear();
});

describe("journey page", () => {
  it("shows the stage, its materials and its sections", () => {
    at("/journey/sample/overview");
    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sample deck" })).toHaveAttribute("href", "https://x.test/d");
    expect(screen.getByRole("heading", { level: 2, name: "In brief" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Pricing/ })).toHaveLength(2);
  });
  it("opens the first stage when none is in the address", () => {
    at("/journey/sample");
    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
  });
  it("says so when a stage has nothing in it", () => {
    at("/journey/sample/pricing");
    expect(screen.getByText("Nothing has been added to this stage yet.")).toBeInTheDocument();
  });
  it("says there is no journey when the product has none", () => {
    mocks.query = { ...mocks.query, data: null };
    at("/journey/nope/overview");
    expect(screen.getByText(/no sales journey here yet/)).toBeInTheDocument();
  });
  it("says so when the journey can't be loaded", () => {
    mocks.query = { ...mocks.query, isError: true, data: undefined };
    at("/journey/sample/overview");
    expect(screen.getByText("Couldn't load this journey.")).toBeInTheDocument();
  });
  it("marks a draft journey", () => {
    mocks.query = { ...mocks.query, data: { ...journey, status: "DRAFT" } };
    at("/journey/sample/overview");
    expect(screen.getByText(/Draft: only Sales Admins/)).toBeInTheDocument();
  });
});

describe("when the edit check fails", () => {
  it("says so and offers a retry, and keeps the journey readable", async () => {
    mocks.gate.isError = true;
    at("/journey/sample/overview");
    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.gate.retry).toHaveBeenCalled();
  });
});

describe("building a journey on the page", () => {
  it("is not offered to people who are not Sales Admins", () => {
    at("/journey/sample/overview");
    expect(screen.queryByRole("button", { name: /Edit this journey/ })).toBeNull();
  });
  it("saves the whole list of sections when one is removed or moved", async () => {
    mocks.gate.isAdmin = true;
    at("/journey/sample/overview");
    await userEvent.click(screen.getByRole("button", { name: "Edit this journey" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove In brief" }));
    expect(mocks.editor.saveSections).toHaveBeenCalledWith("overview", [{ title: "Check", block: { type: "callout", kind: "gap", text: "No pricing yet." } }]);
    await userEvent.click(screen.getByRole("button", { name: "Move Check up" }));
    expect(mocks.editor.saveSections).toHaveBeenLastCalledWith("overview", [
      { title: "Check", block: { type: "callout", kind: "gap", text: "No pricing yet." } },
      { title: "In brief", block: { type: "text", paragraphs: ["Short."] } },
    ]);
  });
  it("adds a section from a starter, with a preview, and saves it at the end", async () => {
    mocks.gate.isAdmin = true;
    at("/journey/sample/pricing");
    await userEvent.click(screen.getByRole("button", { name: "Edit this journey" }));
    await userEvent.click(screen.getByRole("button", { name: "Add a section" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Callout" }));
    expect(screen.getByText("Preview")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Text"));
    await userEvent.type(screen.getByLabelText("Text"), "Pricing is internal.");
    await userEvent.click(screen.getByRole("button", { name: "Save section" }));
    expect(mocks.editor.saveSections).toHaveBeenCalledWith("pricing", [{ title: "Callout", block: { type: "callout", kind: "info", text: "Pricing is internal." } }]);
  });
  it("won't save a section with a blank field", async () => {
    mocks.gate.isAdmin = true;
    at("/journey/sample/pricing");
    await userEvent.click(screen.getByRole("button", { name: "Edit this journey" }));
    await userEvent.click(screen.getByRole("button", { name: "Add a section" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Callout" }));
    await userEvent.clear(screen.getByLabelText("Text"));
    expect(screen.getByRole("button", { name: "Save section" })).toBeDisabled();
  });
  it("adds a stage with an address made from its title", async () => {
    mocks.gate.isAdmin = true;
    at("/journey/sample/pricing");
    await userEvent.click(screen.getByRole("button", { name: "Edit this journey" }));
    await userEvent.click(screen.getByRole("button", { name: "Add a stage" }));
    await userEvent.type(screen.getByLabelText("Title"), "Customer Stories");
    await userEvent.type(screen.getByLabelText(/Number shown/), "5");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(mocks.editor.addStage).toHaveBeenCalledWith({ key: "customer-stories", number: "5", title: "Customer Stories", question: undefined });
  });
  it("asks before removing a stage", async () => {
    mocks.gate.isAdmin = true;
    at("/journey/sample/pricing");
    await userEvent.click(screen.getByRole("button", { name: "Edit this journey" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove this stage" }));
    expect(mocks.editor.removeStage).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Remove stage" }));
    await waitFor(() => expect(mocks.editor.removeStage).toHaveBeenCalledWith("pricing"));
  });
  it("saves the chosen materials", async () => {
    mocks.gate.isAdmin = true;
    at("/journey/sample/pricing");
    await userEvent.click(screen.getByRole("button", { name: "Edit this journey" }));
    await userEvent.click(screen.getByRole("button", { name: "Choose materials" }));
    await userEvent.click(screen.getByRole("button", { name: "Sample deck" }));
    await userEvent.click(screen.getByRole("button", { name: "Save materials" }));
    expect(mocks.editor.setMaterials).toHaveBeenCalledWith("pricing", [{ contentId: 7, note: null }]);
  });
});
