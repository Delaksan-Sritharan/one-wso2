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

import { useMemo } from "react";
import { Typography } from "@wso2/oxygen-ui";
import PerspectiveHeader from "@components/perspective-header/PerspectiveHeader";
import { useAsgardeoUser } from "@hooks/useAsgardeoUser";
import { salesDashboardDate, salesGreeting } from "../util/salesGreeting";

/**
 * Sales → Dashboard: where Sales opens while the `salesDashboard` flag is on.
 *
 * It is deliberately not inside SalesShell. The shell turns the Echo backend's refusal into a
 * no-access screen for the whole page, and the dashboard has sections that do not depend on Echo.
 * Each section asks its own backend and handles its own states.
 */
export default function SalesDashboardPage() {
  const { givenName } = useAsgardeoUser();
  const now = useMemo(() => new Date(), []);
  return (
    <>
      <PerspectiveHeader title={salesGreeting(now, givenName)} subtitle={salesDashboardDate(now)} />
      <Typography color="text.secondary" sx={{ mt: 2 }}>
        Your deals, calls and Flight Deck will be here.
      </Typography>
    </>
  );
}
