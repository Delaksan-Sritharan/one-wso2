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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";

const http = vi.hoisted(() => ({ authedPostText: vi.fn() }));
const saved = vi.hoisted(() => ({ saveCsv: vi.fn() }));

vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "token" }));
vi.mock("@hooks/useAsgardeoSub", () => ({
  useAsgardeoSub: () => ({ state: { status: "ready", sub: "admin" }, retry: () => {} }),
  foldIdentityError: (query: unknown) => query,
}));
vi.mock("@config/apiConfig", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@config/apiConfig")>()),
  isSwagStoreBackendConfigured: () => true,
}));
vi.mock("@api/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@api/http")>()),
  authedPostText: http.authedPostText,
}));
vi.mock("../../util/saveCsv", () => saved);

import { HttpError } from "@api/http";
import ReportsPage from "./ReportsPage";

const originalConfig = window.config;
const CSV = "product,unitsSold,orders,coins\r\nHoodie,3,2,270\r\n";

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/people-ops/swag-store/reports"]}>
        <ReportsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const card = (name: string) => screen.getByRole("form", { name });
// The window the page sends: local midnight of the first day to local midnight after the last.
const span = (from: [number, number, number], afterTo: [number, number, number]) => ({
  from: new Date(...from).toISOString(),
  to: new Date(...afterTo).toISOString(),
});

beforeEach(() => {
  // Today is 10 Dec 2026. Midday UTC is 10 Dec from UTC-12 to UTC+11, which takes in the suite's America/Los_Angeles
  // (src/test/setup.ts). From UTC+12 on (Auckland in December) it is already 11 Dec.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
  window.config = { ...(originalConfig ?? {}), ONE_WSO2_PREVIEW_FEATURES: { swagStore: true } } as Window["config"];
  http.authedPostText.mockReset().mockResolvedValue(CSV);
  saved.saveCsv.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  window.config = originalConfig;
});

describe("the reports page", () => {
  it("offers the three reports, over this month so far to begin with", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();
    expect(within(card("Product sales")).getByLabelText(/From/)).toHaveValue("2026-12-01");
    expect(within(card("Product sales")).getByLabelText(/To/)).toHaveValue("2026-12-10");
    expect(card("A person's purchases")).toBeInTheDocument();
    expect(within(card("Top spenders")).getByRole("spinbutton", { name: /How many people/ })).toHaveValue(20);
  });

  it("downloads product sales for whole local days", async () => {
    renderPage();
    const form = card("Product sales");
    await userEvent.click(within(form).getByRole("button", { name: "Download CSV" }));
    expect(http.authedPostText).toHaveBeenCalledWith("/admin/reports/product-sales", "token", span([2026, 11, 1], [2026, 11, 11]), {
      Accept: "text/csv",
    });
    await waitFor(() => expect(saved.saveCsv).toHaveBeenCalledWith("swag-store-product-sales-2026-12-01-to-2026-12-10.csv", CSV));
  });

  it("won't download until the dates are in order", async () => {
    renderPage();
    const form = card("Product sales");
    const from = within(form).getByLabelText(/From/);
    await userEvent.clear(from);
    await userEvent.type(from, "2026-12-20");
    expect(within(form).getByText("Pick a date on or after From.")).toBeInTheDocument();
    expect(within(form).getByRole("button", { name: "Download CSV" })).toBeDisabled();
  });

  it("downloads one person's purchases by email, sent in the body, never the URL", async () => {
    renderPage();
    const form = card("A person's purchases");
    const button = within(form).getByRole("button", { name: "Download CSV" });
    expect(button).toBeDisabled();
    await userEvent.type(within(form).getByRole("textbox", { name: /Work email/ }), "not an address");
    expect(within(form).getByText("Enter one email address.")).toBeInTheDocument();
    expect(button).toBeDisabled();
    await userEvent.clear(within(form).getByRole("textbox", { name: /Work email/ }));
    await userEvent.type(within(form).getByRole("textbox", { name: /Work email/ }), " Jane@example.com ");
    await userEvent.click(button);
    expect(http.authedPostText).toHaveBeenCalledWith("/admin/reports/user-purchases", "token", { email: "Jane@example.com" }, {
      Accept: "text/csv",
    });
    await waitFor(() => expect(saved.saveCsv).toHaveBeenCalledWith("swag-store-purchases.csv", CSV));
  });

  it("downloads the top spenders, as many as asked for", async () => {
    renderPage();
    const form = card("Top spenders");
    const count = within(form).getByRole("spinbutton", { name: /How many people/ });
    await userEvent.clear(count);
    await userEvent.type(count, "501");
    expect(within(form).getByRole("button", { name: "Download CSV" })).toBeDisabled();
    await userEvent.clear(count);
    await userEvent.type(count, "50");
    await userEvent.click(within(form).getByRole("button", { name: "Download CSV" }));
    expect(http.authedPostText).toHaveBeenCalledWith(
      "/admin/reports/top-spenders",
      "token",
      { ...span([2026, 11, 1], [2026, 11, 11]), limit: 50 },
      { Accept: "text/csv" },
    );
    await waitFor(() => expect(saved.saveCsv).toHaveBeenCalledWith("swag-store-top-spenders-2026-12-01-to-2026-12-10.csv", CSV));
  });

  it("shows a refusal on its own report and saves nothing", async () => {
    http.authedPostText.mockRejectedValue(
      new HttpError("/admin/reports/product-sales", 400, JSON.stringify({ message: "from must be before to." })),
    );
    renderPage();
    await userEvent.click(within(card("Product sales")).getByRole("button", { name: "Download CSV" }));
    expect(await within(card("Product sales")).findByText("from must be before to.")).toBeInTheDocument();
    expect(within(card("Top spenders")).queryByRole("alert")).toBeNull();
    expect(saved.saveCsv).not.toHaveBeenCalled();
  });
});
