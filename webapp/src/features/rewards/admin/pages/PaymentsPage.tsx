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
import { Box, Typography } from "@wso2/oxygen-ui";
import { useDocumentTitle } from "@hooks/useDocumentTitle";

/**
 * `/people-ops/rewards/payments`: People Operations' payments, for the coins owed to approved claims. This is the
 * screen's heading and address; its list, filters, treasury strip and Retry arrive with the next change.
 */
export default function PaymentsPage(): JSX.Element {
  useDocumentTitle("Payments · Rewards");
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <Box>
        <Typography variant="overline" color="text.secondary" component="p" sx={{ lineHeight: 1.5, m: 0 }}>
          Rewards
        </Typography>
        <Typography component="h1" variant="h5" sx={{ mb: 0.5, mt: 0 }}>
          Payments
        </Typography>
      </Box>
    </Box>
  );
}
