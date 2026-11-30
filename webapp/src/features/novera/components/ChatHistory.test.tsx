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
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Chat } from "../noveraHistory";
import ChatHistory from "./ChatHistory";

const now = new Date().toISOString();
const chat = (id: string, title: string, updatedAt = now): Chat => ({ id, title, messages: [], updatedAt });

function renderHistory(props: Partial<Parameters<typeof ChatHistory>[0]> = {}) {
  const handlers = { onSelect: vi.fn(), onNewChat: vi.fn(), onDelete: vi.fn(), onHide: vi.fn() };
  render(<ChatHistory chats={[]} currentId={null} pendingChatId={null} {...handlers} {...props} />);
  return handlers;
}

describe("ChatHistory", () => {
  it("with no chats, says where they will appear", () => {
    renderHistory();
    expect(screen.getByText("Your chats will appear here.")).toBeInTheDocument();
    expect(screen.getByText("Chats are kept in this browser only.")).toBeInTheDocument();
  });

  it("groups chats by day and marks the open one", () => {
    const old = new Date(Date.now() - 20 * 86_400_000).toISOString();
    renderHistory({ chats: [chat("a", "Leave"), chat("b", "NDA", old)], currentId: "a" });
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("Older")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leave" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "NDA" })).not.toHaveAttribute("aria-current");
  });

  it("opens, starts, deletes and hides", async () => {
    const h = renderHistory({ chats: [chat("a", "Leave")] });
    const user = userEvent.setup();
    const nav = screen.getByRole("navigation", { name: "Chat history" });
    await user.click(within(nav).getByRole("button", { name: "Leave" }));
    expect(h.onSelect).toHaveBeenCalledWith("a");
    await user.click(within(nav).getByRole("button", { name: "New chat" }));
    expect(h.onNewChat).toHaveBeenCalled();
    await user.click(within(nav).getByRole("button", { name: "Delete chat: Leave" }));
    expect(h.onDelete).toHaveBeenCalledWith("a");
    await user.click(within(nav).getByRole("button", { name: "Hide chat history" }));
    expect(h.onHide).toHaveBeenCalled();
  });

  it("a chat waiting for its answer can't be deleted", () => {
    renderHistory({ chats: [chat("a", "Leave")], pendingChatId: "a" });
    expect(screen.getByRole("button", { name: "Delete chat: Leave" })).toBeDisabled();
  });
});
