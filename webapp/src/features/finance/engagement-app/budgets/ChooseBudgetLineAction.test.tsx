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

const state = vi.hoisted(() => ({ setBudgetLine: true }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({ setBudgetLine: state.setBudgetLine }) }));
vi.mock("./SetBudgetLineDialog", () => ({ default: ({ jobNumber }: { jobNumber: string }) => <div>Dialog for {jobNumber}</div> }));

import { fireEvent, render, screen } from "@testing-library/react";
import type { TripBudget } from "../api/engagementTypes";
import ChooseBudgetLineAction from "./ChooseBudgetLineAction";

const budget = (over: Partial<TripBudget> = {}): TripBudget => ({ jobNumber: "TRV-1", year: 2027, source: "NONE", needsLine: true, canEdit: true, ...over });

describe("ChooseBudgetLineAction", () => {
  it("offers Choose Budget Line for a trip with no line and opens the dialog", () => {
    state.setBudgetLine = true;
    render(<ChooseBudgetLineAction jobNumber="TRV-1" budget={budget()} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose Budget Line" }));
    expect(screen.getByText("Dialog for TRV-1")).toBeTruthy();
  });
  it("is absent for people who cannot set lines, and when the trip has a line or no budget", () => {
    state.setBudgetLine = false;
    const { container, rerender } = render(<ChooseBudgetLineAction jobNumber="TRV-1" budget={budget()} />);
    expect(container.textContent).toBe("");
    state.setBudgetLine = true;
    rerender(<ChooseBudgetLineAction jobNumber="TRV-1" budget={budget({ line: { lineId: 1, name: "x" } })} />);
    expect(container.textContent).toBe("");
    rerender(<ChooseBudgetLineAction jobNumber="TRV-1" />);
    expect(container.textContent).toBe("");
  });
});
