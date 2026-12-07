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
import type { FormDefinition } from "../api/leadership360Types";
import { sanitizeParHtml } from "./parComment";
import { htmlToPdfText } from "./parPdf";
import {
  answerHtml,
  answerLength,
  answerLimitNotice,
  answersToSave,
  answerViewHtml,
  anyAnswerOverLimit,
  isSectionAnswered,
  shareBlockers,
} from "./selfReviewForm";

const definition: FormDefinition = {
  kind: "SELF_REVIEW",
  version: 1,
  title: "Self-review",
  scales: {},
  sections: [
    { id: "impact", title: "Impact this cycle", questions: [{ id: "impact", type: "TEXT", text: "Impact", required: true }] },
    {
      id: "growth",
      title: "Growth & learning",
      questions: [{ id: "growth", type: "TEXT", text: "Growth & learning", required: true }],
    },
  ],
};

describe("selfReviewForm", () => {
  it("names the required sections left empty, which stop sharing", () => {
    expect(shareBlockers(definition, {})).toEqual(["Impact this cycle is empty", "Growth & learning is empty"]);
    expect(shareBlockers(definition, { impact: "Did things", growth: "  " })).toEqual(["Growth & learning is empty"]);
    expect(shareBlockers(definition, { impact: "Did things", growth: "Learned things" })).toEqual([]);
  });

  it("leaves out blank answers when saving", () => {
    expect(answersToSave(definition, { impact: "Did things", growth: "   " })).toEqual({ impact: "Did things" });
  });

  it("counts a section as answered once it has any answer", () => {
    expect(isSectionAnswered(definition.sections[1], { growth: " " })).toBe(false);
    expect(isSectionAnswered(definition.sections[1], { growth: "Learned things" })).toBe(true);
  });

  it("takes an answer the editor emptied as no answer", () => {
    expect(isSectionAnswered(definition.sections[1], { growth: "<p><br></p>" })).toBe(false);
    expect(shareBlockers(definition, { impact: "<p><strong>Did</strong> things</p>", growth: "<p><br></p>" })).toEqual([
      "Growth & learning is empty",
    ]);
    expect(answersToSave(definition, { impact: "<p>Did things</p>", growth: "<p> </p>" })).toEqual({
      impact: "<p>Did things</p>",
    });
  });

  it("gives an answer from before the editor as one paragraph per line, and the editor's own as it is", () => {
    expect(answerHtml("Shipped the port\n\nLed <the> review & demo")).toBe(
      "<p>Shipped the port</p><p>Led &lt;the&gt; review &amp; demo</p>",
    );
    expect(answerHtml("<ul><li>Shipped</li></ul>")).toBe("<ul><li>Shipped</li></ul>");
    expect(answerHtml(undefined)).toBe("");
  });

  it("shows an answer from before the editor as it was written, angle brackets and all, on screen and in the PDF", () => {
    const written = "Explained <strong>bold</strong> & more";
    const shown = document.createElement("div");
    shown.innerHTML = sanitizeParHtml(answerViewHtml(written));
    expect(shown.textContent).toBe(written);
    expect(shown.querySelector("strong")).toBeNull();
    expect(htmlToPdfText(answerViewHtml(written)).trim()).toBe(written);
    expect(answerViewHtml("<p><strong>Shipped</strong></p>")).toBe("<p><strong>Shipped</strong></p>");
  });

  it("shows an editor answer's text that looks like markup as it was written, on screen and in the PDF", () => {
    // What the editor stores for "Fixed <Widget> & the queue", with "Fixed" in bold.
    const stored = "<p><strong>Fixed</strong> &lt;Widget&gt; &amp; the queue</p>";
    const shown = document.createElement("div");
    shown.innerHTML = sanitizeParHtml(answerViewHtml(stored));
    expect(shown.textContent).toBe("Fixed <Widget> & the queue");
    expect(shown.querySelector("strong")?.textContent).toBe("Fixed");
    expect(htmlToPdfText(answerViewHtml(stored))).toContain("<Widget> & the queue");
  });

  // The backend's own tests count the same answers, so both sides count alike.
  it("counts an answer's text, not its formatting", () => {
    expect(
      answerLength("<p><strong>Shipped</strong> the port &amp; the queue</p><ul><li>Two&nbsp;&nbsp;spaces</li></ul>"),
    ).toBe(39);
    expect(answerLength("Line one\nLine two")).toBe(16);
    expect(answerLength("<p>ශ්‍රී ලංකා</p>")).toBe(10);
    expect(answerLength("<p>\u{1F389} done</p>")).toBe(6);
    expect(answerLength("a <b> c")).toBe(7);
    // No real entity is longer than 32 characters between "&" and ";", so a longer one counts in full.
    expect(answerLength(`<p>&${"x".repeat(32)};</p>`)).toBe(1);
    expect(answerLength(`<p>&${"x".repeat(33)};</p>`)).toBe(35);
  });

  it("says nothing of an answer's length until it's near its limit, and stops sharing one the backend would refuse", () => {
    const limited: FormDefinition = {
      ...definition,
      sections: [
        { id: "impact", title: "Impact this cycle", questions: [{ id: "impact", type: "TEXT", text: "Impact", maxLength: 20 }] },
      ],
    };
    const question = limited.sections[0].questions[0];
    expect(answerLimitNotice(question, { impact: `<p>${"x".repeat(17)}</p>` })).toBeUndefined();
    expect(answerLimitNotice(question, { impact: `<p>${"x".repeat(18)}</p>` })).toEqual({ kind: "near", length: 18, limit: 20 });
    expect(answerLimitNotice(question, { impact: "<p><strong>Twenty chars</strong> exactly</p>" })).toEqual({
      kind: "near",
      length: 20,
      limit: 20,
    });
    // Ten "&amp;" and ten letters are 20 characters.
    expect(answerLimitNotice(question, { impact: `<p>${"&amp;".repeat(10)}${"x".repeat(10)}</p>` })?.kind).toBe("near");
    expect(answerLimitNotice(question, { impact: `<p>${"x".repeat(21)}</p>` })).toEqual({ kind: "tooLong", over: 1 });
    expect(shareBlockers(limited, { impact: `<p>${"x".repeat(21)}</p>` })).toEqual(["Impact this cycle is too long"]);
    // Stored HTML over five times the limit (100), however short its text.
    const heavy = `<p>${"<strong><em><u>x</u></em></strong>".repeat(3)}</p>`;
    expect(answerLimitNotice(question, { impact: heavy })).toEqual({ kind: "tooMuchFormatting" });
    expect(shareBlockers(limited, { impact: heavy })).toEqual(["Impact this cycle has too much formatting"]);
    expect(anyAnswerOverLimit(limited, { impact: heavy })).toBe(true);
    expect(anyAnswerOverLimit(limited, { impact: `<p>${"x".repeat(20)}</p>` })).toBe(false);
    // Without a limit of its own, the backend's default 10,000.
    const unlimited = definition.sections[0].questions[0];
    expect(answerLimitNotice(unlimited, { impact: "x".repeat(8999) })).toBeUndefined();
    expect(answerLimitNotice(unlimited, { impact: "x".repeat(9000) })?.kind).toBe("near");
    expect(answerLimitNotice(unlimited, { impact: "x".repeat(10001) })).toEqual({ kind: "tooLong", over: 1 });
  });
});
