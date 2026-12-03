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

// Backend responses for Rewards' tests. Each builder returns a valid value that a
// test overrides only where it matters. The names, dates and amounts are made up.

import type {
  RewardsCatalog,
  RewardsCatalogActivity,
  RewardsCatalogCategory,
  RewardsClaim,
  RewardsClaimCounts,
  RewardsClaimList,
  RewardsClaimSummary,
  RewardsEmployee,
  RewardsEvidenceUpload,
  RewardsLimit,
  RewardsMe,
  RewardsWallet,
} from "../api/rewardsTypes";

/** An active employee whose HR record was read: a lead, a House, and permission to claim. */
export function me(overrides: Partial<RewardsMe> = {}): RewardsMe {
  return {
    email: "sam.shopper@wso2.com",
    firstName: "Sam",
    lastName: "Shopper",
    hrAvailable: true,
    employeeStatus: "Active",
    canClaim: true,
    leadName: "Nimal Perera",
    house: { id: 3, name: "Phoenix" },
    ...overrides,
  };
}

/** The caller's default wallet. */
export function wallet(overrides: Partial<RewardsWallet> = {}): RewardsWallet {
  return {
    walletAddress: "0x1111111111111111111111111111111111118F3A",
    balance: "120.00",
    defaultWallet: true,
    ...overrides,
  };
}

/** A person the organizer search finds. */
export function employee(overrides: Partial<RewardsEmployee> = {}): RewardsEmployee {
  return { email: "kamal.silva@wso2.com", firstName: "Kamal", lastName: "Silva", ...overrides };
}

/** The slots used on one activity in a year. */
export function limit(overrides: Partial<RewardsLimit> = {}): RewardsLimit {
  return { activityId: "external-certification", maxPerYear: 2, used: 0, ...overrides };
}

/** An activity claimed from a lead, with a yearly limit of two. */
export function activity(overrides: Partial<RewardsCatalogActivity> = {}): RewardsCatalogActivity {
  return {
    id: "external-certification",
    name: "External certification passed (job-related)",
    coins: 10,
    maxPerYear: 2,
    approver: "LEAD",
    takesOrganizer: false,
    eventGroup: null,
    automatic: false,
    limitText: null,
    hint: null,
    ...overrides,
  };
}

/** The hackathon activity: an event group, so a claim names the event. */
export function hackathonActivity(overrides: Partial<RewardsCatalogActivity> = {}): RewardsCatalogActivity {
  return activity({
    id: "hackathon-win",
    name: "Win a hackathon",
    coins: 50,
    maxPerYear: null,
    approver: "ORGANIZER_OR_PEOPLE_OPS",
    takesOrganizer: true,
    eventGroup: "hackathon",
    ...overrides,
  });
}

/** An activity the system adds, which nobody claims. */
export function automaticActivity(overrides: Partial<RewardsCatalogActivity> = {}): RewardsCatalogActivity {
  return activity({
    id: "work-anniversary",
    name: "Work anniversary",
    coins: 20,
    maxPerYear: null,
    approver: "AUTOMATIC",
    automatic: true,
    limitText: "Every anniversary",
    ...overrides,
  });
}

/** Learning, Community and Tenure, one activity each. */
export function catalog(overrides: Partial<RewardsCatalog> = {}): RewardsCatalog {
  const categories: RewardsCatalogCategory[] = [
    {
      id: "learning",
      name: "Learning",
      caption: "Courses and certifications",
      subcategories: [{ id: "certifications", name: "Certifications", activities: [activity()] }],
    },
    {
      id: "community",
      name: "Community",
      caption: "Events and contests",
      subcategories: [{ id: "hackathons", name: "Hackathons", activities: [hackathonActivity()] }],
    },
    {
      id: "tenure",
      name: "Tenure",
      caption: "Added for you",
      subcategories: [{ id: "anniversaries", name: "Anniversaries", activities: [automaticActivity()] }],
    },
  ];
  return { launchDate: "2026-12-01", claimWindowDays: 90, categories, ...overrides };
}

/** A claim waiting for the caller's lead, as a list shows it. */
export function claimSummary(overrides: Partial<RewardsClaimSummary> = {}): RewardsClaimSummary {
  return {
    claimNo: "RW-0012",
    status: "WAITING",
    activity: {
      id: "external-certification",
      name: "External certification passed (job-related)",
      category: "Learning",
      subcategory: "Certifications",
    },
    coins: 10,
    dateCompleted: "2026-12-02",
    walletAddress: wallet().walletAddress,
    approver: { kind: "LEAD", name: "Nimal Perera", house: null },
    eventName: null,
    decision: null,
    createdAt: "2026-12-03T09:30:00Z",
    updatedAt: "2026-12-03T09:30:00Z",
    ...overrides,
  };
}

/** A whole claim, with one file, one link and the history of its sending. */
export function claim(overrides: Partial<RewardsClaim> = {}): RewardsClaim {
  return {
    ...claimSummary(),
    note: "Passed the exam on the first attempt.",
    evidence: [
      {
        id: "0192f3a4-0000-7000-8000-0000000000e1",
        fileName: "certificate.pdf",
        sizeBytes: 182_400,
        contentType: "application/pdf",
        url: "https://acc.blob.core.windows.net/rewards-evidence/certificate.pdf?sig=test",
      },
    ],
    links: ["https://example.com/badge/123"],
    history: [{ type: "SUBMITTED", at: "2026-12-03T09:30:00Z", by: "you" }],
    ...overrides,
  };
}

/** The caller's claims in each state; every state is always present. */
export function claimCounts(overrides: Partial<RewardsClaimCounts> = {}): RewardsClaimCounts {
  return { WAITING: 0, APPROVED: 0, REJECTED: 0, WITHDRAWN: 0, ...overrides };
}

/** A page of claims, counted to match unless a test says otherwise. */
export function claimList(
  items: readonly RewardsClaimSummary[] = [claimSummary()],
  overrides: Partial<RewardsClaimList> = {},
): RewardsClaimList {
  const counts = claimCounts();
  const tally = { ...counts };
  for (const item of items) tally[item.status] += 1;
  return { items, total: items.length, counts: tally, ...overrides };
}

/** A file just uploaded, before any claim has taken it. */
export function evidenceUpload(overrides: Partial<RewardsEvidenceUpload> = {}): RewardsEvidenceUpload {
  return {
    id: "0192f3a4-0000-7000-8000-0000000000e2",
    fileName: "certificate.pdf",
    sizeBytes: 182_400,
    contentType: "application/pdf",
    ...overrides,
  };
}
