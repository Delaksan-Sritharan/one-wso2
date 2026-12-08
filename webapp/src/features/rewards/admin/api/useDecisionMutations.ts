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
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { authedPost } from "@api/http";
import { rewardsServiceUrls } from "@config/apiConfig";
import { useRewardsBasis } from "@features/rewards/api/rewardsBasis";
import type { RewardsApprovalClaim, RewardsRejectBody } from "@features/rewards/api/rewardsTypes";
import { isStaleDecision } from "../util/decisionRules";
import { approvalListKeys } from "./useApprovals";

/**
 * Reject a waiting claim (POST /approvals/claims/{claimNo}/rejection) with the version the approver opened and the
 * reason the employee will see. It never retries by itself: the person decides again, on what they now see.
 *
 * On success the answer, which is the whole claim with its decision and signed file URLs, seeds the claim's detail
 * (`setQueryData`, after cancelling any detail request still in flight), so the drawer shows the rejection at once
 * and nothing asks for it again; then the three lists are marked stale and refetch behind it, without being waited
 * for, because a decision moves a claim out of My Approvals and All Waiting and into Decided by Me. (An answer with
 * no claim in it cannot seed anything, so then the detail is invalidated too and the mutation waits for its
 * refetch.)
 *
 * A refusal that means the claim is not what the drawer shows (409 `already_decided`, `claim_withdrawn` or
 * `state_conflict`, or a 404: it is no longer the reader's) has nothing to put in its place: the detail and the
 * lists are marked stale, and the mutation settles once the claim's own refetch has, so the drawer never shows a
 * stale Reject button after the dialog has closed. Any other failure, including a refused reason, changes nothing.
 *
 * @param claimNo - The claim to reject, such as "RW-0012"
 */
export function useRejectClaim(
  claimNo: string,
): UseMutationResult<RewardsApprovalClaim | null, Error, RewardsRejectBody> {
  const { getToken, key } = useRewardsBasis();
  const client = useQueryClient();
  const refreshLists = (): void => {
    for (const queryKey of approvalListKeys(key)) void client.invalidateQueries({ queryKey });
  };
  const claimKey = key("approvals", "claim", claimNo);
  const refreshClaim = (): Promise<void> => client.invalidateQueries({ queryKey: claimKey });
  return useMutation<RewardsApprovalClaim | null, Error, RewardsRejectBody>({
    // Never paused for a lost connection: the dialog cannot be closed while the rejection is pending, so a paused one
    // would hold it on "Rejecting…" until the connection came back. Offline, it fails, and the dialog says so.
    networkMode: "always",
    mutationFn: async (body) =>
      authedPost<RewardsApprovalClaim>(rewardsServiceUrls.approvalRejection(claimNo), await getToken(), body),
    onSuccess: async (claim) => {
      refreshLists();
      if (!claim?.claimNo) return refreshClaim();
      // A claim read sent before the rejection can still be on its way, with the claim as it was. It is cancelled
      // first, or its late answer would replace the rejected claim and bring the Reject button back.
      await client.cancelQueries({ queryKey: claimKey });
      client.setQueryData(claimKey, claim);
    },
    onError: (err) => {
      if (!isStaleDecision(err)) return;
      refreshLists();
      return refreshClaim();
    },
  });
}
