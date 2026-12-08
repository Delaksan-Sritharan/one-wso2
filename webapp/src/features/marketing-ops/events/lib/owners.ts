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

// Who a list's leads belong to: one to five Lead Owners, each a WSO2 email address with a
// share of the new leads in whole percent, adding up to 100. The push hands the leads it
// creates out in turn by share; people already in Salesforce keep their owner. Required —
// automatic review refuses a list without one.
//
// Regional marketing managers know these people as SDR owners, so the screens say
// "Lead Owner (SDR owner)". There is no separate SDR owner field.
//
// The server is the authority (invariants.lead_owner_problems, whose domains come from
// EVENTS_SDR_EMAIL_DOMAINS). This mirrors it so the field can say so as it is typed;
// keep the two in step.

import { EMAIL_RE } from "../rules/validate";

export const OWNER_DOMAINS = ["wso2.com", "choreolabs.com"] as const;

const DOMAINS_TEXT = OWNER_DOMAINS.map((d) => `@${d}`).join(" or ");

/** The address as it will be stored. */
export function normaliseOwner(value: string): string {
  return value.trim().toLowerCase();
}

function wso2AddressProblem(v: string, whose: string): string | null {
  const domain = v.split("@").pop() ?? "";
  if (!EMAIL_RE.test(v) || !(OWNER_DOMAINS as readonly string[]).includes(domain)) {
    return `“${v}” isn’t a WSO2 address. Use the ${whose} ${DOMAINS_TEXT} email.`;
  }
  return null;
}

/** Why this can't be the Lead Owner, worded as the server words it; null when it can. */
export function leadOwnerProblem(value: string | null | undefined): string | null {
  const v = normaliseOwner(value ?? "");
  if (!v) return "Add the Lead Owner — who owns these leads in Salesforce.";
  return wso2AddressProblem(v, "Lead Owner’s");
}


export type OwnerHint = { tone: "plain" | "ok" | "error"; text: string };

/** The line under the Lead Owner field: a prompt while it's empty, the problem once typed. */
export function leadOwnerHint(value: string): OwnerHint {
  if (!value.trim()) {
    return {
      tone: "plain",
      text: `Required. The SDR who owns these leads; they become the Lead Owner in Salesforce. An ${DOMAINS_TEXT} address.`,
    };
  }
  const problem = leadOwnerProblem(value);
  return problem
    ? { tone: "error", text: problem }
    : { tone: "ok", text: "They’ll be Lead Owner of the new leads in Salesforce." };
}

/** One Lead Owner and their share of the new leads, in whole percent. */
export interface LeadOwnerShare {
  email: string;
  percent: number;
}

export const MAX_LEAD_OWNERS = 5;

/** n shares of 100 as even as whole numbers allow, the first ones taking the remainder:
 *  3 → 34, 33, 33. */
export function evenSplit(n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(100 / n);
  return Array.from({ length: n }, (_, i) => base + (i < 100 - base * n ? 1 : 0));
}

/** The owners as they will be sent: addresses as stored, rows without one left out. */
export function normaliseOwners(owners: LeadOwnerShare[]): LeadOwnerShare[] {
  return owners
    .map((o) => ({ email: normaliseOwner(o.email), percent: Math.round(Number(o.percent) || 0) }))
    .filter((o) => o.email);
}

/** Why these can't be the Lead Owners, worded as the server words it, most basic first;
 *  empty when they can. */
export function leadOwnersProblems(owners: LeadOwnerShare[]): string[] {
  const list = normaliseOwners(owners);
  if (!list.length) return ["Add the Lead Owner — who owns these leads in Salesforce."];
  if (list.length > MAX_LEAD_OWNERS) return [`At most ${MAX_LEAD_OWNERS} Lead Owners.`];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const o of list) {
    const bad = wso2AddressProblem(o.email, "Lead Owner’s");
    if (bad) out.push(bad);
    if (seen.has(o.email)) out.push(`“${o.email}” is listed twice as a Lead Owner.`);
    seen.add(o.email);
  }
  if (list.some((o) => o.percent <= 0)) out.push("Every Lead Owner needs a share above 0%.");
  const total = list.reduce((sum, o) => sum + o.percent, 0);
  if (total !== 100) out.push(`The Lead Owners’ shares add up to ${total}%, not 100%.`);
  return out;
}

/** What a form's Next is still waiting for about the owners, said briefly; null when
 *  nothing. */
export function leadOwnersMissing(owners: LeadOwnerShare[]): string | null {
  const list = normaliseOwners(owners);
  if (!list.length) return "the Lead Owner (SDR owner)";
  if (list.some((o) => wso2AddressProblem(o.email, ""))) return "a WSO2 Lead Owner address";
  if (new Set(list.map((o) => o.email)).size < list.length) return "each Lead Owner only once";
  if (leadOwnersProblems(owners).length) return "Lead Owner shares that add up to 100%";
  return null;
}
