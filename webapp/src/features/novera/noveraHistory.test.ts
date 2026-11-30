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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { SIGNING_OUT_EVENT } from "@constants/appEvents";
import type { SubState } from "@hooks/useAsgardeoSub";
import {
  clearNoveraHistory,
  groupByDay,
  isChat,
  isRecent,
  MAX_AGE_DAYS,
  MAX_MESSAGES,
  newId,
  titleFrom,
  useNoveraHistory,
  type Chat,
  type ChatMessage,
} from "./noveraHistory";

// The signed-in account, switchable per test.
let subState: SubState = { status: "ready", sub: "account-a" };
vi.mock("@hooks/useAsgardeoSub", () => ({ useAsgardeoSub: () => ({ state: subState, retry: () => {} }) }));

// Chats used just now, so the age limit never drops them by accident.
const chat = (id: string, text: string, updatedAt = new Date().toISOString()): Chat => ({
  id,
  title: text,
  sessionId: `session-${id}`,
  messages: [{ id: `${id}-1`, role: "user", text, at: updatedAt }],
  updatedAt,
});
const DAY_MS = 86_400_000;

beforeEach(() => {
  localStorage.clear();
  subState = { status: "ready", sub: "account-a" };
});
afterEach(() => localStorage.clear());

describe("Novera chat history: per account, gone on sign-out", () => {
  it("another account on the same browser never loads the first account's chats", () => {
    const a = renderHook(() => useNoveraHistory());
    act(() => a.result.current.addChat(chat("1", "account A's question")));
    a.unmount();

    subState = { status: "ready", sub: "account-b" };
    const b = renderHook(() => useNoveraHistory());
    expect(b.result.current.chats).toEqual([]);
    b.unmount();

    subState = { status: "ready", sub: "account-a" };
    const again = renderHook(() => useNoveraHistory());
    expect(again.result.current.chats.map((c) => c.title)).toEqual(["account A's question"]);
  });

  it("switching account while mounted drops the previous account's chats", () => {
    const { result, rerender } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "account A's question")));
    subState = { status: "ready", sub: "account-b" };
    rerender();
    expect(result.current.chats).toEqual([]);
  });

  it("a deliberate sign-out removes every account's history from the browser", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "account A's question")));
    localStorage.setItem("one.novera.chats.v1.account-b", "[]");
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).not.toBeNull();
    window.dispatchEvent(new CustomEvent(SIGNING_OUT_EVENT));
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).toBeNull();
    expect(localStorage.getItem("one.novera.chats.v1.account-b")).toBeNull();
  });

  it("deletes, never adopts, the history earlier builds kept for the whole browser", () => {
    localStorage.setItem("one.novera.chats.v1", JSON.stringify([chat("old", "someone's old chat")]));
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats).toEqual([]);
    expect(localStorage.getItem("one.novera.chats.v1")).toBeNull();
  });

  it("keeps a question asked before the account is known, and saves nothing until then", () => {
    subState = { status: "loading" };
    const { result, rerender } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "asked while signing in")));
    expect(localStorage.length).toBe(0);

    subState = { status: "ready", sub: "account-a" };
    rerender();
    expect(result.current.chats.map((c) => c.title)).toEqual(["asked while signing in"]);
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).toContain("asked while signing in");
  });
});

describe("Novera chat history: stored records are validated", () => {
  const key = "one.novera.chats.v1.account-a";
  const good = chat("good", "a valid chat");

  it("drops malformed records and keeps the valid ones", () => {
    localStorage.setItem(
      key,
      JSON.stringify([
        { id: "broken" }, // no title, messages or updatedAt: would crash the chat when selected
        { ...good, id: "no-messages", messages: undefined },
        { ...good, id: "bad-date", updatedAt: "not a date" },
        { ...good, id: "bad-message", messages: [{ id: "m", role: "robot", text: "x", at: "2026-11-30T00:00:00Z" }] },
        { ...good, id: "bad-message-date", messages: [{ ...good.messages[0], at: "yesterday-ish" }] },
        null,
        "a string",
        good,
      ]),
    );
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats.map((c) => c.id)).toEqual(["good"]);
  });

  it("treats a stored value that is not a list as no history", () => {
    localStorage.setItem(key, JSON.stringify({ id: "broken" }));
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats).toEqual([]);
  });

  it("accepts a chat with its optional fields absent or well typed", () => {
    expect(isChat({ ...good, sessionId: undefined })).toBe(true);
    expect(isChat({ ...good, messages: [{ ...good.messages[0], outOfScope: true, error: false }] })).toBe(true);
    expect(isChat({ ...good, sessionId: 42 })).toBe(false);
    expect(isChat({ ...good, messages: [{ ...good.messages[0], error: "yes" }] })).toBe(false);
  });
});

describe("Novera chat history: kept short", () => {
  const stored = (): Chat[] => JSON.parse(localStorage.getItem("one.novera.chats.v1.account-a") ?? "[]");

  it(`drops chats untouched for more than ${MAX_AGE_DAYS} days when it loads`, () => {
    const old = chat("old", "old question", new Date(Date.now() - (MAX_AGE_DAYS + 1) * DAY_MS).toISOString());
    const recent = chat("recent", "recent question", new Date(Date.now() - (MAX_AGE_DAYS - 1) * DAY_MS).toISOString());
    localStorage.setItem("one.novera.chats.v1.account-a", JSON.stringify([recent, old]));
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats.map((c) => c.id)).toEqual(["recent"]);
  });

  it("isRecent counts from the chat's last use", () => {
    const now = Date.parse("2026-11-30T00:00:00Z");
    expect(isRecent(chat("a", "q", new Date(now - MAX_AGE_DAYS * DAY_MS).toISOString()), now)).toBe(true);
    expect(isRecent(chat("b", "q", new Date(now - MAX_AGE_DAYS * DAY_MS - 1).toISOString()), now)).toBe(false);
  });

  it(`keeps only a chat's latest ${MAX_MESSAGES} messages`, () => {
    const { result } = renderHook(() => useNoveraHistory());
    const long = chat("long", "first");
    const at = long.updatedAt;
    long.messages = Array.from({ length: MAX_MESSAGES + 5 }, (_, i): ChatMessage => ({ id: `m${i}`, role: "user", text: `q${i}`, at }));
    act(() => result.current.addChat(long));
    const saved = stored()[0];
    expect(saved.messages).toHaveLength(MAX_MESSAGES);
    expect(saved.messages[0].id).toBe("m5");
    expect(saved.messages.at(-1)?.id).toBe(`m${MAX_MESSAGES + 4}`);
  });
});

describe("Novera chat history: editing", () => {
  it("updating a chat moves it to the top; an unknown chat is left alone", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "first")));
    act(() => result.current.addChat(chat("2", "second")));
    act(() => result.current.updateChat("1", (c) => ({ ...c, title: "first, edited" })));
    expect(result.current.chats.map((c) => c.title)).toEqual(["first, edited", "second"]);
    const before = result.current.chats;
    act(() => result.current.updateChat("missing", (c) => ({ ...c, title: "x" })));
    expect(result.current.chats).toEqual(before);
  });

  it("removes a chat", () => {
    const { result } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("1", "first")));
    act(() => result.current.addChat(chat("2", "second")));
    act(() => result.current.removeChat("1"));
    expect(result.current.chats.map((c) => c.id)).toEqual(["2"]);
  });

  it("keeps what was asked before the account was known, then adds the account's saved chats", () => {
    localStorage.setItem("one.novera.chats.v1.account-a", JSON.stringify([chat("saved", "saved question")]));
    subState = { status: "loading" } as SubState;
    const { result, rerender } = renderHook(() => useNoveraHistory());
    act(() => result.current.addChat(chat("early", "early question")));
    subState = { status: "ready", sub: "account-a" };
    rerender();
    expect(result.current.chats.map((c) => c.id)).toEqual(["early", "saved"]);
  });

  it("broken JSON under the key loads as no chats", () => {
    localStorage.setItem("one.novera.chats.v1.account-a", "{not json");
    const { result } = renderHook(() => useNoveraHistory());
    expect(result.current.chats).toEqual([]);
  });

  it("sign-out clears only Novera's keys", () => {
    localStorage.setItem("one.novera.chats.v1.account-a", "[]");
    localStorage.setItem("one.novera.chats.v1", "[]");
    localStorage.setItem("something.else", "kept");
    clearNoveraHistory();
    expect(localStorage.getItem("one.novera.chats.v1.account-a")).toBeNull();
    expect(localStorage.getItem("one.novera.chats.v1")).toBeNull();
    expect(localStorage.getItem("something.else")).toBe("kept");
  });
});

describe("Novera chat history: helpers", () => {
  it("newId is unique, with a fallback when crypto.randomUUID is missing", () => {
    expect(newId()).not.toBe(newId());
    const spy = vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
      throw new Error("insecure context");
    });
    try {
      expect(newId()).toMatch(/^\d+-[a-z0-9]+$/);
    } finally {
      spy.mockRestore();
    }
  });

  it("titleFrom makes one line, at most 60 characters", () => {
    expect(titleFrom("  How do I\n apply   for leave? ")).toBe("How do I apply for leave?");
    const long = "a".repeat(80);
    expect(titleFrom(long)).toBe(`${"a".repeat(57)}…`);
  });

  it("groupByDay sorts chats into Today, Yesterday, Previous 7 days and Older", () => {
    const now = new Date(2026, 10, 30, 12);
    const day = (d: number) => chat(`c${d}`, `${d}`, new Date(2026, 10, 30 - d, 9).toISOString());
    const groups = groupByDay([day(0), day(1), day(3), day(20)], now);
    expect(groups.map((g) => [g.label, g.chats.map((c) => c.id)])).toEqual([
      ["Today", ["c0"]],
      ["Yesterday", ["c1"]],
      ["Previous 7 days", ["c3"]],
      ["Older", ["c20"]],
    ]);
    expect(groupByDay([day(0)], now).map((g) => g.label)).toEqual(["Today"]);
    expect(groupByDay([day(0)]).length).toBe(1);
  });
});
