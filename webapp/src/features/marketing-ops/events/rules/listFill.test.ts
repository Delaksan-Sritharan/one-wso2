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

// What a list gives its rows: the opt-in status and the areas of interest chosen in setup.
// They fill the rows the file left without one, follow the list's choice in those rows
// only, and never touch a value from the file or a person.

import { describe, expect, it } from "vitest";
import type { FieldDef } from "../eventsTypes";
import { attentionOf, buildPayload } from "../lib/leadMapping";
import type { Reference } from "./reference";
import { columnsFor } from "./columns";
import { OPT_IN_FROM_LIST, fromListKey, listAreaOptions, type EventsConfig } from "./schema";
import { changesOf, edit, fromPayload, rederive, toPayload, type Model } from "./model";

function def(field_name: string, extra: Partial<FieldDef> = {}): FieldDef {
  return { field_name, header_label: field_name, data_type: "text", picklist: [], mandatory: false, ...extra };
}
const OPT_IN = def("Opt-in status", { data_type: "picklist", picklist: ["Confirmed", "Pending"], mandatory: true });
const AREA = def("Lead Area of Interest", {
  data_type: "multipicklist",
  picklist: ["APIM", "Integration", "IAM", "Healthcare", "Cloud", "Choreo", "Asgardeo", "OB", "BFSI", "AI"],
});
const config: EventsConfig = {
  statuses: [{ name: "Booth", score: 5, enabled: true }],
  fields: { Booth: [def("Email", { mandatory: true }), OPT_IN, AREA] },
};
const ref: Reference = { countries: [], states: {}, stateRequired: [], assisted: false };
const event = { name: "Example Summit", date: "2026-10-22" };

const rows = [
  { email: "a@x.io", opt_in_status: "" },
  { email: "b@x.io", opt_in_status: "Pending" },
  { email: "c@x.io", opt_in_status: "Confirmed" },
];
const optIns = (m: Model) => m.tabs.Booth.map((r) => r.data.opt_in_status);
const optInIssues = (m: Model) =>
  m.tabs.Booth.map((r) => r.issues.filter((i) => i.field === "opt_in_status").length);

describe("the list's opt-in status", () => {
  it("fills only the rows the file left empty", () => {
    const m = fromPayload({ tabs: { Booth: rows }, list_fill: { opt_in_status: "Confirmed" } }, event, ref, config);
    expect(optIns(m)).toEqual(["Confirmed", "Pending", "Confirmed"]);
    expect(m.tabs.Booth.map((r) => Boolean(r.data[OPT_IN_FROM_LIST]))).toEqual([true, false, false]);
    // The Pending row the file gave is still the uploader's to settle.
    expect(optInIssues(m)).toEqual([0, 1, 0]);
    expect(changesOf(m)).toEqual([]);
  });

  it("a sheet with no opt-in column, set to Confirmed, has nothing to fix", () => {
    const m = fromPayload(
      { tabs: { Booth: [{ email: "a@x.io" }, { email: "b@x.io" }] }, list_fill: { opt_in_status: "Confirmed" } },
      event, ref, config,
    );
    expect(optIns(m)).toEqual(["Confirmed", "Confirmed"]);
    expect(m.tabs.Booth.every((r) => r.issues.length === 0)).toBe(true);
  });

  it("set to Pending, every row is the uploader's to settle and blocks the list", () => {
    const m = fromPayload(
      { tabs: { Booth: [{ email: "a@x.io" }, { email: "b@x.io" }] }, list_fill: { opt_in_status: "Pending" } },
      event, ref, config,
    );
    const issues = m.tabs.Booth.map((r) => r.issues.find((i) => i.field === "opt_in_status"));
    expect(issues.map((i) => i?.bucket)).toEqual(["needs_you", "needs_you"]);
    // No suggestion: asserting someone consented is a person's act.
    expect(issues.map((i) => i?.suggestion)).toEqual([undefined, undefined]);
  });

  it("without a choice, rows keep only what they have, as before", () => {
    const m = fromPayload({ tabs: { Booth: rows } }, event, ref, config);
    expect(optIns(m)).toEqual(["", "Pending", "Confirmed"]);
    expect(optInIssues(m)).toEqual([1, 1, 0]);
  });

  it("a changed choice reaches the rows it filled, and no others", () => {
    const m = fromPayload({ tabs: { Booth: rows }, list_fill: { opt_in_status: "Confirmed" } }, event, ref, config);
    const pending = rederive(m, { ...event, fill: { opt_in_status: "Pending" } }, ref, config);
    expect(optIns(pending)).toEqual(["Pending", "Pending", "Confirmed"]);
    expect(pending.listFill).toEqual({ opt_in_status: "Pending" });
    const none = rederive(pending, { ...event, fill: { opt_in_status: null } }, ref, config);
    expect(optIns(none)).toEqual(["", "Pending", "Confirmed"]);
    expect(none.listFill).toBeUndefined();
  });

  it("keeps its choice when the event details are re-derived", () => {
    const m = fromPayload({ tabs: { Booth: rows }, list_fill: { opt_in_status: "Confirmed" } }, event, ref, config);
    const renamed = rederive(m, { ...event, name: "Example Summit Lisbon" }, ref, config);
    expect(renamed.listFill).toEqual({ opt_in_status: "Confirmed" });
    expect(optIns(renamed)).toEqual(["Confirmed", "Pending", "Confirmed"]);
  });

  it("a row edited by hand stops following it, and counts as a change", () => {
    const m = fromPayload({ tabs: { Booth: rows }, list_fill: { opt_in_status: "Confirmed" } }, event, ref, config);
    const edited = edit(m, "Booth", [{ rowId: m.tabs.Booth[0].id, field: "opt_in_status", value: "Pending" }], ref, config);
    expect(edited.tabs.Booth[0].data[OPT_IN_FROM_LIST]).toBeUndefined();
    const confirmed = rederive(edited, { ...event, fill: { opt_in_status: "Confirmed" } }, ref, config);
    expect(optIns(confirmed)).toEqual(["Pending", "Pending", "Confirmed"]);
    expect(changesOf(confirmed).map((c) => [c.field, c.from, c.to])).toEqual([["opt_in_status", "", "Pending"]]);
  });

  it("is stored with the list and read back", () => {
    const m = fromPayload({ tabs: { Booth: rows }, list_fill: { opt_in_status: "Confirmed" } }, event, ref, config);
    const saved = toPayload(m);
    expect(saved.list_fill).toEqual({ opt_in_status: "Confirmed" });
    const again = fromPayload(saved, event, ref, config);
    expect(again.listFill).toEqual({ opt_in_status: "Confirmed" });
    expect(optIns(again)).toEqual(["Confirmed", "Pending", "Confirmed"]);
  });
});

describe("the list's areas of interest", () => {
  const leads = [
    { email: "a@x.io", opt_in_status: "Confirmed", lead_area_of_interest: "" },
    { email: "b@x.io", opt_in_status: "Confirmed", lead_area_of_interest: "Cloud" },
  ];
  const areas = (m: Model) => m.tabs.Booth.map((r) => r.data.lead_area_of_interest);

  it("fill the leads the file left without any, as Salesforce joins them", () => {
    const m = fromPayload({ tabs: { Booth: leads }, list_fill: { lead_area_of_interest: "APIM;IAM" } }, event, ref, config);
    expect(areas(m)).toEqual(["APIM;IAM", "Cloud"]);
    expect(m.tabs.Booth.map((r) => Boolean(r.data[fromListKey("lead_area_of_interest")]))).toEqual([true, false]);
    expect(m.tabs.Booth.every((r) => r.issues.length === 0)).toBe(true);
    expect(changesOf(m)).toEqual([]);
  });

  it("a changed choice reaches only the leads it filled, and leaves the opt-in status alone", () => {
    const m = fromPayload(
      { tabs: { Booth: leads }, list_fill: { opt_in_status: "Confirmed", lead_area_of_interest: "APIM" } },
      event, ref, config,
    );
    const changed = rederive(m, { ...event, fill: { lead_area_of_interest: "AI;Choreo" } }, ref, config);
    expect(areas(changed)).toEqual(["AI;Choreo", "Cloud"]);
    expect(changed.listFill).toEqual({ opt_in_status: "Confirmed", lead_area_of_interest: "AI;Choreo" });
    const cleared = rederive(changed, { ...event, fill: { lead_area_of_interest: null } }, ref, config);
    expect(areas(cleared)).toEqual(["", "Cloud"]);
    expect(cleared.listFill).toEqual({ opt_in_status: "Confirmed" });
  });

  it("a lead edited by hand keeps its own", () => {
    const m = fromPayload({ tabs: { Booth: leads }, list_fill: { lead_area_of_interest: "APIM" } }, event, ref, config);
    const edited = edit(m, "Booth", [{ rowId: m.tabs.Booth[0].id, field: "lead_area_of_interest", value: "OB" }], ref, config);
    const changed = rederive(edited, { ...event, fill: { lead_area_of_interest: "BFSI" } }, ref, config);
    expect(areas(changed)).toEqual(["OB", "Cloud"]);
  });
});

describe("the list's marks", () => {
  const leads = [
    { email: "a@x.io", opt_in_status: "", lead_area_of_interest: "" },
    { email: "b@x.io", opt_in_status: "Confirmed", lead_area_of_interest: "Cloud" },
  ];
  const areas = (m: Model) => m.tabs.Booth.map((r) => r.data.lead_area_of_interest);
  const fill = { opt_in_status: "Confirmed", lead_area_of_interest: "APIM" };

  it("are never a column", () => {
    const m = fromPayload({ tabs: { Booth: leads }, list_fill: fill }, event, ref, config);
    const columns = columnsFor(m.tabs.Booth, "Booth", config);
    expect(columns.some((c) => c.endsWith("_from_list"))).toBe(false);
  });

  it("keep a cell a person emptied empty after a save and reopen", () => {
    const m = fromPayload({ tabs: { Booth: leads }, list_fill: fill }, event, ref, config);
    const cleared = edit(m, "Booth", [{ rowId: m.tabs.Booth[0].id, field: "lead_area_of_interest", value: "" }], ref, config);
    const reopened = fromPayload(toPayload(cleared), event, ref, config);
    expect(areas(reopened)).toEqual(["", "Cloud"]);
    // Still the person's after a later change of the list's areas.
    const changed = rederive(reopened, { ...event, fill: { lead_area_of_interest: "IAM" } }, ref, config);
    expect(areas(changed)).toEqual(["", "Cloud"]);
  });

  it("don't count a value the list cleared after a reopen as anyone's edit", () => {
    const saved = toPayload(fromPayload({ tabs: { Booth: leads }, list_fill: fill }, event, ref, config));
    const reopened = fromPayload(saved, event, ref, config);
    const cleared = rederive(reopened, { ...event, fill: { opt_in_status: null } }, ref, config);
    expect(optIns(cleared)).toEqual(["", "Confirmed"]);
    expect(changesOf(cleared)).toEqual([]);
    // Set again, the cleared cell is filled again.
    const again = rederive(cleared, { ...event, fill: { opt_in_status: "Confirmed" } }, ref, config);
    expect(optIns(again)).toEqual(["Confirmed", "Confirmed"]);
  });
});

describe("which areas a list can give", () => {
  const two: EventsConfig = {
    statuses: [{ name: "Booth", score: 5, enabled: true }, { name: "Session", score: 10, enabled: true },
               { name: "Webinar", score: 2, enabled: true }],
    fields: {
      Booth: [def("Email"), OPT_IN, AREA],
      Session: [def("Email"), OPT_IN, def("Lead Area of Interest", { data_type: "multipicklist", picklist: ["IAM", "AI", "APIM"] })],
      Webinar: [def("Email"), OPT_IN],
    },
  };

  it("are the values every lead type in the list allows", () => {
    expect(listAreaOptions(["Booth", "Session"], two)).toEqual(["APIM", "IAM", "AI"]);
    expect(listAreaOptions(["Booth", "Webinar"], two)).toEqual(AREA.picklist);
    expect(listAreaOptions(["Webinar"], two)).toEqual([]);
    expect(listAreaOptions([], two)).toEqual(AREA.picklist);
  });

  it("aren't given to a lead type without the column", () => {
    const m = fromPayload(
      { tabs: { Webinar: [{ email: "a@x.io" }] }, list_fill: { opt_in_status: "Confirmed", lead_area_of_interest: "IAM" } },
      event, ref, two,
    );
    expect(m.tabs.Webinar[0].data).not.toHaveProperty("lead_area_of_interest");
    expect(m.tabs.Webinar[0].data.opt_in_status).toBe("Confirmed");
  });
});

describe("column mapping", () => {
  it("doesn't ask for an opt-in or area column: the list's choice fills them", () => {
    expect(attentionOf(OPT_IN, undefined)).toBeNull();
    expect(attentionOf(AREA, undefined)).toBeNull();
    expect(attentionOf(def("Email", { mandatory: true }), undefined)).toBe("required_unmapped");
  });

  it("carries the setup's choice into the saved list", () => {
    const output = { rows: [["a@x.io", ""]] } as unknown as Parameters<typeof buildPayload>[1];
    const fill = { opt_in_status: "Confirmed", lead_area_of_interest: "APIM;IAM" };
    expect(buildPayload([def("Email"), OPT_IN], output, "Booth", fill).list_fill).toEqual(fill);
    expect(buildPayload([def("Email"), OPT_IN], output, "Booth")).not.toHaveProperty("list_fill");
    expect(buildPayload([def("Email"), OPT_IN], output, "Booth", {})).not.toHaveProperty("list_fill");
  });
});
