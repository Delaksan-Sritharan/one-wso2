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
import { MemoryRouter } from "react-router";
import type { Chat } from "./noveraHistory";

vi.mock("./api/useNovera", () => ({
  isNoveraAvailable: () => true,
  noveraErrorText: (e: unknown) => (e instanceof Error ? e.message : String(e)),
  useNoveraChat: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(() => new Promise(() => {})), isPending: false }),
}));

const removeChat = vi.fn();
const chats: Chat[] = [
  { id: "c1", title: "What is GDPR?", messages: [{ id: "m1", role: "user", text: "What is GDPR?", at: new Date().toISOString() }], updatedAt: new Date().toISOString() },
];
vi.mock("./noveraHistory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./noveraHistory")>()),
  useNoveraHistory: () => ({ chats, addChat: vi.fn(), updateChat: vi.fn(), removeChat }),
}));

import NoveraChatWindow from "./NoveraChatWindow";

function renderInApp(chatId: string | null = null) {
  const onClose = vi.fn();
  const onChatChange = vi.fn();
  render(
    <MemoryRouter>
      <div style={{ position: "relative" }}>
        <NoveraChatWindow open inApp onClose={onClose} chatId={chatId} onChatChange={onChatChange} />
      </div>
    </MemoryRouter>,
  );
  return { onClose, onChatChange };
}

describe("NoveraChatWindow as an app (inApp)", () => {
  beforeEach(() => removeChat.mockClear());

  it("has no history panel of its own: the side rail lists the chats", () => {
    renderInApp();
    expect(screen.queryByRole("navigation", { name: "Chat history" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Show chat history" })).toBeNull();
    // New chat stays in the header.
    expect(screen.getByRole("button", { name: "New chat" })).toBeInTheDocument();
  });

  it("has no close button, and Esc doesn't leave Novera", async () => {
    const { onClose } = renderInApp();
    expect(screen.queryByRole("button", { name: "Close Novera and go back to One WSO2" })).toBeNull();
    // No opening hint pointing at a close button that isn't there.
    expect(screen.queryByRole("tooltip")).toBeNull();
    await userEvent.setup().keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays inside the page: no backdrop over the rest of One WSO2", () => {
    renderInApp();
    expect(document.querySelector(".MuiBackdrop-root")).toBeNull();
  });

  it("deletes the open chat from its header, then shows New chat", async () => {
    const { onChatChange } = renderInApp("c1");
    expect(screen.getByText("What is GDPR?", { selector: "#novera-chat-title" })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Delete this chat" }));
    expect(removeChat).toHaveBeenCalledWith("c1");
    expect(onChatChange).toHaveBeenCalledWith(null);
  });

  it("offers Delete chat only when a chat is open", () => {
    renderInApp();
    expect(screen.queryByRole("button", { name: "Delete this chat" })).toBeNull();
  });
});
