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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  decide: vi.fn(),
  invalidate: vi.fn(),
  calls: [] as object[],
  items: [] as object[],
  leadership: false,
  error: false,
  pending: false,
  notActive: false,
  goLive: { enforcing: true } as { effectiveFrom?: string; enforcing: boolean },
  total: undefined as number | undefined,
  success: vi.fn(),
  /** What the allocationId filter answers, per status. */
  linked: { pending: [] as object[], decided: [] as object[] },
  linkedError: false,
}));
vi.mock("../api/budgetApi", async (orig) => ({
  ...(await orig<typeof import("../api/budgetApi")>()),
  useBudgetApprovals: (params: { status?: string; allocationId?: string }, enabled = true) => {
    state.calls.push({ ...params, enabled });
    if (params.allocationId && state.linkedError)
      return { data: undefined, isPending: false, isSuccess: false, isError: true, isFetching: false, error: new Error("Server said no"), refetch: vi.fn() };
    if (params.allocationId)
      return { data: enabled ? { items: state.linked[params.status === "decided" ? "decided" : "pending"], total: 0, leadership: false, notActive: false, goLive: { enforcing: true } } : undefined, isPending: enabled ? false : true, isSuccess: enabled, isError: false };
    return {
      data: state.pending || state.error ? undefined : { items: state.items, total: state.total ?? state.items.length, approver: true, leadership: state.leadership, notActive: state.notActive, goLive: state.goLive },
      isPending: state.pending,
      isPlaceholderData: false,
      isError: state.error,
      isFetching: false,
      error: new Error("Server said no"),
      refetch: vi.fn(),
    };
  },
  useDecideBudgetApproval: () => ({ mutate: state.decide, isPending: false }),
}));
vi.mock("@tanstack/react-query", async (orig) => ({ ...(await orig<typeof import("@tanstack/react-query")>()), useQueryClient: () => ({ invalidateQueries: state.invalidate }) }));
vi.mock("../api/engagementBasis", () => ({ useEngagementBasis: () => ({ key: (...p: unknown[]) => ["engagement-app", ...p] }) }));
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess: state.success, showError: vi.fn() }) }));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { HttpError } from "@api/http";
import BudgetApprovalsList from "./BudgetApprovalsList";

const breakdown = { lineBudgetUsd: 10000, spentUsd: 6000, upcomingUsd: 3000, awaitingApprovalUsd: 1500, leftUsd: 1950, typicalCostUsd: 2800, overBudget: false, overByUsd: 0, incompleteFigures: false };

const alloc = (over: Record<string, unknown> = {}) => withKind({
  allocationId: "1234",
  stage: "OWNER",
  jobNumber: undefined,
  travellerEmail: "a@example.com",
  travellerName: "Tess Traveller",
  country: "Germany",
  startDate: "2027-01-18",
  endDate: "2027-01-22",
  allocationType: "Pre-Sale Engagement",
  customerName: "Acme",
  lineName: "Sales: EU",
  leftUsd: 1950,
  typicalCostUsd: 2800,
  allocatorName: "Alex Allocator",
  breakdown,
  approval: { status: "Pending" },
  canDecide: true,
  stateKey: "Pending#3",
  ...over,
});

/** The items arrive from the mapper with a kind: an allocation, or a first-version trip (no allocation id). */
function withKind<T extends { allocationId?: unknown }>(i: T) {
  return { ...i, kind: i.allocationId === "" ? "trip" : "allocation" };
}

const draw = (url = "/approvals/travel-budgets") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <BudgetApprovalsList />
    </MemoryRouter>,
  );

const rowAction = (name: string, label: string) => {
  const tr = screen.getByText(name).closest("tr") as HTMLElement;
  fireEvent.click(within(tr).getByRole("button", { name: /actions|more/i }));
  fireEvent.click(screen.getByRole("menuitem", { name: label }));
};

beforeEach(() => {
  state.decide.mockReset();
  state.invalidate.mockReset();
  state.calls.length = 0;
  state.items = [alloc()];
  state.leadership = false;
  state.error = false;
  state.pending = false;
  state.notActive = false;
  state.goLive = { enforcing: true };
  state.total = undefined;
  state.success.mockReset();
  state.linked = { pending: [], decided: [] };
  state.linkedError = false;
});

describe("BudgetApprovalsList, pending", () => {
  it("lists what an approver needs to decide, with no job number until the trip exists", () => {
    draw();
    for (const text of ["#1234", "Not created yet", "Tess Traveller", "Germany", "Sales: EU", "Pre-Sale Engagement", "Acme", "Alex Allocator", "USD 2,800.00", "USD 1,950.00", "Awaiting Budget Approval"])
      expect(screen.getByText(text)).toBeInTheDocument();
    expect(state.calls[0]).toMatchObject({ status: "pending" });
  });

  it("shows the breakdown, then approves after one click on the row and one in the dialog, sending no figures", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" })); // the primary action sits on the row
    const dialog = screen.getByRole("dialog");
    for (const text of ["USD 10,000.00", "USD 6,000.00", "USD 3,000.00", "USD 1,500.00", "USD 1,950.00", "USD 2,800.00"]) expect(within(dialog).getByText(text)).toBeInTheDocument();
    for (const label of ["Line Budget", "Spent So Far", "Upcoming Trips", "Awaiting Approval", "Left", "This Trip, Typically"]) expect(within(dialog).getByText(label)).toBeInTheDocument();
    expect(within(dialog).queryByText(/nothing left/)).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(state.decide.mock.calls[0][0]).toEqual({ item: expect.objectContaining({ allocationId: "1234" }), decision: "Approved", reason: undefined });
  });

  it("says a special approval will be needed when the line has nothing left", () => {
    state.items = [alloc({ breakdown: { ...breakdown, leftUsd: 0, overBudget: true } })];
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("This line has nothing left. If you approve, a special approval is needed before the travel request is created.");
  });

  it("shows the note and says a special approval is needed when figures are incomplete", () => {
    state.items = [alloc({ breakdown: { ...breakdown, incompleteFigures: true, note: "2 costs in XYZ could not be converted." } })];
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("2 costs in XYZ could not be converted.");
    expect(dialog).toHaveTextContent("treated as over budget. If you approve, a special approval is needed");
  });

  it("shows a 503 and a 403 message, lets the approver try again after the 503 and does not refresh", () => {
    state.decide.mockImplementationOnce((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 503, JSON.stringify({ message: "The figures are not complete yet. Try again in a minute." }))));
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(dialog).toHaveTextContent("The figures are not complete yet. Try again in a minute.");
    expect(state.invalidate).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "Approve" })).toBeEnabled();
    state.decide.mockImplementationOnce((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 403, JSON.stringify({ message: "This allocation cannot be decided right now." }))));
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(dialog).toHaveTextContent("This allocation cannot be decided right now.");
  });

  it("will not reject without a reason, then rejects with it", () => {
    draw();
    rowAction("Tess Traveller", "Reject");
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(state.decide).not.toHaveBeenCalled();
    expect(dialog).toHaveTextContent("Add a reason for the rejection.");
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Over budget" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(state.decide.mock.calls[0][0]).toMatchObject({ decision: "Rejected", reason: "Over budget" });
  });

  it("offers no action on what the person cannot decide", () => {
    state.items = [alloc({ canDecide: false })];
    draw();
    expect(screen.queryByRole("button", { name: /actions|more|Approve/i })).not.toBeInTheDocument();
  });

  it("asks for the linked allocation by itself, so it is found whatever page the list is on, and opens its decision with Reject beside Approve", () => {
    state.total = 60;
    state.items = [alloc({ allocationId: "1" })];
    state.linked.pending = [alloc({ allocationId: "999" })];
    draw("/approvals/travel-budgets?allocation=999");
    expect(state.calls).toContainEqual(expect.objectContaining({ status: "pending", allocationId: "999", enabled: true }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Approve Budget");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Reject Budget");
    expect(screen.getByLabelText(/Reason/)).toBeInTheDocument();
  });

  it("asks for a decided allocation only when it is not pending, and shows it read-only with no actions", () => {
    state.linked.decided = [alloc({ allocationId: "999", canDecide: false, approval: { status: "Approved", decidedBy: "o@example.com" } })];
    draw("/approvals/travel-budgets?allocation=999");
    expect(state.calls).toContainEqual(expect.objectContaining({ status: "decided", allocationId: "999", enabled: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Linked allocation" });
    expect(within(table).getByText("#999")).toBeInTheDocument();
    expect(within(table).getByText("Budget Approved")).toBeInTheDocument();
    expect(screen.getByText("Allocation 999 is already decided.")).toBeInTheDocument();
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
  });

  it("says the allocation is not in the person's list when neither the pending nor the decided list has it", () => {
    draw("/approvals/travel-budgets?allocation=999");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("This allocation is not in your list of approvals.")).toBeInTheDocument();
  });

  it("does not ask for the decided list while the allocation is pending, and shows a pending one the person cannot decide read-only", () => {
    state.linked.pending = [alloc({ allocationId: "999", canDecide: false })];
    draw("/approvals/travel-budgets?allocation=999");
    expect(state.calls.some((c) => (c as { status?: string; allocationId?: string; enabled?: boolean }).status === "decided" && (c as { enabled?: boolean }).enabled)).toBe(false);
    expect(screen.getByText("You cannot decide this allocation right now.")).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: "Linked allocation" })).queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows the failed state with a retry, not 'not in your list', when the linked lookup fails", () => {
    state.linkedError = true;
    draw("/approvals/travel-budgets?allocation=999");
    expect(screen.getByText(/the linked allocation/i)).toBeInTheDocument();
    expect(screen.queryByText("This allocation is not in your list of approvals.")).not.toBeInTheDocument();
  });

  it("asks for no linked allocation without a link", () => {
    draw();
    expect(state.calls.some((c) => (c as { allocationId?: string; enabled?: boolean }).allocationId && (c as { enabled?: boolean }).enabled)).toBe(false);
  });

  it("says Approved or leadership-next from the server's answer, not from the figures loaded earlier", () => {
    state.items = [alloc({ breakdown: { ...breakdown, overBudget: true } })];
    state.decide.mockImplementation((_v: unknown, o?: { onSuccess: (r: unknown) => void }) => o?.onSuccess("Approved"));
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.success).toHaveBeenCalledWith("Budget approved");
    state.decide.mockImplementation((_v: unknown, o?: { onSuccess: (r: unknown) => void }) => o?.onSuccess("PendingLeadership"));
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.success).toHaveBeenLastCalledWith("Budget approved. A special approval is next");
  });

  it("focuses the Reason field when Reject is chosen", () => {
    draw();
    rowAction("Tess Traveller", "Reject");
    expect(screen.getByLabelText(/Reason/)).toHaveFocus();
  });

  it("words the owner section for an owner and for a super admin who owns no line", () => {
    state.leadership = true;
    draw();
    expect(screen.getByText("Allocations waiting for a budget owner's approval.")).toBeInTheDocument();
    expect(screen.queryByText(/lines you own/)).not.toBeInTheDocument();
  });

  it("pins the Actions column inside each table's own scroll area", () => {
    draw();
    const cell = screen.getByRole("columnheader", { name: "Actions" });
    expect(getComputedStyle(cell).position).toBe("sticky");
    expect(cell.closest("div[class*='MuiBox-root']")).not.toBeNull();
  });

  it("does not promise the travel request when the figures are missing, because leadership may be next", () => {
    state.items = [alloc({ breakdown: undefined })];
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Approving records your decision. The travel request is created once every required approval is given.");
    expect(dialog).not.toHaveTextContent("Approving creates the travel request.");
  });

  it("opens the dialog with the item's stateKey, which is what gets sent", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.decide.mock.calls[0][0].item).toMatchObject({ allocationId: "1234", stateKey: "Pending#3" });
  });

  it("shows the server's message when the row changed after the approver saw it, refreshes the list and blocks a second click", () => {
    state.decide.mockImplementation((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 409, JSON.stringify({ message: "This allocation changed. Review it again." }))));
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("This allocation changed. Review it again.");
    expect(state.invalidate).toHaveBeenCalledWith({ queryKey: ["engagement-app", "budgets", "approvals"] });
    expect(within(dialog).getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("clears the missing-reason error once a reason is typed", () => {
    draw();
    rowAction("Tess Traveller", "Reject");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reject" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Add a reason for the rejection.");
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "No" } });
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Add a reason for the rejection.");
  });

  it("shows the go-live hint before go-live only", () => {
    state.goLive = { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false };
    const { unmount } = draw();
    expect(screen.getByText("Budget approval starts on 1 Jan 2999. Until then travel requests are created as usual.")).toBeInTheDocument();
    unmount();
    state.goLive = { effectiveFrom: "2027-01-01T00:00:00Z", enforcing: true };
    draw();
    expect(screen.queryByText(/Budget approval starts/)).not.toBeInTheDocument();
  });

  it("shows one pager for the merged owner and leadership view, not one under each table", () => {
    state.leadership = true;
    state.total = 60;
    state.items = [alloc()];
    draw();
    expect(document.querySelectorAll(".MuiTablePagination-root")).toHaveLength(1);
  });

  it("shows the server's message on a 409 and refreshes the list, and sends nothing more", () => {
    state.decide.mockImplementation((_v, o: { onError: (e: unknown) => void }) => o.onError(new HttpError("/x", 409, JSON.stringify({ message: "This allocation was decided already." }))));
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("This allocation was decided already.");
    expect(state.invalidate).toHaveBeenCalledWith({ queryKey: ["engagement-app", "budgets", "approvals"] });
    expect(within(dialog).getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("shows a loading state, a failed state with a retry, and an empty state", () => {
    state.pending = true;
    const { unmount } = draw();
    expect(screen.queryByText("Nothing Waiting for Budget Approval")).not.toBeInTheDocument();
    unmount();
    state.pending = false;
    state.error = true;
    const second = draw();
    expect(screen.getByText(/the budget approvals/i)).toBeInTheDocument();
    second.unmount();
    state.error = false;
    state.items = [];
    draw();
    expect(screen.getByText("Nothing Waiting for Budget Approval")).toBeInTheDocument();
  });
});

describe("BudgetApprovalsList, leadership", () => {
  it("shows a leadership section only to a leadership approver", () => {
    state.items = [alloc(), alloc({ allocationId: "5678", stage: "LEADERSHIP", travellerName: "Lena Leader", approval: { status: "PendingLeadership" } })];
    const { unmount } = draw();
    expect(screen.queryByText("Special Approval")).not.toBeInTheDocument();
    unmount();
    state.leadership = true;
    draw();
    expect(screen.getByText("Budget Owner Approval")).toBeInTheDocument();
    expect(screen.getByText("Special Approval")).toBeInTheDocument();
    const leadership = screen.getByRole("table", { name: "Allocations waiting for special approval" });
    expect(within(leadership).getByText("Lena Leader")).toBeInTheDocument();
    expect(within(leadership).getByText("Awaiting Special Approval")).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: "Allocations waiting for budget owner approval" })).queryByText("Lena Leader")).not.toBeInTheDocument();
  });

  it("decides a leadership item at its own stage, with the owner's approval stated", () => {
    state.leadership = true;
    state.items = [alloc({ allocationId: "5678", stage: "LEADERSHIP", breakdown: { ...breakdown, leftUsd: 0, overBudget: true }, approval: { status: "PendingLeadership" } })];
    draw();
    fireEvent.click(within(screen.getByRole("table", { name: "Allocations waiting for special approval" })).getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("this trip needs a special approval.");
  });
});

describe("BudgetApprovalsList, decided", () => {
  it("shows the decided ones with their reason, and no actions", () => {
    state.items = [alloc({ canDecide: false, approval: { status: "Rejected", reason: "Over budget" } })];
    draw("/approvals/travel-budgets?status=decided");
    expect(state.calls[0]).toMatchObject({ status: "decided" });
    expect(screen.getByText("Budget Rejected")).toBeInTheDocument();
    expect(screen.getByText("Over budget")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /actions|more/i })).not.toBeInTheDocument();
  });

  it("says when nothing was decided", () => {
    state.items = [];
    draw("/approvals/travel-budgets?status=decided");
    expect(screen.getByText("No Decisions Yet")).toBeInTheDocument();
  });
});
