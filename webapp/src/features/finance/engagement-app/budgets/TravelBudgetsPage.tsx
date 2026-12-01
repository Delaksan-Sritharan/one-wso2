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

import type { JSX } from "react";
import { Navigate, useSearchParams } from "react-router";
import { MenuItem, TextField } from "@wso2/oxygen-ui";
import { useBudgetSummary } from "../api/budgetApi";
import { useEngagementAccess } from "../api/useEngagementUserInfo";
import { fmtDate } from "../model/format";
import { beforeGoLive } from "./budgetFormat";
import { GoLiveReadiness, ServerGoLiveHint } from "./GoLive";
import EaPage from "../components/EaPage";
import { Failed, ListCard } from "../components/ListCard";
import { engagementPaths } from "../engagementPaths";
import { BudgetGuideLink, HowLineIsChosen } from "./BudgetHelp";
import BudgetSummaryTable from "./BudgetSummaryTable";

export function TravelBudgetsIndex(): JSX.Element {
  return <Navigate to={engagementPaths.budgets("overview")} replace />;
}

/** Travel Budgets: what each budget line of the year has, spent, still to come and left. */
export default function TravelBudgetsPage(): JSX.Element {
  const [params, setParams] = useSearchParams();
  // Only a whole year reaches the request: anything else in the address is ignored.
  const asked = Number(params.get("year"));
  const requested = Number.isInteger(asked) && asked >= 2000 && asked <= 2100 ? asked : undefined;
  const summary = useBudgetSummary(requested);
  const { budgetAdmin, budgetsInfo } = useEngagementAccess();
  const before = beforeGoLive(budgetsInfo);
  const year = requested ?? summary.data?.year;
  const years = summary.data?.years ?? [];
  return (
    <EaPage
      title="Travel Budgets"
      subtitle={
        <>
          Travel spend against each budget line for the year. <HowLineIsChosen startsOn={before ? fmtDate(budgetsInfo?.effectiveFrom) : undefined} docsUrl={budgetsInfo?.docsUrl} /> <BudgetGuideLink docsUrl={budgetsInfo?.docsUrl} />
        </>
      }
      actions={
        years.length > 1 ? (
          <TextField
            select
            size="small"
            label="Year"
            value={String(year ?? "")}
            onChange={(e) =>
              setParams((p) => {
                const next = new URLSearchParams(p);
                next.set("year", e.target.value);
                return next;
              })
            }
            sx={{ minWidth: 110 }}
          >
            {years.map((y) => (
              <MenuItem key={y} value={String(y)}>
                {y}
              </MenuItem>
            ))}
          </TextField>
        ) : null
      }
    >
      <ListCard>
        {budgetAdmin ? <GoLiveReadiness /> : null}
        <ServerGoLiveHint />
        {summary.isError ? (
          <Failed what="the travel budgets" error={summary.error} onRetry={() => void summary.refetch()} retrying={summary.isFetching} />
        ) : (
          <BudgetSummaryTable summary={summary.data} showAwaiting={!before} />
        )}
      </ListCard>
    </EaPage>
  );
}
