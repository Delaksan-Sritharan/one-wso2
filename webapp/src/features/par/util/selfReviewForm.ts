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

import type { FormDefinition, FormQuestion, FormSection } from "../api/leadership360Types";
import type { SelfReviewAnswers } from "../api/selfReviewTypes";
import { isEmptyHtml, paragraphsToHtml } from "./parComment";

/** The backend's limit on a self-review answer (selfReviewAnswerMaxLength), for a question that doesn't send one. */
const DEFAULT_ANSWER_MAX_LENGTH = 10000;
/** The share of its limit from which an answer shows how long it is. */
const NEAR_LIMIT_SHARE = 0.9;
/** How many times its limit an answer's stored HTML may be, as the backend allows: room for any real formatting (an
 * answer that's a list of links is about 2.5 times its text). */
const STORED_LENGTH_FACTOR = 5;

// Answers are written in the rich-text editor, so they're HTML, which starts with one of the editor's blocks. An
// answer saved before then is plain text: it's shown, and edited, as one paragraph per line.
const HTML_ANSWER = /^\s*<(p|ol|ul|h[1-6]|blockquote|pre)[\s>]/i;

/** An answer as rich-text HTML (not yet sanitized). HTML is passed through as it is, so the editor gets back
 * exactly what it sent out. */
export function answerHtml(value: string | null | undefined): string {
  const answer = value ?? "";
  return HTML_ANSWER.test(answer) ? answer : paragraphsToHtml(answer);
}

/** An answer for a read-only view or the PDF, which decode entities before sanitizing (sanitizeParHtml): it is
 * escaped once more, so that decoding gives back what was stored, and text such as "<b>" shows as it was written,
 * whether it was typed in the editor or before it. */
export function answerViewHtml(value: string | null | undefined): string {
  return answerHtml(value).replace(/&/g, "&amp;");
}

export function isQuestionAnswered(question: FormQuestion, answers: SelfReviewAnswers): boolean {
  const value = answers[question.id];
  return typeof value === "string" && !isEmptyHtml(answerHtml(value));
}

/** How many characters an answer counts against its limit: its text, as the backend counts it. Tags and line breaks
 * don't count, and an entity such as "&amp;" counts as the one character it shows, up to 32 characters between "&"
 * and ";" as no real entity is longer (a tag is taken not to hold "<", as the backend takes it). An answer saved
 * before the editor is plain text, counted as it is but for its line breaks. Characters are code points, so an emoji
 * is one. */
export function answerLength(value: string): number {
  const text = HTML_ANSWER.test(value) ? value.replace(/<[^<>]*>/g, "").replace(/&#?[a-z0-9]{1,32};/gi, "x") : value;
  return Array.from(text.replace(/[\r\n]/g, "")).length;
}

/** What to say under an answer about its length: nothing until it's near its limit, then how long it is; over the
 * limit, or with more formatting than the backend stores, what stops it saving. */
export type AnswerLimitNotice =
  | { kind: "near"; length: number; limit: number }
  | { kind: "tooLong"; over: number }
  | { kind: "tooMuchFormatting" };

export function answerLimitNotice(question: FormQuestion, answers: SelfReviewAnswers): AnswerLimitNotice | undefined {
  const value = answers[question.id];
  if (typeof value !== "string" || !isQuestionAnswered(question, answers)) return undefined;
  const limit = question.maxLength ?? DEFAULT_ANSWER_MAX_LENGTH;
  const length = answerLength(value);
  if (length > limit) return { kind: "tooLong", over: length - limit };
  const storedLimit = limit * STORED_LENGTH_FACTOR;
  if (value.length > storedLimit && Array.from(value).length > storedLimit) return { kind: "tooMuchFormatting" };
  return length >= limit * NEAR_LIMIT_SHARE ? { kind: "near", length, limit } : undefined;
}

/** Whether the backend would refuse an answer as it is: over its limit, or with too much formatting. */
function isAnswerRefused(question: FormQuestion, answers: SelfReviewAnswers): boolean {
  const kind = answerLimitNotice(question, answers)?.kind;
  return kind === "tooLong" || kind === "tooMuchFormatting";
}

/** Whether any answer would be refused, so nothing saves until it's fixed. */
export function anyAnswerOverLimit(definition: FormDefinition, answers: SelfReviewAnswers): boolean {
  return definition.sections.some((s) => s.questions.some((q) => isAnswerRefused(q, answers)));
}

export function isSectionAnswered(section: FormSection, answers: SelfReviewAnswers): boolean {
  return section.questions.some((q) => isQuestionAnswered(q, answers));
}

// What still stops the employee sharing: required sections left empty, and answers the backend would refuse. Each
// entry names the section, for the message.
export function shareBlockers(definition: FormDefinition, answers: SelfReviewAnswers): string[] {
  const blockers: string[] = [];
  for (const section of definition.sections) {
    for (const q of section.questions) {
      const limit = answerLimitNotice(q, answers)?.kind;
      if (q.required && !isQuestionAnswered(q, answers)) blockers.push(`${section.title} is empty`);
      else if (limit === "tooLong") blockers.push(`${section.title} is too long`);
      else if (limit === "tooMuchFormatting") blockers.push(`${section.title} has too much formatting`);
    }
  }
  return blockers;
}

// What gets saved: the answers that have some text.
export function answersToSave(definition: FormDefinition, answers: SelfReviewAnswers): SelfReviewAnswers {
  const saved: SelfReviewAnswers = {};
  for (const section of definition.sections) {
    for (const q of section.questions) {
      if (isQuestionAnswered(q, answers)) saved[q.id] = answers[q.id];
    }
  }
  return saved;
}
