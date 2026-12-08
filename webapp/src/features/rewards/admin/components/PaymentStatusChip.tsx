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

import type { JSX } from "react";
import { alpha, Chip } from "@wso2/oxygen-ui";
import { CheckIcon, ClockIcon, XIcon, type LucideIcon } from "@wso2/oxygen-ui-icons-react";
import type { RewardsPaymentStatus } from "@features/rewards/api/rewardsTypes";
import { PAYMENT_STATUS_LABELS } from "../util/paymentsView";

const ICON_SIZE = 14;

interface Look {
  readonly tone: "warning" | "error" | "success";
  readonly icon: LucideIcon;
}

/**
 * Each status's colour and mark (its word is `PAYMENT_STATUS_LABELS`, which the filter shares). The mark differs as
 * well as the colour, so colour is never the only signal.
 */
const LOOK: Readonly<Record<RewardsPaymentStatus, Look>> = {
  PENDING: { tone: "warning", icon: ClockIcon },
  FAILED: { tone: "error", icon: XIcon },
  PAID: { tone: "success", icon: CheckIcon },
};

/**
 * A payment's state as a mark and a word: Pending, Failed or Paid. Outlined with a 10% tint of its own colour, as
 * the claim's status chip is: a filled accent would fail contrast.
 */
export default function PaymentStatusChip({ status }: { readonly status: RewardsPaymentStatus }): JSX.Element {
  const { tone, icon: Icon } = LOOK[status];
  return (
    <Chip
      size="small"
      variant="outlined"
      color={tone}
      icon={<Icon size={ICON_SIZE} aria-hidden="true" />}
      label={PAYMENT_STATUS_LABELS[status]}
      sx={(theme) => ({ bgcolor: alpha(theme.palette[tone].main, 0.1) })}
    />
  );
}
