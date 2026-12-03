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

import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import IsacG2IntelligencePage from "./G2IntelligencePage";

const m = vi.hoisted(() => ({
  alertArgs: [] as [number, string][],
  analyticsArgs: [] as string[],
}));
vi.mock("../components/IsacShell", () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
// Charts measure their container, which jsdom can't; their data is covered elsewhere.
vi.mock("recharts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("recharts")>()),
  ResponsiveContainer: () => null,
}));

const base = { compare_views: 0, signals: 0, activity_intensity: 5, last_seen: null, also_viewing_wso2: false, is_customer: false, is_prospect: false, is_lost: false, sf_owner: null, domain: null, product: "WSO2 API Platform" };
const ALERTS = {
  total_companies: 4,
  days: 30,
  customer_count: 2,
  prospect_count: 1,
  lost_count: 0,
  alerts: [
    { ...base, company: "Calm Co", stage: "awareness", competitor_views: 1, is_customer: true },
    { ...base, company: "Hot Co", stage: "decision", competitor_views: 6, is_customer: true, sf_owner: "Kim" },
    { ...base, company: "Pro Co", stage: "consideration", competitor_views: 2, also_viewing_wso2: true, is_prospect: true },
    { ...base, company: "Stray Co", stage: null, competitor_views: 1 },
  ],
};
vi.mock("./useIntel", () => ({
  useCompetitiveAlerts: (days: number, product: string) => {
    m.alertArgs.push([days, product]);
    return { data: ALERTS, isPending: false, isError: false, isPlaceholderData: false };
  },
  useCompetitiveTrends: () => ({ data: { days: 30, by_product: [], monthly_trend: [], competitor_vs_wso2: { both_viewing: 1, competitor_only: 3, total: 4 } }, isError: false }),
  useG2SignalAnalytics: (product: string) => {
    m.analyticsArgs.push(product);
    return {
      data: {
        summary: {
          wso2_interest: { profile_views: 30, pricing_views: 12, sponsored_views: 3, total: 45 },
          competitor_activity: { comparison_views: 20, competitor_views: 10, competitive_signals: 7, total: 30 },
          category_browsing: { category_views: 9, total_pageviews: 120 },
          unique_companies: 64,
          decision_companies: 5,
          consideration_companies: 11,
          awareness_companies: 48,
        },
        by_product: [{ product: "WSO2 API Platform", wso2_interest: 45, competitor_views: 10, category_views: 9, unique_companies: 64 }],
        monthly_trend: [],
        top_wso2_interest: [{ company: "Acme", views: 9 }],
        top_competitor_activity: [{ company: "Globex", competitor_views: 4, signals: 2 }],
      },
      isPending: false,
      isError: false,
      isPlaceholderData: false,
    };
  },
}));

function Url() {
  return <div data-testid="url">{useLocation().search}</div>;
}
const open = (qs = "") =>
  render(
    <MemoryRouter initialEntries={[`/marketing-ops/isac/g2-intelligence${qs}`]}>
      <IsacG2IntelligencePage />
      <Url />
    </MemoryRouter>,
  );

beforeEach(() => {
  m.alertArgs = [];
  m.analyticsArgs = [];
});

describe("G2 Intelligence", () => {
  it("groups competitor evaluations, riskiest first, with the metric strip", () => {
    open();
    expect(m.alertArgs[m.alertArgs.length - 1]).toEqual([30, ""]);
    expect(screen.getByText("25%")).toBeInTheDocument();
    const churn = screen.getByRole("heading", { name: "Customer churn risk (2)" }).closest(".MuiPaper-root") as HTMLElement;
    const names = within(churn).getAllByText(/ Co$/).map((n) => n.textContent);
    expect(names).toEqual(["Hot Co", "Calm Co"]);
    expect(within(churn).getByText("High risk")).toBeInTheDocument();
    expect(within(churn).getByText("Owner: Kim")).toBeInTheDocument();
    expect(screen.getByText("No lost accounts are back in market.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /1 other companies/ })).toBeInTheDocument();
  });

  it("drafts the alert email in Gmail without sending anything", () => {
    open();
    const churn = screen.getByRole("heading", { name: "Customer churn risk (2)" }).closest(".MuiPaper-root") as HTMLElement;
    const draft = within(churn).getByRole("link", { name: "Draft alert email" });
    expect(draft.getAttribute("href")).toMatch(/^https:\/\/mail\.google\.com\/mail\/\?view=cm/);
    expect(decodeURIComponent(draft.getAttribute("href")!)).toContain("1. Hot Co");
    expect(draft).toHaveAttribute("target", "_blank");
  });

  it("keeps the time window, product and view in the address", async () => {
    open();
    await userEvent.click(screen.getByRole("button", { name: "Last 7 days" }));
    expect(m.alertArgs[m.alertArgs.length - 1]).toEqual([7, ""]);
    expect(screen.getByTestId("url")).toHaveTextContent("?days=7");

    await userEvent.click(screen.getByRole("tab", { name: "Signal overview" }));
    expect(screen.queryByRole("button", { name: "Last 7 days" })).not.toBeInTheDocument();
    expect(screen.getByText("Companies tracked")).toBeInTheDocument();
    expect(screen.getByText("64", { selector: "h6" })).toBeInTheDocument();
    expect(screen.getByText("Globex")).toBeInTheDocument();
  });

  it("ignores a time window it doesn't offer", () => {
    open("?days=999");
    expect(m.alertArgs[m.alertArgs.length - 1]).toEqual([30, ""]);
  });
});
