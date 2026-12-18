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

import type { AskPoint, NewNextStep, NextStepChange, NextStepLane, NextStepTask, Stakeholder } from "../types";

/** The backend's caps on a task (echo-backend nextsteps/tasks.go). */
export const MAX_ACTION = 500;
export const MAX_LIST_ITEMS = 20;

/** What the task form holds while it is being edited: plain strings, one list item per line. */
export interface TaskDraft {
  lane: NextStepLane;
  action: string;
  responsibleEmail: string;
  responsibleName: string;
  /** yyyy-MM-dd, or "" for none. */
  dueDate: string;
  /** One stakeholder per line: "Name, title". */
  stakeholders: string;
  /** One question or point per line. */
  askPoints: string;
}

/** An empty draft for a lane; the responsible person is left to default to the lane's owner. */
export function emptyDraft(lane: NextStepLane): TaskDraft {
  return { lane, action: "", responsibleEmail: "", responsibleName: "", dueDate: "", stakeholders: "", askPoints: "" };
}

/** A draft holding a task as it stands. */
export function draftOf(task: NextStepTask): TaskDraft {
  return {
    lane: task.lane,
    action: task.action,
    responsibleEmail: task.responsible?.email ?? "",
    responsibleName: task.responsible?.name ?? "",
    dueDate: task.dueDate ?? "",
    stakeholders: task.stakeholders.map((s) => (s.title ? `${s.name}, ${s.title}` : s.name)).join("\n"),
    askPoints: task.askPoints.map((a) => a.text).join("\n"),
  };
}

function lines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/**
 * "Name, title" lines as stakeholders; the title is everything after the first comma. A
 * stakeholder already on the task under the same name keeps its Salesforce Contact and email.
 */
export function parseStakeholders(text: string, existing: Stakeholder[] = []): Stakeholder[] {
  const byName = new Map(existing.map((s) => [s.name, s]));
  return lines(text).map((line) => {
    const comma = line.indexOf(",");
    const name = (comma < 0 ? line : line.slice(0, comma)).trim();
    const title = comma < 0 ? "" : line.slice(comma + 1).trim();
    const known = byName.get(name);
    return {
      ...(known?.contactId ? { contactId: known.contactId } : {}),
      name,
      ...(title ? { title } : {}),
      ...(known?.email ? { email: known.email } : {}),
    };
  });
}

/** Lines as ask points, keeping the MEDDPICC field an existing point of the same text was for. */
export function parseAskPoints(text: string, existing: AskPoint[] = []): AskPoint[] {
  const fieldKeys = new Map(existing.map((a) => [a.text, a.fieldKey]));
  return lines(text).map((line) => {
    const fieldKey = fieldKeys.get(line);
    return fieldKey ? { text: line, fieldKey } : { text: line };
  });
}

/** What is wrong with a draft, or null when it can be sent. */
export function draftProblem(draft: TaskDraft): string | null {
  if (draft.action.trim() === "") return "Say what the next step is.";
  if (draft.action.trim().length > MAX_ACTION) return `The next step holds at most ${MAX_ACTION} characters.`;
  if (parseStakeholders(draft.stakeholders).length > MAX_LIST_ITEMS) return `At most ${MAX_LIST_ITEMS} stakeholders.`;
  if (parseAskPoints(draft.askPoints).length > MAX_LIST_ITEMS) return `At most ${MAX_LIST_ITEMS} things to ask.`;
  return null;
}

/** A new task from a draft. Without an email, the backend makes the lane's owner responsible. */
export function newTaskOf(draft: TaskDraft): NewNextStep {
  const email = draft.responsibleEmail.trim();
  return {
    lane: draft.lane,
    action: draft.action.trim(),
    ...(email ? { responsibleEmail: email, responsibleName: draft.responsibleName.trim() } : {}),
    stakeholders: parseStakeholders(draft.stakeholders),
    dueDate: draft.dueDate || null,
    askPoints: parseAskPoints(draft.askPoints),
  };
}

/**
 * The change from a task to a draft of it. The PATCH replaces each field given, so every field
 * is sent except the responsible person when unchanged. A cleared email unassigns the step.
 */
export function changeOf(task: NextStepTask, draft: TaskDraft): NextStepChange {
  const email = draft.responsibleEmail.trim();
  const name = email ? draft.responsibleName.trim() : "";
  const sameResponsible = email === (task.responsible?.email ?? "") && name === (task.responsible?.name ?? "");
  return {
    action: draft.action.trim(),
    ...(sameResponsible ? {} : { responsibleEmail: email, responsibleName: name }),
    stakeholders: parseStakeholders(draft.stakeholders, task.stakeholders),
    dueDate: draft.dueDate,
    askPoints: parseAskPoints(draft.askPoints, task.askPoints),
  };
}
