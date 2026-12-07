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

vi.mock("../api/useEngagementApi", () => ({
  ACCOUNT_SEARCH_LIMIT: 25,
  useAccounts: () => ({ data: [], isFetching: false, isError: false }),
}));

import { FilterSelect } from "./FilterFields";

const many = Array.from({ length: 12 }, (_, i) => `Team ${i + 1} - ${i % 2 ? "Digital" : "Cloud"}`);

describe("FilterSelect", () => {
  it("stays a plain select for a short list", () => {
    render(<FilterSelect label="Country" value="" options={["LK", "US"]} onChange={vi.fn()} />);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Country" }));
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent)).toEqual(["Any", "LK", "US"]);
  });

  it("finds an option of a long list by any part of its name, ignoring case", async () => {
    const onChange = vi.fn();
    render(<FilterSelect label="Allocation Type" value="" options={many} onChange={onChange} />);
    const box = screen.getByRole("combobox", { name: "Allocation Type" });
    await userEvent.type(box, "digital");
    const names = within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent);
    expect(names).toHaveLength(6);
    expect(names.every((n) => n?.includes("Digital"))).toBe(true);
    fireEvent.click(screen.getByRole("option", { name: "Team 2 - Digital" }));
    expect(onChange).toHaveBeenCalledWith("Team 2 - Digital");
  });

  it("shows a long list's value from the address even when no option matches it", () => {
    render(<FilterSelect label="Allocation Type" value="Retired Type" options={many} onChange={vi.fn()} />);
    expect(screen.getByRole("combobox", { name: "Allocation Type" })).toHaveValue("Retired Type");
  });

  it("keeps partly typed text when the parent draws again with the same value", async () => {
    const { rerender } = render(<FilterSelect label="Allocation Type" value="Retired Type" options={many} onChange={vi.fn()} />);
    const box = screen.getByRole("combobox", { name: "Allocation Type" });
    await userEvent.clear(box);
    await userEvent.type(box, "Digi");
    rerender(<FilterSelect label="Allocation Type" value="Retired Type" options={[...many]} onChange={vi.fn()} />);
    expect(box).toHaveValue("Digi");
  });

  it("clears a long list's choice back to empty", async () => {
    const onChange = vi.fn();
    render(<FilterSelect label="Allocation Type" value="Team 1 - Cloud" options={many} onChange={onChange} />);
    await userEvent.clear(screen.getByRole("combobox", { name: "Allocation Type" }));
    expect(onChange).toHaveBeenCalledWith("");
  });
});
