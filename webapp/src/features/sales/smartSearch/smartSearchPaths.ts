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

import { isPreviewEnabled } from "@config/previewFeatures";
import { SALES_FLIGHT_DECK_SEARCH_PATH } from "../flight-deck/flightDeckPaths";

// With Flight Deck on it is nested under /sales/flight-deck so the Sales rail stays around the page; otherwise it keeps its old address.
// The question lives in ?q= so a search can be refreshed, pinned and shared. The address is read once at load, like the routes and
// the rail built from it; the names below are read when used.

export const SMART_SEARCH_LIBRARY_PATH = isPreviewEnabled("flightDeck") ? SALES_FLIGHT_DECK_SEARCH_PATH : "/sales/library";

/** What the search calls the content it searches. Read when used, so it follows the flag. */
export const smartSearchSourceName = (): string => (isPreviewEnabled("flightDeck") ? "Flight Deck" : "Pitstop");

/** What the search itself is called: AI Wingman inside Flight Deck, Ask Sales on its own. Read when used, so it follows the flag. */
export const smartSearchProductName = (): string => (isPreviewEnabled("flightDeck") ? "AI Wingman" : "Ask Sales");

/** The line under the title of the start page and of the not-connected page. */
export const smartSearchIntro = (): string =>
  `Ask a question in plain language. ${smartSearchProductName()} finds the exact page, slide, sheet or video moment in ${smartSearchSourceName()} content that answers it.`;

/** The query-string parameter that carries the question. */
export const LIBRARY_QUERY_PARAM = "q";

/** The longest question the search box accepts. */
export const LIBRARY_MAX_QUERY_LENGTH = 300;

/** The Library's address, with the question in it when there is one. */
export function libraryPath(query?: string, base: string = SMART_SEARCH_LIBRARY_PATH): string {
  const question = query?.trim();
  return question ? `${base}?${LIBRARY_QUERY_PARAM}=${encodeURIComponent(question)}` : base;
}
