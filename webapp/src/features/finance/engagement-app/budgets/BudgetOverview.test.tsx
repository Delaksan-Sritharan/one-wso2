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

vi.mock("../api/usePeopleFaces", () => ({ usePeopleFaces: () => (e: string) => ({ fullName: e === "ann@example.com" ? "Ann Lee" : undefined }) }));

import { fireEvent, render, screen, within } from "@testing-library/react";
import type { BudgetSummary, SummaryLine } from "../api/budgetApi";
import BudgetOverview from "./BudgetOverview";

const line = (o: Partial<SummaryLine>): SummaryLine => ({
  lineId: 1, code: "C", functionName: "Sales", name: "L", budgetUsd: 1000, spentUsd: 0, committedUsd: 0, leftUsd: 1000, usedPercent: 0,
  awaitingApprovalUsd: 0, awaitingApprovalCount: 0, holderEmails: [], approvalRequired: false, status: "Active", trips: 0, openTripsWithoutCost: 0, unconvertedCount: 0, ratesPending: false, ...o,
} as SummaryLine);

const lines = [
  line({ lineId: 1, functionName: "Sales", name: "Low", spentUsd: 100, usedPercent: 10, leftUsd: 900 }),
  line({ lineId: 2, functionName: "Eng", name: "Near", spentUsd: 600, committedUsd: 250, usedPercent: 85, leftUsd: 150, approvalRequired: true, holderEmails: ["ann@example.com"], awaitingApprovalCount: 2, awaitingApprovalUsd: 5600 }),
  line({ lineId: 3, functionName: "Sales", name: "Over", spentUsd: 1100, usedPercent: 110, leftUsd: -100, approvalRequired: true }),
  line({ lineId: 4, functionName: "Eng", name: "Idle" }),
];

const summary = (o: Partial<BudgetSummary> = {}): BudgetSummary => ({
  year: 2027, years: [2027], ratesPending: false, expenseAvailable: true, goLive: { enforcing: true }, truncated: false, lines,
  totals: { budgetUsd: 4000, spentUsd: 1800, committedUsd: 250, leftUsd: 1950, usedPercent: 51.25, awaitingApprovalUsd: 8400, awaitingApprovalCount: 3 },
  unassigned: { spentUsd: 0, trips: 0 }, unconverted: { count: 0, currencies: [] }, ...o,
} as BudgetSummary);

const open = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));

describe("BudgetOverview", () => {
  it("shows the three cards: budget, used with its bar and legend, and left with the allocations waiting", () => {
    render(<BudgetOverview summary={summary()} />);
    expect(screen.getByText("USD 4,000")).toBeInTheDocument();
    expect(screen.getByText("4 budget lines")).toBeInTheDocument();
    expect(screen.getByText("USD 2,050")).toBeInTheDocument();
    expect(screen.getByText("Spent so far 1,800")).toBeInTheDocument();
    expect(screen.getByText("Upcoming trips 250")).toBeInTheDocument();
    expect(screen.getByText("USD 1,950")).toBeInTheDocument();
    expect(screen.getByText("3 allocations are waiting for approval (USD 8,400)")).toBeInTheDocument();
  });

  it("shows no waiting sentence when nothing waits, or before go-live", () => {
    const none = summary({ totals: { ...summary().totals, awaitingApprovalCount: 0, awaitingApprovalUsd: 0 } });
    const { unmount } = render(<BudgetOverview summary={none} />);
    expect(screen.queryByText(/waiting for approval/)).not.toBeInTheDocument();
    unmount();
    render(<BudgetOverview summary={summary()} showAwaiting={false} />);
    expect(screen.queryByText(/waiting for approval/)).not.toBeInTheDocument();
  });

  it("says over budget on the Left card when the total is negative", () => {
    render(<BudgetOverview summary={summary({ totals: { ...summary().totals, leftUsd: -50 } })} />);
    expect(screen.getByText("USD 50 over budget")).toBeInTheDocument();
  });

  it("groups lines by function with totals, opening the first group and any group with a line near or over budget", () => {
    render(<BudgetOverview summary={summary()} />);
    expect(screen.getByRole("button", { name: /Sales/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /Eng/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /Sales/ })).toHaveTextContent("2 lines");
    expect(screen.getByRole("button", { name: /Sales/ })).toHaveTextContent("2,000");
  });

  it("starts a group with nothing near or over closed, and opens it on a click", () => {
    const calm = [line({ lineId: 1, functionName: "Sales", name: "A", spentUsd: 10, usedPercent: 1 }), line({ lineId: 2, functionName: "Ops", name: "B", spentUsd: 10, usedPercent: 1 })];
    render(<BudgetOverview summary={summary({ lines: calm })} />);
    expect(screen.getByRole("button", { name: /Ops/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("B")).not.toBeInTheDocument();
    open(/Ops/);
    expect(screen.getByText("B")).toBeInTheDocument();
    open(/Ops/);
    expect(screen.queryByText("B")).not.toBeInTheDocument();
  });

  it("puts the most used line first in a group, with words beside the bar and the dash for no use", () => {
    render(<BudgetOverview summary={summary()} />);
    const text = document.body.textContent ?? "";
    expect(text.indexOf("Over")).toBeLessThan(text.indexOf("Low"));
    expect(screen.getByText("110% · over budget")).toBeInTheDocument();
    expect(screen.getByText("85% · nearly used")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
    expect(screen.getByText("Not used yet")).toBeInTheDocument();
    expect(screen.getByText("-100")).toBeInTheDocument();
  });

  it("shows the three approver forms under each line", () => {
    render(<BudgetOverview summary={summary()} />);
    expect(screen.getByText("Ann Lee")).toBeInTheDocument();
    expect(screen.getByText(/^Approval by/)).toBeInTheDocument();
    expect(screen.getByText("Approval needed, no owner set")).toBeInTheDocument();
    expect(screen.getAllByText("No approval needed")).toHaveLength(2);
  });

  it("opens a line in place with its figures, the waiting allocations and the special approval sentence", () => {
    render(<BudgetOverview summary={summary()} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    const near = screen.getByRole("button", { name: /^Near Approval/ });
    expect(near).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(near);
    expect(near).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("region", { name: "Near details" });
    expect(panel).toHaveTextContent("Spent so far");
    expect(panel).toHaveTextContent("USD 600");
    expect(panel).toHaveTextContent("Upcoming trips");
    expect(panel).toHaveTextContent("Waiting for approval");
    expect(panel).toHaveTextContent("2 allocations · USD 5,600");
    expect(panel).toHaveTextContent("Left");
    expect(panel).toHaveTextContent("When the line has nothing left, a special approval is also needed.");
    expect(within(panel).getAllByRole("button", { name: /^What is / })).toHaveLength(4);
    fireEvent.click(near);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("leaves out the waiting row before go-live and the special approval sentence for a line that needs no approval", () => {
    render(<BudgetOverview summary={summary()} showAwaiting={false} />);
    fireEvent.click(screen.getByRole("button", { name: /^Idle/ }));
    const panel = screen.getByRole("region", { name: "Idle details" });
    expect(panel).not.toHaveTextContent("Waiting for approval");
    expect(panel).not.toHaveTextContent("special approval");
  });

  it("filters to lines near or over budget with a count, and goes back with All lines", () => {
    render(<BudgetOverview summary={summary()} />);
    open("Near or over budget (2)");
    expect(screen.getByRole("button", { name: "Near or over budget (2)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Low")).not.toBeInTheDocument();
    expect(screen.getByText("Near")).toBeInTheDocument();
    open("All lines");
    expect(screen.getByText("Low")).toBeInTheDocument();
  });

  it("searches by name or owner, and says when nothing matches", () => {
    render(<BudgetOverview summary={summary()} />);
    fireEvent.change(screen.getByLabelText("Search budget lines"), { target: { value: "ann lee" } });
    expect(screen.getByText("Near")).toBeInTheDocument();
    expect(screen.queryByText("Low")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search budget lines"), { target: { value: "zzz" } });
    expect(screen.getByText("No Budget Lines Match")).toBeInTheDocument();
  });

  it("shows a skeleton while loading and an empty state with no lines", () => {
    const { unmount } = render(<BudgetOverview />);
    expect(document.querySelector("[aria-busy='true']")).not.toBeNull();
    unmount();
    render(<BudgetOverview summary={summary({ lines: [] })} />);
    expect(screen.getByText("No Budget Lines Yet")).toBeInTheDocument();
  });
});
