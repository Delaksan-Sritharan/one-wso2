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

import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const user = vi.hoisted(() => ({ givenName: "Alex" as string | undefined }));
vi.mock("@hooks/useAsgardeoUser", () => ({
  useAsgardeoUser: () => ({ ready: true, givenName: user.givenName, initials: "A" }),
}));

import SalesDashboardPage from "./SalesDashboardPage";

afterEach(() => {
  vi.useRealTimers();
  user.givenName = "Alex";
});

describe("SalesDashboardPage", () => {
  it("greets the signed-in person by name, with today's date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 9, 30));
    render(<SalesDashboardPage />);
    expect(screen.getByText("Good morning, Alex")).toBeInTheDocument();
    expect(screen.getByText("Monday 7 December 2026")).toBeInTheDocument();
  });

  it("greets without a name when the profile has none", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 7, 18, 0));
    user.givenName = undefined;
    render(<SalesDashboardPage />);
    expect(screen.getByText("Good evening")).toBeInTheDocument();
  });
});
