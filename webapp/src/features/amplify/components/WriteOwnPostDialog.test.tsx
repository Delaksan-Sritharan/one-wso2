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
import { HttpError } from "@api/http";
import type { OwnPostRules } from "../api/amplifyTypes";

const h = vi.hoisted(() => ({ rules: undefined as OwnPostRules | undefined }));
const mutate = vi.fn();
const showSuccess = vi.fn();
const showError = vi.fn();
vi.mock("../api/useAmplifyMutations", () => ({ useWriteOwnPost: () => ({ mutate, isPending: false }) }));
vi.mock("../api/useAmplifyData", () => ({
  usePointValues: () => ({ data: undefined }),
  useMyOwnPosts: () => ({ data: h.rules ? { items: [], rules: h.rules } : undefined }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({
  useNotifications: () => ({ showError, showSuccess }),
}));

import WriteOwnPostDialog, { OWN_POST_QUEUED_MESSAGE, POSTS_AS_YOU_NOTE } from "./WriteOwnPostDialog";

const render = (ui: ReactElement) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>);

const RULES: OwnPostRules = { weeklyLimit: 3, usedThisWeek: 1, minLength: 20, maxLength: 3000, requiredText: "#ChoreoLabs" };
const GOOD = "We shipped the new low-code designer #ChoreoLabs";
const problem = (status: number, code: string) =>
  new HttpError("https://api.test/own-posts", status, JSON.stringify({ status, code }));

const box = () => screen.getByLabelText(/Your post/);
const postButton = () => screen.getByRole("button", { name: "Post on LinkedIn" }) as HTMLButtonElement;

describe("WriteOwnPostDialog", () => {
  beforeEach(() => {
    h.rules = RULES;
    mutate.mockReset();
    showSuccess.mockClear();
    showError.mockClear();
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

  it("counts the characters against LinkedIn's limit", () => {
    render(<WriteOwnPostDialog open onClose={() => {}} />);
    fireEvent.change(box(), { target: { value: "  Hello  " } });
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

  it("sends the trimmed text, thanks the employee and closes", () => {
    const onClose = vi.fn();
    mutate.mockImplementation((_body, opts) => opts.onSuccess());
    render(<WriteOwnPostDialog open onClose={onClose} />);
    fireEvent.change(box(), { target: { value: `  ${GOOD}  ` } });
    fireEvent.click(postButton());
    expect(mutate.mock.calls[0][0]).toEqual({ text: GOOD });
    expect(showSuccess).toHaveBeenCalledWith(OWN_POST_QUEUED_MESSAGE);
    expect(onClose).toHaveBeenCalled();
  });

  it.each([
    [409, "LINKEDIN_NOT_CONNECTED", "Link your LinkedIn account first."],
    [429, "WEEKLY_LIMIT_REACHED", "You've posted this week's own posts through Amplify. Try again in a few days."],
    [422, "POST_TEXT_MISSING_REQUIRED", "Your post is missing the text every post needs. Check the hint under the box."],
  ])("explains a %i %s and keeps the dialog open", (status, code, message) => {
    const onClose = vi.fn();
    mutate.mockImplementation((_body, opts) => opts.onError(problem(status, code)));
    render(<WriteOwnPostDialog open onClose={onClose} />);
    fireEvent.change(box(), { target: { value: GOOD } });
    fireEvent.click(postButton());
    expect(showError).toHaveBeenCalledWith(message);
    expect(onClose).not.toHaveBeenCalled();
  });
});
