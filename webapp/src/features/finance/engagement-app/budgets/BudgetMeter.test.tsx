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

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import BudgetMeter, { BudgetLegend } from "./BudgetMeter";
import { SERIES, meterShares, meterStatus } from "./meterMath";

describe("meterShares", () => {
  it("sizes the segments as shares of the budget", () => {
    expect(meterShares(1000, 100, 200, 300)).toMatchObject({ spent: 10, committed: 20, trip: 30, over: 0, used: 60 });
  });

  it("clips at 100% and reports what is over", () => {
    const m = meterShares(1000, 800, 400, 500);
    expect(m.spent + m.committed + m.trip).toBe(100);
    expect(m.over).toBe(700);
  });

  it("copes with a budget of zero", () => {
    expect(meterShares(0, 0, 0)).toMatchObject({ spent: 0, over: 0, used: 0 });
  });
});

describe("meterStatus", () => {
  it("is neutral below 80, warning from 80 and error above 100", () => {
    expect([79.9, 80, 100, 100.1].map(meterStatus)).toEqual(["neutral", "warning", "warning", "error"]);
  });
});

describe("BudgetMeter", () => {
  it("exposes the values and a summary to assistive technology", () => {
    render(<BudgetMeter label="Sales: EU" budget={1000} spent={250} committed={250} />);
    const m = screen.getByRole("meter");
    expect(m).toHaveAttribute("aria-valuemin", "0");
    expect(m).toHaveAttribute("aria-valuemax", "100");
    expect(m).toHaveAttribute("aria-valuenow", "50");
    expect(m).toHaveAccessibleName("Sales: EU: USD 250.00 spent, USD 250.00 upcoming trips, of USD 1,000.00");
    expect(screen.queryByTestId("meter-over")).not.toBeInTheDocument();
  });

  it("shows the over state and caps the value at 100", () => {
    render(<BudgetMeter label="x" budget={1000} spent={900} committed={0} trip={2400} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByText("This trip would go over by USD 2,300.00")).toBeInTheDocument();
    expect(screen.getByTestId("meter-over")).toBeInTheDocument();
  });

  it("draws one segment per non-zero part, each at least 3px wide, and none for zero", () => {
    const { container } = render(<BudgetMeter label="x" budget={60000} spent={44.89} committed={0} trip={1154} />);
    const parts = [...container.querySelectorAll("[data-segment]")].map((e) => e.getAttribute("data-segment"));
    expect(parts).toEqual(["spent", "trip"]);
    expect(container.querySelector("[data-segment=spent]")).toHaveStyle({ minWidth: "3px" });
  });

  it("says the percentage in words from 80% and draws no text when compact", () => {
    const { rerender } = render(<BudgetMeter label="x" budget={100} spent={85} committed={0} />);
    expect(screen.getByText("85% used")).toBeInTheDocument();
    rerender(<BudgetMeter compact label="x" budget={100} spent={85} committed={0} />);
    expect(screen.queryByText("85% used")).not.toBeInTheDocument();
  });
});

describe("BudgetLegend", () => {
  it("words each segment and the basis", () => {
    render(<BudgetLegend spent={44.89} committed={0} trip={1154} caption="Based on all countries" />);
    expect(screen.getByText("Spent USD 44.89")).toBeInTheDocument();
    expect(screen.getByText("Upcoming trips USD 0.00")).toBeInTheDocument();
    expect(screen.getByText("This trip about USD 1,154.00")).toBeInTheDocument();
    expect(screen.getByText("Based on all countries")).toBeInTheDocument();
  });
});

describe("SERIES colours", () => {
  it("gives spent, upcoming trips and this trip their own hue in light and dark", () => {
    expect(SERIES).toEqual({
      spent: { light: "#2a78d6", dark: "#3987e5" },
      committed: { light: "#0b7a5a", dark: "#1f9a74" },
      trip: { light: "#d97706", dark: "#d97706" },
    });
    for (const mode of ["light", "dark"] as const) expect(new Set(Object.values(SERIES).map((s) => s[mode])).size).toBe(3);
  });

  it("explains the legend figures with (i) buttons", () => {
    render(<BudgetLegend spent={1} committed={2} trip={3} />);
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["What is Spent?", "What is Upcoming trips?", "What is This trip?"]);
  });
});
