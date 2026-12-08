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
import { HttpError } from "@api/http";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({ create: vi.fn(), noPages: false }));
vi.mock("../api/useFlightDeckPages", () => ({
  useRoutes: () => ({ data: mocks.noPages ? [] : [{ routeId: 3, path: "/products", menuItem: "Products", routeOrder: 1, children: [], isRouteVisible: true }], isPending: false, isError: false }),
  usePageSections: () => ({ data: undefined, isPending: false, isError: false }),
}));
vi.mock("../api/useLibrary", () => ({ useTags: () => ({ data: [], isPending: false }), useTrackSearch: () => vi.fn() }));
vi.mock("./useAdminContent", () => ({
  useCreateContent: () => ({ mutateAsync: mocks.create, isPending: false }),
  useUpdateContent: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTranscriptLink: () => ({ data: undefined, isPending: false, isError: false }),
  useChange: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import ContentEditorDialog from "./ContentEditorDialog";

const onClose = vi.fn();
const onDone = vi.fn();
const renderIt = () => render(<ContentEditorDialog row={null} open onClose={onClose} onDone={onDone} fixedPage={{ path: "/products", label: "Products" }} />);

beforeEach(() => {
  [mocks.create, onClose, onDone].forEach((m) => m.mockReset());
  mocks.noPages = false;
  mocks.create.mockResolvedValue(undefined);
});

describe("adding a link tile to one fixed page", () => {
  it("asks for no page or section, no type, and says where it will go", () => {
    renderIt();
    expect(screen.getByRole("heading", { name: "Add a tile to Products" })).toBeInTheDocument();
    expect(screen.getByText("It will appear as a tile on Products for everyone.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Page")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Section")).not.toBeInTheDocument();
  });

  it("saves a tile on that page, with no section and no type fields, says so and closes", async () => {
    const user = userEvent.setup();
    renderIt();
    await user.type(screen.getByLabelText(/^Title/), "Price list");
    await user.type(screen.getAllByLabelText(/^Link/)[0], "https://example.com/prices");
    await user.click(screen.getByRole("button", { name: "Add content" }));
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create.mock.calls[0][0]).toMatchObject({ routeId: 3, contentType: "route_content", description: "Price list", contentLink: "https://example.com/prices", isReused: false });
    expect(mocks.create.mock.calls[0][0]).not.toHaveProperty("sectionId");
    expect(onDone).toHaveBeenCalledWith("Tile added to Products.");
    expect(onClose).toHaveBeenCalled();
  });

  it("asks only for what is missing, never for a page, and sends nothing", async () => {
    const user = userEvent.setup();
    renderIt();
    await user.click(screen.getByRole("button", { name: "Add content" }));
    expect(await screen.findByText("Give it a title.")).toBeInTheDocument();
    expect(screen.queryByText("Choose the page and the section.")).not.toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("says a link that is already a tile on the page, in plain words", async () => {
    const user = userEvent.setup();
    mocks.create.mockRejectedValueOnce(new HttpError("u", 409, ""));
    renderIt();
    await user.type(screen.getByLabelText(/^Title/), "Price list");
    await user.type(screen.getAllByLabelText(/^Link/)[0], "https://example.com/prices");
    await user.click(screen.getByRole("button", { name: "Add content" }));
    expect(await screen.findByText("That link is already a tile on this page.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("adding a tile when the page is not in the page list", () => {
  it("sends nothing and says so, rather than adding a tile to no page", async () => {
    mocks.noPages = true;
    const user = userEvent.setup();
    renderIt();
    await user.type(screen.getByLabelText(/^Title/), "Price list");
    await user.type(screen.getAllByLabelText(/^Link/)[0], "https://example.com/prices");
    await user.click(screen.getByRole("button", { name: "Add content" }));
    expect(await screen.findByText("Couldn't find that page. Reload the screen and try again.")).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

