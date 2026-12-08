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

import { useEffect } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type UseInfiniteQueryResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { authedGet } from "@api/http";
import { rewardsServiceUrls } from "@config/apiConfig";
import { foldIdentityError } from "@hooks/useAsgardeoSub";
import { isClaimNumber } from "../util/claimView";
import { rewardsRetry } from "../util/rewardsError";
import { useRewardsBasis, type RewardsKey } from "./rewardsBasis";
import type {
  RewardsClaim,
  RewardsClaimCounts,
  RewardsClaimList,
  RewardsClaimStatus,
  RewardsClaimSummary,
} from "./rewardsTypes";

/** How many claims one request asks for; the backend's own default. */
export const CLAIMS_PAGE_SIZE = 50;

/**
 * Decisions arrive from elsewhere, so a list or a claim is asked again once it is 30 seconds old, and at once when
 * a send or a withdrawal has marked it stale. The app's QueryClient asks nothing again on mount, so both hooks
 * say `refetchOnMount: true` themselves: without it, My Claims would show the list as it was before the send.
 */
const CLAIMS_STALE_MS = 30_000;

/**
 * How often an open claim is asked again. The file links in it are signed for fifteen minutes, so a drawer left open
 * longer would hand out links that no longer work. A tab that was in the background does not ask on the timer, so
 * `useClaim` also asks when the window gets focus back.
 */
const CLAIM_REFRESH_MS = 10 * 60_000;

/** Every claim loaded so far for one state, with the totals the newest page reported. */
export interface RewardsClaimsView {
  /** Newest first, each claim once. */
  readonly items: readonly RewardsClaimSummary[];
  /** The claims in this state (all of them for All), loaded or not. */
  readonly total: number;
  /** The caller's claims per state, whatever state is listed. */
  readonly counts: RewardsClaimCounts;
  /** True when the pages were not read from one list: see {@link isSkewed}. */
  readonly skewed: boolean;
}

/**
 * The pages as one list. A claim sent between two pages shifts the next offset by one, so a claim can come on two
 * pages. It is shown once, where it first stood, as the copy with the later `updatedAt`: the later page was read later,
 * so a decision made in between shows. Equal times take the later page's copy.
 */
function toView(data: InfiniteData<RewardsClaimList, number>): RewardsClaimsView {
  const newest = data.pages[data.pages.length - 1];
  const items = new Map<string, RewardsClaimSummary>();
  for (const page of data.pages) {
    for (const claim of page.items) {
      const earlier = items.get(claim.claimNo);
      if (!earlier || Date.parse(claim.updatedAt) >= Date.parse(earlier.updatedAt)) items.set(claim.claimNo, claim);
    }
  }
  return { items: [...items.values()], total: newest.total, counts: newest.counts, skewed: isSkewed(data.pages) };
}

/**
 * Whether the pages were read from different lists. Every page reports the totals as they stood when it was read, so
 * pages that disagree were read either side of a change: a claim that left the state moved every later claim up one
 * place, so the claim on the page boundary was never asked for, and one that arrived moved them down.
 */
function isSkewed(pages: readonly RewardsClaimList[]): boolean {
  const newest = pages[pages.length - 1];
  const states = Object.keys(newest.counts) as RewardsClaimStatus[];
  return pages.some((page) => page.total !== newest.total || states.some((s) => page.counts[s] !== newest.counts[s]));
}

/**
 * The caller's claims, newest first, fifty at a time (GET /claims?status=&limit=&offset=). `fetchNextPage` asks for
 * the next fifty at the offset of the claims already loaded; `hasNextPage` says whether any are left. The counts
 * do not depend on the state asked for, so the page keeps showing them while another state loads, but never
 * another person's: what was loaded for a different subject is not kept. The backend pages by offset, so when
 * the pages loaded disagree about the totals (a claim was decided, or sent, in between), they are read again from
 * the start, once, and a read that fails is left to Retry.
 *
 * @param status - Only the claims in this state; omit for all of them
 */
export function useClaims(status?: RewardsClaimStatus): UseInfiniteQueryResult<RewardsClaimsView, Error> {
  const { getToken, ready, key, sub, subState, retryIdentity } = useRewardsBasis();
  const query = useInfiniteQuery<RewardsClaimList, Error, RewardsClaimsView, RewardsKey, number>({
    queryKey: key("claims", status ?? "all"),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      params.set("limit", String(CLAIMS_PAGE_SIZE));
      params.set("offset", String(pageParam));
      return authedGet<RewardsClaimList>(`${rewardsServiceUrls.claims}?${params}`, await getToken());
    },
    // The next offset is the number of claims loaded. An empty page ends the list, whatever the total says.
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, page) => n + page.items.length, 0);
      return last.items.length > 0 && loaded < last.total ? loaded : undefined;
    },
    select: toView,
    enabled: ready,
    staleTime: CLAIMS_STALE_MS,
    refetchOnMount: true,
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === sub ? previous : undefined),
    retry: rewardsRetry,
  });
  const { refetch, isFetching, isError } = query;
  const skewed = query.data?.skewed === true;
  useEffect(() => {
    // Only when nothing is on its way and the last read did not fail, so a read that fails is not asked again at once.
    if (skewed && !isFetching && !isError) void refetch();
  }, [skewed, isFetching, isError, refetch]);
  // The folded result spreads the whole query, so `fetchNextPage` and `hasNextPage` come through it.
  return foldIdentityError(query, subState, retryIdentity) as UseInfiniteQueryResult<RewardsClaimsView, Error>;
}

/** Whether a claims list read earlier holds the claim in another state than the claim now has. */
function listedOtherwise(client: QueryClient, listKey: RewardsKey, claim: RewardsClaim): boolean {
  return client
    .getQueriesData<InfiniteData<RewardsClaimList, number>>({ queryKey: listKey })
    .some(([, data]) =>
      data?.pages.some((page) =>
        page.items.some((item) => item.claimNo === claim.claimNo && item.status !== claim.status),
      ),
    );
}

/**
 * One whole claim (GET /claims/{claimNo}), with its note, files, links and history. Its files carry fresh
 * download URLs, so nothing else's answer stands in for it, and it is asked again every ten minutes and when the
 * window gets focus back, before they expire. Asks nothing for a claim number that does not look like one, so an
 * address typed by hand never reaches the backend.
 *
 * The list stays mounted behind the drawer and is not asked again by itself, so when the claim comes back in another
 * state than a list read earlier has it in (it was decided since), the lists are marked stale and catch up, counts
 * and all. A list that has the claim as it stands is left alone.
 *
 * @param claimNo - The claim number, such as "RW-0012"
 */
export function useClaim(claimNo: string | undefined): UseQueryResult<RewardsClaim, Error> {
  const { getToken, ready, key, subState, retryIdentity } = useRewardsBasis();
  const client = useQueryClient();
  const query = useQuery<RewardsClaim, Error>({
    queryKey: key("claim", claimNo),
    queryFn: async () => {
      const claim = await authedGet<RewardsClaim>(rewardsServiceUrls.claim(String(claimNo)), await getToken());
      if (listedOtherwise(client, key("claims"), claim)) void client.invalidateQueries({ queryKey: key("claims") });
      return claim;
    },
    enabled: ready && isClaimNumber(claimNo),
    staleTime: CLAIMS_STALE_MS,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    refetchInterval: CLAIM_REFRESH_MS,
    retry: rewardsRetry,
  });
  return foldIdentityError(query, subState, retryIdentity);
}
