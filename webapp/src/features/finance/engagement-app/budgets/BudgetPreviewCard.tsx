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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { useEffect, type JSX } from "react";
import { Alert, Box, Skeleton, Typography } from "@wso2/oxygen-ui";
import { useDebouncedValue } from "@hooks/useDebouncedValue";
import { useBudgetPreview, type BudgetPreview } from "../api/budgetApi";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { utcStamp } from "../dashboard/travelCosts/costFormat";
import { DelayedSkeleton } from "../components/EaSkeletons";
import BudgetMeter, { BudgetLegend } from "./BudgetMeter";
import { HowLineIsChosen } from "./BudgetHelp";
import { InformTravelTeam } from "./InformTravelTeam";
import { fmtDate } from "../model/format";
import { beforeGoLive, usd } from "./budgetFormat";
import { GoLiveHint } from "./GoLive";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const typicalBasis = (t: NonNullable<BudgetPreview["typicalCost"]>, country: string): string =>
  t.basis === "country" ? `Based on ${t.sampleSize} past trips` : t.basis === "global" ? `Based on all countries, few past trips to ${country}` : "No past trips to compare";

/**
 * The travel budget under "Travel Required?": the line that comes from the allocation type, what it has left and a typical trip cost. Nothing here can be
 * changed, because the allocation type decides the line. `creates` is whether saving now creates a travel request (a confirmed allocation), which is when the
 * budget is decided.
 */
export default function BudgetPreviewCard({
  engagementId,
  travellerEmail,
  startDate,
  endDate,
  action = "add",
  creates = true,
  allocationTypeId,
  onBlockedChange,
}: {
  readonly engagementId: string;
  readonly travellerEmail: string;
  readonly startDate: string;
  readonly endDate: string;
  /** What the person can still do, as the dialog words it: add the allocation, or confirm it (a status change). */
  readonly action?: "add" | "confirm";
  /** False for a tentative allocation: no travel request, so no budget decision yet. */
  readonly creates?: boolean;
  /** The allocation type, so the Travel Team can be told when it has no budget line. */
  readonly allocationTypeId?: string;
  /** Called with true while the card says the allocation cannot be added because the type has no budget line. */
  readonly onBlockedChange?: (blocked: boolean) => void;
}): JSX.Element {
  const still = action === "confirm" ? "You can still confirm it." : "You can still add the allocation.";
  const dates = useDebouncedValue(`${startDate}|${endDate}`, 300);
  const [start, end] = dates.split("|");
  const ok = (a: string, b: string) => DATE.test(a) && DATE.test(b) && b >= a;
  const preview = useBudgetPreview({ engagementId, travellerEmail, startDate: start, endDate: end }, ok(start, end));
  const data = preview.data;
  const settling = dates !== `${startDate}|${endDate}`;
  // Once budget approval has started, an allocation that needs travel cannot be added while its type has no line.
  const blocked = Boolean(data && data.inScope && !data.notActive && data.noLine && !beforeGoLive(data.goLive) && creates);
  useEffect(() => {
    onBlockedChange?.(blocked);
    return () => onBlockedChange?.(false);
  }, [blocked, onBlockedChange]);
  return (
    <Box sx={{ gridColumn: "1 / -1", minWidth: 0, maxWidth: "100%", boxSizing: "border-box", overflowWrap: "anywhere", border: 1, borderColor: "divider", borderRadius: 1.5, p: 2 }}>
      <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600, mb: 1.25 }}>
        Travel Budget
      </Typography>
      {!ok(startDate, endDate) ? (
        <Typography variant="body2" color="text.secondary">
          Choose valid dates to see the travel budget.
        </Typography>
      ) : preview.isError ? (
        <Typography variant="body2" color="text.secondary">
          {`Budget details could not be loaded. ${still}`}
        </Typography>
      ) : settling || !data ? (
        <DelayedSkeleton minHeight={196}>
          {[40, 20, 44, 44, 44].map((h, i) => (
            <Skeleton key={i} variant="text" height={h} sx={{ transform: "none", mb: i === 1 ? 1.5 : 0.5 }} />
          ))}
        </DelayedSkeleton>
      ) : data.notActive ? (
        <Typography variant="body2" color="text.secondary">
          Travel budgets are not active right now.
        </Typography>
      ) : !data.inScope ? (
        <Typography variant="body2" color="text.secondary">
          No travel budget applies to trips starting on this date.
        </Typography>
      ) : (
        <>
          <GoLiveHint goLive={data.goLive} />
          <Body p={data} asOf={preview.dataUpdatedAt} still={still} creates={creates} engagementId={engagementId} allocationTypeId={allocationTypeId} />
        </>
      )}
    </Box>
  );
}

function Body({ p, asOf, still, creates, engagementId, allocationTypeId }: { p: BudgetPreview; asOf?: number; still: string; creates: boolean; engagementId: string; allocationTypeId?: string }): JSX.Element {
  const docsUrl = useEngagementAccess().budgetsInfo?.docsUrl;
  // Before go-live the figures are information only: nothing is held and no owner is asked.
  const before = beforeGoLive(p.goLive);
  const typical = p.typicalCost;
  const country = p.country || "this country";
  const fig = p.line;
  const tripUsd = typical?.usd;
  const short = fig !== undefined && tripUsd !== undefined && tripUsd > fig.leftUsd;
  const headline = fig
    ? fig.leftUsd >= 0
      ? `${usd(fig.leftUsd)} left of ${usd(fig.budgetUsd)}`
      : `${usd(-fig.leftUsd)} over ${usd(fig.budgetUsd)}`
    : undefined;
  const basis = typical ? typicalBasis(typical, country) : undefined;
  if (p.noLine || !fig)
    return (
      <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1.5 }}>
        {before ? (
          <Alert severity="info">The allocation type has no budget line yet. Set one before budget approval starts.</Alert>
        ) : creates ? (
          <>
            <Alert severity="warning">This allocation type has no budget line yet, so an allocation that needs travel cannot be added.</Alert>
            {allocationTypeId ? <InformTravelTeam allocationTypeId={allocationTypeId} engagementId={engagementId} /> : null}
          </>
        ) : (
          <>
            <Alert severity="warning">This allocation type has no budget line yet, so this allocation cannot be confirmed until one is set.</Alert>
            {allocationTypeId ? <InformTravelTeam allocationTypeId={allocationTypeId} engagementId={engagementId} /> : null}
          </>
        )}
        <Box><HowLineIsChosen docsUrl={docsUrl} startsOn={before ? fmtDate(p.goLive.effectiveFrom) : undefined} /></Box>
      </Box>
    );
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1.5 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: 2 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{fig.name}</Typography>
        <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>{headline ?? ""}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ flexBasis: "100%" }}>From the allocation type</Typography>
      </Box>
      <BudgetMeter label={fig.name} budget={fig.budgetUsd} spent={fig.spentUsd} committed={fig.committedUsd} trip={tripUsd} />
      <BudgetLegend spent={fig.spentUsd} committed={fig.committedUsd} trip={tripUsd} caption={basis} />
      {asOf ? <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>As of {utcStamp(new Date(asOf).toISOString())}</Typography> : null}
      <Box><HowLineIsChosen docsUrl={docsUrl} startsOn={before ? fmtDate(p.goLive.effectiveFrom) : undefined} /></Box>
      {!creates ? (
        <Alert severity="info">The budget is decided when the allocation is confirmed.</Alert>
      ) : p.approvalRequired && !before ? (
        <Alert severity="info">The budget owner approves this trip first. The travel request is created after that.</Alert>
      ) : null}
      {creates && short ? <Alert severity="warning">{`This line may not cover a typical trip to ${country}. ${still}`}</Alert> : null}
    </Box>
  );
}
