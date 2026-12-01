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

import { beforeEach, describe, expect, it, vi } from "vitest";

const q = vi.hoisted(() => ({ rules: {} as Record<string, unknown>, lines: {} as Record<string, unknown>, summary: {} as Record<string, unknown>, regions: {} as Record<string, unknown> }));
vi.mock("../api/budgetApi", () => ({ useAllocationTypeRules: () => q.rules, useBudgetLines: () => q.lines, useBudgetSummary: () => q.summary, useRegionRules: () => q.regions }));

import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { BudgetLineField } from "./formFields";

const ok = (data: unknown) => ({ data, isPending: false, isError: false });
const lines = [
  { id: 1, code: "SALES_EU", name: "Sales: EU", status: "Active" },
  { id: 2, code: "SALES_APAC", name: "Sales: APAC", status: "Active" },
];
const summary = { lines: [{ lineId: 1, budgetUsd: 75000, spentUsd: 20000, committedUsd: 10000, leftUsd: 45000, usedPercent: 40 }] };

/** The field next to the value a save would send, as the form keeps it. */
function Harness({ saved = "", type = "7", region, sub }: { saved?: string; type?: string; region?: string; sub?: string }) {
  const [code, setCode] = useState(saved);
  return (
    <>
      <BudgetLineField value={code} savedCode={saved} allocationTypeId={type} region={region} subRegion={sub} onChange={setCode} />
      <output data-testid="sent">{code}</output>
    </>
  );
}

const field = () => screen.getByRole("combobox", { name: /Travel Budget Line/ });
const pick = (name: string) => {
  fireEvent.mouseDown(field());
  fireEvent.click(screen.getByRole("option", { name: new RegExp(name) }));
};

beforeEach(() => {
  q.rules = ok([{ allocationTypeId: "7", ruleKind: "LINE", lineCode: "SALES_EU" }, { allocationTypeId: "8", ruleKind: "REGION" }, { allocationTypeId: "9", ruleKind: "TEAM" }]);
  q.lines = ok(lines);
  q.summary = ok(summary);
  q.regions = ok([{ region: "EU", lineCode: "SALES_EU" }, { region: "APAC", subRegion: "India", lineCode: "SALES_APAC" }]);
});

describe("BudgetLineField", () => {
  it("prefills a single-line rule and does not send the unchanged suggestion", () => {
    render(<Harness />);
    expect(field()).toHaveValue("Sales: EU");
    expect(screen.getByText("From the allocation type")).toBeInTheDocument();
    expect(screen.getByTestId("sent")).toBeEmpty();
  });

  it("leaves the field empty with a helper for a region or team rule", () => {
    const { unmount } = render(<Harness type="8" />);
    expect(field()).toHaveValue("");
    expect(screen.getByText("Each trip uses the Sales line of the customer's region unless you choose one")).toBeInTheDocument();
    unmount();
    render(<Harness type="9" />);
    expect(screen.getByText("Each trip uses the traveller's team line unless you choose one")).toBeInTheDocument();
  });

  it("sends a different choice", () => {
    render(<Harness />);
    pick("Sales: APAC");
    expect(screen.getByTestId("sent")).toHaveTextContent("SALES_APAC");
  });

  it("shows the stored line on edit and lets the user clear it", () => {
    render(<Harness saved="SALES_APAC" />);
    expect(field()).toHaveValue("Sales: APAC");
    expect(screen.getByText("Set on this engagement")).toBeInTheDocument();
    fireEvent.click(screen.getByTitle("Clear"));
    expect(field()).toHaveValue("");
    expect(screen.getByTestId("sent")).toBeEmpty();
  });

  it("shows the meter and legend of the selected line, and nothing with no line", () => {
    const { unmount } = render(<Harness />);
    expect(screen.getByText("USD 45,000 left of 75,000")).toBeInTheDocument();
    expect(screen.getByRole("meter")).toBeInTheDocument();
    expect(screen.getByText(/Upcoming trips USD 10,000/)).toBeInTheDocument();
    expect(screen.queryByText(/This trip/)).not.toBeInTheDocument();
    unmount();
    render(<Harness type="8" />);
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });

  it("shows a skeleton in the budget area while loading, with the field still usable", () => {
    q.summary = { data: undefined, isPending: true, isError: false };
    render(<Harness />);
    expect(screen.getByLabelText("Loading the budget")).toBeInTheDocument();
    expect(field()).toBeEnabled();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });

  it("hides the budget area on a failed load and keeps the stored choice", () => {
    q.lines = { data: undefined, isPending: false, isError: true };
    render(<Harness saved="SALES_APAC" />);
    expect(screen.getByText("Budget lines could not be loaded")).toBeInTheDocument();
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    expect(screen.getByTestId("sent")).toHaveTextContent("SALES_APAC");
  });

  describe("on a customer engagement", () => {
    it("suggests the line of a LINE rule and does not send it", () => {
      render(<Harness region="EU" sub="Germany" />);
      expect(field()).toHaveValue("Sales: EU");
      expect(screen.getByText("From the allocation type")).toBeInTheDocument();
      expect(screen.getByTestId("sent")).toBeEmpty();
    });

    it("suggests the Sales line of the customer's region for a REGION rule, and does not send it", () => {
      render(<Harness type="8" region="EU" sub="Germany" />);
      expect(field()).toHaveValue("Sales: EU");
      expect(screen.getByText("From the customer's region")).toBeInTheDocument();
      expect(screen.getByRole("meter")).toBeInTheDocument();
      expect(screen.getByTestId("sent")).toBeEmpty();
    });

    it("sends a different choice than the region's line", () => {
      render(<Harness type="8" region="EU" sub="Germany" />);
      pick("Sales: APAC");
      expect(screen.getByTestId("sent")).toHaveTextContent("SALES_APAC");
    });

    it("suggests nothing for a region with no rule, or for a TEAM rule", () => {
      const { unmount } = render(<Harness type="8" region="Americas" sub="Brazil" />);
      expect(field()).toHaveValue("");
      expect(screen.getByText("Each trip uses the Sales line of the customer's region unless you choose one")).toBeInTheDocument();
      unmount();
      render(<Harness type="9" region="EU" sub="Germany" />);
      expect(field()).toHaveValue("");
    });

    it("shows the stored line on edit and lets the user clear it", () => {
      render(<Harness type="8" saved="SALES_APAC" region="EU" sub="Germany" />);
      expect(field()).toHaveValue("Sales: APAC");
      expect(screen.getByText("Set on this engagement")).toBeInTheDocument();
      fireEvent.click(screen.getByTitle("Clear"));
      expect(screen.getByTestId("sent")).toBeEmpty();
    });
  });
});
