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
import { answerPlainText } from "./answerText";
import { messageTime } from "./messageTime";

describe("answerPlainText", () => {
  it("removes Novera's Markdown, keeping the words, list markers and line breaks", () => {
    const md = ["### Steps", "1. **Submit** the form", "   - see the [NDA Generator](/legal/nda)", "```", "code", "```"].join("\n");
    expect(answerPlainText(md)).toBe(["Steps", "1. Submit the form", "   - see the NDA Generator", "code"].join("\n"));
  });
});

describe("messageTime", () => {
  const now = new Date(2026, 11, 4, 15, 0);

  it("shows only the time for a message from today", () => {
    expect(messageTime(new Date(2026, 11, 4, 9, 15).toISOString(), now)).not.toMatch(/Dec/);
  });

  it("adds the date for an older message, and the year when it isn't this year", () => {
    const older = messageTime(new Date(2026, 10, 20, 9, 15).toISOString(), now);
    expect(older).toMatch(/20/);
    expect(older).toMatch(/Nov/);
    expect(older).not.toMatch(/2026/);
    expect(messageTime(new Date(2025, 11, 30, 9, 15).toISOString(), now)).toMatch(/2025/);
  });
});
