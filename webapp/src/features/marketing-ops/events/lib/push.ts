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

/** "12 new leads, 30 already in Salesforce. 40 added to the campaign, 2 already there
 *  updated." — plus a line for rows merged as the same person. */
export function pushSummary(s: PushResult["summary"]): string {
  const created = s.leads_created ?? 0;
  const found = s.leads_found ?? 0;
  const added = s.members_added ?? 0;
  const updated = s.members_updated ?? 0;
  const parts = [
    `${plural(created, "new lead")}, ${found} already in Salesforce.`,
    `${added} added to the campaign${updated ? `, ${updated} already there updated` : ""}.`,
  ];
  if (s.merged) {
    parts.push(
      `${plural(s.merged, "row")} for someone listed under two lead types went in as the higher-scoring one.`,
    );
  }
  return parts.join(" ");
}
