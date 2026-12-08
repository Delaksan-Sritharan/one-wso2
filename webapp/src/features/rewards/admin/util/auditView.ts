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

import type { UrlViewCodec } from "@hooks/useUrlViewState";
import type { RewardsAuditAction, RewardsAuditEntry, RewardsCatalogKind } from "@features/rewards/api/rewardsTypes";
import { isCatalogSlug } from "@features/rewards/util/catalogView";
import type { AuditFilter } from "../rewardsAdminItems";

const KINDS: readonly RewardsCatalogKind[] = ["CATEGORY", "SUBCATEGORY", "ACTIVITY"];

/**
 * The History's filter, as its address holds it: `?entityType=ACTIVITY&entityId=fire-marshal`. The two go together:
 * a kind outside the three, an id that is not a catalog slug, or either one alone reads as no filter, so the
 * screen never asks the backend for something it would refuse, and never names an item it is not showing.
 */
export const auditFilterCodec: UrlViewCodec<AuditFilter> = {
  parse(search) {
    const params = new URLSearchParams(search);
    const entityType = KINDS.find((kind) => kind === params.get("entityType"));
    const entityId = params.get("entityId");
    return entityType && isCatalogSlug(entityId) ? { entityType, entityId } : {};
  },
  serialize({ entityType, entityId }) {
    if (!entityType || !entityId) return "";
    return new URLSearchParams({ entityType, entityId }).toString();
  },
};

const ACTIONS: Readonly<Record<RewardsAuditAction, string>> = {
  created: "Created",
  updated: "Edited",
  moved_up: "Moved up",
  moved_down: "Moved down",
  retired: "Retired",
  restored: "Restored",
  deleted: "Deleted",
};

/** What a change did, in the History's words: an update reads "Edited". */
export function actionLabel(action: RewardsAuditAction): string {
  return ACTIONS[action];
}

/** The name on a side of a change, or undefined when the side is absent or holds no name. */
function nameIn(side: RewardsAuditEntry["before"]): string | undefined {
  const name = side?.name;
  return typeof name === "string" && name !== "" ? name : undefined;
}

/** What the item was called: its name after the change, else before it (a delete), else its id. */
export function auditItemName(entry: RewardsAuditEntry): string {
  return nameIn(entry.after) ?? nameIn(entry.before) ?? entry.entityId;
}

/**
 * A field's key as a label: "maxPerYear" and "max_per_year" both read "Max per year". Lower-case words with the
 * first capital.
 */
export function fieldLabel(key: string): string {
  const words = key
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * A field's value as text: "none" for null (a field the item does not have), "on" and "off" for a flag, a number
 * or a string as it is, and anything else as JSON.
 */
export function valueText(value: unknown): string {
  if (value === null || value === undefined) return "none";
  if (typeof value === "boolean") return value ? "on" : "off";
  if (typeof value === "number" || typeof value === "string") return String(value);
  return JSON.stringify(value);
}

/** One field of an item that a change altered, as text. */
export interface AuditChange {
  readonly field: string;
  readonly before: string;
  readonly after: string;
}

/**
 * The fields a change altered. A create has no earlier state and a delete no later one, so they list none. The
 * item's own `active` and `sortOrder` are fields too, as the backend stores them: a retire shows "Active: on → off"
 * and a move shows the places. Fields come in the order the entry holds them, those of the later state first.
 */
export function auditChanges(entry: RewardsAuditEntry): AuditChange[] {
  const { before, after } = entry;
  if (!before || !after) return [];
  const keys = [...new Set([...Object.keys(after), ...Object.keys(before)])];
  return keys.flatMap((key) => {
    const [was, now] = [valueText(before[key]), valueText(after[key])];
    return was === now ? [] : [{ field: fieldLabel(key), before: was, after: now }];
  });
}
