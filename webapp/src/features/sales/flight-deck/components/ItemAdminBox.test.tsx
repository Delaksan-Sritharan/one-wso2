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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AdminContentRow, FlightDeckContent } from "../api/flightDeckTypes";
import type { ContentRow } from "../insights/insightsTypes";

vi.setConfig({ testTimeout: 30_000 });

const ok = <T,>(data: T) => ({ data, isPending: false, isError: false, isFetching: false, error: null, refetch: vi.fn() });
const usage = vi.hoisted(() => ({ now: { isPending: false, isError: false, data: [] as string[] } }));
vi.mock("../admin/useHomeUsage", () => ({ useHomeUsage: () => usage.now }));
const mocks = vi.hoisted(() => ({
  row: {} as Record<string, unknown>,
  perf: {} as Record<string, unknown>,
  update: vi.fn(),
  remove: vi.fn(),
  mustRead: vi.fn(),
  updating: false,
  removing: false,
}));

vi.mock("../admin/useAdminContent", () => ({
  useAdminContentRow: () => mocks.row,
  useUpdateContent: () => ({ mutateAsync: mocks.update, isPending: mocks.updating }),
  useDeleteContent: () => ({ mutateAsync: mocks.remove, isPending: mocks.removing }),
  useSetMustRead: () => ({ mutateAsync: mocks.mustRead, isPending: false }),
}));
vi.mock("../insights/useInsights", () => ({ useContentPerformance: () => mocks.perf }));
vi.mock("../admin/ContentEditorDialog", () => ({
  default: ({ row, onClose, onDone }: { row: { contentId: number; description: string }; onClose: () => void; onDone: (m: string) => void }) => (
    <div role="dialog" aria-label="Editor">
      <span>Editing {row.description}</span>
      <button onClick={() => onDone("Saved your changes.")}>Save it</button>
      <button onClick={onClose}>Close editor</button>
    </div>
  ),
}));

vi.mock("../admin/ButtonsDialog", () => ({
  default: ({ contentId, title, onClose, onDone }: { contentId: number; title: string; onClose: () => void; onDone: (m: string) => void }) => (
    <div role="dialog" aria-label="Buttons editor">
      <span>{`Buttons of ${title} (${contentId})`}</span>
      <button onClick={() => onDone("Buttons saved.")}>Save buttons</button>
      <button onClick={onClose}>Close buttons</button>
    </div>
  ),
}));

import ItemAdminBox from "./ItemAdminBox";

const item = (over: Partial<FlightDeckContent> = {}): FlightDeckContent => ({ contentId: 7, contentLink: "https://example.com/7", contentType: "slides", contentSubtype: null, description: "Product deck", likesCount: 0, commentCount: 0, createdOn: "2026-08-01 09:00:00.000000", ...over });
const adminRow = (over: Partial<AdminContentRow> = {}): AdminContentRow => ({
  contentId: 7, description: "Product deck", contentLink: "https://example.com/7", contentType: "slides", contentSubtype: null, tags: null, note: null, thumbnail: null, isVisible: true,
  createdOn: "2026-08-01 09:00:00.000000", createdBy: "owner@x.com", lastVerifiedOn: "2026-11-01 09:00:00.000000", lastVerifiedBy: "ann@x.com", stylingInfo: null, mustReadSince: null,
  sectionId: 1, sectionTitle: "Decks", pageId: 2, pageName: "Products", pagePath: "/products", ...over,
});
const content = (over: Partial<ContentRow> = {}): ContentRow => ({ contentId: 7, title: "Product deck", previewClicks: 5, outlinkClicks: 2, totalViews: 1234, uniqueViews: 3, visitors: [{ email: "cy@x.com", name: "Cy Dee" }], ...over });

beforeEach(() => {
  usage.now = { isPending: false, isError: false, data: [] as string[] };
  // Only the date is pinned: the clicks below still run in real time.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-26T12:00:00Z"));
  mocks.row = ok(adminRow());
  mocks.perf = ok(content());
  mocks.update.mockReset().mockResolvedValue(undefined);
  mocks.remove.mockReset().mockResolvedValue(undefined);
  mocks.mustRead.mockReset().mockResolvedValue(undefined);
  mocks.updating = false;
  mocks.removing = false;
});
afterEach(() => vi.useRealTimers());

const renderBox = (i = item()) => render(<ItemAdminBox item={i} />);

describe("what the box says", () => {
  it("gives the views of the last 30 days, who verified it and when it is next due", () => {
    renderBox();
    expect(screen.getByText("For admins")).toBeInTheDocument();
    expect(screen.getByText("1,234")).toBeInTheDocument();
    expect(screen.getByText("views, 30 days")).toBeInTheDocument();
    expect(screen.getByText(/^Verified 1 Nov 2026/)).toHaveTextContent("Verified 1 Nov 2026 by ann@x.com");
    expect(screen.getByText("Next verification due 1 Dec 2026")).toBeInTheDocument();
  });

  it("shows no usefulness ratings, deals or owner in the admin box", () => {
    renderBox();
    expect(screen.queryByText(/rated useful/)).not.toBeInTheDocument();
    expect(screen.queryByText(/deals used in/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Owner/)).not.toBeInTheDocument();
  });

  it("says overdue with the date it fell due, not a count of days", () => {
    mocks.row = ok(adminRow({ lastVerifiedOn: "2026-09-01 09:00:00.000000" }));
    renderBox();
    expect(screen.getByText("Verification overdue since 1 Oct 2026")).toBeInTheDocument();
    expect(screen.queryByText(/days? overdue/)).not.toBeInTheDocument();
  });

  it("says never verified when there is no date", () => {
    mocks.row = ok(adminRow({ lastVerifiedOn: null, lastVerifiedBy: null }));
    renderBox();
    expect(screen.getByText("Never verified")).toBeInTheDocument();
  });

  it("uses what the panel was opened with until the admin details arrive", () => {
    mocks.row = { ...ok(undefined), isPending: true, data: undefined };
    renderBox(item({ lastVerifiedOn: "2026-11-10 09:00:00.000000" }));
    expect(screen.getByText("Next verification due 10 Dec 2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Product deck" })).toBeDisabled();
  });
});

describe("its views", () => {
  it("shows a loading state, then a zero when nobody opened it", () => {
    mocks.perf = { ...ok(undefined), isPending: true };
    const { unmount } = renderBox();
    expect(screen.getByRole("status", { name: "Loading its views" })).toBeInTheDocument();
    unmount();
    mocks.perf = ok(null);
    renderBox();
    expect(screen.getByText("0")).toBeInTheDocument();
  });

  it("says it couldn't load them, with a way to try again, rather than showing a zero", async () => {
    const refetch = vi.fn();
    mocks.perf = { ...ok(undefined), isError: true, error: new Error("x"), refetch };
    renderBox();
    expect(screen.getByText(/Couldn't load its views/)).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows a dash, and says why, for retired content: its views are not counted", () => {
    mocks.row = ok(adminRow({ isVisible: false }));
    renderBox();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText(/not counted while retired/)).toBeInTheDocument();
  });
});

describe("Verify", () => {
  it("is offered only when it is due, and marks it verified", async () => {
    const user = userEvent.setup();
    const { unmount } = renderBox();
    expect(screen.queryByRole("button", { name: /as verified/ })).not.toBeInTheDocument();
    unmount();
    mocks.row = ok(adminRow({ lastVerifiedOn: "2026-09-01 09:00:00.000000" }));
    renderBox();
    await user.click(screen.getByRole("button", { name: "Mark Product deck as verified" }));
    expect(mocks.update).toHaveBeenCalledWith({ contentId: 7, payload: { verifyContent: true } });
    expect(await screen.findByText("Marked as verified.")).toBeInTheDocument();
  });

  it("is offered for content never verified, and says why when it can't", async () => {
    mocks.row = ok(adminRow({ lastVerifiedOn: null }));
    mocks.update.mockRejectedValueOnce(new Error("nope"));
    renderBox();
    await userEvent.setup().click(screen.getByRole("button", { name: "Mark Product deck as verified" }));
    expect(await screen.findByText(/Couldn't mark it as verified/)).toBeInTheDocument();
  });

  it("is not offered for retired content", () => {
    mocks.row = ok(adminRow({ isVisible: false, lastVerifiedOn: null }));
    renderBox();
    expect(screen.queryByRole("button", { name: /as verified/ })).not.toBeInTheDocument();
  });
});

describe("Retire and Restore", () => {
  it("asks first, says what retiring does, and only then retires", async () => {
    const user = userEvent.setup();
    renderBox();
    await user.click(screen.getByRole("button", { name: "Retire Product deck" }));
    expect(mocks.update).not.toHaveBeenCalled();
    expect(screen.getByText(/It leaves the Library, search and every list/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retire it" }));
    expect(mocks.update).toHaveBeenCalledWith({ contentId: 7, payload: { isVisible: false } });
    expect(await screen.findByText(/Retired\. People no longer see it/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retire it" })).not.toBeInTheDocument();
  });

  it("goes back to the plain button when the retiring fails, with the reason", async () => {
    const user = userEvent.setup();
    mocks.update.mockRejectedValueOnce(new Error("nope"));
    renderBox();
    await user.click(screen.getByRole("button", { name: "Retire Product deck" }));
    await user.click(screen.getByRole("button", { name: "Retire it" }));
    expect(await screen.findByText(/Couldn't retire it/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retire Product deck" })).toBeInTheDocument();
  });

  it("offers Restore, not Retire, for retired content, and restores it at once", async () => {
    mocks.row = ok(adminRow({ isVisible: false }));
    renderBox();
    expect(screen.queryByRole("button", { name: /^Retire/ })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Restore Product deck" }));
    expect(mocks.update).toHaveBeenCalledWith({ contentId: 7, payload: { isVisible: true } });
    expect(await screen.findByText("Restored. People see it again.")).toBeInTheDocument();
  });
});

describe("Delete", () => {
  it("asks first, says it can't be undone, and can be backed out of", async () => {
    const user = userEvent.setup();
    renderBox();
    await user.click(screen.getByRole("button", { name: "Delete Product deck" }));
    expect(screen.getByText(/This can't be undone/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Delete Product deck" })).toBeInTheDocument();
  });

  it("keeps Delete it off while it checks what Home shows from it", async () => {
    const user = userEvent.setup();
    usage.now = { isPending: true, isError: false, data: [] };
    renderBox();
    await user.click(screen.getByRole("button", { name: "Delete Product deck" }));
    expect(screen.getByRole("button", { name: "Delete it" })).toBeDisabled();
  });

  it("lists the Home cards that go with it", async () => {
    const user = userEvent.setup();
    usage.now = { isPending: false, isError: false, data: ["Card: Product deck"] };
    renderBox();
    expect(screen.queryByText("These will also be removed from Home:")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete Product deck" }));
    expect(screen.getByText("These will also be removed from Home:")).toBeInTheDocument();
    expect(screen.getByText("Card: Product deck")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete it" })).toBeEnabled();
  });

  it("deletes it, says so, and takes the tools away", async () => {
    const user = userEvent.setup();
    renderBox();
    await user.click(screen.getByRole("button", { name: "Delete Product deck" }));
    await user.click(screen.getByRole("button", { name: "Delete it" }));
    expect(mocks.remove).toHaveBeenCalledWith({ contentId: 7 });
    expect(await screen.findByText(/Deleted\. It is gone for good/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit|Retire|Delete|Performance/ })).not.toBeInTheDocument();
    expect(screen.queryByText("views, 30 days")).not.toBeInTheDocument();
  });

  it("tells the screen it was deleted only when the delete worked", async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    mocks.remove.mockRejectedValueOnce(new Error("nope"));
    render(<ItemAdminBox item={item()} onDeleted={onDeleted} />);
    await user.click(screen.getByRole("button", { name: "Delete Product deck" }));
    await user.click(screen.getByRole("button", { name: "Delete it" }));
    expect(await screen.findByText(/Couldn't delete it/)).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete Product deck" }));
    await user.click(screen.getByRole("button", { name: "Delete it" }));
    await screen.findByText(/Deleted\. It is gone for good/);
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it("keeps the tools, and says why, when the delete fails", async () => {
    const user = userEvent.setup();
    mocks.remove.mockRejectedValueOnce(new Error("nope"));
    renderBox();
    await user.click(screen.getByRole("button", { name: "Delete Product deck" }));
    await user.click(screen.getByRole("button", { name: "Delete it" }));
    expect(await screen.findByText(/Couldn't delete it/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Product deck" })).toBeInTheDocument();
  });
});

describe("Edit", () => {
  it("opens the editor on the admin row, and says what it reports", async () => {
    const user = userEvent.setup();
    renderBox();
    await user.click(screen.getByRole("button", { name: "Edit Product deck" }));
    expect(within(screen.getByRole("dialog", { name: "Editor" })).getByText("Editing Product deck")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save it" }));
    expect(await screen.findByText("Saved your changes.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close editor" }));
    expect(screen.queryByRole("dialog", { name: "Editor" })).not.toBeInTheDocument();
  });

  it("can't be used until the admin details have come, and says so when they can't", async () => {
    const refetch = vi.fn();
    mocks.row = { ...ok(undefined), isError: true, error: new Error("x"), refetch };
    renderBox();
    expect(screen.getByRole("button", { name: "Edit Product deck" })).toBeDisabled();
    expect(screen.getByText(/Couldn't load its admin details, so Edit isn't available/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  it("is disabled while something else is being saved", () => {
    mocks.updating = true;
    renderBox();
    for (const name of ["Edit Product deck", "Retire Product deck", "Delete Product deck"]) expect(screen.getByRole("button", { name })).toBeDisabled();
  });
});

describe("Performance", () => {
  it("shows the content's numbers for the last 30 days, and who opened it", async () => {
    const user = userEvent.setup();
    renderBox();
    await user.click(screen.getByRole("button", { name: "Performance of Product deck" }));
    const dialog = screen.getByRole("dialog", { name: /Content performance/ });
    expect(within(dialog).getByText("Product deck · last 30 days")).toBeInTheDocument();
    for (const n of ["1,234", "3", "5", "2"]) expect(within(dialog).getAllByText(n).length).toBeGreaterThan(0);
    await user.click(within(dialog).getByRole("button", { name: "See who opened it" }));
    expect(screen.getByText("Cy Dee")).toBeInTheDocument();
  });

  it("reads the numbers again when it is opened, so what was just done is in them", async () => {
    const refetch = vi.fn();
    mocks.perf = { ...ok(content()), refetch };
    renderBox();
    expect(refetch).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Performance of Product deck" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("says nobody opened it, rather than showing a table of zeros", async () => {
    mocks.perf = ok(null);
    renderBox();
    await userEvent.setup().click(screen.getByRole("button", { name: "Performance of Product deck" }));
    expect(screen.getByText("Nobody opened it in the last 30 days.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "See who opened it" })).not.toBeInTheDocument();
  });

  it("says it couldn't load, or is loading, instead of saying nobody opened it", async () => {
    const user = userEvent.setup();
    mocks.perf = { ...ok(undefined), isPending: true };
    const { unmount } = renderBox();
    await user.click(screen.getByRole("button", { name: "Performance of Product deck" }));
    expect(within(screen.getByRole("dialog", { name: /Content performance/ })).getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(screen.queryByText(/Nobody opened it/)).not.toBeInTheDocument();
    unmount();
    mocks.perf = { ...ok(undefined), isError: true, error: new Error("x") };
    renderBox();
    await user.click(screen.getByRole("button", { name: "Performance of Product deck" }));
    expect(screen.getByText(/Couldn't load this content's numbers/)).toBeInTheDocument();
    expect(screen.queryByText(/Nobody opened it/)).not.toBeInTheDocument();
  });

  it("says retired content isn't counted", async () => {
    mocks.row = ok(adminRow({ isVisible: false }));
    renderBox();
    await userEvent.setup().click(screen.getByRole("button", { name: "Performance of Product deck" }));
    expect(screen.getByText(/aren't counted for retired content/)).toBeInTheDocument();
  });
});

describe("the buttons of a content", () => {
  it("are edited from the box: it opens the buttons editor of this content, says so when saved, and closes", async () => {
    const user = userEvent.setup();
    render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Buttons of Product deck" }));
    expect(screen.getByText("Buttons of Product deck (7)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save buttons" }));
    expect(screen.getByText("Buttons saved.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close buttons" }));
    expect(screen.queryByRole("dialog", { name: "Buttons editor" })).not.toBeInTheDocument();
  });

  it("are not offered for a link tile of a page, which has no buttons", () => {
    render(<ItemAdminBox item={item({ contentType: "route_content" })} />);
    expect(screen.queryByRole("button", { name: /Buttons of/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Product deck" })).toBeInTheDocument();
  });
});

describe("the must-read mark of a content", () => {
  it("is put on from the box, and says so", async () => {
    const user = userEvent.setup();
    render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Mark Product deck as a must-read" }));
    expect(mocks.mustRead).toHaveBeenCalledWith({ contentId: 7, mark: true });
    expect(await screen.findByText("Marked as a must-read. It shows on Home.")).toBeInTheDocument();
  });

  it("is taken off from the box when it is on, and says so", async () => {
    const user = userEvent.setup();
    mocks.row = ok(adminRow({ mustReadSince: "2026-11-20 09:00:00.000000" }));
    render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Take Product deck off the must-reads" }));
    expect(mocks.mustRead).toHaveBeenCalledWith({ contentId: 7, mark: false });
    expect(await screen.findByText("Taken off the must-reads.")).toBeInTheDocument();
  });

  it("says why when it can't be changed", async () => {
    const user = userEvent.setup();
    mocks.mustRead.mockRejectedValueOnce(new Error("nope"));
    render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Mark Product deck as a must-read" }));
    expect(await screen.findByText("Couldn't mark it as a must-read. Try again.")).toBeInTheDocument();
  });

  it("is not offered for a retired content, unless it is a must-read and can be taken off, nor for a link tile", () => {
    mocks.row = ok(adminRow({ isVisible: false }));
    const { unmount } = render(<ItemAdminBox item={item({ isVisible: false })} />);
    expect(screen.queryByRole("button", { name: /must-read/i })).not.toBeInTheDocument();
    unmount();
    mocks.row = ok(adminRow({ isVisible: false, mustReadSince: "2026-11-20 09:00:00.000000" }));
    const second = render(<ItemAdminBox item={item({ isVisible: false })} />);
    expect(screen.getByRole("button", { name: "Take Product deck off the must-reads" })).toBeInTheDocument();
    second.unmount();
    mocks.row = ok(adminRow());
    render(<ItemAdminBox item={item({ contentType: "route_content" })} />);
    expect(screen.queryByRole("button", { name: /must-read/i })).not.toBeInTheDocument();
  });

  it("shows the accepted change even when reading the row again fails, so the button does not repeat the old action", async () => {
    const user = userEvent.setup();
    render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Mark Product deck as a must-read" }));
    // The row still says it is not a must-read (the refresh did not arrive), but the mark was accepted.
    expect(await screen.findByRole("button", { name: "Take Product deck off the must-reads" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Take Product deck off the must-reads" }));
    expect(mocks.mustRead).toHaveBeenLastCalledWith({ contentId: 7, mark: false });
  });

  it("keeps the old state when the change was refused", async () => {
    const user = userEvent.setup();
    mocks.mustRead.mockRejectedValueOnce(new Error("nope"));
    render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Mark Product deck as a must-read" }));
    await screen.findByText("Couldn't mark it as a must-read. Try again.");
    expect(screen.getByRole("button", { name: "Mark Product deck as a must-read" })).toBeInTheDocument();
  });

  it("goes back to what the row says once the row has caught up and then changes", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Mark Product deck as a must-read" }));
    mocks.row = ok(adminRow({ mustReadSince: "2026-11-26 12:00:00.000000" }));
    rerender(<ItemAdminBox item={item()} />);
    expect(screen.getByRole("button", { name: "Take Product deck off the must-reads" })).toBeInTheDocument();
    // Someone else takes it off: the row says so, and that is what shows.
    mocks.row = ok(adminRow({ mustReadSince: null }));
    rerender(<ItemAdminBox item={item()} />);
    expect(screen.getByRole("button", { name: "Mark Product deck as a must-read" })).toBeInTheDocument();
  });

  it("shows a mark someone else put on again after this one was taken off, even though the row said marked both times", async () => {
    const user = userEvent.setup();
    mocks.row = ok(adminRow({ mustReadSince: "2026-11-20 09:00:00.000000" }));
    const { rerender } = render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Take Product deck off the must-reads" }));
    // The removal is accepted, so the box shows it as taken off even though the row has not caught up.
    expect(await screen.findByRole("button", { name: "Mark Product deck as a must-read" })).toBeInTheDocument();
    // Another admin marked it again: the row now says marked, on a new date.
    mocks.row = ok(adminRow({ mustReadSince: "2026-11-26 11:00:00.000000" }));
    rerender(<ItemAdminBox item={item()} />);
    expect(screen.getByRole("button", { name: "Take Product deck off the must-reads" })).toBeInTheDocument();
  });

  it("uses what the row says when a request finishes, not what it said at the click: the first refresh may arrive during the second request", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ItemAdminBox item={item()} />);
    await user.click(screen.getByRole("button", { name: "Mark Product deck as a must-read" }));
    await screen.findByRole("button", { name: "Take Product deck off the must-reads" });
    // The removal is on its way; before it finishes, the refresh of the first change arrives and says marked.
    let finish: () => void = () => undefined;
    mocks.mustRead.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
    await user.click(screen.getByRole("button", { name: "Take Product deck off the must-reads" }));
    mocks.row = ok(adminRow({ mustReadSince: "2026-11-26 12:00:00.000000" }));
    rerender(<ItemAdminBox item={item()} />);
    finish();
    // The removal went through: the box shows it as not a must-read, and does not flip back to marked.
    expect(await screen.findByRole("button", { name: "Mark Product deck as a must-read" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Take Product deck off the must-reads" })).not.toBeInTheDocument();
  });

  it("waits until the content's own details are known, since they say whether it is on", () => {
    mocks.row = { data: undefined, isPending: true, isError: false, isFetching: true, error: null, refetch: vi.fn() };
    render(<ItemAdminBox item={item()} />);
    expect(screen.getByRole("button", { name: "Mark Product deck as a must-read" })).toBeDisabled();
  });
});

describe("what a retire, delete or must-read came to after the box was closed", () => {
  it("is said by the screen, when the request fails after the dialog holding the box was closed", async () => {
    const user = userEvent.setup();
    const late = vi.fn();
    let fail: (e: Error) => void = () => undefined;
    mocks.update.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    const { unmount } = render(<ItemAdminBox item={item()} onLateNotice={late} />);
    await user.click(screen.getByRole("button", { name: "Retire Product deck" }));
    await user.click(screen.getByRole("button", { name: "Retire it" }));
    unmount();
    fail(new Error("nope"));
    await vi.waitFor(() => expect(late).toHaveBeenCalledWith("Couldn't retire it. Try again.", "error"));
  });

  it("stays in the box while the box is still open, and the screen is not told", async () => {
    const user = userEvent.setup();
    const late = vi.fn();
    mocks.update.mockRejectedValueOnce(new Error("nope"));
    render(<ItemAdminBox item={item()} onLateNotice={late} />);
    await user.click(screen.getByRole("button", { name: "Retire Product deck" }));
    await user.click(screen.getByRole("button", { name: "Retire it" }));
    expect(await screen.findByText("Couldn't retire it. Try again.")).toBeInTheDocument();
    expect(late).not.toHaveBeenCalled();
  });

  it("tells the screen that a delete went through, since the box closes at once", async () => {
    const user = userEvent.setup();
    const late = vi.fn();
    render(<ItemAdminBox item={item()} onLateNotice={late} onDeleted={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Delete Product deck" }));
    await user.click(screen.getByRole("button", { name: "Delete it" }));
    await vi.waitFor(() => expect(late).toHaveBeenCalledWith("Deleted. It is gone for good, and no longer in any list.", "success"));
  });

  it("is said by the screen for a must-read too, when it fails after the box was closed", async () => {
    const user = userEvent.setup();
    const late = vi.fn();
    let fail: (e: Error) => void = () => undefined;
    mocks.mustRead.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    const { unmount } = render(<ItemAdminBox item={item()} onLateNotice={late} />);
    await user.click(screen.getByRole("button", { name: "Mark Product deck as a must-read" }));
    unmount();
    fail(new Error("nope"));
    await vi.waitFor(() => expect(late).toHaveBeenCalledWith("Couldn't mark it as a must-read. Try again.", "error"));
  });
});

