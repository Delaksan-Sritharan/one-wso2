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
  NextStepsSyncRequest,
  NextStepsSyncResult,
} from "../types";
import { NEXT_STEPS_SEARCH_LIMIT, httpNextStepsClient, type NextStepsClient } from "./nextStepsClient";

/** Whether Next Steps is shown at all: the preview flag. */
export function isNextStepsEnabled(): boolean {
  return isPreviewEnabled("echoNextSteps");
}

const DEAL_KEY = "next-steps-deal";
const SEARCH_KEY = "next-steps-search";
const MINE_KEY = "next-steps-mine";

/** The client and whether Next Steps may be asked, gathered once. */
function useNextStepsBasis() {
  const basis = useMeddpiccBasis();
  const client: NextStepsClient = useMemo(() => httpNextStepsClient(basis.getAccessToken), [basis.getAccessToken]);
  return { client, userSub: basis.userSub, ready: basis.ready && isNextStepsEnabled() };
}

/** GET /deals/{id}/next-steps: the deal's board. */
export function useDealNextSteps(opportunityId: string) {
  const { client, userSub, ready } = useNextStepsBasis();
  return useQuery<DealNextSteps>({
    queryKey: [DEAL_KEY, userSub, opportunityId],
    enabled: ready && opportunityId !== "",
    queryFn: () => client.deal(opportunityId),
    staleTime: 30 * 1000,
    refetchOnMount: true,
    retry: salesRetry,
  });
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

/** GET /next-steps/mine: the signed-in person's open next steps, soonest due first. */
export function useMyNextSteps() {
  const { client, userSub, ready } = useNextStepsBasis();
  const query = useQuery<MyNextStep[]>({
    queryKey: [MINE_KEY, userSub],
    enabled: ready,
    queryFn: () => client.mine(),
    staleTime: 60 * 1000,
    refetchOnMount: true,
    retry: salesRetry,
  });
  return { ...query, enabled: ready };
}

/** Put the deal's fresh board in place, and mark the list and My next steps stale. */
async function afterChange(qc: QueryClient, userSub: string | undefined, deal: DealNextSteps): Promise<void> {
  qc.setQueryData([DEAL_KEY, userSub, deal.opportunityId], deal);
  await Promise.all([qc.invalidateQueries({ queryKey: [SEARCH_KEY] }), qc.invalidateQueries({ queryKey: [MINE_KEY] })]);
}

/** POST /deals/{id}/next-steps/tasks. */
export function useCreateNextStep(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<DealNextSteps, Error, NewNextStep>({
    mutationFn: (task) => client.createTask(opportunityId, task),
    onSuccess: (deal) => afterChange(qc, userSub, deal),
  });
}

/** PATCH /deals/{id}/next-steps/tasks/{taskId}. */
export function useUpdateNextStep(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<DealNextSteps, Error, { taskId: number; change: NextStepChange }>({
    mutationFn: ({ taskId, change }) => client.updateTask(opportunityId, taskId, change),
    onSuccess: (deal) => afterChange(qc, userSub, deal),
  });
}

/** PUT /deals/{id}/next-steps/lanes/{lane}/owner. */
export function useSetLaneOwner(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<DealNextSteps, Error, { lane: NextStepLane; owner: LaneOwnerChange }>({
    mutationFn: ({ lane, owner }) => client.setLaneOwner(opportunityId, lane, owner),
    onSuccess: (deal) => afterChange(qc, userSub, deal),
  });
}

/** POST /deals/{id}/next-steps/sync. Read failures with describeSyncError. */
export function useSyncNextSteps(opportunityId: string) {
  const { client, userSub } = useNextStepsBasis();
  const qc = useQueryClient();
  return useMutation<NextStepsSyncResult, Error, NextStepsSyncRequest>({
    mutationFn: (request) => client.sync(opportunityId, request),
    onSuccess: (result) => afterChange(qc, userSub, result.deal),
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
