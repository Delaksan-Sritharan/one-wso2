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

const state = vi.hoisted(() => ({ decide: vi.fn(), calls: [] as object[], items: [] as object[] }));
vi.mock("../api/budgetApi", () => ({
  useBudgetApprovals: (params: object) => {
    state.calls.push(params);
    return { data: { items: state.items, total: state.items.length, approver: true }, isPending: false, isPlaceholderData: false, isError: false };
  },
  useDecideBudgetApproval: () => ({ mutate: state.decide, isPending: false }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess: vi.fn(), showError: vi.fn() }) }));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import BudgetApprovalsList from "./BudgetApprovalsList";

const trip = (over: object = {}) => ({
  jobNumber: "TRV-2027-01-0042",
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
  approval: { status: "Pending" },
  canDecide: true,
  ...over,
});

const draw = (url = "/approvals/travel-budgets") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <BudgetApprovalsList />
    </MemoryRouter>,
  );

const rowAction = (label: string) => {
  const tr = screen.getByText("Tess Traveller").closest("tr") as HTMLElement;
  fireEvent.click(within(tr).getByRole("button", { name: /actions|more/i }));
  fireEvent.click(screen.getByRole("menuitem", { name: label }));
};

beforeEach(() => {
  state.decide.mockReset();
  state.calls.length = 0;
  state.items = [trip()];
});

describe("BudgetApprovalsList", () => {
  it("lists what an owner needs to decide: traveller, trip, line, allocator, typical cost and what is left", () => {
    draw();
    for (const text of ["TRV-2027-01-0042", "Tess Traveller", "Germany", "Sales: EU", "Pre-Sale Engagement", "Acme", "Alex Allocator", "USD 2,800", "USD 1,950", "Awaiting Budget Approval"])
      expect(screen.getByText(text)).toBeInTheDocument();
    expect(state.calls[0]).toMatchObject({ status: "pending" });
  });

  it("approves after one click on Approve and confirmation", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Approve" })); // the primary action sits on the row
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    expect(state.decide.mock.calls[0][0]).toEqual({ jobNumber: "TRV-2027-01-0042", decision: "Approved", reason: undefined });
  });

  it("rejects with an optional reason", () => {
    draw();
    rowAction("Reject");
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Over budget" } });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reject" }));
    expect(state.decide.mock.calls[0][0]).toEqual({ jobNumber: "TRV-2027-01-0042", decision: "Rejected", reason: "Over budget" });
  });

  it("offers no action on a trip the person cannot decide, and shows the reason of a rejection", () => {
    state.items = [trip({ canDecide: false, approval: { status: "Rejected", reason: "Over budget" } })];
    draw("/approvals/travel-budgets?status=decided");
    expect(state.calls[0]).toMatchObject({ status: "decided" });
    expect(screen.getByText("Budget Rejected")).toBeInTheDocument();
    expect(screen.getByText("Over budget")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /actions|more/i })).not.toBeInTheDocument();
  });

  it("opens the decision of the trip in ?job= (the link in the email)", () => {
    draw("/approvals/travel-budgets?job=TRV-2027-01-0042");
    expect(screen.getByRole("dialog")).toHaveTextContent("Approve Travel Request");
  });

  it("says when nothing waits", () => {
    state.items = [];
    draw();
    expect(screen.getByText("Nothing Waiting for Budget Approval")).toBeInTheDocument();
  });
});
