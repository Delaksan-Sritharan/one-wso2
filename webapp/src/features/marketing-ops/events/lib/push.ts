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

// Wording for the push-to-Salesforce panel (PushPanel).

import type { PushResult } from "../eventsTypes";

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "12 new leads, 30 already in Salesforce (5 as contacts). 40 added to the campaign, 2
 *  already there updated." — plus a line for rows merged as the same person. Someone
 *  already in Salesforce, as a lead or a contact, is never changed: only their
 *  campaign membership is. */
export function pushSummary(s: PushResult["summary"]): string {
  const created = s.leads_created ?? 0;
  const contacts = s.contacts_found ?? 0;
  const found = (s.leads_found ?? 0) + contacts;
  const added = s.members_added ?? 0;
  const updated = s.members_updated ?? 0;
  const kept = s.status_kept ?? 0;
  const parts = [
    `${plural(created, "new lead")}, ${found} already in Salesforce` +
      `${contacts ? ` (${contacts} as ${contacts === 1 ? "a contact" : "contacts"})` : ""}.`,
    `${added} added to the campaign${updated ? `, ${updated} already there updated` : ""}.`,
  ];
  if (kept) {
    parts.push(
      `${plural(kept, "person", "people")} kept a higher status they already had in the campaign.`,
    );
  }
  if (s.merged) {
    parts.push(
      `${plural(s.merged, "row")} for someone listed under two lead types went in as the one higher ` +
        "in the lead-type order, with every list's notes and hot-lead flag.",
    );
  }
  return parts.join(" ");
}

/** Nothing reached Salesforce: every lead failed before a lead or membership was
 *  written, so the counts would only be zeros. */
export function nothingWentIn(s: PushResult["summary"]): boolean {
  return !(s.leads_created || s.leads_found || s.contacts_found || s.members_added || s.members_updated);
}

/** How many failed leads the panel lists before "Show all": a campaign missing a
 *  status fails every lead, and a 300-row list shouldn't bury the page. */
export const FAILED_SHOWN = 10;
