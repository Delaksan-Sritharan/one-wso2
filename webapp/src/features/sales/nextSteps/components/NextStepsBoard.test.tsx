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
import type { ReactNode } from "react";
import type { NextStepsClient } from "../api/nextStepsClient";

const client = vi.hoisted(() => ({
  deal: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  setLaneOwner: vi.fn(),
  sync: vi.fn(),
  approve: vi.fn(),
  rejectSuggestion: vi.fn(),
  search: vi.fn(),
  mine: vi.fn(),
}));

vi.mock("@config/apiConfig", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@config/apiConfig")>()),
  isEchoBackendConfigured: () => true,
}));
vi.mock("../api/nextStepsClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/nextStepsClient")>()),
  httpNextStepsClient: (): NextStepsClient => client,
}));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({ state: { status: "ready", sub: "user-under-test" }, retry: () => {} }),
  foldIdentityError: (query: unknown) => query,
}));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "test-access" }));

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpError } from "@api/http";
import NextStepsBoard from "./NextStepsBoard";
import { OPPORTUNITY_ID, deal, task } from "../testing/fixtures";

function renderBoard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<NextStepsBoard opportunityId={OPPORTUNITY_ID} />, { wrapper });
}

const saved = window.config;

beforeEach(() => {
  window.config = { ...(saved ?? {}), ONE_WSO2_PREVIEW_FEATURES: { echoNextSteps: true } } as Window["config"];
  for (const fn of Object.values(client)) fn.mockReset();
  client.deal.mockResolvedValue(deal());
});

afterEach(() => {
  window.config = saved;
});

describe("NextStepsBoard", () => {
  it("shows each lane with its Salesforce text, the verdict on each field, and its steps", async () => {
    renderBoard();

    const am = await screen.findByRole("region", { name: "Account Manager next steps" });
    expect(within(am).getByText("Follow up")).toBeInTheDocument();
    expect(within(am).getByText("Vague")).toBeInTheDocument();
    expect(within(am).getByText(". Empty in Salesforce.")).toBeInTheDocument();
    expect(within(am).getByText("Deep-dive with the platform team")).toBeInTheDocument();
    expect(within(am).getByText("With Priya (Head of Platform)")).toBeInTheDocument();
    expect(within(am).getByText("Who signs off?")).toBeInTheDocument();

    const partner = screen.getByRole("region", { name: "Partner (CDM) next steps" });
    expect(within(partner).getByText("No partner is involved in this deal.")).toBeInTheDocument();
    expect(within(partner).getByRole("button", { name: "Name CDM" })).toBeInTheDocument();
  });

  it("offers the Salesforce write only to a lane the user may sync", async () => {
    renderBoard();

    const am = await screen.findByRole("region", { name: "Account Manager next steps" });
    expect(within(am).getByRole("button", { name: "Review update for Salesforce" })).toBeInTheDocument();
    const se = screen.getByRole("region", { name: "Sales Engineer next steps" });
    expect(within(se).queryByRole("button", { name: /Salesforce/ })).not.toBeInTheDocument();
  });

  it("offers no Salesforce write while sync is off, and says so", async () => {
    client.deal.mockResolvedValue(deal({ syncEnabled: false }));
    renderBoard();

    expect(await screen.findByText(/isn't switched on yet/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Salesforce/ })).not.toBeInTheDocument();
  });

  it("writes the reviewed draft with the values it was read with", async () => {
    const user = userEvent.setup();
    client.sync.mockResolvedValue({ written: ["NextStep", "Next_Steps_N__c"], deal: deal() });
    renderBoard();

    await user.click(await screen.findByRole("button", { name: "Review update for Salesforce" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("textbox", { name: "New Next Step" })).toHaveValue(
      "Deep-dive with the platform team — Amal — by 18 Dec 2026",
    );
    await user.click(within(dialog).getByRole("button", { name: "Write to Salesforce" }));

    await waitFor(() => expect(client.sync).toHaveBeenCalledTimes(1));
    const [opportunityId, request] = client.sync.mock.calls[0];
    expect(opportunityId).toBe(OPPORTUNITY_ID);
    expect(request.lane).toBe("AM");
    expect(request.fields.NextStep).toBe("Deep-dive with the platform team — Amal — by 18 Dec 2026");
    expect(request.expected).toEqual({ NextStep: "Follow up", Next_Steps_N__c: null });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("leaves out a field that is not ticked", async () => {
    const user = userEvent.setup();
    client.sync.mockResolvedValue({ written: ["NextStep"], deal: deal() });
    renderBoard();

    await user.click(await screen.findByRole("button", { name: "Review update for Salesforce" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox", { name: "Write Next Steps (Long)" }));
    await user.click(within(dialog).getByRole("button", { name: "Write to Salesforce" }));

    await waitFor(() => expect(client.sync).toHaveBeenCalledTimes(1));
    expect(Object.keys(client.sync.mock.calls[0][1].fields)).toEqual(["NextStep"]);
  });

  it("explains a field changed in Salesforce meanwhile, and offers a reload", async () => {
    const user = userEvent.setup();
    client.sync.mockRejectedValue(
      new HttpError(
        "sync",
        409,
        JSON.stringify({ message: "conflict: Next Step changed in Salesforce since you opened it" }),
      ),
    );
    renderBoard();

    await user.click(await screen.findByRole("button", { name: "Review update for Salesforce" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Write to Salesforce" }));

    expect(await within(dialog).findByText(/changed in Salesforce/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Reload" }));
    // The first read, the one after the failed write, and the reload.
    await waitFor(() => expect(client.deal).toHaveBeenCalledTimes(3));
  });

  it("shows Salesforce's own refusal, with no reload", async () => {
    const user = userEvent.setup();
    client.sync.mockRejectedValue(
      new HttpError("sync", 422, JSON.stringify({ message: "salesforce refused the change: value too long" })),
    );
    renderBoard();

    await user.click(await screen.findByRole("button", { name: "Review update for Salesforce" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Write to Salesforce" }));

    expect(await within(dialog).findByText("salesforce refused the change: value too long")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Reload" })).not.toBeInTheDocument();
  });

  it("starts the sync dialog from Echo's draft each time it opens", async () => {
    const user = userEvent.setup();
    renderBoard();

    await user.click(await screen.findByRole("button", { name: "Review update for Salesforce" }));
    let dialog = await screen.findByRole("dialog");
    const text = within(dialog).getByRole("textbox", { name: "New Next Step" });
    await user.clear(text);
    await user.type(text, "abandoned");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Review update for Salesforce" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("textbox", { name: "New Next Step" })).toHaveValue(
      "Deep-dive with the platform team — Amal — by 18 Dec 2026",
    );
  });

  it("leaves the responsible person alone when an edit does not change them", async () => {
    const user = userEvent.setup();
    client.updateTask.mockResolvedValue(deal());
    renderBoard();

    await user.click(await screen.findByRole("button", { name: "Edit: Deep-dive with the platform team" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Left empty: unassigned")).toBeInTheDocument();
    await user.type(within(dialog).getByRole("textbox", { name: "Next step" }), " (2h)");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(client.updateTask).toHaveBeenCalledTimes(1));
    const change = client.updateTask.mock.calls[0][2];
    expect(change.action).toBe("Deep-dive with the platform team (2h)");
    expect(change).not.toHaveProperty("responsibleEmail");
  });

  it("adds a step with who it is with and what to ask", async () => {
    const user = userEvent.setup();
    client.createTask.mockResolvedValue(deal());
    renderBoard();

    const se = await screen.findByRole("region", { name: "Sales Engineer next steps" });
    await user.click(within(se).getByRole("button", { name: "Add step" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: "Next step" }), "Architecture review");
    await user.type(within(dialog).getByRole("textbox", { name: "Stakeholders" }), "Priya, Head of Platform");
    await user.type(within(dialog).getByRole("textbox", { name: "What to ask" }), "Who signs off?");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(client.createTask).toHaveBeenCalledTimes(1));
    expect(client.createTask.mock.calls[0][1]).toEqual({
      lane: "SE",
      action: "Architecture review",
      stakeholders: [{ name: "Priya", title: "Head of Platform" }],
      dueDate: null,
      askPoints: [{ text: "Who signs off?" }],
    });
  });

  it("marks a step done", async () => {
    const user = userEvent.setup();
    client.updateTask.mockResolvedValue(deal());
    renderBoard();

    await user.click(await screen.findByRole("checkbox", { name: "Done: Deep-dive with the platform team" }));

    await waitFor(() => expect(client.updateTask).toHaveBeenCalledWith(OPPORTUNITY_ID, 1, { status: "DONE" }));
  });

  it("reports a refused step even when another step was changed after it", async () => {
    const user = userEvent.setup();
    const second = task({ id: 2, action: "Send the proposal" });
    client.deal.mockResolvedValue(deal({ lanes: [{ ...deal().lanes[0], tasks: [task(), second] }] }));
    let refuseFirst: (error: unknown) => void = () => {};
    client.updateTask.mockImplementation((_id: string, taskId: number) =>
      taskId === 1
        ? new Promise((_, reject) => {
            refuseFirst = reject;
          })
        : Promise.resolve(deal()),
    );
    renderBoard();

    await user.click(await screen.findByRole("checkbox", { name: "Done: Deep-dive with the platform team" }));
    await user.click(screen.getByRole("checkbox", { name: "Done: Send the proposal" }));
    refuseFirst(new HttpError("task", 403, JSON.stringify({ message: "you cannot change this" })));

    expect(await screen.findByText(/Deep-dive with the platform team.*you cannot change this/)).toBeInTheDocument();
  });

  it("shows why a change was refused", async () => {
    const user = userEvent.setup();
    client.updateTask.mockRejectedValue(
      new HttpError("task", 403, JSON.stringify({ message: "you cannot change this" })),
    );
    renderBoard();

    await user.click(await screen.findByRole("checkbox", { name: "Done: Deep-dive with the platform team" }));

    expect(await screen.findByText(/you cannot change this/)).toBeInTheDocument();
  });

  it("keeps someone who may not change a step from doing so", async () => {
    client.deal.mockResolvedValue(
      deal({ lanes: [{ ...deal().lanes[0], canEdit: false, tasks: [task({ canEdit: false })] }] }),
    );
    renderBoard();

    expect(await screen.findByRole("checkbox", { name: "Done: Deep-dive with the platform team" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Add step" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Edit:/ })).not.toBeInTheDocument();
  });

  it("names the CDM on the Partner lane", async () => {
    const user = userEvent.setup();
    client.setLaneOwner.mockResolvedValue(deal());
    renderBoard();

    await user.click(await screen.findByRole("button", { name: "Name CDM" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByRole("textbox", { name: "Email" }), "chandra@example.com");
    await user.type(within(dialog).getByRole("textbox", { name: "Name" }), "Chandra");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(client.setLaneOwner).toHaveBeenCalledWith(OPPORTUNITY_ID, "PARTNER", {
        email: "chandra@example.com",
        name: "Chandra",
      }),
    );
  });

  it("says the board did not load, with a retry", async () => {
    client.deal.mockRejectedValue(new HttpError("deal", 404, ""));
    renderBoard();

    expect(await screen.findByText(/Couldn't load the next steps\./)).toBeInTheDocument();
  });
});
