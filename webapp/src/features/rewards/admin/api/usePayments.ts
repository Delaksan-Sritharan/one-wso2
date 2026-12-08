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
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { authedGet, authedPost } from "@api/http";
import { rewardsServiceUrls } from "@config/apiConfig";
import { foldIdentityError } from "@hooks/useAsgardeoSub";
import { useRewardsBasis, type RewardsKey } from "@features/rewards/api/rewardsBasis";
import type {
  RewardsAdminPayment,
  RewardsPaymentCounts,
  RewardsPaymentList,
  RewardsPaymentStatus,
  RewardsTreasury,
} from "@features/rewards/api/rewardsTypes";
import { isSkewed, joinPages, nextOffset, previousOfSubject } from "@features/rewards/util/pagedList";
import { rewardsRetry } from "@features/rewards/util/rewardsError";

/** How many payments one request asks for, as My Claims does. */
export const PAYMENTS_PAGE_SIZE = 50;

/**
 * An approval, the retry job and other People Operations staff all move payments, so the list counts as stale once
 * it is 30 seconds old, and at once when an approval or a Retry has marked it stale. The app's QueryClient asks
 * nothing again on mount, so the hooks say `refetchOnMount: true` themselves, or a screen opened after an approval
 * would show the payments as they were before it.
 */
const PAYMENTS_STALE_MS = 30_000;

/** The treasury's balance moves with every payment, but it is a read of another service's wallet: a minute will do. */
const TREASURY_STALE_MS = 60_000;

/** Every payment loaded so far for one list, with the totals the newest page reported. */
export interface RewardsPaymentsView {
  /** In the order the backend gave them (the open ones oldest first, the paid ones newest first), each once. */
  readonly items: readonly RewardsAdminPayment[];
  /** The payments in the list, loaded or not. */
  readonly total: number;
  /** The payments in each status, whatever list is shown. */
  readonly counts: RewardsPaymentCounts;
  /** True when the pages were not read from one list: see {@link isSkewed}. */
  readonly skewed: boolean;
}

/**
 * The pages as one list, each payment once, with the totals the newest page reported, and whether the pages were
 * read from one list. A payment carries no `updatedAt`, so one that came on two pages is shown as its first copy.
 */
function toView(data: InfiniteData<RewardsPaymentList, number>): RewardsPaymentsView {
  const newest = data.pages[data.pages.length - 1];
  return { items: joinPages(data.pages), total: newest.total, counts: newest.counts, skewed: isSkewed(data.pages) };
}

/**
 * The payments of approved claims, fifty at a time (GET /admin/payments?status=&limit=&offset=). People Operations
 * only: anyone else is refused with a 403, which is the query's error. With no status it is the open payments, the
 * pending and the failed together, oldest first; a status narrows it to that one (the paid ones newest first).
 * `fetchNextPage` asks for the next fifty at the offset of the payments already loaded; `hasNextPage` says whether any
 * are left. The counts do not depend on the status asked for, so the page keeps showing them while another list
 * loads, but never another person's. The backend pages by offset, so when the pages loaded disagree about the totals
 * or the counts (a payment was paid, or approved, in between), they are read again from the start, once, and a read
 * that fails is left to Retry.
 *
 * The cache key starts with `key("admin", "payments")`, which an approval and a Retry mark stale.
 *
 * @param status - Only the payments in this status; omit for the open ones
 */
export function usePayments(status?: RewardsPaymentStatus): UseInfiniteQueryResult<RewardsPaymentsView, Error> {
  const { getToken, ready, key, sub, subState, retryIdentity } = useRewardsBasis();
  const query = useInfiniteQuery<RewardsPaymentList, Error, RewardsPaymentsView, RewardsKey, number>({
    queryKey: key("admin", "payments", status ?? "open"),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      params.set("limit", String(PAYMENTS_PAGE_SIZE));
      params.set("offset", String(pageParam));
      return authedGet<RewardsPaymentList>(`${rewardsServiceUrls.adminPayments}?${params}`, await getToken());
    },
    getNextPageParam: nextOffset,
    select: toView,
    enabled: ready,
    staleTime: PAYMENTS_STALE_MS,
    refetchOnMount: true,
    placeholderData: (previous, previousQuery) => previousOfSubject(sub, previous, previousQuery),
    retry: rewardsRetry,
  });
  const { refetch, isFetching, isError } = query;
  const skewed = query.data?.skewed === true;
  useEffect(() => {
    // Only when nothing is on its way and the last read did not fail, so a read that fails is not asked again at once.
    if (skewed && !isFetching && !isError) void refetch();
  }, [skewed, isFetching, isError, refetch]);
  // The folded result spreads the whole query, so `fetchNextPage` and `hasNextPage` come through it.
  return foldIdentityError(query, subState, retryIdentity) as UseInfiniteQueryResult<RewardsPaymentsView, Error>;
}

/**
 * The treasury wallet Rewards pays from, its balance and whether it is low (GET /admin/treasury). People Operations
 * only: anyone else is refused with a 403. A failed read of the wallet (503 `coins_unavailable`) is the query's
 * error, which blanks the treasury strip and nothing else. A failed identity lookup shows as the error as well, and
 * its refetch retries the lookup.
 *
 * The cache key is `key("admin", "treasury")`, which an approval and a Retry mark stale.
 *
 * @param enabled - Whether to read it. False asks nothing, and an answer already cached is still returned.
 *   Default true.
 */
export function useTreasury(enabled = true): UseQueryResult<RewardsTreasury, Error> {
  const { getToken, ready, key, subState, retryIdentity } = useRewardsBasis();
  const query = useQuery<RewardsTreasury, Error>({
    queryKey: key("admin", "treasury"),
    queryFn: async () => authedGet<RewardsTreasury>(rewardsServiceUrls.adminTreasury, await getToken()),
    enabled: ready && enabled,
    staleTime: TREASURY_STALE_MS,
    refetchOnMount: true,
    retry: rewardsRetry,
  });
  return foldIdentityError(query, subState, retryIdentity);
}

/**
 * Try to pay a claim's payment now (POST /admin/payments/{claimNo}/retry, with an empty body): the same attempt the
 * retry job makes, which looks the claim's transfer reference up first, so coins never move twice. The variable is
 * the claim number. It answers the payment as the attempt left it, PAID or FAILED again (a failed attempt is an
 * answer, not a refusal); the answer is null when the response had no body. It can take close to a minute, and it is
 * given no timeout of its own. It never retries by itself: a second Retry of a payment that is now paid is refused
 * (409 `already_paid`), and of one that is being sent (409 `payment_in_progress`), so the person who tries again is
 * told what became of the first. See `retryErrorText` for the words.
 *
 * However it ends, an answer, a refusal or a failure with no answer (the coins may have moved before it was lost), it
 * marks the payments of every list, the treasury and the claim's own detail stale, and settles once the ones on screen
 * have been read again, so the page never shows the payment as it was beside the answer. Refetching does not fail the
 * Retry: a read that fails shows on the part of the page that asked for it. Nothing else is touched.
 */
export function useRetryPayment(): UseMutationResult<RewardsAdminPayment | null, Error, string> {
  const { getToken, key } = useRewardsBasis();
  const client = useQueryClient();
  return useMutation<RewardsAdminPayment | null, Error, string>({
    mutationFn: async (claimNo) =>
      authedPost<RewardsAdminPayment>(rewardsServiceUrls.adminPaymentRetry(claimNo), await getToken(), {}),
    onSettled: async (_payment, _error, claimNo) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: key("admin", "payments") }),
        client.invalidateQueries({ queryKey: key("admin", "treasury") }),
        // A claim's drawer shows its payment: an approver who has it open sees the Retry's result.
        client.invalidateQueries({ queryKey: key("approvals", "claim", claimNo) }),
      ]);
    },
  });
}
