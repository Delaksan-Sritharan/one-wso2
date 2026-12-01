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

import { describe, expect, it, vi } from "vitest";

vi.mock("../budgets/ChooseAnotherLineDialog", () => ({ default: ({ jobNumber }: { jobNumber: string }) => <div>Pick another line for {jobNumber}</div> }));

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { Allocation } from "../api/engagementTypes";
import { TravelCell } from "./allocationCells";

const alloc = (budget?: Allocation["budget"]): Allocation =>
  ({
    id: "A1",
    engagement: { id: "E1" },
    consultant: { email: "jane@example.com", name: "Jane" },
    start: "2027-02-01",
    end: "2027-02-05",
    travelRequired: "Yes",
    travelRequest: "TRV-1",
    budget,
  }) as unknown as Allocation;

const draw = (a: Allocation) =>
  render(
    <MemoryRouter>
      <TravelCell allocation={a} />
    </MemoryRouter>,
  );

describe("TravelCell budget approval", () => {
  it("shows no chip for a trip with no approval", () => {
    draw(alloc());
    expect(screen.queryByText(/Budget/)).not.toBeInTheDocument();
  });

  it("shows Awaiting Budget Approval without an action", () => {
    draw(alloc({ jobNumber: "TRV-1", approval: "Pending", canChooseLine: false }));
    expect(screen.getByText("Awaiting Budget Approval")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Choose Another Budget Line" })).not.toBeInTheDocument();
  });

  it("shows Budget Rejected with Choose Another Budget Line, which opens the line picker", () => {
    draw(alloc({ jobNumber: "TRV-1", approval: "Rejected", canChooseLine: true }));
    expect(screen.getByText("Budget Rejected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Choose Another Budget Line" }));
    expect(screen.getByText("Pick another line for TRV-1")).toBeInTheDocument();
  });
});
