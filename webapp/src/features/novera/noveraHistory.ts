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

import { useCallback, useEffect, useState } from "react";
import { SIGNING_OUT_EVENT } from "@constants/appEvents";
import { useAsgardeoSub } from "@hooks/useAsgardeoSub";

/** One chat bubble. */
export interface ChatMessage {
  id: string;
  role: "user" | "novera";
  text: string;
  /** ISO 8601. */
  at: string;
  /** Novera refused the question as outside what it may answer here. */
  outOfScope?: boolean;
  /** The question failed; text is the user-facing reason. */
  error?: boolean;
}

/** One conversation in the history sidebar. */
export interface Chat {
  id: string;
  title: string;
  /** Novera's session, sent back with follow-ups. */
  sessionId?: string;
  messages: ChatMessage[];
  /** ISO 8601. */
  updatedAt: string;
}

// The history lives in this browser only: a convenience, like a remembered
// tab, not a record. It can come back empty (private window, cleared site
// data), and the chat works the same without it.
//
// It is kept per account (the signed-in user's `sub`) and removed on sign-out,
// so the next person on this browser never sees someone else's conversations
// or Novera sessions. Per account covers a sign-in after a session simply ran
// out; the sign-out wipe covers a deliberate sign-out, as pinnedStore.ts and
// leadership360LocalDraft.ts do for their own per-browser state.
const KEY_PREFIX = "one.novera.chats.v1";
const keyFor = (sub: string) => `${KEY_PREFIX}.${sub}`;
const MAX_CHATS = 50;
// Answers can hold HR or legal content, and stay in this browser until a
// deliberate sign-out (a session that simply expires leaves them). So the
// history is kept short: chats untouched for MAX_AGE_DAYS are dropped when it
// is loaded, and each chat keeps only its latest MAX_MESSAGES messages, so one
// long chat cannot fill the storage quota and stop saving without a word.
export const MAX_AGE_DAYS = 30;
export const MAX_MESSAGES = 100;
const DAY_MS = 86_400_000;

// Builds before per-account history kept every chat under the bare prefix,
// shared by everyone on the browser. Nobody can be told whose those are, so
// they are deleted, never adopted.
function dropUnscopedHistory() {
  try {
    window.localStorage.removeItem(KEY_PREFIX);
  } catch {
    /* storage blocked */
  }
}

/** Removes every account's Novera history from this browser. */
export function clearNoveraHistory(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key === KEY_PREFIX || key?.startsWith(`${KEY_PREFIX}.`)) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    /* storage blocked */
  }
}

// A deliberate sign-out removes the history. Registered at module load, as
// pinnedStore.ts does, so it fires wherever sign-out is triggered from; the
// event is never dispatched by a silent re-auth.
if (typeof window !== "undefined") {
  window.addEventListener(SIGNING_OUT_EVENT, clearNoveraHistory);
}

// Stored history is input like any other: another build, a browser extension
// or a hand edit can leave anything under the key. Each record is checked in
// full before the chat may render it; a record that fails is dropped and the
// valid ones are kept. A chat with no `messages` array, for one, would otherwise
// crash the chat window the moment it is selected.

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isTimestamp = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
const isOptional = (v: unknown, type: "string" | "boolean") => v === undefined || typeof v === type;

/** A complete, well-formed ChatMessage. */
export function isChatMessage(v: unknown): v is ChatMessage {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    (v.role === "user" || v.role === "novera") &&
    typeof v.text === "string" &&
    isTimestamp(v.at) &&
    isOptional(v.outOfScope, "boolean") &&
    isOptional(v.error, "boolean")
  );
}

/** A complete, well-formed Chat: every field, and every message in it. */
export function isChat(v: unknown): v is Chat {
  return (
    isObject(v) &&
    typeof v.id === "string" &&
    typeof v.title === "string" &&
    isOptional(v.sessionId, "string") &&
    Array.isArray(v.messages) &&
    v.messages.every(isChatMessage) &&
    isTimestamp(v.updatedAt)
  );
}

/** Whether a chat was last used within MAX_AGE_DAYS of `now`. */
export function isRecent(chat: Chat, now = Date.now()): boolean {
  return now - Date.parse(chat.updatedAt) <= MAX_AGE_DAYS * DAY_MS;
}

/** The chat with only its latest MAX_MESSAGES messages. */
export function trimMessages(chat: Chat): Chat {
  return chat.messages.length > MAX_MESSAGES ? { ...chat, messages: chat.messages.slice(-MAX_MESSAGES) } : chat;
}

function load(sub: string): Chat[] {
  dropUnscopedHistory();
  try {
    const raw = window.localStorage.getItem(keyFor(sub));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isChat).filter((c) => isRecent(c)) : [];
  } catch {
    return [];
  }
}

function save(sub: string, chats: Chat[]) {
  try {
    window.localStorage.setItem(keyFor(sub), JSON.stringify(chats.slice(0, MAX_CHATS).map(trimMessages)));
  } catch {
    /* storage blocked or full — the history just isn't kept */
  }
}

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

/** The first question, trimmed to a sidebar-sized title. */
export function titleFrom(question: string): string {
  const oneLine = question.replace(/\s+/g, " ").trim();
  return oneLine.length > 60 ? `${oneLine.slice(0, 57)}…` : oneLine;
}

// The saved conversations of the signed-in account, newest first.
export function useNoveraHistory() {
  const { state } = useAsgardeoSub();
  const sub = state.status === "ready" ? state.sub : null;

  // The chats in memory, and whose they are. Nothing is read or saved until the
  // account is known; until then the chat still works, from memory only.
  const [history, setHistory] = useState<{ sub: string | null; chats: Chat[] }>(() => ({
    sub,
    chats: sub ? load(sub) : [],
  }));

  // The account changed (set while rendering, as React recommends for state
  // that follows a value). Becoming known keeps what was said meanwhile, so a
  // question asked before then is not lost; a different account starts from
  // its own history only, never with the previous account's chats.
  if (history.sub !== sub) {
    const kept = history.sub === null ? history.chats : [];
    setHistory({ sub, chats: sub ? [...kept, ...load(sub)] : [] });
  }

  const chats = history.chats;
  useEffect(() => {
    if (history.sub) save(history.sub, history.chats);
  }, [history]);

  const setChats = useCallback(
    (change: (list: Chat[]) => Chat[]) => setHistory((h) => ({ ...h, chats: change(h.chats) })),
    [],
  );

  /** Applies `change` to one chat and moves it to the top. */
  const updateChat = useCallback((id: string, change: (c: Chat) => Chat) => {
    setChats((list) => {
      const found = list.find((c) => c.id === id);
      if (!found) return list;
      const next = { ...change(found), updatedAt: new Date().toISOString() };
      return [next, ...list.filter((c) => c.id !== id)];
    });
  }, [setChats]);

  const addChat = useCallback((chat: Chat) => setChats((list) => [chat, ...list]), [setChats]);

  const removeChat = useCallback(
    (id: string) => setChats((list) => list.filter((c) => c.id !== id)),
    [setChats],
  );

  return { chats, addChat, updateChat, removeChat };
}

/** Sidebar groups: Today, Yesterday, Previous 7 days, Older. */
export function groupByDay(chats: Chat[], now = new Date()): { label: string; chats: Chat[] }[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = 86_400_000;
  const groups: Record<string, Chat[]> = { Today: [], Yesterday: [], "Previous 7 days": [], Older: [] };
  for (const c of chats) {
    const t = new Date(c.updatedAt).getTime();
    if (t >= startOfToday) groups.Today.push(c);
    else if (t >= startOfToday - day) groups.Yesterday.push(c);
    else if (t >= startOfToday - 7 * day) groups["Previous 7 days"].push(c);
    else groups.Older.push(c);
  }
  return Object.entries(groups)
    .filter(([, list]) => list.length > 0)
    .map(([label, list]) => ({ label, chats: list }));
}
