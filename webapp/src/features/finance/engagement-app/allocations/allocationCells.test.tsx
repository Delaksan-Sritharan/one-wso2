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

const access = vi.hoisted(() => ({ budgetAdmin: false }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ budgetAdmin: access.budgetAdmin }) }));
vi.mock("../budgets/SetAnotherLineDialog", () => ({ default: ({ allocation }: { allocation: { id: string } }) => <div>Pick another line for {allocation.id}</div> }));

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { Allocation, BudgetState } from "../api/engagementTypes";
import { TravelCell } from "./allocationCells";

const held = (state: BudgetState, extra: object = {}): Allocation["budget"] => ({
  state,
  message: { NoLine: "Budget line to be decided", PendingApproval: "Waiting for budget approval", PendingLeadership: "Waiting for leadership approval", Rejected: "Budget rejected" }[state],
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

  it("says the line comes from the allocation type, and nothing about a line for NoLine", () => {
    const { unmount } = draw(alloc({ travelRequest: undefined, budget: held("PendingApproval") }));
    expect(screen.getByText("Line from the allocation type: Sales: EU")).toBeInTheDocument();
    unmount();
    draw(alloc({ travelRequest: undefined, budget: held("NoLine") }));
    expect(screen.queryByText(/Line from the allocation type/)).not.toBeInTheDocument();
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
