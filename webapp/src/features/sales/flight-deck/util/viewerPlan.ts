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

import type { FlightDeckContent } from "../api/flightDeckTypes";
import { openTargetOf } from "./contentLook";
import { embedUrlOf } from "./contentPicture";

export type ViewerPlan =
  | { kind: "frame"; src: string }
  | { kind: "check"; link: string }
  /** Can't be framed: it opens in a new tab. `link` is that address, null when there is no safe one. */
  | { kind: "tab"; link: string | null; why: "unsafe" | "course" | "folder" | "blocked" };

const isDriveFolder = (link: string): boolean => {
  try {
    const url = new URL(link);
    return url.hostname === "drive.google.com" && /\/folders\//.test(url.pathname);
  } catch {
    return false;
  }
};

/** Whether an address is on the list of those that can't be framed: the same address, or a page of the same site. */
export function isBlockedLink(link: string, blocked: readonly string[]): boolean {
  let host = "";
  try {
    host = new URL(link).hostname.toLowerCase();
  } catch {
    return false;
  }
  return blocked.some((entry) => {
    const e = entry.trim().toLowerCase();
    if (e === "") return false;
    if (link.toLowerCase().startsWith(e)) return true;
    const entryHost = e.replace(/^https?:\/\//, "").split("/")[0];
    return entryHost !== "" && (host === entryHost || host.endsWith(`.${entryHost}`));
  });
}

/**
 * How a content opens: only https addresses are used; Google files and YouTube are framed at once; courses, Salesforce,
 * Drive folders and blocked addresses open in a new tab; others are framed if the backend allows it.
 */
export function viewerPlanOf(item: Pick<FlightDeckContent, "contentType" | "contentSubtype" | "contentLink">, blocked: readonly string[]): ViewerPlan {
  const link = openTargetOf(item);
  if (!link) return { kind: "tab", link: null, why: "unsafe" };
  const embed = embedUrlOf(item);
  if (embed) return { kind: "frame", src: embed };
  if (item.contentType === "lms" || item.contentType === "salesforce") return { kind: "tab", link, why: "course" };
  if (isDriveFolder(link)) return { kind: "tab", link, why: "folder" };
  if (isBlockedLink(link, blocked)) return { kind: "tab", link, why: "blocked" };
  return { kind: "check", link };
}
