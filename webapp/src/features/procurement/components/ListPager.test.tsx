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
import ListPager from "./ListPager";

const pager = (patch: Partial<Parameters<typeof ListPager>[0]> = {}) =>
  render(<ListPager page={0} pageSize={15} itemCount={15} hasMore onPageChange={vi.fn()} onPageSizeChange={vi.fn()} {...patch} />);

describe("ListPager", () => {
  it("names the rows of the open page, and turns Next on only while the list goes on", () => {
    pager({ page: 1, itemCount: 15 });
    expect(screen.getByText("16–30")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to next page" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Go to previous page" })).toBeEnabled();
  });

  it("shows no impossible range on a page that came back empty, and still offers Previous", () => {
    pager({ page: 1, itemCount: 0, hasMore: false });
    expect(screen.getByText("0–0")).toBeInTheDocument();
    expect(screen.queryByText("16–15")).toBeNull();
    expect(screen.getByRole("button", { name: "Go to previous page" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Go to next page" })).toBeDisabled();
  });
});
