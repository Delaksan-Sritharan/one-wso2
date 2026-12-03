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
import { MemoryRouter, Route, Routes } from "react-router";
import { HttpError } from "@api/http";
import type { IsacCompanyEngagement, IsacCompanyProfile } from "./companyTypes";
import IsacCompanyDetailPage, { type CompanyTab } from "./CompanyDetailPage";

const m = vi.hoisted(() => ({
  profile: {} as Record<string, unknown>,
  follow: {} as Record<string, unknown>,
  setFollow: { mutate: vi.fn(), isPending: false, isError: false, error: null as unknown },
  engagement: {} as Record<string, unknown>,
  engagementArgs: [] as [number, string, string][],
}));
vi.mock("../components/IsacShell", () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("../lib/isacLinks", () => ({ isacCompanyUrl: (id: number) => `https://isac.example/companies/${id}` }));
vi.mock("../leads/LeadHistory", () => ({
  RecordHistory: ({ entity, id }: { entity: string; id: number }) => <div>{`${entity} history ${id}`}</div>,
}));
vi.mock("./useCompanies", () => ({
  useIsacCompanyProfile: () => m.profile,
  useIsacCompanyFollow: () => m.follow,
  useSetIsacCompanyFollow: () => m.setFollow,
  useIsacCompanyEnrichment: () => ({ data: { enrichments: [{ id: 1, source: "apollo", status: "success", provided_fields: ["industry"], confidence: "high", enriched_at: "2026-11-02" }], fields_filled: 8, fields_total: 12 } }),
  useIsacCompanyLeads: () => ({ data: { items: [{ id: 31, first_name: "Ann", last_name: "Lee", email: "a@x", lead_stage: "mql" }], total: 1 } }),
  useIsacCompanyEngagement: (id: number, from: string, to: string) => {
    m.engagementArgs.push([id, from, to]);
    return m.engagement;
  },
}));

const counts = { sf_accounts: 1, certifications: 0, pardot_leads: 2, pardot_snapshots: 0, linkedin: 0, g2_visits: 0, g2_intent: 1, contacts: 0 };
const PROFILE: IsacCompanyProfile = {
  id: 7,
  canonical_name: "Acme",
  domain: "acme.com",
  industry: "Software",
  funnel_stage: "pursue",
  intent_score: 55,
  awareness_score: 40,
  employees: 1200,
  source_mappings: [{ id: 1, source_system: "g2", source_company_name: "Acme Inc" }],
  source_counts: counts,
  section_limit: 2,
  sf_accounts: [{ id: 1, sf_account_id: "001A", account_life_cycle: "Customer" }],
  certifications: [],
  pardot_leads: [{ id: 1, email: "x@acme.com" }, { id: 2, email: "y@acme.com" }],
  pardot_snapshots: [],
  linkedin_stats: [],
  g2_visits: [],
  g2_intent: [{ id: 1, last_seen: "2026-11-20", buying_stage: "decision", total_pageviews: 9 }],
};
const ENGAGEMENT: IsacCompanyEngagement = {
  company_id: 7,
  g2: { total_pageviews: 0, buying_stage: null, activity_level: null, last_seen: null, products: [], signals: [], top_pages: [], intent_topics: [] },
  linkedin: {
    total_impressions: 500,
    total_clicks: 12,
    ctr: 2.4,
    campaigns: [
      { campaign_name: "Spring push", impressions: 400, clicks: 10, ctr: 2.5, spent: 90, first_date: null, last_date: null, ad_format: "SPONSORED_UPDATE", objective_type: null, status: "ACTIVE", campaign_url: "javascript:alert(1)", ads: [{ name: "Hero video", status: "ACTIVE", impressions: 300, clicks: 8, ctr: 2.7, spent: 60, ad_url: "https://www.linkedin.com/feed/update/1" }] },
      { campaign_name: "Retarget", impressions: 100, clicks: 2, ctr: 2, spent: 30, first_date: null, last_date: null, ad_format: null, objective_type: null, status: null, campaign_url: null, ads: [] },
    ],
  },
};

const open = (path: string, tab: CompanyTab = "overview") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/marketing-ops/isac/companies/:companyId" element={<IsacCompanyDetailPage tab="overview" />} />
        <Route path={`/marketing-ops/isac/companies/:companyId/${tab}`} element={<IsacCompanyDetailPage tab={tab} />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  m.profile = { data: PROFILE, isPending: false, isError: false, isFetching: false };
  m.follow = { data: { company_id: 7, following: false, follower_count: 3 }, isError: false };
  m.setFollow = { mutate: vi.fn(), isPending: false, isError: false, error: null };
  m.engagement = { data: ENGAGEMENT, isPending: false, isError: false, isPlaceholderData: false };
  m.engagementArgs = [];
});

describe("company page", () => {
  it("shows the company, its links out and the way back to the list", () => {
    open("/marketing-ops/isac/companies/7?back=stage%3Dpursue");
    expect(screen.getByRole("heading", { name: "Acme" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Companies" })).toHaveAttribute("href", "/marketing-ops/isac/companies?stage=pursue");
    expect(screen.getByRole("link", { name: "acme.com" })).toHaveAttribute("href", "https://acme.com");
    expect(screen.getByRole("link", { name: "Open in ISAC" })).toHaveAttribute("href", "https://isac.example/companies/7");
    expect(screen.getByRole("link", { name: "Open in Salesforce" })).toHaveAttribute("href", expect.stringContaining("001A"));
    expect(screen.getByRole("tab", { name: "Source data (4)" })).toHaveAttribute("href", "/marketing-ops/isac/companies/7/sources?back=stage%3Dpursue");
  });

  it("summarises the company, with who filled each field and its leads' journey", () => {
    open("/marketing-ops/isac/companies/7");
    expect(screen.getByText("High")).toBeInTheDocument();
    expect(screen.getByText("1,200", { selector: "h6" })).toBeInTheDocument();
    expect(screen.getAllByText("Apollo").length).toBeGreaterThan(0);
    expect(screen.getByText("8 of 12 fields filled")).toBeInTheDocument();
    expect(screen.getByText("g2: Acme Inc")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ann Lee" })).toHaveAttribute("href", "/marketing-ops/isac/leads/31");
  });

  it("follows the company", async () => {
    open("/marketing-ops/isac/companies/7");
    await userEvent.click(screen.getByRole("button", { name: "Follow · 3" }));
    expect(m.setFollow.mutate).toHaveBeenCalledWith(true);
  });

  it("says a missing company doesn't exist, without asking ISAC for a bad id", () => {
    m.profile = { data: undefined, isPending: false, isError: true, error: new HttpError("/companies/9/profile", 404, "") };
    open("/marketing-ops/isac/companies/9");
    expect(screen.getByText("This company doesn't exist in ISAC.")).toBeInTheDocument();

    m.profile = { data: undefined, isPending: true, isError: false };
    open("/marketing-ops/isac/companies/abc");
    expect(screen.getAllByText("This company doesn't exist in ISAC.")).toHaveLength(2);
  });

  it("notes when ISAC capped a source's rows", () => {
    open("/marketing-ops/isac/companies/7/sources", "sources");
    const leads = screen.getByRole("table", { name: "Pardot leads" });
    expect(within(leads).getByText("y@acme.com")).toBeInTheDocument();
    expect(screen.queryByText(/Showing the newest/)).not.toBeInTheDocument();
  });

  it("lists LinkedIn campaigns, opens one that matches an ad, and links only https", async () => {
    open("/marketing-ops/isac/companies/7/engagement", "engagement");
    expect(screen.getByText("Sponsored Update")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Spring push" })).not.toBeInTheDocument();
    expect(screen.queryByText("Hero video")).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Filter campaigns or ads"), "hero");
    expect(screen.getByText("Hero video")).toBeInTheDocument();
    expect(screen.queryByText("Retarget")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View ad on LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/feed/update/1");
  });

  it("never sends a reversed LinkedIn period", async () => {
    open("/marketing-ops/isac/companies/7/engagement", "engagement");
    await userEvent.type(screen.getByLabelText("To"), "2026-11-10");
    await userEvent.type(screen.getByLabelText("From"), "2026-11-20");
    expect(screen.getAllByText(/From must be on or before To/).length).toBeGreaterThan(0);
    expect(m.engagementArgs.some(([, from]) => from === "2026-11-20")).toBe(false);
  });

  it("shows the company's history", () => {
    open("/marketing-ops/isac/companies/7/history", "history");
    expect(screen.getByText("company history 7")).toBeInTheDocument();
  });
});
