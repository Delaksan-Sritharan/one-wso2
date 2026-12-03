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

// Wire shapes of ISAC's /companies endpoints, snake_case as ISAC returns them.

/** One row of GET /companies. */
export interface IsacCompany {
  id: number;
  canonical_name: string;
  domain?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  employees?: number | null;
  employees_range?: string | null;
  annual_revenue?: number | null;
  sector?: string | null;
  industry_group?: string | null;
  industry?: string | null;
  sub_industry?: string | null;
  naics_industry?: string | null;
  region?: string | null;
  exclude_from_ads?: boolean;
  description?: string | null;
  founded_year?: number | null;
  tech_stack?: string[] | null;
  funding_stage?: string | null;
  linkedin_url?: string | null;
  enrichment_status?: string | null;
  updated_at?: string | null;
  intent_score?: number | null;
  awareness_score?: number | null;
  funnel_stage?: string | null;
  buying_stage?: string | null;
  score_trend?: "up" | "down" | "flat" | null;
  intent_delta?: number | null;
  g2_pageviews?: number | null;
  li_clicks?: number | null;
  li_impressions?: number | null;
  pardot_lead_count?: number | null;
  cert_count?: number | null;
  sf_account_count?: number | null;
}

export interface IsacCompanyPage {
  items: IsacCompany[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

/** GET /companies/counts — only the pipeline is used here. */
export interface IsacCompanyCounts {
  funnel?: Partial<Record<string, number>>;
}

/** A source record. Typed only where the page derives a value from it. */
export type SourceRecord = { id: number } & Record<string, unknown>;

export interface G2IntentRecord extends SourceRecord {
  last_seen?: string | null;
  buying_stage?: string | null;
  activity_level?: string | number | null;
  total_pageviews?: number | null;
  pricing_pageviews?: number | null;
  comparison_pageviews?: number | null;
  competitive_signals?: number | null;
  company_employees?: number | null;
  annual_revenue?: number | null;
}

export interface G2VisitRecord extends SourceRecord {
  last_seen?: string | null;
  total_pageviews?: number | null;
  company_employees?: number | null;
  annual_revenue?: number | null;
  company_industry?: string | null;
}

export interface SfAccountRecord extends SourceRecord {
  sf_account_id?: string | null;
  account_life_cycle?: string | null;
  rating?: string | null;
  region_bucket?: string | null;
}

/** GET /companies/{id}/profile. Each list holds at most `section_limit` newest rows; `source_counts` are the true totals. */
export interface IsacCompanyProfile extends IsacCompany {
  source_mappings: { id: number; source_system: string; source_company_name?: string | null }[];
  source_counts: {
    sf_accounts: number;
    certifications: number;
    pardot_leads: number;
    pardot_snapshots: number;
    linkedin: number;
    g2_visits: number;
    g2_intent: number;
    contacts: number;
  };
  section_limit?: number | null;
  sf_accounts: SfAccountRecord[];
  certifications: SourceRecord[];
  pardot_leads: SourceRecord[];
  pardot_snapshots: (SourceRecord & { snapshot_date?: string | null; prospects_count?: number | null })[];
  linkedin_stats: (SourceRecord & { impressions?: number | null; clicks?: number | null })[];
  g2_visits: G2VisitRecord[];
  g2_intent: G2IntentRecord[];
}

export interface IsacEngagementAd {
  name: string | null;
  status: string | null;
  impressions: number;
  clicks: number;
  ctr: number;
  spent: number;
  ad_url: string | null;
}

export interface IsacEngagementCampaign {
  campaign_name: string | null;
  impressions: number;
  clicks: number;
  ctr: number;
  spent: number;
  first_date: string | null;
  last_date: string | null;
  ad_format: string | null;
  objective_type: string | null;
  status: string | null;
  campaign_url: string | null;
  ads: IsacEngagementAd[];
}

/** GET /companies/{id}/engagement. */
export interface IsacCompanyEngagement {
  company_id: number;
  g2: {
    total_pageviews: number;
    buying_stage: string | null;
    activity_level: string | null;
    last_seen: string | null;
    products: { product: string; pageviews: number; buying_stage: string | null }[];
    signals: { key: string; label: string; views: number }[];
    top_pages: { title: string | null; type: string | null; url: string | null; views: number; date: string | null }[];
    intent_topics: string[];
  };
  linkedin: {
    total_impressions: number;
    total_clicks: number;
    ctr: number;
    campaigns: IsacEngagementCampaign[];
  };
}

/** GET /company-enrichment/company/{id}. */
export interface IsacCompanyEnrichment {
  enrichments: {
    id: number;
    source: string;
    status: string;
    provided_fields: string[];
    confidence: string;
    enriched_at?: string | null;
  }[];
  fields_filled: number;
  fields_total: number;
}

/** GET/POST/DELETE /companies/{id}/follow. */
export interface IsacFollowStatus {
  company_id: number;
  following: boolean;
  follower_count: number;
}
