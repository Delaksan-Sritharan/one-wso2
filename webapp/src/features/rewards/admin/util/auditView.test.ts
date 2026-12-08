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
import { auditEntry } from "@features/rewards/testing/fixtures";
import { actionLabel, auditChanges, auditFilterCodec, auditItemName, fieldLabel, valueText } from "./auditView";

describe("auditFilterCodec", () => {
  it("keeps a kind and an id that are both valid", () => {
    expect(auditFilterCodec.parse("entityType=ACTIVITY&entityId=fire-marshal")).toEqual({
      entityType: "ACTIVITY",
      entityId: "fire-marshal",
    });
    expect(auditFilterCodec.parse("entityId=safety&entityType=CATEGORY")).toEqual({
      entityType: "CATEGORY",
      entityId: "safety",
    });
    expect(auditFilterCodec.parse("entityType=SUBCATEGORY&entityId=certifications")).toEqual({
      entityType: "SUBCATEGORY",
      entityId: "certifications",
    });
  });

  it("reads a kind outside the three as no filter", () => {
    expect(auditFilterCodec.parse("entityType=OTHER&entityId=x")).toEqual({});
    expect(auditFilterCodec.parse("entityType=activity&entityId=fire-marshal")).toEqual({});
    expect(auditFilterCodec.parse("entityType=&entityId=fire-marshal")).toEqual({});
  });

  it("reads a kind with no id, or an id with no kind, as no filter", () => {
    expect(auditFilterCodec.parse("entityType=ACTIVITY")).toEqual({});
    expect(auditFilterCodec.parse("entityId=fire-marshal")).toEqual({});
  });

  it("reads an id that is not a catalog slug as no filter", () => {
    expect(auditFilterCodec.parse("entityType=ACTIVITY&entityId=Bad_Slug")).toEqual({});
    expect(auditFilterCodec.parse("entityType=ACTIVITY&entityId=")).toEqual({});
    expect(auditFilterCodec.parse(`entityType=ACTIVITY&entityId=${"a".repeat(65)}`)).toEqual({});
  });

  it("reads an empty address as no filter, and ignores what else it carries", () => {
    expect(auditFilterCodec.parse("")).toEqual({});
    expect(auditFilterCodec.parse("retired=1&entityType=ACTIVITY&entityId=fire-marshal")).toEqual({
      entityType: "ACTIVITY",
      entityId: "fire-marshal",
    });
  });

  it("writes both parts, or nothing", () => {
    expect(auditFilterCodec.serialize({ entityType: "ACTIVITY", entityId: "fire-marshal" })).toBe(
      "entityType=ACTIVITY&entityId=fire-marshal",
    );
    expect(auditFilterCodec.serialize({})).toBe("");
    expect(auditFilterCodec.serialize({ entityType: "ACTIVITY" })).toBe("");
    expect(auditFilterCodec.serialize({ entityId: "fire-marshal" })).toBe("");
  });
});

describe("actionLabel", () => {
  it("words each action of the history", () => {
    expect(actionLabel("created")).toBe("Created");
    expect(actionLabel("updated")).toBe("Edited");
    expect(actionLabel("moved_up")).toBe("Moved up");
    expect(actionLabel("moved_down")).toBe("Moved down");
    expect(actionLabel("retired")).toBe("Retired");
    expect(actionLabel("restored")).toBe("Restored");
    expect(actionLabel("deleted")).toBe("Deleted");
  });
});

describe("auditItemName", () => {
  it("is the name after the change", () => {
    expect(auditItemName(auditEntry({ before: { name: "Marshal" }, after: { name: "Fire marshal" } }))).toBe(
      "Fire marshal",
    );
  });

  it("is the name before the change when nothing is left after it (a delete)", () => {
    expect(auditItemName(auditEntry({ action: "deleted", after: null, before: { name: "Fire marshal" } }))).toBe(
      "Fire marshal",
    );
  });

  it("is the id when neither side holds a name", () => {
    expect(auditItemName(auditEntry({ before: null, after: null }))).toBe("fire-marshal");
    expect(auditItemName(auditEntry({ before: { coins: 5 }, after: { coins: 7 } }))).toBe("fire-marshal");
    expect(auditItemName(auditEntry({ before: null, after: { name: "" } }))).toBe("fire-marshal");
    expect(auditItemName(auditEntry({ before: null, after: { name: 7 } }))).toBe("fire-marshal");
  });
});

describe("fieldLabel", () => {
  it("writes a snake_case or camelCase key as a short sentence", () => {
    expect(fieldLabel("max_per_year")).toBe("Max per year");
    expect(fieldLabel("maxPerYear")).toBe("Max per year");
    expect(fieldLabel("sortOrder")).toBe("Sort order");
    expect(fieldLabel("coins")).toBe("Coins");
    expect(fieldLabel("limitText")).toBe("Limit text");
  });

  it("copes with an empty key", () => {
    expect(fieldLabel("")).toBe("");
  });
});

describe("valueText", () => {
  it("reads null as none", () => {
    expect(valueText(null)).toBe("none");
  });

  it("reads a missing value as none too", () => {
    expect(valueText(undefined)).toBe("none");
  });

  it("reads a boolean as on or off", () => {
    expect(valueText(true)).toBe("on");
    expect(valueText(false)).toBe("off");
  });

  it("writes numbers and strings as text", () => {
    expect(valueText(7)).toBe("7");
    expect(valueText(0)).toBe("0");
    expect(valueText("People Operations")).toBe("People Operations");
    expect(valueText("")).toBe("");
  });

  it("writes anything else as JSON", () => {
    expect(valueText({ a: 1 })).toBe('{"a":1}');
    expect(valueText([1, 2])).toBe("[1,2]");
  });
});

describe("auditChanges", () => {
  it("lists the keys whose values differ, as the field's label and both values as text", () => {
    expect(auditChanges(auditEntry())).toEqual([{ field: "Coins", before: "5", after: "7" }]);
  });

  it("leaves the keys that did not change out", () => {
    const changes = auditChanges(auditEntry());
    expect(changes.map((c) => c.field)).not.toContain("Name");
    expect(changes.map((c) => c.field)).not.toContain("Approver");
  });

  it("lists every key that differs, in the order the entry holds them", () => {
    const entry = auditEntry({
      before: { name: "Marshal", coins: 5, maxPerYear: null, hackathon: false },
      after: { name: "Fire marshal", coins: 7, maxPerYear: 2, hackathon: false },
    });
    expect(auditChanges(entry)).toEqual([
      { field: "Name", before: "Marshal", after: "Fire marshal" },
      { field: "Coins", before: "5", after: "7" },
      { field: "Max per year", before: "none", after: "2" },
    ]);
  });

  it("shows the state of the item itself, as the backend stores it", () => {
    const retired = auditEntry({
      action: "retired",
      before: { name: "Fire marshal", active: true, sortOrder: 1 },
      after: { name: "Fire marshal", active: false, sortOrder: 1 },
    });
    expect(auditChanges(retired)).toEqual([{ field: "Active", before: "on", after: "off" }]);
    const moved = auditEntry({
      action: "moved_up",
      before: { name: "Fire marshal", active: true, sortOrder: 2 },
      after: { name: "Fire marshal", active: true, sortOrder: 1 },
    });
    expect(auditChanges(moved)).toEqual([{ field: "Sort order", before: "2", after: "1" }]);
  });

  it("lists a key that only one side holds", () => {
    const entry = auditEntry({ before: { name: "Fire marshal" }, after: { name: "Fire marshal", caption: "Safety" } });
    expect(auditChanges(entry)).toEqual([{ field: "Caption", before: "none", after: "Safety" }]);
  });

  it("is empty for a create, which has no earlier state", () => {
    expect(auditChanges(auditEntry({ action: "created", before: null }))).toEqual([]);
  });

  it("is empty for a delete, which has no later state", () => {
    expect(auditChanges(auditEntry({ action: "deleted", after: null }))).toEqual([]);
  });

  it("is empty for an edit that changed nothing", () => {
    expect(auditChanges(auditEntry({ before: { coins: 5 }, after: { coins: 5 } }))).toEqual([]);
  });
});
