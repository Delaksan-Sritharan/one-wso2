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

import { useEffect, useState, type JSX } from "react";
import { useLocation, useNavigate } from "react-router";
import NoveraChatWindow from "../NoveraChatWindow";

/**
 * Router state for /novera: the question the search hands to Novera.
 *
 * Only router state, never the URL. A question in the URL (?q=…) would be sent
 * the moment any link to it is opened (from an email, Slack or a document),
 * with the reader's token and stored as their own message: an outsider could
 * choose a prompt that runs as someone else. Router state is set only by
 * navigation inside One WSO2 (the search), which no outside link can do; a
 * ?q= in the URL is ignored.
 */
export interface NoveraPageState {
  q?: string;
}

/**
 * Novera full screen (/novera): the chat covers the whole window; closing it
 * (✕ or Esc) goes back to where you were. Reached from the Novera button in the
 * top bar, or from the search, which hands over its question in router state
 * (see NoveraPageState); that question is asked in a new chat, once.
 */
export default function NoveraPage(): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as NoveraPageState | null;
  const q = typeof state?.q === "string" ? state.q.trim() : "";
  const [initial, setInitial] = useState<{ question: string; nonce: number } | undefined>();
  const [seenKey, setSeenKey] = useState<string | null>(null);

  // A question arrives with one navigation (one location key) and is asked once
  // (set while rendering, as React recommends for state that follows a prop).
  if (q && seenKey !== location.key) {
    setSeenKey(location.key);
    setInitial((prev) => ({ question: q, nonce: (prev?.nonce ?? 0) + 1 }));
  }

  // Then drop it from the history entry, so a reload or Back does not ask it again.
  useEffect(() => {
    if (q) navigate(location.pathname, { replace: true, state: null });
  }, [q, location.pathname, navigate]);

  // Closing goes back to the One WSO2 page you came from, or to the One WSO2
  // home when Novera was opened directly (no page to go back to).
  //
  // Whether it was opened directly is read once, on the first render, before
  // the question is dropped from the entry: that replace gives the entry a new
  // location key without adding a page behind it, so checking the key at close
  // time would treat an entry opened directly as "came from a page", and
  // navigate(-1) would have nowhere to go, leaving Novera open.
  const [openedDirectly] = useState(() => location.key === "default");
  const close = () => {
    if (openedDirectly) navigate("/");
    else navigate(-1);
  };

  return <NoveraChatWindow open initial={initial} onClose={close} />;
}
