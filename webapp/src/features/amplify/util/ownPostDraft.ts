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

import { SIGNING_OUT_EVENT } from "@constants/appEvents";

/** Where the unposted own-post text is kept for this browser tab, so closing the dialog or reloading doesn't lose it. */
export const OWN_POST_DRAFT_KEY = "amplify.ownPostDraft";

/** The kept draft, or "" when there is none (or storage is off). */
export function readOwnPostDraft(): string {
  try {
    return window.sessionStorage.getItem(OWN_POST_DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Keeps `text` as the draft; "" removes it. */
export function writeOwnPostDraft(text: string): void {
  try {
    if (text) window.sessionStorage.setItem(OWN_POST_DRAFT_KEY, text);
    else window.sessionStorage.removeItem(OWN_POST_DRAFT_KEY);
  } catch {
    // Storage off (private mode): the draft still lasts while the page is open.
  }
}

/**
 * Removes the draft once `sent` is posted, only when it is still that text: a post that finishes after the dialog
 * closed (or after the person started another draft) never erases newer text.
 */
export function clearOwnPostDraftIfSent(sent: string): void {
  if (readOwnPostDraft().trim() === sent.trim()) writeOwnPostDraft("");
}

// Registered at module load, as the sales access cache does, so a sign-out from anywhere removes the draft before
// someone else signs in to this tab.
if (typeof window !== "undefined") {
  window.addEventListener(SIGNING_OUT_EVENT, () => writeOwnPostDraft(""));
}
