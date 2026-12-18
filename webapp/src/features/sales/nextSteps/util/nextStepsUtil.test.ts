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
import { task } from "../testing/fixtures";
import { formatDueDate, needsUpdate, personName, todayUtc, verdictLook } from "./nextStepsFormat";
import {
  MAX_ACTION,
  changeOf,
  draftOf,
  draftProblem,
  emptyDraft,
  newTaskOf,
  parseAskPoints,
  parseStakeholders,
} from "./taskDraft";

describe("nextStepsFormat", () => {
  it("reads a due date as a civil date", () => {
    expect(formatDueDate("2026-12-18")).toBe("18 Dec 2026");
    expect(formatDueDate("2027-01-05")).toBe("5 Jan 2027");
    expect(formatDueDate(null)).toBe("No due date");
    expect(formatDueDate("next week")).toBe("next week");
  });

  it("names a verdict, and an unknown one as itself", () => {
    expect(verdictLook("STALE")).toEqual({ label: "Stale", color: "warning" });
    expect(verdictLook("SOMETHING_NEW")).toEqual({ label: "SOMETHING_NEW", color: "default" });
    expect(needsUpdate("EMPTY")).toBe(true);
    expect(needsUpdate("OK")).toBe(false);
    expect(needsUpdate("NOT_APPLICABLE")).toBe(false);
  });

  it("names a person by name, else by their email", () => {
    expect(personName({ name: "Amal", email: "amal@wso2.com", source: "SALESFORCE" })).toBe("Amal");
    expect(personName({ email: "sena@wso2.com", source: "SALESFORCE" })).toBe("sena");
    expect(personName(null)).toBe("Unassigned");
  });

  it("gives today in UTC", () => {
    expect(todayUtc(new Date("2026-12-17T23:30:00-05:00"))).toBe("2026-12-18");
  });
});

describe("taskDraft", () => {
  it("reads stakeholders one per line, the title after the first comma", () => {
    expect(parseStakeholders("Priya, Head of Platform, EMEA\n\n  Marco  \n")).toEqual([
      { name: "Priya", title: "Head of Platform, EMEA" },
      { name: "Marco" },
    ]);
  });

  it("keeps a known stakeholder's Contact and email when the text is edited", () => {
    const existing = [{ contactId: "003E200000AAAAAIAA", name: "Priya", title: "Old title", email: "priya@acme.com" }];
    expect(parseStakeholders("Priya, Head of Platform", existing)).toEqual([
      { contactId: "003E200000AAAAAIAA", name: "Priya", title: "Head of Platform", email: "priya@acme.com" },
    ]);
  });

  it("keeps the MEDDPICC field an unchanged ask point was for", () => {
    expect(parseAskPoints("Who signs off?\nBudget?", [{ text: "Who signs off?", fieldKey: "decisionProcess" }])).toEqual([
      { text: "Who signs off?", fieldKey: "decisionProcess" },
      { text: "Budget?" },
    ]);
  });

  it("leaves the responsible person to the lane's owner unless an email is given", () => {
    const draft = { ...emptyDraft("SE"), action: "  Architecture review ", dueDate: "2026-12-20" };
    expect(newTaskOf(draft)).toEqual({
      lane: "SE",
      action: "Architecture review",
      stakeholders: [],
      dueDate: "2026-12-20",
      askPoints: [],
    });
    expect(newTaskOf({ ...draft, responsibleEmail: "kasun@wso2.com", responsibleName: "Kasun" })).toMatchObject({
      responsibleEmail: "kasun@wso2.com",
      responsibleName: "Kasun",
    });
  });

  it("turns an edited task into a change that clears what was emptied", () => {
    const original = task();
    const draft = { ...draftOf(original), dueDate: "", responsibleEmail: "", stakeholders: "" };
    expect(changeOf(original, draft)).toEqual({
      action: "Deep-dive with the platform team",
      responsibleEmail: "",
      responsibleName: "",
      stakeholders: [],
      dueDate: "",
      askPoints: [{ text: "Who signs off?" }],
    });
  });

  it("refuses a draft with no action or too much", () => {
    expect(draftProblem(emptyDraft("AM"))).toMatch(/what the next step is/);
    expect(draftProblem({ ...emptyDraft("AM"), action: "x".repeat(MAX_ACTION + 1) })).toMatch(/at most/);
    expect(draftProblem({ ...emptyDraft("AM"), action: "Call", askPoints: "q\n".repeat(21) })).toMatch(/At most 20/);
    expect(draftProblem({ ...emptyDraft("AM"), action: "Call" })).toBeNull();
  });
});
