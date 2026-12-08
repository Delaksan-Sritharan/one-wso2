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
import { fireEvent, render as rtlRender, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import type { OwnPostRules } from "../api/amplifyTypes";

const h = vi.hoisted(() => ({ rules: undefined as OwnPostRules | undefined, isPending: false }));
const mutate = vi.fn();
vi.mock("../api/useWriteOwnPost", () => ({ useWriteOwnPost: () => ({ mutate, isPending: h.isPending }) }));
vi.mock("../api/useAmplifyData", () => ({
  usePointValues: () => ({ data: undefined }),
  useMyOwnPosts: () => ({ data: h.rules ? { items: [], rules: h.rules } : undefined }),
}));

import WriteOwnPostDialog, { POSTS_AS_YOU_NOTE } from "./WriteOwnPostDialog";

const render = (ui: ReactElement) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>);

const RULES: OwnPostRules = { weeklyLimit: 3, usedThisWeek: 1, minLength: 20, maxLength: 3000, requiredText: "#ChoreoLabs" };
const GOOD = "We shipped the new low-code designer #ChoreoLabs";

const box = () => screen.getByLabelText(/Your post/) as HTMLTextAreaElement;
const postButton = () => screen.getByRole("button", { name: /Post on LinkedIn|Posting/ }) as HTMLButtonElement;
const sentRequestId = (call: number) => (mutate.mock.calls[call][0] as { requestId: string }).requestId;

describe("WriteOwnPostDialog", () => {
  beforeEach(() => {
    h.rules = RULES;
    h.isPending = false;
    mutate.mockReset();
  });

  it("says it posts as the employee, the points, the rules and what happens next", () => {
    render(<WriteOwnPostDialog open onClose={() => {}} />);
    expect(screen.getByText("Write a post")).toBeTruthy();
    expect(screen.getByText(/Amplify posts it on your LinkedIn and adds/).textContent).toContain("+10 once it's posted.");
    expect(screen.getByText("At least 20 characters. Include #ChoreoLabs. A #tag becomes a LinkedIn hashtag.")).toBeTruthy();
    const note = screen.getByText(new RegExp(POSTS_AS_YOU_NOTE));
    expect(note.textContent).toContain("1 of 3 posts used in the last 7 days.");
    const next = screen.getByRole("region", { name: "What happens next" });
    expect(next.textContent).toContain("Amplify posts it on your LinkedIn within a few minutes.");
    expect(screen.getByRole("link", { name: "My points & Coins" }).getAttribute("href")).toBe("/amplify/my-points");
  });

  it("counts the characters as the API does: code points of the trimmed text", () => {
    render(<WriteOwnPostDialog open onClose={() => {}} />);
    fireEvent.change(box(), { target: { value: "  Hi 🎉🎉  " } });
    expect(screen.getByLabelText("5 of 3000 characters").textContent).toBe("5 / 3000");
  });

  it("keeps Post off until the text meets the rules, and says why once the box is left", () => {
    render(<WriteOwnPostDialog open onClose={() => {}} />);
    expect(postButton().disabled).toBe(true);
    fireEvent.change(box(), { target: { value: "A long enough post, but no tag" } });
    expect(postButton().disabled).toBe(true);
    fireEvent.blur(box());
    expect(screen.getByText("Include #ChoreoLabs in your post.")).toBeTruthy();
    fireEvent.change(box(), { target: { value: GOOD } });
    expect(postButton().disabled).toBe(false);
  });

  it("keeps Post off when this week's posts are used", () => {
    h.rules = { ...RULES, usedThisWeek: 3 };
    render(<WriteOwnPostDialog open onClose={() => {}} />);
    fireEvent.change(box(), { target: { value: GOOD } });
    expect(postButton().disabled).toBe(true);
  });

  it("needs only some text while the rules load", () => {
    h.rules = undefined;
    render(<WriteOwnPostDialog open onClose={() => {}} />);
    fireEvent.change(box(), { target: { value: "Hi" } });
    expect(postButton().disabled).toBe(false);
  });

  it("sends the trimmed text with the draft's request id, and closes once it's queued", () => {
    const onClose = vi.fn();
    mutate.mockImplementation((_body, opts) => opts.onSuccess());
    render(<WriteOwnPostDialog open onClose={onClose} />);
    fireEvent.change(box(), { target: { value: `  ${GOOD}  ` } });
    fireEvent.click(postButton());
    expect(mutate.mock.calls[0][0]).toEqual({ text: GOOD, requestId: expect.any(String) });
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps the request id across retries of one draft, and starts a new one after a post goes out", () => {
    render(<WriteOwnPostDialog open onClose={() => {}} />);
    fireEvent.change(box(), { target: { value: GOOD } });
    fireEvent.click(postButton()); // the answer is lost: the hook shows the error, the dialog stays open
    fireEvent.click(postButton());
    expect(sentRequestId(1)).toBe(sentRequestId(0));

    mutate.mockImplementationOnce((_body, opts) => opts.onSuccess());
    fireEvent.click(postButton());
    expect(sentRequestId(2)).toBe(sentRequestId(0));
    fireEvent.change(box(), { target: { value: GOOD } });
    fireEvent.click(postButton());
    expect(sentRequestId(3)).not.toBe(sentRequestId(0));
  });

  it("opens again with an empty draft", () => {
    const { rerender } = render(<WriteOwnPostDialog open onClose={() => {}} />);
    fireEvent.change(box(), { target: { value: "A draft #ChoreoLabs" } });
    fireEvent.blur(box());
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    rerender(
      <MemoryRouter>
        <WriteOwnPostDialog open onClose={() => {}} />
      </MemoryRouter>,
    );
    expect(box().value).toBe("");
    expect(screen.queryByText(/Write at least/)).toBeNull();
  });

  it("locks the draft while it's posting: no editing, no closing, no link away", () => {
    h.isPending = true;
    const onClose = vi.fn();
    render(<WriteOwnPostDialog open onClose={onClose} />);
    expect(postButton().textContent).toBe("Posting…");
    expect(postButton().disabled).toBe(true);
    expect(box().disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Close" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    const backdrop = document.querySelector(".MuiBackdrop-root");
    if (backdrop) fireEvent.click(backdrop);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "My points & Coins" })).toBeNull();
    expect(screen.getByRole("region", { name: "What happens next" }).textContent).toContain("My points & Coins");
  });
});
