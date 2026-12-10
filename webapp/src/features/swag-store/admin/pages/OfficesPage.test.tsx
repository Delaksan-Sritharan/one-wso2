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
import { adminOffice } from "../../testing/fixtures";

const http = vi.hoisted(() => ({ authedGet: vi.fn(), authedPost: vi.fn(), authedPatch: vi.fn() }));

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
  authedGet: http.authedGet,
  authedPost: http.authedPost,
  authedPatch: http.authedPatch,
}));

import { HttpError } from "@api/http";
import OfficesPage from "./OfficesPage";

const originalConfig = window.config;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/people-ops/swag-store/locations"]}>
        <OfficesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const hrOffices = {
  items: [
    { hrOfficeId: 7, name: "Colombo Office", country: "Sri Lanka", addresses: ["20 Palm Grove, Colombo 3"], pickupOfficeId: "office-colombo", active: true },
    { hrOfficeId: 9, name: "Kandy Office", country: "Sri Lanka", addresses: ["1 Temple Road, Kandy"], pickupOfficeId: "office-kandy", active: false },
    { hrOfficeId: 3, name: "London Office", country: "United Kingdom", addresses: ["London"], pickupOfficeId: null, active: false },
  ],
};

beforeEach(() => {
  window.config = { ...(originalConfig ?? {}), ONE_WSO2_PREVIEW_FEATURES: { swagStore: true } } as Window["config"];
  Object.values(http).forEach((f) => f.mockReset());
  http.authedGet.mockImplementation(async (url: string) =>
    url.endsWith("/admin/hr-offices")
      ? hrOffices
      : { items: [adminOffice(), adminOffice({ id: "office-kandy", hrOfficeId: 9, name: "Kandy", active: false })] },
  );
});

afterEach(() => {
  window.config = originalConfig;
});

describe("the pickup offices page", () => {
  it("lists every office with its collection point, lead time and whether it is open, without HR locations", async () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Pickup offices" })).toBeInTheDocument();
    expect(await screen.findByRole("row", { name: /Colombo.*Sri Lanka.*Reception, level 2.*2 days.*Active/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Kandy.*Inactive/ })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "HR locations" })).toBeNull();
  });

  it("keeps the hidden Actions heading 1px wide, so it can't widen the table", async () => {
    renderPage();
    await screen.findByRole("row", { name: /Colombo/ });
    expect(getComputedStyle(screen.getByText("Actions")).width).toBe("1px");
  });

  it("adds an office only by picking it from HR's list; open ones can't be picked again", async () => {
    http.authedPost.mockResolvedValue(adminOffice({ id: "office-london", hrOfficeId: 3, name: "London Office" }));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Add office" }));
    const dialog = screen.getByRole("dialog", { name: "Add office" });
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    expect(await within(dialog).findByRole("radio", { name: /Colombo Office/ })).toBeDisabled();
    expect(within(dialog).getByRole("radio", { name: /Kandy Office.*Adding it opens it again/ })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Add office" })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole("radio", { name: /London Office · United Kingdom/ }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Add office" }));
    expect(http.authedPost).toHaveBeenCalledWith("/admin/pickup-offices", "token", { hrOfficeId: 3 });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("says so when HR's office list can't be read, and when a pick fails because HR is down", async () => {
    const hrDown = () =>
      new HttpError("/admin/hr-offices", 503, JSON.stringify({ errorCode: "hr_unavailable", message: "HR's office list can't be reached right now." }));
    http.authedGet.mockImplementation(async (url: string) => {
      if (url.endsWith("/admin/hr-offices")) throw hrDown();
      return { items: [adminOffice()] };
    });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Add office" }));
    expect(await within(screen.getByRole("dialog")).findByText(/Couldn't load HR's offices/)).toBeInTheDocument();

    http.authedGet.mockImplementation(async (url: string) => (url.endsWith("/admin/hr-offices") ? hrOffices : { items: [adminOffice()] }));
    http.authedPost.mockRejectedValue(hrDown());
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Retry" }));
    await userEvent.click(await within(screen.getByRole("dialog")).findByRole("radio", { name: /London Office/ }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add office" }));
    expect(await screen.findByText("HR's office list can't be reached right now. Try again in a minute.")).toBeInTheDocument();
  });

  it("edits only the collection point; HR's details are shown, not editable", async () => {
    http.authedPatch.mockResolvedValue(adminOffice({ collectionPoint: "Security desk" }));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Edit Colombo" }));
    const dialog = screen.getByRole("dialog", { name: "Edit Colombo" });
    expect(within(dialog).getAllByRole("textbox")).toHaveLength(1);
    expect(within(dialog).getByText("20 Palm Grove, Colombo 3")).toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox", { name: "HR locations" })).toBeNull();
    const point = within(dialog).getByRole("textbox", { name: "Collection point" });
    await userEvent.clear(point);
    await userEvent.type(point, "  Security desk ");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(http.authedPatch).toHaveBeenCalledWith("/admin/pickup-offices/office-colombo", "token", { collectionPoint: "Security desk" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("sends an empty collection point, which the backend saves as Reception", async () => {
    http.authedPatch.mockResolvedValue(adminOffice({ collectionPoint: "Reception" }));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Edit Colombo" }));
    const dialog = screen.getByRole("dialog", { name: "Edit Colombo" });
    expect(within(dialog).getByText(/Left empty, it is Reception/)).toBeInTheDocument();
    await userEvent.clear(within(dialog).getByRole("textbox", { name: "Collection point" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(http.authedPatch).toHaveBeenCalledWith("/admin/pickup-offices/office-colombo", "token", { collectionPoint: "" });
  });

  it("holds the field while saving and shows the backend's refusal", async () => {
    let refuse: (e: Error) => void = () => {};
    http.authedPatch.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Edit Colombo" }));
    const dialog = screen.getByRole("dialog", { name: "Edit Colombo" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("textbox", { name: "Collection point" })).toBeDisabled();
    refuse(new HttpError("/admin/pickup-offices/office-colombo", 400, JSON.stringify({ message: "collectionPoint is too long." })));
    expect(await within(dialog).findByText("collectionPoint is too long.")).toBeInTheDocument();
  });

  it("closes an open office and reopens a closed one", async () => {
    http.authedPatch.mockResolvedValue(adminOffice());
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Close Colombo" }));
    expect(http.authedPatch).toHaveBeenCalledWith("/admin/pickup-offices/office-colombo", "token", { active: false });
    // Every toggle is disabled while one is saving, so wait for the first to settle.
    const reopen = screen.getByRole("button", { name: "Reopen Kandy" });
    await waitFor(() => expect(reopen).toBeEnabled());
    await userEvent.click(reopen);
    expect(http.authedPatch).toHaveBeenCalledWith("/admin/pickup-offices/office-kandy", "token", { active: true });
  });

  it("shows a failure with Retry, never as no offices", async () => {
    http.authedGet.mockRejectedValue(new HttpError("/admin/pickup-offices", 503, JSON.stringify({ message: "Database is down." })));
    renderPage();
    expect(await screen.findByText(/Couldn't load the offices/)).toBeInTheDocument();
  });
});
