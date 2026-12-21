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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import type { ReactNode } from "react";
import type { NewTracker, Tracker, TrackerCalls, TrackerChange, TrackerList } from "../types";

const tracker = (over: Partial<Tracker>): Tracker => ({
  id: 1,
  name: "Kong",
  type: "COMPETITOR",
  active: true,
  keywords: ["Kong"],
  exclusions: ["Hong Kong"],
  scope: "SHARED",
  mine: false,
  canEdit: true,
  scanPending: false,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  ...over,
});

const state: { list: TrackerList; calls: TrackerCalls } = {
  list: { trackers: [], canManage: true, canShare: true, privateLimit: 3 },
  calls: { tracker: tracker({}), count: 0, coveredSince: null, calls: [] },
};
const update = vi.fn<(args: { id: number; change: TrackerChange }) => Promise<Tracker>>(async () => tracker({}));
const create = vi.fn<(body: NewTracker) => Promise<Tracker>>(async () => tracker({ id: 9 }));

vi.mock("../../components/SalesShell", () => ({
  default: ({ children, title }: { children: ReactNode; title: ReactNode }) => (
    <div>
      <div data-testid="shell-title">{title}</div>
      {children}
    </div>
  ),
}));
vi.mock("../../api/useSalesData", () => ({ isSalesBackendConfigured: () => true }));
vi.mock("../../echoCalls/api/useEchoCalls", () => ({
  useCallFilterOptions: () => ({ data: { owners: [], regions: [] } }),
}));
vi.mock("../api/useTrackers", () => ({
  useTrackerList: () => ({ data: state.list, isLoading: false, error: null, refetch: vi.fn() }),
  useTrackerCalls: () => ({ data: state.calls, isLoading: false, error: null }),
  useUpdateTracker: () => ({ mutateAsync: update, isPending: false }),
  useDeleteTracker: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateTracker: () => ({ mutateAsync: create, isPending: false }),
}));

import { setSalesPreviewMembership } from "@config/salesPreview";
import TrackersPage from "./TrackersPage";

const renderPage = () =>
  render(
    <MemoryRouter>
      <TrackersPage />
    </MemoryRouter>,
  );

const pricing = tracker({ id: 2, name: "Pricing", type: "TOPIC", keywords: ["pricing"], exclusions: [] });
const mineA = tracker({ id: 3, name: "Mesh", scope: "PRIVATE", mine: true, keywords: ["mesh"], exclusions: [] });

const listOf = (trackers: Tracker[], over: Partial<TrackerList> = {}): TrackerList => ({
  trackers,
  canManage: false,
  canShare: true,
  privateLimit: 3,
  ...over,
});

const rows = () => within(screen.getByRole("region", { name: "Trackers" }));

beforeEach(() => {
  update.mockClear();
  create.mockClear();
  state.list = listOf([tracker({}), pricing], { canManage: true });
  state.calls = { tracker: tracker({}), count: 0, coveredSince: "2026-11-03T12:00:00Z", calls: [] };
});

describe("TrackersPage's Preview badge", () => {
  const saved = window.config;
  afterEach(() => {
    window.config = saved;
    setSalesPreviewMembership(null);
  });
  const open = (flag: true | "preview", member: boolean) => {
    window.config = { ...(saved ?? {}), ONE_WSO2_PREVIEW_FEATURES: { smartTrackers: flag } } as Window["config"];
    setSalesPreviewMembership({ sub: "user-under-test", member });
    renderPage();
    return within(screen.getByTestId("shell-title"));
  };

  it("marks the page for a member of the preview group", () => {
    expect(open("preview", true).getByText("Preview")).toBeInTheDocument();
  });

  it("shows no badge when the feature is released to everyone with true", () => {
    expect(open(true, true).queryByText("Preview")).not.toBeInTheDocument();
  });
});

describe("TrackersPage", () => {
  it("shows the Checking past calls chip on the row and the header of a pending tracker only", () => {
    state.list = listOf([tracker({ scanPending: true }), pricing]);
    state.calls = { ...state.calls, tracker: tracker({ scanPending: true }) };
    renderPage();
    expect(within(rows().getByRole("button", { name: /^Kong/ })).getByText("Checking past calls")).toBeInTheDocument();
    expect(within(rows().getByRole("button", { name: /^Pricing/ })).queryByText("Checking past calls")).toBeNull();
    // One on the row, one in the detail header.
    expect(screen.getAllByText("Checking past calls")).toHaveLength(2);
  });

  it("shows no chip when nothing is pending", () => {
    renderPage();
    expect(screen.queryByText("Checking past calls")).not.toBeInTheDocument();
  });

  it("says the matches will appear when a pending tracker has no calls yet", () => {
    state.calls = { ...state.calls, tracker: tracker({ scanPending: true }) };
    renderPage();
    expect(screen.getByText(/Still checking past calls\. The matches will appear here\./)).toBeInTheDocument();
    expect(screen.queryByText(/None of the calls so far/)).not.toBeInTheDocument();
  });

  it("keeps the usual empty text for a tracker that is not pending", () => {
    renderPage();
    expect(screen.getByText("None of the calls so far mention these keywords.")).toBeInTheDocument();
    expect(screen.queryByText(/Still checking/)).not.toBeInTheDocument();
  });

  it("lists the calls of a pending tracker with a note that the list may change", () => {
    const call = {
      meeting: { meetingId: 5, title: "Acme: Kong review", startTime: "2026-12-01T10:00:00Z", host: "host" },
      context: {},
      mentionCount: 1,
      mentions: [],
    } as unknown as TrackerCalls["calls"][number];
    state.calls = { tracker: tracker({ scanPending: true }), count: 1, coveredSince: null, calls: [call] };
    renderPage();
    expect(screen.getByText("The list may change while this tracker is checked again.")).toBeInTheDocument();
    expect(screen.queryByText(/Still checking past calls\./)).not.toBeInTheDocument();
  });

  it("promises no time for the check in the form", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New tracker" }));
    expect(screen.getByText(/checked against past calls shortly after it is saved/)).toBeInTheDocument();
    expect(screen.queryByText(/minutes/)).not.toBeInTheDocument();
  });

  it("shows what the tracker ignores and how far back it covers", () => {
    renderPage();
    expect(screen.getByText(/Ignored when part of “Hong Kong”/)).toBeInTheDocument();
    expect(screen.getByText(/Covers calls since 03\/11\/2026/)).toBeInTheDocument();
  });

  it("marks each tracker row Private or Shared", () => {
    state.list = listOf([tracker({}), mineA]);
    renderPage();
    const kong = rows().getByRole("button", { name: /Kong/ });
    const mesh = rows().getByRole("button", { name: /Mesh/ });
    expect(within(kong).getByText("Shared")).toBeInTheDocument();
    expect(within(mesh).getByText("Private")).toBeInTheDocument();
  });

  it("filters to the shared trackers, and to the private ones the user made", async () => {
    const theirsShared = tracker({ id: 4, name: "Mine shared", mine: true });
    state.list = listOf([tracker({}), mineA, theirsShared]);
    renderPage();
    const row = (name: RegExp) => rows().queryByRole("button", { name });
    expect([row(/^Kong/), row(/^Mesh/), row(/^Mine shared/)].every(Boolean)).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Shared" }));
    expect(row(/^Kong/)).toBeInTheDocument();
    expect(row(/^Mine shared/)).toBeInTheDocument();
    expect(row(/^Mesh/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Mine (private)" }));
    expect(row(/^Mesh/)).toBeInTheDocument();
    expect(row(/^Kong/)).not.toBeInTheDocument();
    expect(row(/^Mine shared/)).not.toBeInTheDocument();
  });

  it("says so when the filter leaves nothing", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Mine (private)" }));
    expect(screen.getByText("You have no private trackers yet.")).toBeInTheDocument();
  });

  it("offers New tracker to someone who is not an admin", () => {
    state.list = listOf([tracker({ canEdit: false })], { canManage: false });
    renderPage();
    expect(screen.getByRole("button", { name: "New tracker" })).toBeInTheDocument();
  });

  it("offers Edit, Switch off and Delete by the tracker's own right, not the admin right", async () => {
    state.list = listOf([tracker({ canEdit: false }), mineA], { canManage: false });
    renderPage();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    await userEvent.click(rows().getByRole("button", { name: /Mesh/ }));
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Switch off" }));
    expect(update).toHaveBeenCalledWith({ id: 3, change: { active: false } });
  });

  it("asks for exclusions in the edit dialog", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Ignore when part of")).toHaveValue("Hong Kong");
  });
});

describe("TrackerFormDialog, through the page", () => {
  const fill = async () => {
    await userEvent.type(screen.getByLabelText(/^Name/), "Mesh");
    await userEvent.type(screen.getByLabelText(/^Keywords/), "mesh");
  };

  it("makes a private tracker by default", async () => {
    state.list = listOf([tracker({})]);
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New tracker" }));
    expect(screen.getByRole("radio", { name: /^Private/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /^Private: only you can see it and its matches$/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /^Shared: everyone can see it$/ })).toBeInTheDocument();
    expect(screen.getByText("0 of 3 private trackers used.")).toBeInTheDocument();
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: "Mesh", scope: "PRIVATE" }));
  });

  it("makes a shared tracker when the user picks Shared", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New tracker" }));
    await userEvent.click(screen.getByRole("radio", { name: /^Shared/ }));
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ scope: "SHARED" }));
  });

  it("disables Shared, and says why, for someone who cannot share", async () => {
    state.list = listOf([tracker({ canEdit: false })], { canShare: false });
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New tracker" }));
    expect(screen.getByRole("radio", { name: /^Shared/ })).toBeDisabled();
    expect(screen.getByText("Sharing is not available to your account.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /^Private/ })).toBeEnabled();
  });

  it("shows how many private trackers are used, and blocks a new one at the limit", async () => {
    const own = (id: number) => tracker({ id, name: `P${id}`, scope: "PRIVATE", mine: true });
    state.list = listOf([own(5), own(6), own(7)]);
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New tracker" }));
    expect(screen.getByText("3 of 3 private trackers used.")).toBeInTheDocument();
    expect(screen.getByText(/You already have 3 of 3 private trackers/)).toBeInTheDocument();
    await fill();
    expect(screen.getByRole("button", { name: "Create" })).toBeDisabled();
    // A shared tracker takes no private place.
    await userEvent.click(screen.getByRole("radio", { name: /^Shared/ }));
    expect(screen.getByRole("button", { name: "Create" })).toBeEnabled();
  });

  it("still asks for a name and a keyword", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New tracker" }));
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(screen.getByText("Give it a name.")).toBeInTheDocument();
    expect(screen.getByText("Add at least one keyword.")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it("confirms in a line that sharing shows everyone the tracker and its calls, then sends the change", async () => {
    state.list = listOf([mineA]);
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.queryByText(/Everyone will see this tracker/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: /^Shared/ }));
    expect(screen.getByText("Everyone will see this tracker and which calls match it.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(update).toHaveBeenCalledWith({ id: 3, change: expect.objectContaining({ scope: "SHARED" }) });
  });

  it("lets the owner make a shared tracker private again, and holds it at the limit", async () => {
    const full = [4, 5, 6].map((id) => tracker({ id, name: `P${id}`, scope: "PRIVATE", mine: true }));
    state.list = listOf([tracker({ mine: true }), ...full]);
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("radio", { name: /^Private/ }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("does not send the visibility when only the keywords change", async () => {
    state.list = listOf([tracker({ mine: true })], { canShare: false });
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("radio", { name: /^Shared/ })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    const sent = update.mock.calls[0][0].change;
    expect(sent).not.toHaveProperty("scope");
  });
});
