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

import { describe, expect, it } from "vitest";
import { pushSummary } from "./push";

describe("pushSummary", () => {
  it("says what was created, found, added and updated", () => {
    expect(
      pushSummary({ leads_created: 1, leads_found: 30, members_added: 29, members_updated: 2 }),
    ).toBe("1 new lead, 30 already in Salesforce. 29 added to the campaign, 2 already there updated.");
  });

  it("counts contacts as already in Salesforce, and says when a higher status was kept", () => {
    expect(
      pushSummary({ leads_created: 2, leads_found: 3, contacts_found: 1, members_added: 5, members_updated: 1, status_kept: 1 }),
    ).toBe(
      "2 new leads, 4 already in Salesforce (1 as a contact). 5 added to the campaign, 1 already there " +
        "updated. 1 person kept a higher status they already had in the campaign.",
    );
  });

  it("says when rows were merged as the same person", () => {
    expect(pushSummary({ leads_created: 2, merged: 1, members_added: 2 })).toBe(
      "2 new leads, 0 already in Salesforce. 2 added to the campaign. 1 row for someone listed " +
        "under two lead types went in as the one higher in the lead-type order, with every list's " +
        "notes and hot-lead flag.",
    );
  });
});
