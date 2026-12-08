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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: { status: "ready", sub: "u1" }, retry: vi.fn() }) }));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "tok" }));
vi.mock("@api/http", async (orig) => ({ ...(await orig<typeof import("@api/http")>()), authedGet: mocks.get }));
vi.mock("@config/apiConfig", () => ({ isSmartSearchBackendConfigured: () => true, flightDeckServiceUrls: { homeUsage: (kind: string, id: number) => `https://fd.test/admin/home-usage?${kind}=${id}` } }));

import { HOME_USAGE_TIMEOUT_MS, useHomeUsage } from "./useHomeUsage";

let client = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

beforeEach(() => {
  mocks.get.mockReset();
  client = new QueryClient();
});

describe("asking what Home would lose", () => {
  it("gives the request a time limit, so a request that never answers cannot hold the dialog for ever", async () => {
    mocks.get.mockResolvedValue({ items: [] });
    const { result } = renderHook(() => useHomeUsage({ kind: "routeId", id: 7 }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.get).toHaveBeenCalledWith("https://fd.test/admin/home-usage?routeId=7", "tok", undefined, { timeoutMs: HOME_USAGE_TIMEOUT_MS });
    expect(HOME_USAGE_TIMEOUT_MS).toBeGreaterThan(0);
  });

  it("still lists the Home items when the answer comes in time, and ignores anything that is not text", async () => {
    mocks.get.mockResolvedValue({ items: ["Quick link: Pricing", 5, "Card: Spring launch", null] });
    const { result } = renderHook(() => useHomeUsage({ kind: "contentId", id: 3 }), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(["Quick link: Pricing", "Card: Spring launch"]));
  });

  it("asks nothing while no delete dialog is open", () => {
    renderHook(() => useHomeUsage(null), { wrapper });
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("is not pending while the check is switched off, so a delete button is not held for nothing", () => {
    const { result } = renderHook(() => useHomeUsage(null), { wrapper });
    expect(result.current.isPending).toBe(false);
  });

  it("is pending while the check really runs", async () => {
    mocks.get.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useHomeUsage({ kind: "routeId", id: 7 }), { wrapper });
    await waitFor(() => expect(mocks.get).toHaveBeenCalled());
    expect(result.current.isPending).toBe(true);
  });
});
