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

const state = vi.hoisted(() => ({ access: {} as Record<string, boolean> }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => state.access }));

import { render, screen } from "@testing-library/react";
import type { TravelRequest } from "../api/engagementTypes";
import { InfoTab } from "./TravelRequestPage";

const trip = (over: Partial<TravelRequest> = {}): TravelRequest =>
  ({
    jobNumber: "TRV-1",
    country: "Germany",
    status: "New",
    budget: { jobNumber: "TRV-1", line: { lineId: 7, name: "Sales: EU" } },
    ...over,
  }) as unknown as TravelRequest;

beforeEach(() => {
  state.access = { onlyAgent: false, budgetsEnforcing: true };
});

describe("Travel request info tab, budget block", () => {
  it("shows the budget line from the allocation type once budget approval has started", () => {
    render(<InfoTab t={trip()} />);
    expect(screen.getByText("Budget Line (From Allocation Type)")).toBeInTheDocument();
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
  });

  it("shows no budget fact before go-live", () => {
    state.access = { onlyAgent: false, budgetsEnforcing: false };
    render(<InfoTab t={trip({ budgetHold: "Pending" })} />);
    expect(screen.queryByText(/Budget Line/)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("tells the Travel Team why the budget holds the request, in budget words", () => {
    render(<InfoTab t={trip({ budgetHold: "NoLine" })} />);
    expect(screen.getByRole("alert")).toHaveTextContent("has no budget line yet");
  });

  it("gives an only-agent no budget fact but, when the budget holds the request, the neutral alert with no budget terms", () => {
    state.access = { onlyAgent: true, budgetsEnforcing: false };
    const { container } = render(<InfoTab t={trip({ budgetHold: "Rejected" })} />);
    expect(screen.queryByText(/Budget Line/)).not.toBeInTheDocument();
    expect(screen.queryByText("Sales: EU")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("This travel request cannot be updated yet. The Travel Team will let you know when it can.");
    expect(container.textContent).not.toMatch(/budget|rejected|approv/i);
  });

  it("shows an only-agent nothing about the budget when nothing holds the request", () => {
    state.access = { onlyAgent: true, budgetsEnforcing: false };
    render(<InfoTab t={trip()} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
