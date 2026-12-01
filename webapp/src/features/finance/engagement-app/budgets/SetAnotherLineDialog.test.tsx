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

const state = vi.hoisted(() => ({ save: vi.fn(), saveTrip: vi.fn(), success: vi.fn(), year: undefined as number | undefined }));
vi.mock("../api/budgetApi", () => ({
  useBudgetLines: (y?: number) => {
    state.year = y;
    return {
    data: [
      { id: 7, name: "Sales: EU", status: "Active" },
      { id: 3, name: "Sales: APAC", status: "Active" },
      { id: 9, name: "Old line", status: "Retired" },
    ],
    isPending: false,
    isError: false,
  };
  },
  useBudgetSummary: () => ({ data: { lines: [{ lineId: 3, leftUsd: 51200 }] } }),
  useSetAllocationBudgetLine: () => ({ mutate: state.save, isPending: false }),
  useSetTripBudgetLine: () => ({ mutate: state.saveTrip, isPending: false }),
}));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-query", async (orig) => ({ ...(await orig<typeof import("@tanstack/react-query")>()), useQueryClient: () => ({ invalidateQueries: refresh }) }));
vi.mock("../api/engagementBasis", () => ({ useEngagementBasis: () => ({ key: (...p: unknown[]) => ["engagement-app", ...p] }) }));
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess: state.success }) }));

import { fireEvent, render, screen, within } from "@testing-library/react";
import { HttpError } from "@api/http";
import SetAnotherLineDialog from "./SetAnotherLineDialog";

const target = {allocationId:"A1",label:"A1, Tess Traveller",rejected:{ lineId: 7, name: "Sales: EU" },year:2026};

beforeEach(() => {
  state.save.mockReset();
  state.saveTrip.mockReset();
  refresh.mockReset();
});

describe("SetAnotherLineDialog", () => {
  it("offers the other active lines only, with what they have left", () => {
    render(<SetAnotherLineDialog target={target} onClose={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
    const list = within(screen.getByRole("listbox"));
    expect(list.getByText("Sales: APAC, USD 51,200.00 left")).toBeInTheDocument();
    expect(list.queryByText(/Sales: EU/)).not.toBeInTheDocument();
    expect(list.queryByText(/Old line/)).not.toBeInTheDocument();
  });

  it("lists the lines of the decision's year", () => {
    render(<SetAnotherLineDialog target={target} onClose={vi.fn()} />);
    expect(state.year).toBe(2026);
  });

  it("sets the line of a pre-existing Rejected trip by its job number", () => {
    render(<SetAnotherLineDialog target={{ jobNumber: "TRV-1", label: "TRV-1" }} onClose={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText(/Sales: APAC/));
    fireEvent.click(screen.getByRole("button", { name: "Set Budget Line" }));
    expect(state.saveTrip.mock.calls[0][0]).toEqual({ jobNumber: "TRV-1", budgetLineId: 3 });
    expect(state.save).not.toHaveBeenCalled();
  });

  it("needs a line, then sends it for the allocation", () => {
    render(<SetAnotherLineDialog target={target} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Set Budget Line" }));
    expect(state.save).not.toHaveBeenCalled();
    expect(screen.getByText("Choose a budget line.")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText(/Sales: APAC/));
    fireEvent.click(screen.getByRole("button", { name: "Set Budget Line" }));
    expect(state.save.mock.calls[0][0]).toEqual({ allocationId: "A1", budgetLineId: 3 });
  });

  it("shows the server's message when it refuses", () => {
    state.save.mockImplementation((_v: unknown, o?: { onError: (e: unknown) => void }) => o?.onError(new HttpError("/x", 409, JSON.stringify({ message: "The budget of this allocation was not rejected." }))));
    render(<SetAnotherLineDialog target={target} onClose={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Budget Line/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByText(/Sales: APAC/));
    fireEvent.click(screen.getByRole("button", { name: "Set Budget Line" }));
    expect(screen.getByText("The budget of this allocation was not rejected.")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledWith({ queryKey: ["engagement-app", "budgets"] });
    expect(refresh).toHaveBeenCalledWith({ queryKey: ["engagement-app", "allocations"] });
  });
});
