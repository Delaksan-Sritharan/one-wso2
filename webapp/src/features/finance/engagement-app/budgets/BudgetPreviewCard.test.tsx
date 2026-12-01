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

const state = vi.hoisted(() => ({ q: {} as Record<string, unknown> }));
vi.mock("../api/budgetApi", () => ({ useBudgetPreview: () => state.q }));

import { render, screen } from "@testing-library/react";
import type { BudgetPreview } from "../api/budgetApi";
import BudgetPreviewCard from "./BudgetPreviewCard";

const preview: BudgetPreview = {
  inScope: true,
  country: "Germany",
  source: "REGION",
  suggested: { lineId: 7, code: "SALES_EU", name: "Sales: EU" },
  line: { lineId: 7, name: "Sales: EU", holderEmails: [], budgetUsd: 75000, spentUsd: 21350.1, committedUsd: 8400, leftUsd: 1950, usedPercent: 97.4 },
  alternatives: [
    { lineId: 7, code: "SALES_EU", name: "Sales: EU", leftUsd: 1950, budgetUsd: 75000, spentUsd: 21350.1, committedUsd: 8400, usedPercent: 97.4 },
    { lineId: 3, code: "SALES_APAC", name: "Sales: APAC", leftUsd: 51200, budgetUsd: 51200, spentUsd: 0, committedUsd: 0, usedPercent: 0 },
  ],
  typicalCost: { usd: 2800, basis: "country", sampleSize: 14 },
  warning: true,
  ratesPending: false,
};

const draw = (onChange = vi.fn(), value: number | null = null, start = "2027-02-01", action?: "add" | "confirm") => {
  render(<BudgetPreviewCard engagementId="1" travellerEmail="a@example.com" startDate={start} endDate="2027-02-05" value={value} onChange={onChange} action={action} />);
  return onChange;
};

beforeEach(() => {
  state.q = { data: undefined, isPending: true, isError: false };
});

describe("BudgetPreviewCard", () => {
  it("keeps the title and shows no figures while loading", () => {
    draw();
    expect(screen.getByText("Travel Budget")).toBeInTheDocument();
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
    expect(screen.queryByText("Budget")).not.toBeInTheDocument();
  });

  it("preselects the suggestion and warns when a typical trip costs more than what is left", () => {
    state.q = { data: preview, isPending: false, isError: false };
    const onChange = draw(vi.fn(), 7);
    expect(onChange).toHaveBeenCalledWith(7);
    expect(screen.getByText("From the customer's region. You can choose a different line.")).toBeInTheDocument();
    expect(screen.getByText("Based on 14 past trips")).toBeInTheDocument();
    expect(screen.getByText("This line may not cover a typical trip to Germany. You can still add the allocation.")).toBeInTheDocument();
  });

  it("shows the headline, the meter, the legend and the over text", () => {
    const line = { ...preview.line!, budgetUsd: 30000, leftUsd: 250, usedPercent: 99.2 };
    state.q = { data: { ...preview, line }, isPending: false, isError: false };
    draw(vi.fn(), 7);
    expect(screen.getByText("USD 250 left of 30,000")).toBeInTheDocument();
    expect(screen.getByText("Spent USD 21,350.10")).toBeInTheDocument();
    expect(screen.getByText("Upcoming trips USD 8,400")).toBeInTheDocument();
    expect(screen.getByText("This trip about USD 2,800")).toBeInTheDocument();
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("This trip would go over by USD 2,550.10")).toBeInTheDocument();
  });

  it("shows the meter and legend for a line other than the suggestion, even with nothing spent", () => {
    state.q = { data: preview, isPending: false, isError: false };
    draw(vi.fn(), 3);
    expect(screen.getByText("USD 51,200 left of 51,200")).toBeInTheDocument();
    expect(screen.getByRole("meter")).toBeInTheDocument();
    expect(screen.getByText("Spent USD 0")).toBeInTheDocument();
  });

  it("shows when the figures were read, and no caption when the time is unknown", () => {
    state.q = { data: preview, isPending: false, isError: false, dataUpdatedAt: Date.UTC(2026, 10, 24, 8, 15) };
    const { unmount } = render(<BudgetPreviewCard engagementId="1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" value={7} onChange={vi.fn()} />);
    expect(screen.getByText("As of 24 Nov 2026 08:15 UTC")).toBeInTheDocument();
    unmount();
    state.q = { data: preview, isPending: false, isError: false, dataUpdatedAt: 0 };
    draw(vi.fn(), 7);
    expect(screen.queryByText(/^As of/)).not.toBeInTheDocument();
  });

  it("shows the suggested line and figures read-only for a tentative allocation", () => {
    state.q = { data: preview, isPending: false, isError: false };
    const onChange = vi.fn();
    render(<BudgetPreviewCard readOnly engagementId="1" travellerEmail="a@example.com" startDate="2027-02-01" endDate="2027-02-05" value={null} onChange={onChange} />);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("Sales: EU")).toBeInTheDocument();
    expect(screen.getByText("From the customer's region. The line is set when the allocation is confirmed.")).toBeInTheDocument();
    expect(screen.getByText("USD 1,950 left of 75,000")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("preselects the suggestion when a read-only card becomes editable", () => {
    state.q = { data: preview, isPending: false, isError: false };
    const onChange = vi.fn();
    const props = { engagementId: "1", travellerEmail: "a@example.com", startDate: "2027-02-01", endDate: "2027-02-05", value: null, onChange };
    const { rerender } = render(<BudgetPreviewCard readOnly {...props} />);
    expect(onChange).not.toHaveBeenCalled();
    rerender(<BudgetPreviewCard {...props} />);
    expect(onChange).toHaveBeenCalledWith(7);
  });

  it("uses this country when the country is blank", () => {
    state.q = { data: { ...preview, country: undefined }, isPending: false, isError: false };
    draw(vi.fn(), 7);
    expect(screen.getByText("Based on 14 past trips")).toBeInTheDocument();
    expect(screen.getByText(/may not cover a typical trip to this country/)).toBeInTheDocument();
  });

  it("words the warning for a status change when asked to confirm", () => {
    state.q = { data: preview, isPending: false, isError: false };
    draw(vi.fn(), 7, "2027-02-01", "confirm");
    expect(screen.getByText(/You can still confirm it.$/)).toBeInTheDocument();
    expect(screen.queryByText(/add the allocation/)).not.toBeInTheDocument();
  });

  it("says so when no line could be suggested", () => {
    state.q = { data: { ...preview, suggested: undefined, line: undefined, source: "NONE", warning: false }, isPending: false, isError: false };
    const onChange = draw();
    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.getByText(/No budget line could be suggested/)).toBeInTheDocument();
  });

  it("says no budget applies when the date is outside every year, and sends no line", () => {
    state.q = { data: { inScope: false, source: "NONE", alternatives: [], warning: false, ratesPending: false }, isPending: false, isError: false };
    const onChange = draw(vi.fn(), 7);
    expect(screen.getByText("No travel budget applies to trips starting on this date.")).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("shows the error text and sends no line when the budget cannot be read", () => {
    state.q = { data: undefined, isPending: false, isError: true };
    const onChange = draw(vi.fn(), 7);
    expect(screen.getByText("Budget details could not be loaded. You can still add the allocation.")).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("words the error for a status change when asked to confirm", () => {
    state.q = { data: undefined, isPending: false, isError: true };
    draw(vi.fn(), null, "2027-02-01", "confirm");
    expect(screen.getByText("Budget details could not be loaded. You can still confirm it.")).toBeInTheDocument();
  });
});
