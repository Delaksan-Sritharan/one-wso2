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
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { isacServiceUrls as urls } from "@config/apiConfig";
import IsacSignalDataPage from "./SignalDataPage";

const m = vi.hoisted(() => ({
  calls: [] as { url: unknown; params: Record<string, string> }[],
  pages: new Map<unknown, unknown[]>(),
}));
vi.mock("../components/IsacShell", () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("./useSignals", () => {
  const page = (url: unknown, params?: URLSearchParams) => {
    m.calls.push({ url, params: Object.fromEntries(params ?? []) });
    const items = m.pages.get(url) ?? [];
    return { data: { items, total: items.length, page: 1, page_size: 50, pages: 1 }, isPending: false, isFetching: false, isError: false };
  };
  return {
    useSignalPage: page,
    useSignalTotal: () => undefined,
    useLinkedInStatCampaigns: () => ({ data: [] }),
    useCampaignAds: () => ({ isPending: true }),
  };
});

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/marketing-ops/isac/signals" element={<IsacSignalDataPage />} />
        <Route path="/marketing-ops/isac/signals/:source" element={<IsacSignalDataPage />} />
      </Routes>
    </MemoryRouter>,
  );
const lastFor = (url: unknown) => [...m.calls].reverse().find((c) => c.url === url)?.params;

beforeEach(() => {
  m.calls = [];
  m.pages = new Map();
});

describe("Signal Data", () => {
  it("opens SF Accounts when no source, or an unknown one, is named", () => {
    open("/marketing-ops/isac/signals/nope");
    expect(screen.getByRole("tab", { name: "SF Accounts" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("table", { name: "Salesforce accounts" })).toBeInTheDocument();
  });

  it("lists each source as a tab with its own address", () => {
    open("/marketing-ops/isac/signals/pardot-leads");
    expect(screen.getByRole("tab", { name: "Pardot Leads" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "G2 Signals" })).toHaveAttribute("href", "/marketing-ops/isac/signals/g2-signals");
    expect(lastFor(urls.signals.pardotLeads)).toMatchObject({ sort_by: "last_activity_at", sort_dir: "desc" });
  });

  it("filters G2 signals by the chosen product", async () => {
    open("/marketing-ops/isac/signals/g2-signals");
    expect(lastFor(urls.signals.g2Intent)).toMatchObject({ cf_wso2_product: "WSO2 API Platform" });
    await userEvent.click(screen.getByRole("tab", { name: "Identity Platform" }));
    expect(lastFor(urls.signals.g2Intent)).toMatchObject({ cf_wso2_product: "WSO2 Identity Platform" });
  });

  it("links only https ad URLs to LinkedIn", async () => {
    m.pages.set(urls.signals.linkedinAds, [
      { id: 1, name: "Safe ad", campaign_name: "C", status: "ACTIVE", is_serving: true, impressions: 1, clicks: 0, ctr: 0, spent: 0, ad_url: "https://www.linkedin.com/feed/update/1" },
      { id: 2, name: "Odd ad", campaign_name: "C", status: "PAUSED", is_serving: false, impressions: 1, clicks: 0, ctr: 0, spent: 0, ad_url: "javascript:alert(1)" },
    ]);
    open("/marketing-ops/isac/signals/linkedin-campaigns");
    await userEvent.click(screen.getByRole("tab", { name: "Ads" }));
    const links = screen.getAllByRole("link", { name: "View ad on LinkedIn" });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "https://www.linkedin.com/feed/update/1");
    expect(screen.getByText("LIVE")).toBeInTheDocument();
  });

  it("passes LinkedIn stats' campaign and dates to the table", async () => {
    open("/marketing-ops/isac/signals/linkedin-stats");
    const from = screen.getByLabelText("From");
    await userEvent.type(from, "2026-11-01");
    expect(lastFor(urls.signals.linkedinJobTitleStats)).toMatchObject({ date_from: "2026-11-01", sort_by: "report_date" });
  });
});
