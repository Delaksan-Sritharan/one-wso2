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

const access = vi.hoisted(() => ({ budgetAdmin: false, budgetsEnforcing: true }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => access }));
vi.mock("../budgets/SetAnotherLineDialog", () => ({ default: ({ target }: { target: { allocationId?: string } }) => <div>Pick another line for {target.allocationId}</div> }));

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { Allocation, BudgetState } from "../api/engagementTypes";
import { TravelCell } from "./allocationCells";

const held = (state: BudgetState, extra: object = {}): Allocation["budget"] => ({
  state,
  message: { NoLine: "Budget line to be decided", PendingApproval: "Waiting for budget approval", PendingLeadership: "Waiting for leadership approval", Approved: "", Preparing: "Travel request is being prepared", Rejected: "Budget rejected" }[state],
  line: state === "NoLine" ? undefined : { lineId: 7, name: "Sales: EU" },
  ...extra,
});

const alloc = (over: Partial<Allocation> = {}): Allocation =>
  ({
    id: "A1",
    engagement: { id: "E1" },
    consultant: { email: "jane@example.com", name: "Jane" },
    start: "2027-02-01",
    end: "2027-02-05",
    travelRequired: "Yes",
    travelRequest: "TRV-1",
    ...over,
  }) as unknown as Allocation;

const draw = (a: Allocation) =>
  render(
    <MemoryRouter>
      <TravelCell allocation={a} />
    </MemoryRouter>,
  );

const CHANGE = /Set Another Budget Line|Choose Another Budget Line|^Change$|Choose Budget Line/;

beforeEach(() => {
  access.budgetAdmin = false;
  access.budgetsEnforcing = true;
});

describe("TravelCell budget state", () => {
  it("shows no chip for a trip with no budget decision", () => {
    draw(alloc());
    expect(screen.getByText("TRV-1")).toBeInTheDocument();
    expect(screen.queryByText(/Budget/)).not.toBeInTheDocument();
  });

  it.each([
    ["NoLine", "Budget Line To Be Decided", "Budget line to be decided"],
    ["PendingApproval", "Awaiting Budget Approval", "Waiting for budget approval"],
    ["PendingLeadership", "Awaiting Leadership Approval", "Waiting for leadership approval"],
    ["Rejected", "Budget Rejected", "Budget rejected"],
  ] as const)("shows the %s state as a chip and the server's message, and no job number", (state, chip, message) => {
    draw(alloc({ travelRequest: undefined, budget: held(state) }));
    expect(screen.getByText(chip)).toBeInTheDocument();
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/TRV-/)).not.toBeInTheDocument();
    expect(screen.queryByText("Not Raised")).not.toBeInTheDocument();
  });

  it("names the budget line neutrally (it may have been set by a super admin), and nothing about a line for NoLine", () => {
    const { unmount } = draw(alloc({ travelRequest: undefined, budget: held("PendingApproval") }));
    expect(screen.getByText("Budget line: Sales: EU")).toBeInTheDocument();
    unmount();
    draw(alloc({ travelRequest: undefined, budget: held("NoLine") }));
    expect(screen.queryByText(/Budget line:/)).not.toBeInTheDocument();
  });

  it("gives the reason of a rejection when the answer has one", () => {
    draw(alloc({ travelRequest: undefined, budget: held("Rejected", { reason: "Not this quarter" }) }));
    expect(screen.getByText("Budget rejected: Not this quarter")).toBeInTheDocument();
  });

  it("still shows a pre-existing trip's approval chip", () => {
    draw(alloc({ tripApproval: "Pending" }));
    expect(screen.getByText("Awaiting Budget Approval")).toBeInTheDocument();
  });
});

describe("TravelCell approved and preparing", () => {

  it("shows a neutral approved state while there is no job number, and no hold once the trip exists", () => {
    const { unmount } = draw(alloc({ travelRequest: undefined, budget: held("Approved") }));
    expect(screen.getByText("Budget Approved")).toBeInTheDocument();
    expect(screen.getByText("Budget approved, travel request being created")).toBeInTheDocument();
    unmount();
    draw(alloc({ budget: held("Approved") }));
    expect(screen.getByText("TRV-1")).toBeInTheDocument();
    expect(screen.queryByText(/Budget Approved/)).not.toBeInTheDocument();
  });

  it("shows the reason of a rejection whenever the row has one", () => {
    draw(alloc({ travelRequest: undefined, budget: held("Rejected", { reason: "Not this quarter" }) }));
    expect(screen.getByText("Budget rejected: Not this quarter")).toBeInTheDocument();
  });

  it("shows the Preparing state with the server's message and no job number or line control", () => {
    access.budgetAdmin = true;
    draw(alloc({ travelRequest: undefined, budget: held("Preparing") }));
    expect(screen.getByText("Travel Request Being Prepared")).toBeInTheDocument();
    expect(screen.getByText("Travel request is being prepared")).toBeInTheDocument();
    expect(screen.queryByText(/TRV-/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();
  });

  it("does not guess: a confirmed allocation with no trip and no budget shows Not Raised, flag on or off", () => {
    draw(alloc({ travelRequest: undefined, status: "Confirmed" } as Partial<Allocation>));
    expect(screen.getByText("Not Raised")).toBeInTheDocument();
    expect(screen.queryByText(/Prepared/)).not.toBeInTheDocument();
  });
});

describe("TravelCell before go-live", () => {
  it("shows what the allocation list showed before the feature: no chip, no message, no action, whatever the server sends", () => {
    access.budgetsEnforcing = false;
    access.budgetAdmin = true;
    draw(alloc({ travelRequest: undefined, budget: held("Rejected", { reason: "No" }), tripApproval: "Pending" }));
    expect(screen.getByText("Not Raised")).toBeInTheDocument();
    expect(screen.queryByText(/Budget|Awaiting/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Budget Line/ })).not.toBeInTheDocument();
  });
});

describe("TravelCell inside a clickable row", () => {
  it("does not let a click on Set Another Budget Line reach the row", () => {
    access.budgetAdmin = true;
    const open = vi.fn();
    render(
      <MemoryRouter>
        <div onClick={open}>
          <TravelCell allocation={alloc({ travelRequest: undefined, budget: held("Rejected") })} />
        </div>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Set Another Budget Line" }));
    expect(open).not.toHaveBeenCalled();
  });
});

describe("TravelCell line change", () => {
  it.each(["NoLine", "PendingApproval", "PendingLeadership", "Rejected"] as const)("offers nobody but a super admin of both apps a way to change the line, in %s", (state) => {
    draw(alloc({ travelRequest: undefined, budget: held(state) }));
    expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();
  });

  it("offers a super admin Set Another Budget Line only on a Rejected allocation", () => {
    access.budgetAdmin = true;
    for (const state of ["NoLine", "PendingApproval", "PendingLeadership"] as const) {
      const { unmount } = draw(alloc({ travelRequest: undefined, budget: held(state) }));
      expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();
      unmount();
    }
    draw(alloc({ travelRequest: undefined, budget: held("Rejected") }));
    fireEvent.click(screen.getByRole("button", { name: "Set Another Budget Line" }));
    expect(screen.getByText("Pick another line for A1")).toBeInTheDocument();
  });

  it("offers nothing on an allocation with a trip, whoever looks", () => {
    access.budgetAdmin = true;
    draw(alloc({ tripApproval: "Rejected" }));
    expect(screen.queryByRole("button", { name: CHANGE })).not.toBeInTheDocument();
  });
});
