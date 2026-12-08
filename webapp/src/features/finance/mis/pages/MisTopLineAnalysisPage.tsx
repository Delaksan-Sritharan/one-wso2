/*
 * Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
 *
 * WSO2 LLC. licenses this file to you under the Apache License,
 * Version 2.0 (the "License"); you may not use this file except
 * in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */

import { Navigate, NavLink, Route, Routes, useLocation } from "react-router";
import { Box, Tab, Tabs, Typography } from "@wso2/oxygen-ui";
import { useDocumentTitle } from "@hooks/useDocumentTitle";
import { misPaths } from "@constants/misApps";
import MisShell from "../components/MisShell";
import { MIS_TOP_LINE_TABS } from "../util/misTopLineTabs";

const TITLE = "Top Line Analysis";

const tabPath = (slug: string) => `${misPaths.topLineAnalysis}/${slug}`;

export default function MisTopLineAnalysisPage() {
  useDocumentTitle(TITLE);

  return (
    <MisShell gateId="mis-top-line" title={TITLE}>
      <TopLineTabs />
    </MisShell>
  );
}

function TopLineTabs() {
  const { pathname } = useLocation();
  const active = MIS_TOP_LINE_TABS.find(({ slug }) => pathname.startsWith(tabPath(slug)));

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box component="nav" aria-label="Top Line Analysis views" sx={{ borderBottom: 1, borderColor: "divider", mb: 2 }}>
        <Tabs value={active ? tabPath(active.slug) : false} variant="scrollable" scrollButtons="auto">
          {MIS_TOP_LINE_TABS.map(({ slug, label }) => (
            <Tab key={slug} value={tabPath(slug)} label={label} component={NavLink} to={tabPath(slug)} />
          ))}
        </Tabs>
      </Box>
      <Routes>
        {MIS_TOP_LINE_TABS.map(({ slug, label }) => (
          <Route
            key={slug}
            path={`${slug}/*`}
            element={<Typography color="text.secondary">{label} is not available yet.</Typography>}
          />
        ))}
        <Route path="*" element={<Navigate to={tabPath(MIS_TOP_LINE_TABS[0].slug)} replace />} />
      </Routes>
    </Box>
  );
}
