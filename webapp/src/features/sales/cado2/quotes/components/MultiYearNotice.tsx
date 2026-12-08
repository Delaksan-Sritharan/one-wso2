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
import { isCado2MultiYearNoticeOn } from "@config/apiConfig";

/**
 * Asks the user to contact RevOps and Deal Desk about a multi-year quote.
 * Shown only for two or more years, and only while the environment turns it
 * on (ONE_WSO2_CADO2_MULTI_YEAR_NOTICE).
 */
export default function MultiYearNotice({ yearCount, sx }: { yearCount: number; sx?: SxProps<Theme> }): JSX.Element | null {
  if (yearCount < 2 || !isCado2MultiYearNoticeOn()) return null;
  return (
    <Alert severity="warning" aria-label="Multi-year deal" sx={sx}>
      <AlertTitle>Multi-year deal</AlertTitle>
      For now, please contact RevOps and Deal Desk before creating or submitting a multi-year deal, as additional coordination is required.
    </Alert>
  );
}
