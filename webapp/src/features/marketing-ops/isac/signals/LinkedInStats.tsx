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

import { useState } from "react";
import { Box, MenuItem, Tab, Tabs, TextField } from "@wso2/oxygen-ui";
import { isacServiceUrls as urls } from "@config/apiConfig";
import { LINKEDIN_COMPANY_COLUMNS, LINKEDIN_JOB_TITLE_COLUMNS, type SignalRow } from "./signalColumns";
import SignalTable from "./SignalTable";
import { useLinkedInStatCampaigns } from "./useSignals";

const BY_REPORT_DATE = { field: "report_date", dir: "desc" } as const;

export default function LinkedInStats() {
  const [view, setView] = useState(0);
  const [campaignId, setCampaignId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const campaigns = useLinkedInStatCampaigns();

  const params: Record<string, string> = {};
  if (campaignId) params.campaign_id = campaignId;
  if (from) params.date_from = from;
  if (to) params.date_to = to;

  const filters = (
    <>
      <TextField
        select
        size="small"
        label="Campaign"
        value={campaignId}
        onChange={(e) => setCampaignId(e.target.value)}
        sx={{ minWidth: 220, maxWidth: 320 }}
        slotProps={{ select: { MenuProps: { slotProps: { paper: { sx: { maxHeight: 360 } } } } } }}
      >
        <MenuItem value="">All campaigns</MenuItem>
        {(campaigns.data ?? []).map((c) => (
          <MenuItem key={c.id} value={String(c.id)}>
            {c.name}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        type="date"
        size="small"
        label="From"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: to || undefined } }}
      />
      <TextField
        type="date"
        size="small"
        label="To"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from || undefined } }}
      />
    </>
  );

  return (
    <Box>
      <Tabs value={view} onChange={(_e, v: number) => setView(v)} sx={{ mb: 2 }}>
        <Tab label="By job title" />
        <Tab label="By company" />
      </Tabs>
      {view === 0 ? (
        <SignalTable<SignalRow>
          label="LinkedIn stats by job title"
          url={urls.signals.linkedinJobTitleStats}
          columns={LINKEDIN_JOB_TITLE_COLUMNS}
          defaultSort={BY_REPORT_DATE}
          params={params}
          toolbar={filters}
        />
      ) : (
        <SignalTable<SignalRow>
          label="LinkedIn stats by company"
          url={urls.signals.linkedinCompanyStats}
          columns={LINKEDIN_COMPANY_COLUMNS}
          defaultSort={BY_REPORT_DATE}
          params={params}
          toolbar={filters}
          region
        />
      )}
    </Box>
  );
}
