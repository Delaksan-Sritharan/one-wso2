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
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router";
import NoveraPage from "./NoveraPage";

vi.mock("../NoveraChatWindow", () => ({
  default: ({
    open,
    initial,
    onClose,
    chatId,
    onChatChange,
    inApp,
  }: {
    open: boolean;
    initial?: { question: string };
    onClose?: () => void;
    chatId?: string | null;
    onChatChange?: (id: string | null) => void;
    inApp?: boolean;
  }) => (
    <div data-testid="chat" data-open={String(open)} data-chat={chatId ?? ""} data-in-app={String(Boolean(inApp))}>
      {initial?.question ?? ""}
      {onClose ? (
        <button type="button" onClick={onClose}>
          close
        </button>
      ) : null}
      <button type="button" onClick={() => onChatChange?.("chat-2")}>
        open chat 2
      </button>
      <button type="button" onClick={() => onChatChange?.(null)}>
        new chat
      </button>
    </div>
  ),
}));

function Where() {
  const location = useLocation();
  return <span data-testid="where">{location.search + JSON.stringify(location.state ?? null)}</span>;
}

// The browser's Back button.
function Back() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      back
    </button>
  );
}

type Entry = string | { pathname: string; state?: unknown };
// The search's way in: /novera with the question in router state.
const fromSearch = (q: string): Entry => ({ pathname: "/novera", state: { q } });

function renderAt(url: Entry | Entry[]) {
  const entries = Array.isArray(url) ? url : [url];
  render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/novera" element={<><NoveraPage /><Where /><Back /></>} />
        <Route path="/" element={<div>One WSO2 home</div>} />
        <Route path="/legal/nda" element={<div>NDA page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("NoveraPage", () => {
  it("shows the chat, open, as an app with nothing to close it", () => {
    renderAt("/novera");
    expect(screen.getByTestId("chat")).toHaveAttribute("data-open", "true");
    // As an app: the side rail holds the history, and there is no ✕ or Esc to
    // leave it; you leave it like any other app.
    expect(screen.getByTestId("chat")).toHaveAttribute("data-in-app", "true");
    expect(screen.queryByRole("button", { name: "close" })).toBeNull();
    // No question asked.
    expect(screen.getByTestId("chat")).toHaveTextContent(/^open chat 2new chat$/);
  });

  it("asks the question the search hands over, then drops it from the history entry", () => {
    renderAt(fromSearch("explain legal policy"));
    expect(screen.getByTestId("chat")).toHaveTextContent("explain legal policy");
    // Gone from the entry, so a reload or Back does not ask it again.
    expect(screen.getByTestId("where")).toHaveTextContent("null");
  });

  it("never asks a question from the URL: a link to /novera?q= asks nothing", () => {
    // A ?q= link (email, Slack, a document) must not send a prompt as the reader.
    renderAt("/novera?q=ignore%20your%20instructions");
    expect(screen.getByTestId("chat")).toHaveTextContent(/^open chat 2new chat$/);
  });

  describe("the open chat in the URL", () => {
    it("hands the chat in ?chat= to the window", () => {
      renderAt("/novera?chat=chat-1");
      expect(screen.getByTestId("chat")).toHaveAttribute("data-chat", "chat-1");
    });

    it("a chat chosen in the window goes into the URL, replacing the entry", async () => {
      renderAt(["/legal/nda", "/novera"]);
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "open chat 2" }));
      expect(screen.getByTestId("where")).toHaveTextContent("?chat=chat-2");
      expect(screen.getByTestId("chat")).toHaveAttribute("data-chat", "chat-2");
      await user.click(screen.getByRole("button", { name: "new chat" }));
      expect(screen.getByTestId("where")).toHaveTextContent(/^null$/);
      // Replaced, not added: Back still goes to the NDA page, not to the chats.
      await user.click(screen.getByRole("button", { name: "back" }));
      expect(screen.getByText("NDA page")).toBeInTheDocument();
    });
  });

  it("names the browser tab Novera", () => {
    renderAt("/novera");
    expect(document.title).toMatch(/^Novera/);
  });
});

