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

import { Link as RouterLink, useParams, useSearchParams } from "react-router";
import { Alert, Box, Button, Chip, CircularProgress, Link, Tooltip, Typography } from "@wso2/oxygen-ui";
import { ArrowLeft, Bell, BellRing, ExternalLink } from "@wso2/oxygen-ui-icons-react";
import ErrorNotice from "@components/error-notice/ErrorNotice";
import RoutedTabs from "@components/routed-tabs/RoutedTabs";
import { HttpError } from "@api/http";
import { salesforceRecordUrl } from "@config/apiConfig";
import IsacShell from "../components/IsacShell";
import { CompanyStageChip } from "../dashboard/DashboardParts";
import { RecordHistory } from "../leads/LeadHistory";
import { isacErrorMessage } from "../lib/isacError";
import { isacCompanyUrl } from "../lib/isacLinks";
import { formatDate, formatLocation, httpUrl } from "../lib/leadFormat";
import CompanyEngagement from "./CompanyEngagement";
import CompanyOverview from "./CompanyOverview";
import CompanySources from "./CompanySources";
import { COMPANIES_PATH, backToCompanies } from "./companyFilters";
import type { IsacCompanyProfile } from "./companyTypes";
import { useIsacCompanyFollow, useIsacCompanyProfile, useSetIsacCompanyFollow } from "./useCompanies";

export type CompanyTab = "overview" | "engagement" | "sources" | "history";

export default function IsacCompanyDetailPage({ tab }: { tab: CompanyTab }) {
  return (
    <IsacShell title="Company" hideHeader>
      <CompanyDetail tab={tab} />
    </IsacShell>
  );
}

function CompanyDetail({ tab }: { tab: CompanyTab }) {
  const rawId = useParams().companyId ?? "";
  const validId = /^[1-9]\d*$/.test(rawId);
  const companyId = validId ? Number(rawId) : NaN;
  const profile = useIsacCompanyProfile(companyId);
  const [search] = useSearchParams();

  const back = (
    <Button component={RouterLink} to={backToCompanies(search.get("back"))} size="small" startIcon={<ArrowLeft size={16} />} sx={{ mb: 1 }}>
      Companies
    </Button>
  );
  const missing = (
    <Box>
      {back}
      <Typography variant="body2">This company doesn't exist in ISAC.</Typography>
    </Box>
  );

  // Checked first: the query never runs for an id that isn't a positive whole number, so it would spin forever.
  if (!validId) return missing;
  if (profile.isPending) return <CircularProgress size={22} />;
  if (profile.isError) {
    if (profile.error instanceof HttpError && profile.error.status === 404) return missing;
    return (
      <Box>
        {back}
        <ErrorNotice onRetry={() => void profile.refetch()} retrying={profile.isFetching}>
          Couldn't load the company. {isacErrorMessage(profile.error)}
        </ErrorNotice>
      </Box>
    );
  }

  const p = profile.data;
  const sc = p.source_counts;
  const sourceTotal = sc.sf_accounts + sc.certifications + sc.pardot_leads + sc.linkedin + sc.g2_visits + sc.g2_intent;
  const tabs = [
    { segment: "", label: "Overview" },
    { segment: "engagement", label: "Engagement" },
    { segment: "sources", label: `Source data (${sourceTotal.toLocaleString()})` },
    { segment: "history", label: "History" },
  ];

  return (
    <Box>
      {back}
      <Header profile={p} />
      <RoutedTabs basePath={`${COMPANIES_PATH}/${p.id}`} tabs={tabs} ariaLabel="Company sections" keepSearchParams={["back"]} />
      <Box sx={{ mt: 2 }}>
        {tab === "overview" && <CompanyOverview profile={p} />}
        {tab === "engagement" && <CompanyEngagement companyId={p.id} />}
        {tab === "sources" && <CompanySources profile={p} />}
        {tab === "history" && <RecordHistory entity="company" id={p.id} />}
      </Box>
    </Box>
  );
}

function Header({ profile: p }: { profile: IsacCompanyProfile }) {
  const website = p.domain ? httpUrl(`https://${p.domain}`) : null;
  const linkedin = httpUrl(p.linkedin_url);
  const sfUrl = p.sf_accounts[0]?.sf_account_id ? salesforceRecordUrl("Account", p.sf_accounts[0].sf_account_id) : null;
  const isacUrl = isacCompanyUrl(p.id);
  const location = formatLocation(p.city, p.state, p.country);
  const updated = formatDate(p.updated_at);

  return (
    <Box sx={{ mb: 1 }}>
      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start" }}>
        <Box sx={{ flex: "1 1 320px", minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography component="h2" variant="h5">
              {p.canonical_name}
            </Typography>
            <CompanyStageChip stage={p.funnel_stage ?? "known"} />
            {p.enrichment_status === "enriched" && <Chip size="small" color="success" variant="outlined" label="Enriched" />}
            {p.enrichment_status === "partial" && <Chip size="small" color="warning" variant="outlined" label="Partly enriched" />}
            {p.exclude_from_ads && <Chip size="small" color="error" variant="outlined" label="Excluded from ads" />}
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: 0.5, flexWrap: "wrap" }}>
            {website && (
              <Link href={website} target="_blank" rel="noopener noreferrer" underline="hover" variant="body2">
                {p.domain}
              </Link>
            )}
            {linkedin && (
              <Link href={linkedin} target="_blank" rel="noopener noreferrer" underline="hover" variant="body2">
                LinkedIn
              </Link>
            )}
            {location && (
              <Typography variant="body2" color="text.secondary">
                {location}
              </Typography>
            )}
            {p.industry && <Chip size="small" variant="outlined" label={p.industry} />}
          </Box>
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 0.5 }}>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "flex-end" }}>
            <FollowButton companyId={p.id} />
            {sfUrl && (
              <Button size="small" variant="outlined" href={sfUrl} target="_blank" rel="noopener noreferrer" startIcon={<ExternalLink size={14} />}>
                Open in Salesforce
              </Button>
            )}
            {isacUrl && (
              <Tooltip title="Enrichment, contacts, ad exclusion and Salesforce push are still in ISAC." describeChild>
                <Button size="small" variant="outlined" href={isacUrl} target="_blank" rel="noopener noreferrer" startIcon={<ExternalLink size={14} />}>
                  Open in ISAC
                </Button>
              </Tooltip>
            )}
          </Box>
          {updated && (
            <Typography variant="caption" color="text.secondary">
              Last updated {updated}
            </Typography>
          )}
        </Box>
      </Box>
      {p.description && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, maxWidth: 900 }}>
          {p.description}
        </Typography>
      )}
    </Box>
  );
}

function FollowButton({ companyId }: { companyId: number }) {
  const status = useIsacCompanyFollow(companyId);
  const setFollow = useSetIsacCompanyFollow(companyId);
  const following = status.data?.following ?? false;
  const count = status.data?.follower_count ?? 0;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
      <Tooltip
        title={
          following
            ? "You're emailed when this account's stage moves up. Click to unfollow."
            : "Follow to be emailed when this account's stage moves up."
        }
      >
        <span>
          <Button
            size="small"
            variant={following ? "outlined" : "contained"}
            startIcon={setFollow.isPending ? <CircularProgress size={14} color="inherit" /> : following ? <BellRing size={14} /> : <Bell size={14} />}
            disabled={!status.data || setFollow.isPending}
            aria-pressed={following}
            onClick={() => setFollow.mutate(!following)}
          >
            {following ? "Following" : "Follow"}
            {count > 0 && ` · ${count}`}
          </Button>
        </span>
      </Tooltip>
      {(status.isError || setFollow.isError) && (
        <Alert severity="error" sx={{ mt: 0.5, py: 0 }}>
          {setFollow.isError ? "Couldn't update the follow." : "Couldn't load the follow."}{" "}
          {isacErrorMessage(setFollow.error ?? status.error)}
        </Alert>
      )}
    </Box>
  );
}
