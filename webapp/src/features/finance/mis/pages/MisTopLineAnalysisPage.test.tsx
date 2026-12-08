/*
 * Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
 *
 * WSO2 LLC. licenses this file to you under the Apache License,
 * Version 2.0 (the "License"); you may not use this file except
 * in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// The Top Line Analysis screen: who it opens for, and where each address goes.
// Access is decided by the gate (useMisGate.test.tsx); this proves the decision
// reaches the screen, and that the six tabs are routed in the MIS app's order.

const state = { allow: new Set<string>() };

vi.mock("@config/apiConfig", () => ({ isMisArrConfigured: () => true }));
vi.mock("../api/useMisGate", () => ({
  useMisGate: () => ({
    canSee: (id: string) => state.allow.has(id),
    isResolving: false,
    isError: false,
    retry: () => {},
  }),
}));

const { default: MisTopLineAnalysisPage } = await import("./MisTopLineAnalysisPage");
const { default: MisSession } = await import("../components/MisSession");

const TOP = "/finance/mis/top-line-analysis";

function Address() {
  return <div data-testid="address">{useLocation().pathname}</div>;
}

function show(initial: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initial]}>
        <Address />
        <Routes>
          <Route element={<MisSession />}>
            <Route path={`${TOP}/*`} element={<MisTopLineAnalysisPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const address = () => screen.getByTestId("address").textContent;

beforeEach(() => {
  state.allow = new Set();
  document.title = "";
});

describe("someone who may open Top Line Analysis", () => {
  beforeEach(() => {
    state.allow = new Set(["mis-top-line"]);
  });

  it("lands the bare address on Summary", () => {
    show(TOP);
    expect(address()).toBe(`${TOP}/summary`);
  });

  it("sees the tabs in the MIS app's order, linking to their own addresses", () => {
    show(`${TOP}/summary`);
    const tabs = screen.getAllByRole("tab").map((link) => [link.textContent, link.getAttribute("href")]);
    expect(tabs).toEqual([
      ["Summary", `${TOP}/summary`],
      ["ARR Customer Buckets", `${TOP}/arr-customer-buckets`],
      ["Deal Size VS Customer Size", `${TOP}/deal-size-vs-customer-size`],
      ["ARR By Industry", `${TOP}/arr-by-industry`],
      ["Customer Geo Spread", `${TOP}/customer-geo-spread`],
      ["Treemaps", `${TOP}/treemaps`],
    ]);
  });

  it.each([
    "summary",
    "arr-customer-buckets",
    "deal-size-vs-customer-size",
    "arr-by-industry",
    "customer-geo-spread",
    "treemaps",
  ])("keeps %s at its own address", (slug) => {
    show(`${TOP}/${slug}`);
    expect(address()).toBe(`${TOP}/${slug}`);
    expect(screen.getByRole("heading", { name: "Top Line Analysis", level: 1 })).toBeInTheDocument();
  });

  it("sends an address that is no tab to Summary", () => {
    show(`${TOP}/not-a-tab`);
    expect(address()).toBe(`${TOP}/summary`);
  });

  it("titles the browser tab Top Line Analysis", () => {
    show(`${TOP}/summary`);
    expect(document.title).toContain("Top Line Analysis");
  });
});

// Holding the ARR privilege alone says nothing about this screen. A forwarded
// link explains itself, in words that name the screen.
describe("someone who may not open Top Line Analysis", () => {
  it("gets a locked panel naming the screen, and no tabs", () => {
    state.allow = new Set(["mis-arr-build", "mis-analysis"]);
    show(`${TOP}/treemaps`);
    expect(screen.getByRole("heading", { name: "You don't have access to Top Line Analysis" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Summary" })).not.toBeInTheDocument();
    expect(address()).toBe(`${TOP}/treemaps`);
  });
});
