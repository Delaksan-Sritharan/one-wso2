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
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.

import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import ParLeadQuotaGroups from "./ParLeadQuotaGroups";
import type { ParSpecialRatingAllocation } from "../api/types";

const row = (
  quotaId: number,
  path: [businessUnit: string, department: string, team: string, subTeam?: string],
  headCount?: number,
): ParSpecialRatingAllocation => ({
  parBusinessUnit: path[0],
  parDepartment: path[1],
  parTeam: path[2],
  ...(headCount === undefined ? {} : { parSubTeam: path[3] ?? null, parHeadCount: headCount }),
  parQuotaId: quotaId,
  parSpecialQuotaName: quotaId === 1 ? "platform" : "docs",
  parTop5Quota: 1,
  parTop20Quota: quotaId === 1 ? 3 : 0,
});

// A quota's tree as indented lines, each a name and, at a branch's end, its head count.
const outline = (quotaName: string) =>
  within(screen.getByRole("tree", { name: `Teams sharing ${quotaName}` }))
    .getAllByRole("treeitem")
    .map((item) => {
      let depth = 0;
      const parentItem = (el: Element) => el.parentElement?.closest('[role="treeitem"]');
      for (let parent = parentItem(item); parent; parent = parentItem(parent)) depth += 1;
      const content = item.querySelector(":scope > .MuiTreeItem-content")!;
      const texts = Array.from(content.querySelectorAll(".MuiTypography-root"), (el) => el.textContent);
      return "  ".repeat(depth) + texts.join(" | ");
    });

const rows = [
  row(1, ["Engineering", "Integration", "Gateway"], 6),
  row(1, ["Engineering", "Integration", "Gateway", "LEADERSHIP GROUP"], 2),
  row(1, ["Engineering", "Integration", ""], 1),
  row(1, ["Engineering", "Cloud", "Gateway"], 4),
  row(1, ["Choreo", "Cloud", "Observability", "Tracing"], 3),
  row(1, ["Choreo", "Cloud", "Observability", "Metrics"], 5),
  row(2, ["Engineering", "Documentation", "Technical Writing"], 2),
];

describe("ParLeadQuotaGroups", () => {
  it("shows each quota's allocation, team count and head count, with the first quota's groups open in a tree", () => {
    render(<ParLeadQuotaGroups rows={rows} />);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    const platform = screen.getByRole("button", { name: /platform/ });
    expect(platform).toHaveAttribute("aria-expanded", "true");
    // Gateway twice (two departments) and Observability; sub-teams and "No team" don't add to the count.
    expect(platform).toHaveTextContent("3 teams · Head count 21");
    expect(platform).toHaveTextContent("Top 5% · 1");
    expect(platform).toHaveTextContent("Top 20% · 3");
    expect(screen.getAllByText("Business unit › Department › Team › Sub-team")[0]).toBeVisible();
    expect(screen.getAllByText("Head count")[0]).toBeVisible();
    expect(outline("platform")).toEqual([
      "Choreo",
      "  Cloud",
      "    Observability",
      "      Metrics | 5",
      "      Tracing | 3",
      "Engineering",
      "  Cloud",
      "    Gateway | 4",
      "  Integration",
      "    Gateway",
      "      LEADERSHIP GROUP | 2",
      "      No sub-team | 6",
      "    No team | 1",
    ]);
  });

  it("starts with every branch open and folds one on click", () => {
    render(<ParLeadQuotaGroups rows={rows} />);
    const tree = screen.getByRole("tree", { name: "Teams sharing platform" });
    const branches = within(tree)
      .getAllByRole("treeitem")
      .filter((item) => item.hasAttribute("aria-expanded"));
    expect(branches).toHaveLength(7);
    expect(branches.every((item) => item.getAttribute("aria-expanded") === "true")).toBe(true);
    const choreo = branches[0];
    fireEvent.click(within(choreo).getAllByText("Choreo")[0]);
    expect(choreo).toHaveAttribute("aria-expanded", "false");
  });

  it("shows only the head count for a quota whose people have no team", () => {
    render(<ParLeadQuotaGroups rows={[row(1, ["Corporate", "Finance", ""], 3)]} />);
    expect(screen.getByRole("button", { name: /platform/ })).toHaveTextContent(/^platformHead count 3/);
    expect(outline("platform")).toEqual(["Corporate", "  Finance", "    No team | 3"]);
  });

  it("puts a sub-team with no team in HR under No team, with the department's other no-team people beside it", () => {
    render(
      <ParLeadQuotaGroups
        rows={[
          row(1, ["Corporate", "Finance", "", "Payroll"], 2),
          row(1, ["Corporate", "Finance", ""], 3),
          row(1, ["Corporate", "Finance", "Accounts"], 4),
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: /platform/ })).toHaveTextContent("1 team · Head count 9");
    expect(outline("platform")).toEqual([
      "Corporate",
      "  Finance",
      "    Accounts | 4",
      "    No team",
      "      Payroll | 2",
      "      No sub-team | 3",
    ]);
  });

  it("lists each team once, with no head counts, from a backend that sends neither sub-teams nor head counts", () => {
    render(
      <ParLeadQuotaGroups
        rows={[
          row(1, ["Engineering", "Integration", "Gateway"]),
          row(1, ["Engineering", "Integration", "Gateway"]),
          row(1, ["Engineering", "Integration", ""]),
        ]}
      />,
    );
    const platform = screen.getByRole("button", { name: /platform/ });
    expect(platform).toHaveTextContent("1 team");
    expect(platform).not.toHaveTextContent("Head count");
    expect(screen.queryByText("Head count")).not.toBeInTheDocument();
    expect(outline("platform")).toEqual(["Engineering", "  Integration", "    Gateway", "    No team"]);
  });

  it("shows a small team's single slot as one, for either rating, and opens its groups on click", () => {
    render(<ParLeadQuotaGroups rows={rows} />);
    const docs = screen.getByRole("button", { name: /docs/ });
    expect(docs).toHaveAttribute("aria-expanded", "false");
    expect(docs).toHaveTextContent("1 team · Head count 2");
    expect(docs).toHaveTextContent("Top 5% or 20% · 1");
    expect(screen.getByText(/one person can be placed in Top 5% or Top 20%, not one in each/)).toBeInTheDocument();
    fireEvent.click(docs);
    expect(docs).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Technical Writing")).toBeVisible();
  });
});
