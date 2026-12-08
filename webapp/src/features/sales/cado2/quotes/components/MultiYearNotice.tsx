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
import { Alert, AlertTitle, type SxProps, type Theme } from "@wso2/oxygen-ui";
import { useFeatureFlags } from "@features/sales/cado2/quotes/api/useQuoteApi";

/**
 * The multi-year notice: shown only for two or more years, and only while
 * the CPQ backend turns it on (CPQ_MULTI_YEAR_NOTICE, read from GET
 * /feature-flags; D193), in the backend's wording (CPQ_MULTI_YEAR_NOTICE_TEXT).
 * Hidden while that loads or fails, a failed re-read included (its earlier
 * answer isn't trusted). Named for screen readers by its title, or its
 * message without one.
 */
export default function MultiYearNotice({ yearCount, sx }: { yearCount: number; sx?: SxProps<Theme> }): JSX.Element | null {
  const flags = useFeatureFlags();
  const notice = flags.data?.multiYearNotice;
  if (yearCount < 2 || flags.isError || !notice?.message) return null;
  return (
    <Alert severity="warning" aria-label={notice.title || notice.message} sx={sx}>
      {notice.title ? <AlertTitle>{notice.title}</AlertTitle> : null}
      {notice.message}
    </Alert>
  );
}
