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

vi.mock("../api/usePeopleFaces", () => ({
  usePeopleFaces: () => (e: string) => (e === "r@example.com" ? { fullName: "Olive Owner" } : {}),
}));
import { render, screen } from "@testing-library/react";
import type { BudgetSummary } from "../api/budgetApi";
import BudgetSummaryTable from "./BudgetSummaryTable";

const fig = { budgetUsd: 1000, spentUsd: 400, committedUsd: 800, leftUsd: -200, usedPercent: 120, awaitingApprovalUsd: 0, awaitingApprovalCount: 0 };
const summary: BudgetSummary = {
  year: 2027,
  years: [],
  ratesPending: false,
  expenseAvailable: true,
  truncated: false,
  goLive: { enforcing: true },
  lines: [{ ...fig, lineId: 7, functionName: "Sales", name: "EU", holderEmails: ["r@example.com"], approvalRequired: true, status: "Active", trips: 3, openTripsWithoutCost: 1, unconvertedCount: 0, ratesPending: false }],
  totals: { ...fig, budgetUsd: 1000000, leftUsd: 5 },
  unassigned: { spentUsd: 4120.55, tripsWithoutLine: 1, noTripSpendUsd: 0 },
  unconverted: { count: 0, currencies: [] },
};

describe("BudgetSummaryTable", () => {
  it("shows the line, the Unassigned row with spent only, and the Total", () => {
    render(<BudgetSummaryTable summary={summary} />);
    expect(screen.getByText("Olive Owner")).toBeInTheDocument();
    expect(screen.getByText("Unassigned")).toBeInTheDocument();
    expect(screen.getByText("4,120.55")).toBeInTheDocument();
    expect(screen.getByText("1 travel request")).toBeInTheDocument();
    expect(screen.getByText("Total")).toBeInTheDocument();
    expect(screen.getByText("1,000,000.00")).toBeInTheDocument();
  });

  it("shows what awaits approval, as an amount and a count, beside Left", () => {
    const s = { ...summary, lines: [{ ...summary.lines[0], awaitingApprovalUsd: 2500, awaitingApprovalCount: 2 }], totals: { ...summary.totals, awaitingApprovalUsd: 2500, awaitingApprovalCount: 2 } };
    render(<BudgetSummaryTable summary={s} />);
    expect(screen.getByText("Awaiting Approval (USD)")).toBeInTheDocument();
    expect(screen.getAllByText("2,500.00")).toHaveLength(2);
    expect(screen.getAllByText("2 allocations").length).toBeGreaterThan(0);
    expect(screen.getByText("Awaiting Approval")).toBeInTheDocument();
    expect(screen.getByText("USD 2,500.00 (2 allocations)")).toBeInTheDocument();
    expect(screen.getByText(/Awaiting approval is not taken off\./)).toBeInTheDocument();
  });

  it("shows the summary strip, the Sub Function and Used columns, and sorts by used percent", () => {
    const low = { ...fig, budgetUsd: 1000, spentUsd: 100, committedUsd: 0, leftUsd: 900, usedPercent: 10 };
    const s = { ...summary, lines: [{ ...summary.lines[0], lineId: 1, name: "Low", ...low }, summary.lines[0]] };
    render(<BudgetSummaryTable summary={s} />);
    expect(screen.getByText("Total Budget")).toBeInTheDocument();
    expect(screen.getByText("Left for the Year")).toBeInTheDocument();
    expect(screen.getByText("1 budget line has used 80% or more of its budget")).toBeInTheDocument();
    expect(screen.getByText("Sub Function")).toBeInTheDocument();
    expect(screen.getByText("Used")).toBeInTheDocument();
    expect(screen.getAllByText("120.0%")).toHaveLength(2);
    const names = screen.getAllByRole("row").map((r) => r.textContent ?? "");
    expect(names.findIndex((t) => t.startsWith("SalesEU"))).toBeLessThan(names.findIndex((t) => t.startsWith("SalesLow")));
    expect(names.findIndex((t) => t.startsWith("Unassigned") || t.includes("No budget line"))).toBeGreaterThan(names.findIndex((t) => t.startsWith("SalesLow")));
    expect(screen.getAllByRole("meter").length).toBeGreaterThan(2);
  });

  it("shows no notice when everything loaded and converted", () => {
    render(<BudgetSummaryTable summary={summary} />);
    expect(screen.queryByText(/could not be loaded/)).not.toBeInTheDocument();
    expect(screen.queryByText(/without an exchange rate/)).not.toBeInTheDocument();
  });

  it("warns that spent may be low when card expenses and claims could not be loaded", () => {
    render(<BudgetSummaryTable summary={{ ...summary, expenseAvailable: false }} />);
    expect(screen.getByText("Card expenses and claims could not be loaded, so spent may be low.")).toBeInTheDocument();
  });

  it("shows one incomplete-figures notice when a line has unconverted costs or rates pending, or the ledger or awaiting list was cut", () => {
    const notice = /^Some figures are incomplete\./;
    for (const summ of [
      { ...summary, lines: [{ ...summary.lines[0], unconvertedCount: 2 }] },
      { ...summary, lines: [{ ...summary.lines[0], ratesPending: true }] },
      { ...summary, truncated: true },
    ]) {
      const { unmount } = render(<BudgetSummaryTable summary={summ} />);
      expect(screen.getAllByText(notice)).toHaveLength(1);
      unmount();
    }
    render(<BudgetSummaryTable summary={summary} />);
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it("says how many rows without an exchange rate are left out", () => {
    render(<BudgetSummaryTable summary={{ ...summary, unconverted: { count: 3, currencies: ["XYZ"] } }} />);
    expect(screen.getByText("3 rows without an exchange rate are left out of these figures.")).toBeInTheDocument();
  });

  it("shows the spend with no trip under Unassigned", () => {
    render(<BudgetSummaryTable summary={{ ...summary, unassigned: { ...summary.unassigned, noTripSpendUsd: 812.4 } }} />);
    expect(screen.getByText("1 travel request, 812.40 of this is spend with no trip")).toBeInTheDocument();
  });

  it("draws a negative Left in the error colour", () => {
    render(<BudgetSummaryTable summary={summary} />);
    expect(screen.getByText("-200.00")).toHaveStyle({ color: "rgb(211, 47, 47)" });
  });

  it("keeps the headers and the captions while loading, and says when amounts are still converting", () => {
    const { rerender } = render(<BudgetSummaryTable />);
    expect(screen.getByText("Upcoming Trips (USD)")).toBeInTheDocument();
    rerender(<BudgetSummaryTable summary={{ ...summary, ratesPending: true }} />);
    expect(screen.getByText("Some amounts are still being converted. Refresh in a minute.")).toBeInTheDocument();
  });
});
