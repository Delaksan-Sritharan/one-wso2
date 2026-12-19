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

// Reads and writes of echo-backend's Next Steps. Nothing is fetched while the
// `echoNextSteps` preview flag is off or ONE_WSO2_ECHO_BACKEND_URL is unset.
//
// Writes are not retried: every refusal (403 not your lane, 409 changed in
// Salesforce, 422 Salesforce said no) is an answer, and a retried write to
// Salesforce is a second write.

import { useMemo } from "react";
import { useMutation, useQueries, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { HttpError } from "@api/http";
import { foldIdentityError } from "@hooks/useAsgardeoSub";
import { isPreviewEnabled } from "@config/previewFeatures";
import { describeError, salesRetry } from "../../util/salesError";
import { useMeddpiccBasis } from "../../meddpicc/api/useMeddpiccData";
import type {
  DealNextSteps,
  DealNextStepsSummary,
  LaneOwnerChange,
  MyNextStep,
  NewNextStep,
  NextStepChange,
  NextStepLane,
  NextStepsApproveRequest,
  NextStepsApproveResult,
  NextStepsSyncRequest,
  NextStepsSyncResult,
  NotApproved,
} from "../types";
import { NEXT_STEPS_SEARCH_LIMIT, httpNextStepsClient, type NextStepsClient } from "./nextStepsClient";

/** Whether Next Steps is shown at all: the preview flag. */
export function isNextStepsEnabled(): boolean {
  return isPreviewEnabled("echoNextSteps");
}

const DEAL_KEY = "next-steps-deal";
const SEARCH_KEY = "next-steps-search";
const MINE_KEY = "next-steps-mine";
const WRITE_KEY = "next-steps-write";
const OUTCOME_KEY = "next-steps-approve-outcome";

/** The client and whether Next Steps may be asked, gathered once. */
function useNextStepsBasis() {
  const basis = useMeddpiccBasis();
  const client: NextStepsClient = useMemo(() => httpNextStepsClient(basis.getAccessToken), [basis.getAccessToken]);
  return {
    client,
    userSub: basis.userSub,
    ready: basis.ready && isNextStepsEnabled(),
    subState: basis.subState,
    retryIdentity: basis.retryIdentity,
  };
}

/** Mark every deal's board stale, so an open one is read from Salesforce again. */
export function invalidateNextStepsBoards(qc: QueryClient): Promise<void> {
  return qc.invalidateQueries({ queryKey: [DEAL_KEY] });
}

/**
 * GET /deals/{id}/next-steps: the deal's board. A failure to read who is signed in is
 * reported as the query's error, with Retry asking again, rather than leaving it pending.
 */
export function useDealNextSteps(opportunityId: string) {
  const { client, userSub, ready, subState, retryIdentity } = useNextStepsBasis();
  const query = useQuery<DealNextSteps>({
    queryKey: [DEAL_KEY, userSub, opportunityId],
    enabled: ready && opportunityId !== "",
    queryFn: () => client.deal(opportunityId),
    staleTime: 30 * 1000,
    refetchOnMount: true,
    retry: salesRetry,
  });
  return foldIdentityError(query, subState, retryIdentity);
}

/**
 * POST /next-steps/search for the deals on screen, one request per 200 ids, as a map by
 * opportunity id. The ids are sorted into the keys so the same list in another order is a
 * cache hit. A failed batch leaves its deals out of the map; `isError` says one failed.
 */
export function useNextStepsSummaries(opportunityIds: string[]) {
  const { client, userSub, ready } = useNextStepsBasis();
  const batches = useMemo(() => {
    const ids = [...new Set(opportunityIds)].sort();
    const out: string[][] = [];
    for (let i = 0; i < ids.length; i += NEXT_STEPS_SEARCH_LIMIT) out.push(ids.slice(i, i + NEXT_STEPS_SEARCH_LIMIT));
    return out;
  }, [opportunityIds]);
  const results = useQueries({
    queries: batches.map((ids) => ({
      queryKey: [SEARCH_KEY, userSub, ids],
      enabled: ready,
      queryFn: () => client.search(ids),
      staleTime: 60 * 1000,
      retry: salesRetry,
    })),
  });
  const byId = new Map<string, DealNextStepsSummary>();
  for (const result of results) for (const summary of result.data ?? []) byId.set(summary.opportunityId, summary);
  return { byId, isError: results.some((r) => r.isError), enabled: ready };
}

/**
 * GET /next-steps/mine: the signed-in person's open next steps, soonest due first. A failure
 * to read who is signed in is reported as the query's error, as in useDealNextSteps.
 */
export function useMyNextSteps() {
  const { client, userSub, ready, subState, retryIdentity } = useNextStepsBasis();
  const query = useQuery<MyNextStep[]>({
    queryKey: [MINE_KEY, userSub],
    enabled: ready,
    queryFn: () => client.mine(),
    staleTime: 60 * 1000,
    refetchOnMount: true,
    retry: salesRetry,
  });
  return { ...foldIdentityError(query, subState, retryIdentity), enabled: ready };
}

/** The deals whose writes overlapped, per cache, until the last of them settles. */
const overlapped = new WeakMap<QueryClient, Set<string>>();

/**
 * After a write to a deal's Next Steps settles: mark the list and My next steps stale, and
 * bring the board up to date. A lone write puts the board it answered in place, once any read
 * of the board already under way is cancelled, so an older answer cannot land on top of it.
 * Otherwise the board is read again:
 * - while writes overlap: they can answer out of order, and the board each answers holds only
 *   the writes before it. Each overlapping write reads it again when it settles, since two
 *   settling at once can each see the other still pending and wait for it;
 * - once the last of them settles;
 * - after a write that failed: the request may have been applied before its answer was lost.
 */
async function afterWrite(
  qc: QueryClient,
  userSub: string | undefined,
  opportunityId: string,
  deal: DealNextSteps | undefined,
): Promise<void> {
  const deals = overlapped.get(qc) ?? new Set<string>();
  overlapped.set(qc, deals);
  const key = [DEAL_KEY, userSub, opportunityId];
  // Counts this write too: its onSettled runs before it stops being pending.
  if (qc.isMutating({ mutationKey: [WRITE_KEY, opportunityId] }) > 1) {
    deals.add(opportunityId);
    await qc.invalidateQueries({ queryKey: key });
  } else if (deals.delete(opportunityId) || !deal) {
    await qc.invalidateQueries({ queryKey: key });
  } else {
    await qc.cancelQueries({ queryKey: key });
    qc.setQueryData(key, deal);
  }
  await Promise.all([qc.invalidateQueries({ queryKey: [SEARCH_KEY] }), qc.invalidateQueries({ queryKey: [MINE_KEY] })]);
}

/** POST /deals/{id}/next-steps/tasks. */
export function useCreateNextStep(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<DealNextSteps, Error, NewNextStep>({
    mutationKey: [WRITE_KEY, opportunityId],
    mutationFn: (task) => client.createTask(opportunityId, task),
    onSettled: (deal) => afterWrite(qc, userSub, opportunityId, deal),
  });
}

/** PATCH /deals/{id}/next-steps/tasks/{taskId}. */
export function useUpdateNextStep(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<DealNextSteps, Error, { taskId: number; change: NextStepChange }>({
    mutationKey: [WRITE_KEY, opportunityId],
    mutationFn: ({ taskId, change }) => client.updateTask(opportunityId, taskId, change),
    onSettled: (deal) => afterWrite(qc, userSub, opportunityId, deal),
  });
}

/** PUT /deals/{id}/next-steps/lanes/{lane}/owner. */
export function useSetLaneOwner(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<DealNextSteps, Error, { lane: NextStepLane; owner: LaneOwnerChange }>({
    mutationKey: [WRITE_KEY, opportunityId],
    mutationFn: ({ lane, owner }) => client.setLaneOwner(opportunityId, lane, owner),
    onSettled: (deal) => afterWrite(qc, userSub, opportunityId, deal),
  });
}

/** POST /deals/{id}/next-steps/sync. Read failures with describeSyncError. */
export function useSyncNextSteps(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<NextStepsSyncResult, Error, NextStepsSyncRequest>({
    mutationKey: [WRITE_KEY, opportunityId],
    mutationFn: (request) => client.sync(opportunityId, request),
    onSettled: (result) => afterWrite(qc, userSub, opportunityId, result?.deal),
  });
}

/** How the last Approve all on a deal went: what was written, what was not and why, or its error. */
export interface ApproveOutcome {
  written: string[];
  notWritten: NotApproved[];
  error: Error | null;
}

/**
 * POST /deals/{id}/next-steps/approve: Approve all. What could not be written comes back in
 * the result's notWritten, not as an error. An error answered by the backend (a refusal by
 * Salesforce, sync switched off) means nothing was written; a lost answer leaves it unknown,
 * so the board is read again either way. The outcome is kept for useApproveOutcome, so it is
 * still there when the page that asked was left before the answer came.
 */
export function useApproveNextSteps(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  const outcome = [OUTCOME_KEY, userSub, opportunityId];
  return useMutation<NextStepsApproveResult, Error, NextStepsApproveRequest>({
    mutationKey: [WRITE_KEY, opportunityId],
    mutationFn: (request) => client.approve(opportunityId, request),
    onMutate: () => qc.setQueryData<ApproveOutcome | null>(outcome, null),
    onSuccess: ({ written, notWritten }) =>
      qc.setQueryData<ApproveOutcome>(outcome, { written, notWritten, error: null }),
    onError: (error) => qc.setQueryData<ApproveOutcome>(outcome, { written: [], notWritten: [], error }),
    onSettled: (result) => afterWrite(qc, userSub, opportunityId, result?.deal),
  });
}

/** The last Approve all's outcome on the deal, or null. Kept in the cache, never fetched. */
export function useApproveOutcome(opportunityId: string): ApproveOutcome | null {
  const { userSub } = useNextStepsBasis();
  const query = useQuery<ApproveOutcome | null>({
    queryKey: [OUTCOME_KEY, userSub, opportunityId],
    queryFn: () => null,
    enabled: false,
    staleTime: Infinity,
  });
  return query.data ?? null;
}

/** POST /deals/{id}/next-steps/suggestions/{id}/reject: Salesforce is left as it is. */
export function useRejectNextStepSuggestion(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<DealNextSteps, Error, number>({
    mutationKey: [WRITE_KEY, opportunityId],
    mutationFn: (suggestionId) => client.rejectSuggestion(opportunityId, suggestionId),
    onSettled: (deal) => afterWrite(qc, userSub, opportunityId, deal),
  });
}

/** What a failed sync should say, and whether reloading the board is the way on. */
export interface SyncFailure {
  message: string;
  /** The field changed in Salesforce since the board was read. */
  stale: boolean;
}

/**
 * 409: the field changed in Salesforce since it was read (or sync was switched off), so the
 * board is out of date. 422 carries Salesforce's own refusal. Each shows the server's message.
 */
export function describeSyncError(error: unknown): SyncFailure {
  return { message: describeError(error), stale: error instanceof HttpError && error.status === 409 };
}
