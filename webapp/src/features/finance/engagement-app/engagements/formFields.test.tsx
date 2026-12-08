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

const accounts = vi.hoisted(() => ({ data: [] as { id: string; name: string; country: string }[], searched: [] as string[] }));
vi.mock("@hooks/useDebouncedValue", () => ({ useDebouncedValue: <T,>(v: T) => v }));
vi.mock("../api/useEngagementApi", () => ({
  ACCOUNT_SEARCH_LIMIT: 25,
  useAccounts: (q: string) => {
    accounts.searched.push(q);
    return { data: q ? accounts.data : [], isFetching: false, isError: false };
  },
  useCampaigns: () => ({ data: [], isFetching: false, isError: false }),
}));

import { AccountSearchField, SelectField } from "./formFields";

const names = () => within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent ?? "");
const types = Array.from({ length: 12 }, (_, i) => `Group ${i + 1} - ${i === 3 ? "Digital" : "Cloud"}`);

describe("SelectField", () => {
  it("is a plain select for a short list, with its placeholder", () => {
    render(<SelectField label="Nature" placeholder="Select Nature" value="" options={["On-site", "Off-site"]} onChange={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Nature/ }));
    expect(names()).toEqual(["Select Nature", "On-site", "Off-site"]);
  });

  it("is searchable by itself for a long list: a typed part of a name finds it", async () => {
    const onChange = vi.fn();
    render(<SelectField label="Allocation Type" required value="" options={types} onChange={onChange} />);
    await userEvent.type(screen.getByRole("combobox", { name: /Allocation Type/ }), "DIGITAL");
    expect(names()).toEqual(["Group 4 - Digital"]);
    fireEvent.click(screen.getByRole("option", { name: "Group 4 - Digital" }));
    expect(onChange).toHaveBeenCalledWith("Group 4 - Digital");
  });

  it("keeps its lock, error and disabled state when searchable", () => {
    render(<SelectField label="Allocation Type" lock error="Required" disabled value="" options={types} onChange={vi.fn()} />);
    expect(screen.getByRole("combobox", { name: /Allocation Type/ })).toBeDisabled();
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Filled from Salesforce" })).toBeInTheDocument();
  });

  it("stays plain for a long list when searchable is false", () => {
    render(<SelectField searchable={false} label="Unit" value="" options={types} onChange={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Unit/ }));
    expect(names()).toHaveLength(12);
  });
});

describe("AccountSearchField", () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `A${i}`, name: `Account ${i}`, country: "LK" }));

  it("searches from one character", async () => {
    accounts.data = rows(2);
    render(<AccountSearchField value={null} onPick={vi.fn()} />);
    await userEvent.type(screen.getByRole("combobox", { name: /Account/ }), "A");
    expect(accounts.searched).toContain("A");
    expect(names()).toHaveLength(2);
    expect(screen.queryByText(/Showing the first 25/)).toBeNull();
  });

  it("says the list is cut off when 25 come back", async () => {
    accounts.data = rows(25);
    render(<AccountSearchField value={null} onPick={vi.fn()} />);
    await userEvent.type(screen.getByRole("combobox", { name: /Account/ }), "A");
    expect(screen.getByText("Showing the first 25 — type more to narrow")).toBeInTheDocument();
  });
});
