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
import userEvent from "@testing-library/user-event";

vi.mock("./ItemAdminBox", () => ({ default: (p: { item: { description: string }; onDeleted: () => void; onLateNotice?: (m: string, s: "success" | "error") => void }) => <div>{`Admin box for ${p.item.description}`}<button type="button" onClick={p.onDeleted}>pretend it was deleted</button><button type="button" onClick={() => p.onLateNotice?.("It failed", "error")}>pretend it failed late</button></div> }));

import TileAdminButton from "./TileAdminButton";
import type { FlightDeckContent } from "../api/flightDeckTypes";

const tile = { contentId: 50, description: "Price list" } as FlightDeckContent;

describe("the admin button on a link tile", () => {
  it("opens what an admin can do to the tile, and closes it again", async () => {
    render(<TileAdminButton item={tile} />);
    expect(screen.queryByText("Admin box for Price list")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Manage the tile Price list" }));
    expect(screen.getByText("Admin box for Price list")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await vi.waitFor(() => expect(screen.queryByText("Admin box for Price list")).not.toBeInTheDocument());
  });

  it("closes by itself once the tile is deleted", async () => {
    render(<TileAdminButton item={tile} />);
    await userEvent.click(screen.getByRole("button", { name: "Manage the tile Price list" }));
    await userEvent.click(screen.getByRole("button", { name: "pretend it was deleted" }));
    await vi.waitFor(() => expect(screen.queryByText("Admin box for Price list")).not.toBeInTheDocument());
  });
});

describe("a retired link tile", () => {
  it("is marked as retired next to its admin button", () => {
    render(<TileAdminButton item={{ ...tile, isVisible: false } as FlightDeckContent} />);
    expect(screen.getByText("Retired")).toBeInTheDocument();
  });

  it("is not marked when it is shown to people", () => {
    render(<TileAdminButton item={tile} />);
    expect(screen.queryByText("Retired")).not.toBeInTheDocument();
  });
});

describe("a message from the box after the dialog closed", () => {
  it("is passed to the page, so a failure stays visible", async () => {
    const onNotice = vi.fn();
    render(<TileAdminButton item={tile} onNotice={onNotice} />);
    await userEvent.click(screen.getByRole("button", { name: "Manage the tile Price list" }));
    await userEvent.click(screen.getByRole("button", { name: "pretend it failed late" }));
    expect(onNotice).toHaveBeenCalledWith("It failed", "error");
  });
});

