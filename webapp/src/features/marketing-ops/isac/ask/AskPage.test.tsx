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

import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { HttpError } from "@api/http";
import type { AskEvent } from "./askTypes";
import IsacAskPage from "./AskPage";

vi.mock("../components/IsacShell", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@hooks/useAsgardeoUser", () => ({ useAsgardeoUser: () => ({ ready: true, givenName: "ada", initials: "A" }) }));

const m = vi.hoisted(() => ({
  stream: vi.fn(),
  openThread: vi.fn(),
  deleteThread: vi.fn(),
  rate: vi.fn(),
  resolve: vi.fn(),
  threads: { sessions: [] as unknown[], retention_days: 30 },
}));
vi.mock("../api/useIsac", () => ({
  useIsacAskApi: () => m,
  useIsacAskThreads: () => ({ data: m.threads, isError: false, refetch: vi.fn() }),
  useRefreshIsacAskThreads: () => () => {},
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <IsacAskPage />
    </MemoryRouter>,
  );
}

const replyWith = (events: AskEvent[]) =>
  m.stream.mockImplementationOnce(async (_body: unknown, onEvent: (e: AskEvent) => void) => events.forEach(onEvent));

async function ask(text: string) {
  await userEvent.type(screen.getByRole("textbox", { name: "Ask ISAC" }), text);
  await userEvent.keyboard("{Enter}");
}

beforeEach(() => {
  vi.clearAllMocks();
  m.threads = { sessions: [], retention_days: 30 };
});

describe("ISAC Ask AI", () => {
  it("greets you and offers example questions", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /Ada/ })).toBeInTheDocument();
    expect(screen.getByText("Net-new banks with decision-stage intent")).toBeInTheDocument();
  });

  it("streams an answer with its steps and results, then lets you rate it", async () => {
    replyWith([
      { type: "session", session_id: 5 },
      { type: "tool", name: "search_accounts", input: { region: "APAC" } },
      { type: "tool_result", name: "search_accounts", total: 1, ms: 800 },
      { type: "rows", tool: "search_accounts", kind: "accounts", total: 1, items: [{ id: 3, name: "Acme", source: "isac" }] },
      { type: "token", text: "One hot account in APAC." },
      { type: "done", trace: { id: "t1" } },
    ]);
    renderPage();
    await ask("Hot accounts in APAC");

    expect(await screen.findByText("One hot account in APAC.")).toBeInTheDocument();
    expect(screen.getByText("Searched accounts")).toBeInTheDocument();
    expect(screen.getByText("— 1 result · 0.8s")).toBeInTheDocument();
    expect(screen.getByText("Acme")).toBeInTheDocument();
    expect(m.stream).toHaveBeenCalledWith({ prompt: "Hot accounts in APAC", session_id: null }, expect.any(Function));

    await userEvent.click(screen.getByRole("button", { name: "Good answer" }));
    expect(m.rate).toHaveBeenCalledWith(5, "t1", 1);
  });

  it("continues the same conversation on the next question", async () => {
    replyWith([{ type: "done", session_id: 9, text: "First.", trace: { id: "a" } }]);
    replyWith([{ type: "done", text: "Second.", trace: { id: "b" } }]);
    renderPage();
    await ask("one");
    await screen.findByText("First.");
    await ask("two");
    await screen.findByText("Second.");
    expect(m.stream).toHaveBeenLastCalledWith({ prompt: "two", session_id: 9 }, expect.any(Function));
  });

  it("says ISAC isn't reachable on a gateway error, and retries the same question", async () => {
    m.stream.mockRejectedValueOnce(new HttpError("/ask", 503, "<html>"));
    replyWith([{ type: "done", text: "Back again." }]);
    renderPage();
    await ask("Hot accounts");
    expect(await screen.findByText("ISAC isn't reachable right now (503). Try again in a moment.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Back again.")).toBeInTheDocument();
    expect(screen.getAllByText("Hot accounts")).toHaveLength(1);
  });

  it("offers Retry when the connection drops mid-answer, keeping the text so far", async () => {
    m.stream.mockImplementationOnce(async (_body: unknown, onEvent: (e: AskEvent) => void) => {
      onEvent({ type: "token", text: "Three accounts so" });
      throw new Error("The connection to ISAC dropped before the answer finished.");
    });
    renderPage();
    await ask("Hot accounts");
    expect(await screen.findByText("The connection to ISAC dropped before the answer finished.")).toBeInTheDocument();
    expect(screen.getByText("Three accounts so")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Good answer" })).not.toBeInTheDocument();
  });

  it("sends the option you pick on a question card", async () => {
    replyWith([
      { type: "token", text: "Which region?" },
      { type: "question", question: "Which region?", options: [{ label: "APAC", prompt: "Use APAC" }] },
      { type: "done" },
    ]);
    replyWith([{ type: "done", text: "APAC it is." }]);
    renderPage();
    await ask("Hot accounts");
    await userEvent.click(await screen.findByRole("button", { name: /APAC/ }));
    await waitFor(() => expect(m.stream).toHaveBeenLastCalledWith(expect.objectContaining({ prompt: "Use APAC" }), expect.any(Function)));
  });

  it("shows only the conversation opened last, even if an earlier one loads later", async () => {
    m.threads = {
      sessions: [
        { id: 1, title: "Slow one", turns: 1, updated_at: null },
        { id: 2, title: "Fast one", turns: 1, updated_at: null },
      ],
      retention_days: 30,
    };
    let finishSlow: (v: unknown) => void = () => {};
    m.openThread
      .mockImplementationOnce(() => new Promise((resolve) => (finishSlow = resolve)))
      .mockResolvedValueOnce({ id: 2, turns: [{ id: "b", prompt: "Fast one", answer: "Fast answer.", rating: null, steps: [] }] });
    renderPage();
    await userEvent.click(screen.getAllByText("Slow one")[0]);
    await userEvent.click(screen.getAllByText("Fast one")[0]);
    expect(await screen.findByText("Fast answer.")).toBeInTheDocument();

    finishSlow({ id: 1, turns: [{ id: "a", prompt: "Slow one", answer: "Slow answer.", rating: null, steps: [] }] });
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("Slow answer.")).not.toBeInTheDocument();
    expect(screen.getByText("Fast answer.")).toBeInTheDocument();
  });

  it("keeps a new chat empty when an earlier conversation finishes loading", async () => {
    m.threads = { sessions: [{ id: 1, title: "Slow one", turns: 1, updated_at: null }], retention_days: 30 };
    let finishSlow: (v: unknown) => void = () => {};
    m.openThread.mockImplementationOnce(() => new Promise((resolve) => (finishSlow = resolve)));
    renderPage();
    await userEvent.click(screen.getAllByText("Slow one")[0]);
    await userEvent.click(screen.getAllByRole("button", { name: "New chat" })[0]);
    finishSlow({ id: 1, turns: [{ id: "a", prompt: "Slow one", answer: "Slow answer.", rating: null, steps: [] }] });
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("Slow answer.")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Ask ISAC" })).toBeInTheDocument();
  });

  it("keeps the open conversation and says so when deleting it fails", async () => {
    m.threads = { sessions: [{ id: 4, title: "Banks in Europe", turns: 1, updated_at: null }], retention_days: 30 };
    m.openThread.mockResolvedValueOnce({
      id: 4,
      turns: [{ id: "t", prompt: "Banks in Europe", answer: "Twelve banks.", rating: null, steps: [] }],
    });
    m.deleteThread.mockRejectedValueOnce(new HttpError("/ask/sessions/4", 500, JSON.stringify({ detail: "Database unavailable" })));
    renderPage();
    await userEvent.click(screen.getAllByText("Banks in Europe")[0]);
    await screen.findByText("Twelve banks.");
    await userEvent.click(screen.getAllByRole("button", { name: "Delete Banks in Europe" })[0]);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Couldn't delete the conversation. Database unavailable")).toBeInTheDocument();
    expect(screen.getByText("Twelve banks.")).toBeInTheDocument();
  });

  it("reopens a saved conversation and asks before deleting one", async () => {
    m.threads = { sessions: [{ id: 4, title: "Banks in Europe", turns: 1, updated_at: null }], retention_days: 30 };
    m.openThread.mockResolvedValueOnce({
      id: 4,
      turns: [{ id: "t", prompt: "Banks in Europe", answer: "Twelve banks.", rating: null, steps: [] }],
    });
    renderPage();
    await userEvent.click(screen.getAllByText("Banks in Europe")[0]);
    expect(await screen.findByText("Twelve banks.")).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: "Delete Banks in Europe" })[0]);
    expect(m.deleteThread).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(m.deleteThread).toHaveBeenCalledWith(4);
  });
});
