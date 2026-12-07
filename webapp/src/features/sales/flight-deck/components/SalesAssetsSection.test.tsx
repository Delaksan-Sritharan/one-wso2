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
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("../api/useFlightDeckPages", () => ({ useSalesAssets: () => ({ assets: [{ routeId: 3, path: "/pricing", menuItem: "Pricing" }], isError: false, refetch: vi.fn() }) }));
vi.mock("../admin/TopPagesAdmin", () => ({ default: () => <button type="button">Add page</button> }));

import SalesAssetsSection from "./SalesAssetsSection";

const renderIt = (onAdded?: (m: string) => void) => render(<MemoryRouter><SalesAssetsSection onAdded={onAdded} /></MemoryRouter>);

describe("browse by sales assets", () => {
  it("offers an admin a button to add a page", () => {
    renderIt(vi.fn());
    expect(screen.getByRole("button", { name: "Add page" })).toBeInTheDocument();
    expect(screen.getByText("Pricing")).toBeInTheDocument();
  });

  it("shows no such button to anyone else", () => {
    renderIt();
    expect(screen.queryByRole("button", { name: "Add page" })).not.toBeInTheDocument();
    expect(screen.getByText("Pricing")).toBeInTheDocument();
  });
});
