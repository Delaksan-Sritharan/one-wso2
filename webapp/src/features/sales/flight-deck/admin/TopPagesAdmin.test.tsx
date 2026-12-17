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
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({ routes: { data: [] as unknown[] }, update: vi.fn() }));
vi.mock("../api/useFlightDeckPages", () => ({ useRoutes: () => mocks.routes }));
vi.mock("./useStructureAdmin", () => ({ useUpdatePage: () => ({ mutateAsync: mocks.update, isPending: false }) }));
vi.mock("./PageDialog", () => ({
  default: (p: { parentId: number; onDone: (m: string) => void }) => <div>{`Add page dialog under ${p.parentId}`}<button type="button" onClick={() => p.onDone("Page added.")}>finish adding</button></div>,
}));
vi.mock("./ReorderDialog", () => ({
  default: (p: { title: string; items: { id: number; label: string; note?: string }[]; onReorder: (ids: number[], movedId: number) => Promise<unknown>; onClose: () => void }) => (
    <div>
      <span>{p.title}</span>
      <ul>{p.items.map((i) => <li key={i.id}>{`${i.label}${i.note ? ` (${i.note})` : ""}`}</li>)}</ul>
      <button type="button" onClick={() => void p.onReorder([p.items[1].id, p.items[0].id], p.items[1].id)}>drop second first</button>
      <button type="button" onClick={p.onClose}>close order</button>
    </div>
  ),
}));

import TopPagesAdmin from "./TopPagesAdmin";

const page = (routeId: number, menuItem: string, routeOrder: number, over: Record<string, unknown> = {}) => ({ routeId, menuItem, routeOrder, path: `/${menuItem.toLowerCase()}`, children: [], isRouteVisible: true, ...over });

beforeEach(() => {
  mocks.update.mockReset().mockResolvedValue(undefined);
  mocks.routes = { data: [page(5, "Sales", 2), page(3, "Products", 1), page(9, "Old", 3, { isRouteVisible: false })] };
});

describe("the admin buttons of the Library's main pages", () => {
  it("adds a main page, under Home, and passes the message on", async () => {
    const onDone = vi.fn();
    render(<TopPagesAdmin onDone={onDone} />);
    await userEvent.click(screen.getByRole("button", { name: "Add page" }));
    expect(screen.getByText("Add page dialog under 1")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "finish adding" }));
    expect(onDone).toHaveBeenCalledWith("Page added.");
  });

  it("puts the main pages in order, listed as the menu has them, a hidden one marked", async () => {
    render(<TopPagesAdmin onDone={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Reorder pages" }));
    expect(screen.getByText("Reorder the menu")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Products", "Sales", "Old (Hidden)"]);
  });

  it("saves a new order for the page that was moved, the same way the Pages tab does", async () => {
    render(<TopPagesAdmin onDone={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Reorder pages" }));
    await userEvent.click(screen.getByRole("button", { name: "drop second first" }));
    expect(mocks.update).toHaveBeenCalledWith({ routeId: 5, payload: { reorderRoutes: [{ routeId: 5, routeOrder: 1 }, { routeId: 3, routeOrder: 2 }] } });
    await userEvent.click(screen.getByRole("button", { name: "close order" }));
    expect(screen.queryByText("Reorder the menu")).not.toBeInTheDocument();
  });

  it("has nothing to put in order with fewer than two pages", () => {
    mocks.routes = { data: [page(3, "Products", 1)] };
    render(<TopPagesAdmin onDone={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Reorder pages" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Add page" })).toBeEnabled();
  });
});
