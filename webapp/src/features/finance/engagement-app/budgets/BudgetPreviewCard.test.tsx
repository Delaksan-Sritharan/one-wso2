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

const state = vi.hoisted(() => ({ q: {} as Record<string, unknown>, inform: vi.fn(), informing: false }));
vi.mock("../api/budgetApi", () => ({ useBudgetPreview: () => state.q, useInformTravelTeam: () => ({ mutate: state.inform, isPending: state.informing }) }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => ({}) }));

import { fireEvent, render, screen } from "@testing-library/react";
import { HttpError } from "@api/http";
import type { BudgetPreview } from "../api/budgetApi";
import BudgetPreviewCard from "./BudgetPreviewCard";

const preview: BudgetPreview = {
  inScope: true,
  country: "Germany",
  approvalRequired: false,
  noLine: false,
  notActive: false,
  goLive: { enforcing: true },
  line: { lineId: 7, name: "Sales: EU", budgetUsd: 75000, spentUsd: 21350.1, committedUsd: 8400, leftUsd: 1950, usedPercent: 97.4 },
  typicalCost: { usd: 2800, basis: "country", sampleSize: 14 },
  warning: true,
  ratesPending: false,
};

const draw = (start = "2027-02-01", action?: "add" | "confirm", creates?: boolean) =>
  render(<BudgetPreviewCard engagementId="1" travellerEmail="a@example.com" startDate={start} endDate="2027-02-05" action={action} creates={creates} />);

beforeEach(() => {
  state.inform.mockReset();
  state.informing = false;
  state.q = { data: undefined, isPending: true, isError: false };
});

describe("BudgetPreviewCard", () => {
  it("keeps the title and shows no figures while loading", () => {
    draw();
    expect(screen.getByText("Travel Budget")).toBeInTheDocument();
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
    expect(screen.queryByText("Budget")).not.toBeInTheDocument();
  });

  it("shows the line from the allocation type, read-only, and warns when a typical trip costs more than what is left", () => {
    state.q = { data: preview, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
    expect(screen.getByText("From the allocation type")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByText("Based on 14 past trips")).toBeInTheDocument();
    expect(screen.getByText("This line may not cover a typical trip to Germany. You can still add the allocation.")).toBeInTheDocument();
  });

  it("shows the headline, the meter, the legend and the over text", () => {
    const line = { ...preview.line!, budgetUsd: 30000, leftUsd: 250, usedPercent: 99.2 };
    state.q = { data: { ...preview, line }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("USD 250.00 left of USD 30,000.00")).toBeInTheDocument();
    expect(screen.getByText("Spent USD 21,350.10")).toBeInTheDocument();
    expect(screen.getByText("Upcoming trips USD 8,400.00")).toBeInTheDocument();
    expect(screen.getByText("This trip about USD 2,800.00")).toBeInTheDocument();
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("This trip would go over by USD 2,550.10")).toBeInTheDocument();
  });

  it("shows when the figures were read, and no caption when the time is unknown", () => {
    state.q = { data: preview, isPending: false, isError: false, dataUpdatedAt: Date.UTC(2026, 10, 24, 8, 15) };
    const { unmount } = draw();
    expect(screen.getByText("As of 24 Nov 2026 08:15 UTC")).toBeInTheDocument();
    unmount();
    state.q = { data: preview, isPending: false, isError: false, dataUpdatedAt: 0 };
    draw();
    expect(screen.queryByText(/^As of/)).not.toBeInTheDocument();
  });

  it("before go-live shows one hint and the figures as information, with no approval note", () => {
    state.q = { data: { ...preview, approvalRequired: true, goLive: { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false } }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Budget approval starts on 1 Jan 2999. Until then travel requests are created as usual.")).toBeInTheDocument();
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
    expect(screen.queryByText(/budget owner approves this trip first/)).not.toBeInTheDocument();
  });

  it("tells the help, before go-live, that the steps begin on the go-live date, and not after", async () => {
    state.q = { data: { ...preview, goLive: { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false } }, isPending: false, isError: false };
    const { unmount } = draw();
    fireEvent.click(screen.getByRole("button", { name: "How is the line chosen?" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("From 1 Jan 2999,");
    unmount();
    state.q = { data: { ...preview, goLive: { effectiveFrom: "2027-01-01T00:00:00Z", enforcing: true } }, isPending: false, isError: false };
    draw();
    fireEvent.click(screen.getByRole("button", { name: "How is the line chosen?" }));
    expect(await screen.findByRole("dialog")).not.toHaveTextContent("From 1 Jan");
  });

  it("shows no hint once enforcing, and none when budgets are not active", () => {
    state.q = { data: { ...preview, goLive: { effectiveFrom: "2027-01-01T00:00:00Z", enforcing: true } }, isPending: false, isError: false };
    const { unmount } = draw();
    expect(screen.queryByText(/Budget approval starts/)).not.toBeInTheDocument();
    unmount();
    state.q = { data: { ...preview, notActive: true, goLive: { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false } }, isPending: false, isError: false };
    draw();
    expect(screen.queryByText(/Budget approval starts/)).not.toBeInTheDocument();
  });

  it("says the owner approves first when the line needs approval", () => {
    state.q = { data: { ...preview, approvalRequired: true }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("The budget owner approves this trip first. The travel request is created after that.")).toBeInTheDocument();
  });

  it("says the budget is decided on confirmation for a tentative allocation, with no warning", () => {
    state.q = { data: { ...preview, approvalRequired: true }, isPending: false, isError: false };
    draw("2027-02-01", "add", false);
    expect(screen.getByText("The budget is decided when the allocation is confirmed.")).toBeInTheDocument();
    expect(screen.queryByText(/may not cover a typical trip/)).not.toBeInTheDocument();
    expect(screen.queryByText(/budget owner approves this trip first/)).not.toBeInTheDocument();
  });

  it("uses this country when the country is blank", () => {
    state.q = { data: { ...preview, country: undefined }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Based on 14 past trips")).toBeInTheDocument();
    expect(screen.getByText(/may not cover a typical trip to this country/)).toBeInTheDocument();
  });

  it("words the warning for a status change when asked to confirm", () => {
    state.q = { data: preview, isPending: false, isError: false };
    draw("2027-02-01", "confirm");
    expect(screen.getByText(/You can still confirm it.$/)).toBeInTheDocument();
    expect(screen.queryByText(/add the allocation/)).not.toBeInTheDocument();
  });

  const noLine = { ...preview, line: undefined, noLine: true, warning: false, goLive: { enforcing: true } };
  const drawNoLine = (blocked = vi.fn(), creates = true) => {
    state.q = { data: noLine, isPending: false, isError: false };
    render(<BudgetPreviewCard engagementId="E1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" creates={creates} allocationTypeId="12" onBlockedChange={blocked} />);
    return blocked;
  };

  it("warns that the allocation cannot be added when the type has no budget line, offers Inform Travel Team, and tells the form it is blocked", () => {
    const blocked = drawNoLine();
    expect(screen.getByText("This allocation type has no budget line yet, so an allocation that needs travel cannot be added.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inform Travel Team" })).toBeInTheDocument();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    expect(blocked).toHaveBeenLastCalledWith(true);
  });

  it("calls the request once with the type and engagement, shows it busy, and confirms when sent", () => {
    state.inform.mockImplementation((_v: unknown, o: { onSuccess: (r: unknown) => void }) => o.onSuccess({ sent: true }));
    drawNoLine();
    fireEvent.click(screen.getByRole("button", { name: "Inform Travel Team" }));
    expect(state.inform).toHaveBeenCalledTimes(1);
    expect(state.inform.mock.calls[0][0]).toEqual({ allocationTypeId: "12", engagementId: "E1" });
    expect(screen.getByText("The Travel Team has been informed. You are copied on the email.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Inform Travel Team" })).not.toBeInTheDocument();
  });

  it("shows the server's message when the Travel Team was already informed", () => {
    state.inform.mockImplementation((_v: unknown, o: { onSuccess: (r: unknown) => void }) => o.onSuccess({ sent: false, message: "The Travel Team was already informed about this allocation type." }));
    drawNoLine();
    fireEvent.click(screen.getByRole("button", { name: "Inform Travel Team" }));
    expect(screen.getByText("The Travel Team was already informed about this allocation type.")).toBeInTheDocument();
  });

  it("shows the server's message on failure and leaves the button usable", () => {
    state.inform.mockImplementation((_v: unknown, o: { onError: (e: unknown) => void }) => o.onError(new HttpError("/x", 409, JSON.stringify({ message: "This allocation type already has a budget line." }))));
    drawNoLine();
    fireEvent.click(screen.getByRole("button", { name: "Inform Travel Team" }));
    expect(screen.getByText("This allocation type already has a budget line.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inform Travel Team" })).toBeEnabled();
  });

  it("shows the button busy and disabled while the request runs", () => {
    state.informing = true;
    drawNoLine();
    expect(screen.getByRole("button", { name: "Informing…" })).toBeDisabled();
  });

  it("shows no button and blocks nothing before go-live", () => {
    state.q = { data: { ...noLine, goLive: { effectiveFrom: "2999-01-01T00:00:00Z", enforcing: false } }, isPending: false, isError: false };
    const blocked = vi.fn();
    const { unmount } = render(<BudgetPreviewCard engagementId="E1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" allocationTypeId="12" onBlockedChange={blocked} />);
    expect(screen.queryByRole("button", { name: "Inform Travel Team" })).not.toBeInTheDocument();
    expect(screen.getByText(/Set one before budget approval starts/)).toBeInTheDocument();
    expect(blocked).not.toHaveBeenCalledWith(true);
    unmount();
  });

  it("for a tentative allocation, warns that it cannot be confirmed and offers Inform Travel Team, without blocking it", () => {
    const second = drawNoLine(vi.fn(), false);
    expect(screen.getByText("This allocation type has no budget line yet, so this allocation cannot be confirmed until one is set.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inform Travel Team" })).toBeInTheDocument();
    expect(second).not.toHaveBeenCalledWith(true);
  });

  it("shows one calm notice when budgets are not active, with no figures", () => {
    state.q = { data: { ...preview, notActive: true }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("Travel budgets are not active right now.")).toBeInTheDocument();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    expect(screen.queryByText("Sales: EU")).not.toBeInTheDocument();
  });

  it("says no budget applies when the date is outside every year", () => {
    state.q = { data: { inScope: false, approvalRequired: false, noLine: false, notActive: false, goLive: { enforcing: true }, warning: false, ratesPending: false }, isPending: false, isError: false };
    draw();
    expect(screen.getByText("No travel budget applies to trips starting on this date.")).toBeInTheDocument();
  });

  it("shows the error text when the budget cannot be read, and asks for valid dates first", () => {
    state.q = { data: undefined, isPending: false, isError: true };
    const { unmount } = draw();
    expect(screen.getByText("Budget details could not be loaded. You can still add the allocation.")).toBeInTheDocument();
    unmount();
    draw("");
    expect(screen.getByText("Choose valid dates to see the travel budget.")).toBeInTheDocument();
  });

  it("words the error for a status change when asked to confirm", () => {
    state.q = { data: undefined, isPending: false, isError: true };
    draw("2027-02-01", "confirm");
    expect(screen.getByText("Budget details could not be loaded. You can still confirm it.")).toBeInTheDocument();
  });
});
