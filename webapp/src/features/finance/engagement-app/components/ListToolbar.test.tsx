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


import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@hooks/useDebouncedValue", () => ({ useDebouncedValue: <T,>(v: T) => v }));
vi.mock("../api/usePeopleFaces", () => ({ usePeopleFaces: () => () => ({}) }));
vi.mock("../api/useEngagementApi", () => ({
  ACCOUNT_SEARCH_LIMIT: 25,
  useAccounts: (q: string) => ({ data: q ? [{ id: "A1", name: "Acme Corp", country: "US" }] : [], isFetching: false, isError: false }),
  useEmployees: (q: string) => ({ data: q.length >= 2 ? [{ email: "ann@wso2.com", name: "Ann" }] : [], isFetching: false, isError: false }),
}));

import ListToolbar, { type FilterDef } from "./ListToolbar";

const filters: FilterDef[] = [
  { key: "account", label: "Account", type: "account" },
  { key: "traveller", label: "Traveller's Email", type: "person" },
];

describe("ListToolbar person and account filters", () => {
  it("applies a picked person as their email and an account as its name", async () => {
    const onApply = vi.fn();
    render(<ListToolbar filters={filters} applied={{}} onApply={onApply} />);
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.type(dialog.getByRole("combobox", { name: "Traveller's Email" }), "an");
    fireEvent.click(screen.getByRole("option", { name: /Ann/ }));
    await userEvent.type(dialog.getByRole("combobox", { name: "Account" }), "ac");
    fireEvent.click(screen.getByRole("option", { name: "Acme Corp" }));
    fireEvent.click(dialog.getByRole("button", { name: "Apply" }));
    expect(onApply).toHaveBeenCalledWith({ traveller: "ann@wso2.com", account: "Acme Corp" });
  });

  it("shows an applied person filter as a chip with the email", () => {
    render(<ListToolbar filters={filters} applied={{ traveller: "ann@wso2.com" }} onRemove={vi.fn()} />);
    expect(screen.getByText("Traveller's Email: ann@wso2.com")).toBeInTheDocument();
  });
});
