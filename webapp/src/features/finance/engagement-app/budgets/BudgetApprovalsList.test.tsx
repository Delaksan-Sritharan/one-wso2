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
  legacy: [] as object[],
  leadership: false,
  error: false,
  pending: false,
  admin: false,
  notActive: false,
  goLive: { enforcing: true } as { effectiveFrom?: string; enforcing: boolean },
  total: undefined as number | undefined,
  success: vi.fn(),
  saveTrip: vi.fn(),
}));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ budgetAdmin: state.admin }) }));
vi.mock("../api/budgetApi", async (orig) => ({
  ...(await orig<typeof import("../api/budgetApi")>()),
  useBudgetApprovals: (params: object) => {
    state.calls.push(params);
    return {
      data: state.pending || state.error ? undefined : { items: state.items, total: state.total ?? state.items.length, approver: true, leadership: state.leadership, legacyTrips: state.legacy, notActive: state.notActive, goLive: state.goLive },
      isPending: state.pending,
      isPlaceholderData: false,
      isError: state.error,
      isFetching: false,
      error: new Error("Server said no"),
      refetch: vi.fn(),
    };
  },
  useDecideBudgetApproval: () => ({ mutate: state.decide, isPending: false }),
  useBudgetLines: () => ({ data: [{ id: 3, name: "Sales: APAC", status: "Active" }], isPending: false, isError: false }),
  useBudgetSummary: () => ({ data: { lines: [] } }),
  useSetAllocationBudgetLine: () => ({ mutate: vi.fn(), isPending: false }),
  useSetTripBudgetLine: () => ({ mutate: state.saveTrip, isPending: false }),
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
  state.legacy = [];
  state.leadership = false;
  state.error = false;
  state.pending = false;
  state.admin = false;
  state.notActive = false;
  state.goLive = { enforcing: true };
  state.total = undefined;
  state.success.mockReset();
  state.saveTrip.mockReset();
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
    for (const label of ["Line Budget", "Spent", "Upcoming Trips", "Awaiting Approval", "Left", "This Trip, Typically"]) expect(within(dialog).getByText(label)).toBeInTheDocument();
    expect(within(dialog).queryByText(/nothing left/)).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(state.decide.mock.calls[0][0]).toEqual({ item: expect.objectContaining({ allocationId: "1234" }), decision: "Approved", reason: undefined });
  });

  it("says leadership approval will be needed when the line has nothing left", () => {
    state.items = [alloc({ breakdown: { ...breakdown, leftUsd: 0, overBudget: true } })];
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("This line has nothing left. If you approve, leadership approves too before the travel request is created.");
  });

  it("shows the note and says leadership is needed when figures are incomplete", () => {
    state.items = [alloc({ breakdown: { ...breakdown, incompleteFigures: true, note: "2 costs in XYZ could not be converted." } })];
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("2 costs in XYZ could not be converted.");
    expect(dialog).toHaveTextContent("treated as over budget. If you approve, leadership approves too");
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
    expect(dialog).toHaveTextContent("Add a reason.");
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Over budget" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(state.decide.mock.calls[0][0]).toMatchObject({ decision: "Rejected", reason: "Over budget" });
  });

  it("offers no Approve or Reject on a row with a cannotDecideReason, and shows the reason instead", () => {
    state.items = [alloc({ cannotDecideReason: "This allocation cannot be decided right now." })];
    draw();
    expect(screen.getByText("This allocation cannot be decided right now.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /actions|more|Approve/i })).not.toBeInTheDocument();
  });

  it("shows one calm notice and no rows or actions when budgets are not active", () => {
    state.notActive = true;
    state.legacy = [alloc({ allocationId: "", jobNumber: "TRV-1" })];
    draw();
    expect(screen.getByText("Travel budgets are not active right now.")).toBeInTheDocument();
    expect(screen.queryByText("Tess Traveller")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve|Reject|actions/i })).not.toBeInTheDocument();
  });

  it("shows the server's message and refreshes on a 409 from the entity-side checks", () => {
    state.decide.mockImplementation((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 409, JSON.stringify({ message: "This allocation cannot be decided right now." }))));
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("This allocation cannot be decided right now.");
    expect(state.invalidate).toHaveBeenCalled();
  });

  it("offers no action on what the person cannot decide", () => {
    state.items = [alloc({ canDecide: false })];
    draw();
    expect(screen.queryByRole("button", { name: /actions|more|Approve/i })).not.toBeInTheDocument();
  });

  it("opens the decision of the allocation in ?allocation= (the link in the email), with Reject beside Approve", () => {
    draw("/approvals/travel-budgets?allocation=1234");
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Approve Budget");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Reject Budget");
    expect(screen.getByLabelText(/Reason/)).toBeInTheDocument();
  });

  it("says when the linked allocation is not waiting any more", () => {
    draw("/approvals/travel-budgets?allocation=999");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("This allocation is not in your list of approvals.")).toBeInTheDocument();
  });

  it("shows the row's cannotDecideReason when the linked allocation cannot be decided", () => {
    state.items = [alloc({ canDecide: false, cannotDecideReason: "Another approver decides this one." })];
    draw("/approvals/travel-budgets?allocation=1234");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getAllByText("Another approver decides this one.").length).toBeGreaterThan(0);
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
    expect(state.success).toHaveBeenLastCalledWith("Budget approved. Leadership approval is next");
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

  it("clears the missing-reason error once a reason is typed", () => {
    draw();
    rowAction("Tess Traveller", "Reject");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reject" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Add a reason.");
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "No" } });
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Add a reason.");
  });

  it("says the allocation may be on another page when there are more pages", () => {
    state.total = 60;
    state.items = [alloc()];
    draw("/approvals/travel-budgets?allocation=999");
    expect(screen.getByText(/not on this page/)).toBeInTheDocument();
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

  it("says the earlier travel requests show on the first page only", () => {
    state.items = [];
    state.legacy = [alloc({ allocationId: "", jobNumber: "TRV-1" })];
    draw();
    expect(screen.getByText(/They show on the first page only\./)).toBeInTheDocument();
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

describe("BudgetApprovalsList, leadership and earlier trips", () => {
  it("shows a leadership section only to a leadership approver", () => {
    state.items = [alloc(), alloc({ allocationId: "5678", stage: "LEADERSHIP", travellerName: "Lena Leader", approval: { status: "PendingLeadership" } })];
    const { unmount } = draw();
    expect(screen.queryByText("Leadership Approval")).not.toBeInTheDocument();
    unmount();
    state.leadership = true;
    draw();
    expect(screen.getByText("Budget Owner Approval")).toBeInTheDocument();
    expect(screen.getByText("Leadership Approval")).toBeInTheDocument();
    const leadership = screen.getByRole("table", { name: "Allocations waiting for leadership approval" });
    expect(within(leadership).getByText("Lena Leader")).toBeInTheDocument();
    expect(within(leadership).getByText("Awaiting Leadership Approval")).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: "Allocations waiting for budget owner approval" })).queryByText("Lena Leader")).not.toBeInTheDocument();
  });

  it("decides a leadership item at its own stage, with the owner's approval stated", () => {
    state.leadership = true;
    state.items = [alloc({ allocationId: "5678", stage: "LEADERSHIP", breakdown: { ...breakdown, leftUsd: 0, overBudget: true }, approval: { status: "PendingLeadership" } })];
    draw();
    fireEvent.click(within(screen.getByRole("table", { name: "Allocations waiting for leadership approval" })).getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("leadership approval is needed. The budget owner has approved.");
  });

  it("lists pre-existing trips under their own heading and decides them by job number", () => {
    state.items = [];
    state.legacy = [alloc({ allocationId: "", jobNumber: "TRV-2027-01-0042", breakdown: undefined })];
    draw();
    expect(screen.getByText("Earlier travel requests")).toBeInTheDocument();
    expect(screen.getByText("TRV-2027-01-0042")).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("table", { name: "Earlier travel requests waiting for budget approval" })).getByRole("button", { name: "Approve" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.decide.mock.calls[0][0].item).toMatchObject({ kind: "trip", jobNumber: "TRV-2027-01-0042" });
  });
});

describe("BudgetApprovalsList, pre-existing Rejected trips", () => {
  const rejectedTrip = () => alloc({ allocationId: "", jobNumber: "TRV-9", canDecide: false, breakdown: undefined, approval: { status: "Rejected", reason: "No" } });

  it("gives only a super admin of both apps Set Another Budget Line, which sets it by job number", () => {
    state.items = [rejectedTrip()];
    const { unmount } = draw("/approvals/travel-budgets?status=decided");
    expect(screen.queryByRole("button", { name: "Set Another Budget Line" })).not.toBeInTheDocument();
    unmount();
    state.admin = true;
    draw("/approvals/travel-budgets?status=decided");
    fireEvent.click(screen.getByRole("button", { name: "Set Another Budget Line" }));
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText(/Sales: APAC/));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Set Budget Line" }));
    expect(state.saveTrip.mock.calls[0][0]).toEqual({ jobNumber: "TRV-9", budgetLineId: 3 });
  });

  it("gives an allocation keyed Rejected item no such action, even to a super admin", () => {
    state.admin = true;
    state.items = [alloc({ canDecide: false, approval: { status: "Rejected" } })];
    draw("/approvals/travel-budgets?status=decided");
    expect(screen.queryByRole("button", { name: "Set Another Budget Line" })).not.toBeInTheDocument();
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
