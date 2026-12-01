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

const state = vi.hoisted(() => ({ mutate: vi.fn(), access: { budgetStep: true, budgetsEnforcing: true } }));
vi.mock("../api/useEngagementMutations", () => ({
  useCreateAllocation: () => ({ mutate: state.mutate, isPending: false }),
  useIdempotencyKey: () => ({ key: "k", renew: vi.fn() }),
}));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => state.access }));
const showSuccess = vi.fn();
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess }) }));
const prefetch = vi.fn();
vi.mock("../api/budgetApi", () => ({ useBudgetPreview: (...args: unknown[]) => prefetch(...args) }));
vi.mock("../budgets/BudgetPreviewCard", () => ({
  default: ({ creates }: { creates?: boolean }) => <p>{creates ? "Budget card, trip created" : "Budget card, no trip yet"}</p>,
}));

import { fireEvent, render, screen, within } from "@testing-library/react";
import type { Engagement } from "../api/engagementTypes";
import AllocationDialog from "./AllocationDialog";

const engagement = { id: "1", kind: "customer", typeId: 3, title: "Pilot", allocationType: "Pre-Sale", code: "X", start: "2027-02-01", end: "2027-02-05" } as unknown as Engagement;

const draw = () => render(<AllocationDialog engagement={engagement} consultant={{ email: "a@example.com", name: "Ann" }} timeZones={[]} onClose={vi.fn()} />);

const chooseTravel = (value: string) => {
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /Travel Required/ }));
  fireEvent.click(within(screen.getByRole("listbox")).getByText(value));
};

beforeEach(() => {
  state.access = { budgetStep: true, budgetsEnforcing: true };
  state.mutate.mockReset();
  showSuccess.mockClear();
});

describe("AllocationDialog travel budget", () => {
  it("shows the read-only card when a travel request will be raised, and sends no budget line", () => {
    draw();
    chooseTravel("Yes");
    expect(screen.getByText("Budget card, trip created")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Budget Line/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Allocation" }));
    expect(state.mutate.mock.calls[0][0].body).not.toHaveProperty("budgetLineId");
  });

  it("shows no card when travel is not required", () => {
    draw();
    chooseTravel("No");
    expect(screen.queryByText(/Budget card/)).not.toBeInTheDocument();
  });

  it("asks for the budget only when travel is required, and not while travel is blank or No", () => {
    draw();
    expect(prefetch).toHaveBeenLastCalledWith(expect.objectContaining({ engagementId: "1" }), false);
    chooseTravel("Yes");
    expect(prefetch).toHaveBeenLastCalledWith(expect.anything(), true);
    chooseTravel("No");
    expect(prefetch).toHaveBeenLastCalledWith(expect.anything(), false);
  });

  it("tells the card that a tentative allocation creates no trip", () => {
    draw();
    chooseTravel("Yes");
    fireEvent.click(screen.getByRole("checkbox", { name: "Tentative Allocation" }));
    expect(screen.getByText("Budget card, no trip yet")).toBeInTheDocument();
  });

  it("adds where the budget decision stands to the success message when the trip is held back", () => {
    state.mutate.mockImplementation((_v, o: { onSuccess: (b: unknown) => void }) => o.onSuccess({ state: "PendingApproval", message: "Waiting for budget approval" }));
    draw();
    chooseTravel("Yes");
    fireEvent.click(screen.getByRole("button", { name: "Add Allocation" }));
    expect(showSuccess).toHaveBeenCalledWith("Allocation added successfully. Waiting for budget approval");
  });

  it("before go-live shows no budget card and no budget note, and still loads nothing budget-related", () => {
    state.access = { budgetStep: false, budgetsEnforcing: false };
    state.mutate.mockImplementation((_v, o: { onSuccess: (b: unknown) => void }) => o.onSuccess({ state: "PendingApproval", message: "Waiting for budget approval" }));
    draw();
    chooseTravel("Yes");
    expect(screen.queryByText(/Budget card/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Allocation" }));
    expect(showSuccess).toHaveBeenCalledWith("Allocation added successfully");
  });
});
