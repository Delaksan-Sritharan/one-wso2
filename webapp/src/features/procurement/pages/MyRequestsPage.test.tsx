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

import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { RequestSummary } from "../types";
import MyRequestsPage from "./MyRequestsPage";

const request = (id: string, reference: string | null, submittedAt: string | null = "2026-10-28T09:12:00.000Z"): RequestSummary => ({
  id,
  reference,
  title: `Title ${reference ?? id}`,
  category: "IT",
  status: reference ? "submitted" : "draft",
  submittedAt,
  updatedAt: "2026-10-28T09:12:00.000Z",
});

const paging = vi.hoisted(() => ({ asked: vi.fn(), hasMore: false, fail: false }));
vi.mock("../api/useProcurement", () => ({
  useMyRequests: (page: unknown) => {
    paging.asked(page);
    if (paging.fail && (page as { offset: number }).offset > 0) {
      return { data: undefined, isPending: false, isError: true, error: new Error("Page failed."), isPlaceholderData: false, refetch: vi.fn() };
    }
    return {
      data: { items: [request("a", "PR-2026-00002"), request("b", "PR-2026-00001"), request("c", null, null)], hasMore: paging.hasMore },
      isPending: false,
      isError: false,
      isPlaceholderData: false,
    };
  },
}));
vi.mock("../components/ProcurementShell", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/me/procurement/requests"]}>
      <Routes>
        <Route path="/me/procurement/requests" element={<MyRequestsPage />} />
        <Route path="/me/procurement/requests/:requestId" element={<h1>Detail page</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("MyRequestsPage paging", () => {
  it("asks for the first 15 rows, turns Next on only while the list goes on, and asks for the next page when it is clicked", async () => {
    paging.hasMore = false;
    paging.asked.mockClear();
    const { unmount } = renderPage();
    expect(paging.asked).toHaveBeenLastCalledWith({ limit: 15, offset: 0 });
    expect(screen.getByRole("button", { name: "Go to next page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Go to previous page" })).toBeDisabled();
    unmount();
    paging.hasMore = true;
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Go to next page" }));
    expect(paging.asked).toHaveBeenLastCalledWith({ limit: 15, offset: 15 });
    await user.click(screen.getByRole("button", { name: "Go to previous page" }));
    expect(paging.asked).toHaveBeenLastCalledWith({ limit: 15, offset: 0 });
  });

  it("goes back to the first page when the number of rows a page holds is changed", async () => {
    paging.hasMore = true;
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Go to next page" }));
    await user.click(screen.getByRole("combobox", { name: /Rows per page/ }));
    await user.click(screen.getByRole("option", { name: "25" }));
    expect(paging.asked).toHaveBeenLastCalledWith({ limit: 25, offset: 0 });
  });
});

describe("MyRequestsPage when a later page fails", () => {
  it("keeps the pager, so the person can go back a page", async () => {
    paging.hasMore = true;
    paging.fail = true;
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Go to next page" }));
    expect(screen.getByText(/Page failed\./)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go to previous page" }));
    expect(paging.asked).toHaveBeenLastCalledWith({ limit: 15, offset: 0 });
    paging.fail = false;
    paging.hasMore = false;
  });
});

describe("MyRequestsPage rows", () => {
  it("show a draft as Draft and Not submitted, since it has no reference or date yet", () => {
    renderPage();
    expect(screen.getByText("Draft", { selector: "a" })).toBeInTheDocument();
    expect(screen.getByText("Not submitted")).toBeInTheDocument();
  });

  it("open the request when the row is clicked anywhere", async () => {
    renderPage();
    await userEvent.setup().click(screen.getByText("Title PR-2026-00001"));
    expect(screen.getByRole("heading", { name: "Detail page" })).toBeInTheDocument();
  });

  it("open the request from the reference link too, without underlining it", async () => {
    renderPage();
    const link = screen.getByRole("link", { name: "PR-2026-00002" });
    expect(getComputedStyle(link).textDecorationLine).not.toBe("underline");
    await userEvent.setup().click(link);
    expect(screen.getByRole("heading", { name: "Detail page" })).toBeInTheDocument();
  });
});
