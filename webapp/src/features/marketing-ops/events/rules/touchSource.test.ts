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

// Lead Sub Channel Source and Most Recent Source, the lead's first and last touch, are
// filled from the lead type's Salesforce source in Settings rather than read from the
// file. The push sends Salesforce the same setting, so the grid and Salesforce agree.

import { describe, expect, it } from "vitest";
import { derive } from "./validate";
import { MAPPABLE_COMPUTED, labelOf, touchSource, type EventsConfig } from "./schema";

const config: EventsConfig = {
  statuses: [
    { name: "Booth", score: 5, enabled: true, touch_source: "Events" },
    { name: "Content Syndication", score: 3, enabled: true, touch_source: "Lists" },
    { name: "Partners", score: 3, enabled: true, touch_source: "Partner Portal" },
    { name: "Workshop", score: 3, enabled: true },
  ],
  fields: { Booth: [], "Content Syndication": [], Partners: [], Workshop: [] },
};

describe("touchSource", () => {
  it.each([
    ["Booth", "Events"],
    ["Content Syndication", "Lists"],
    ["Partners", "Partner Portal"],
    ["Workshop", "Events"],
    ["Not a lead type", "Events"],
  ])("gives %s the source %s", (tab, touch) => {
    expect(touchSource(config, tab)).toBe(touch);
  });
});

describe("derive", () => {
  it("fills both touches from the lead type's source, whatever the file said", () => {
    const row = derive(
      { email: "a@b.co", lead_sub_channel_source: "Direct", most_recent_source: "" },
      "Booth", { name: "Summit", date: "2026-08-13" }, config,
    );
    expect([row.lead_sub_channel_source, row.most_recent_source]).toEqual(["Events", "Events"]);
  });

  it("follows the setting of each lead type", () => {
    const event = { name: "Summit", date: "2026-08-13" };
    const cs = derive({ email: "a@b.co" }, "Content Syndication", event, config);
    expect([cs.lead_sub_channel_source, cs.most_recent_source]).toEqual(["Lists", "Lists"]);
    const partners = derive({ email: "a@b.co" }, "Partners", event, config);
    expect(partners.most_recent_source).toBe("Partner Portal");
  });
});

describe("the columns", () => {
  it("can be mapped from a template heading and are labelled as the template names them", () => {
    expect(MAPPABLE_COMPUTED).toEqual(expect.arrayContaining(["lead_sub_channel_source", "most_recent_source"]));
    expect(labelOf(config, "Booth", "lead_sub_channel_source")).toBe("Lead Sub Channel Source");
    expect(labelOf(config, "Booth", "most_recent_source")).toBe("Most Recent Source");
  });
});
