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

import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ChatMessage } from "../noveraHistory";
import ChatMessages from "./ChatMessages";

const at = "2026-11-30T09:15:00Z";
const msg = (id: string, m: Partial<ChatMessage>): ChatMessage => ({ id, role: "novera", text: "", at, ...m });

function renderMessages(props: Partial<Parameters<typeof ChatMessages>[0]> = {}) {
  const onAsk = vi.fn();
  const onOpenLink = vi.fn();
  render(
    <ChatMessages
      messages={[]}
      available
      checking={false}
      busy={false}
      pending={false}
      onAsk={onAsk}
      onOpenLink={onOpenLink}
      {...props}
    />,
  );
  return { onAsk, onOpenLink };
}

afterEach(() => vi.restoreAllMocks());

describe("ChatMessages", () => {
  it("an empty chat greets and offers starter questions, which ask Novera", async () => {
    const { onAsk } = renderMessages();
    expect(screen.getByText("How can I help today?")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: /annual leave/ }));
    expect(onAsk).toHaveBeenCalledWith("I want to apply for annual leave");
  });

  it("starters are disabled while Novera is not available, which it says once it knows", () => {
    renderMessages({ available: false });
    expect(screen.getByText("Novera isn't available to you yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /annual leave/ })).toBeDisabled();
  });

  it("says nothing about availability while still checking", () => {
    renderMessages({ available: false, checking: true });
    expect(screen.queryByText("Novera isn't available to you yet.")).not.toBeInTheDocument();
  });

  it("shows questions, answers, refusals and errors, each in its own way", () => {
    renderMessages({
      messages: [
        msg("1", { role: "user", text: "Can I give a gift?" }),
        msg("2", { text: "Gifts need [approval](/legal)." }),
        msg("3", { text: "Out of scope.", outOfScope: true }),
        msg("4", { text: "Novera is unreachable.", error: true }),
      ],
    });
    expect(screen.getByText("Can I give a gift?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "approval" })).toBeInTheDocument();
    expect(screen.getByText("Out of scope.").closest(".MuiAlert-standardInfo")).not.toBeNull();
    expect(screen.getByText("Novera is unreachable.").closest(".MuiAlert-standardError")).not.toBeNull();
    // Only the answer can be copied.
    expect(screen.getAllByRole("button", { name: "Copy answer" })).toHaveLength(1);
    expect(screen.queryByText("How can I help today?")).not.toBeInTheDocument();
  });

  it("an in-app link in an answer opens the page", async () => {
    const { onOpenLink } = renderMessages({ messages: [msg("1", { text: "See [Legal](/legal)." })] });
    await userEvent.setup().click(screen.getByRole("button", { name: "Legal" }));
    expect(onOpenLink).toHaveBeenCalledWith("/legal");
  });

  // userEvent.setup() installs its own clipboard, so ours goes in after it.
  const withClipboard = (writeText: (text: string) => Promise<void>) => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    return user;
  };

  it("copies an answer, and says so briefly", async () => {
    const writeText = vi.fn(async () => {});
    const user = withClipboard(writeText);
    renderMessages({ messages: [msg("1", { text: "The answer." })] });
    const copy = screen.getByRole("button", { name: "Copy answer" });
    await user.click(copy);
    expect(writeText).toHaveBeenCalledWith("The answer.");
    // Its tooltip says Copied, then, after a moment, Copy answer again.
    await user.hover(copy);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Copied");
    await waitFor(() => expect(screen.getByRole("tooltip")).toHaveTextContent("Copy answer"), { timeout: 3000 });
  });

  it("a blocked clipboard is ignored", async () => {
    const writeText = vi.fn(async () => Promise.reject(new Error("blocked")));
    const user = withClipboard(writeText);
    renderMessages({ messages: [msg("1", { text: "The answer." })] });
    await user.click(screen.getByRole("button", { name: "Copy answer" }));
    expect(writeText).toHaveBeenCalled();
    await user.hover(screen.getByRole("button", { name: "Copy answer" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Copy answer");
  });

  it("shows Thinking… while an answer is on its way", () => {
    renderMessages({ messages: [msg("1", { role: "user", text: "Q?" })], busy: true, pending: true });
    const status = screen.getByRole("status", { name: "Novera is typing" });
    expect(status).toBeInTheDocument();
    expect(within(status.parentElement as HTMLElement).getByText("Thinking…")).toBeInTheDocument();
  });
});
