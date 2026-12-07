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

import type { FC } from "react";
import { Box } from "@wso2/oxygen-ui";
import { PageTitle } from "@components/perspective-landing/PerspectiveLanding";
import type { ApprovalsTab } from "../rewardsAdminItems";

interface ApprovalsPageProps {
  /** Which list the page shows; the routes pass it from the address. */
  readonly tab: ApprovalsTab;
}

/**
 * The Approvals screen. The lists arrive in a later task; this holds the routes' place until then, and
 * takes the tab they already pass without reading it.
 */
const ApprovalsPage: FC<ApprovalsPageProps> = () => (
  <Box>
    <PageTitle label="Approvals" />
  </Box>
);

export default ApprovalsPage;
