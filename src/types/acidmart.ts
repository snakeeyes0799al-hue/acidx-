export interface ProductImage {
  id: number;
  product_id: number;
  view_type: 'front' | 'back' | 'close-up' | 'lifestyle' | string;
  file_path: string;
  original_filename: string;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  selling_price: number;
  production_cost: number;
  profit_margin: number;
  product_url: string;
  available_sizes: string;
  clothing_type: string;
  category: string;
  tags: string;
  created_at: string;
  updated_at: string;
  images: ProductImage[];
}

export interface BrandKit {
  id: number;
  brand_name: string;
  logo_path: string;
  primary_color: string;
  secondary_color: string;
  brand_fonts: string;
  brand_voice: string;
  brand_description: string;
  website_url: string;
  social_urls: {
    instagram?: string;
    tiktok?: string;
    youtube?: string;
    pinterest?: string;
  };
  default_cta: string;
  default_language: string;
  analytics_ga_id: string;
  google_ads_conversion_id: string;
  meta_pixel_id: string;
  utm_defaults: {
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
  };
  updated_at: string;
}

export interface AdMetrics {
  impressions: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
  ctr: number;
  conversion_rate: number;
  cpc: number;
  cpa: number;
  roas: number;
}

export interface PerformanceRecord {
  id: number;
  campaign_id: number | null;
  ab_test_id: number | null;
  creative_name: string;
  recorded_date: string;
  impressions: number;
  clicks: number;
  website_visits: number;
  add_to_carts: number;
  purchases: number;
  spend: number;
  revenue: number;
  data_source: 'actual' | 'manual' | 'estimated' | string;
  notes: string;
  metrics: AdMetrics;
}

export interface Campaign {
  id: number;
  campaign_name: string;
  product_id: number | null;
  objective: string;
  target_audience: string;
  platform: string;
  description: string;
  budget: number;
  start_date: string;
  end_date: string;
  destination_url: string;
  selected_creative: string;
  status: 'Draft' | 'Ready' | 'Active' | 'Paused' | 'Completed';
  data_origin: string;
  created_at: string;
}

export interface AdvertisingProject {
  id: number;
  folder_name: string;
  project_name: string;
  product_id: number | null;
  project_type: string;
  status: string;
  notes: string;
  payload_json: string;
  created_at: string;
  updated_at: string;
}

export interface DashboardSummary {
  total_products: number;
  total_projects: number;
  image_ads_generated: number;
  video_ads_generated: number;
  campaigns_created: number;
  total_impressions: number;
  total_clicks: number;
  avg_ctr: number;
  total_conversions: number;
  total_spend: number;
  total_revenue: number;
  roas: number;
  best_performing_creative: {
    creative_name: string;
    ctr: number;
    roas: number;
    purchases: number;
    data_source: string;
  } | null;
  recent_projects: AdvertisingProject[];
  recent_campaigns: Campaign[];
  records: PerformanceRecord[];
}

export interface CopywriterResult {
  brand_name: string;
  product_name: string;
  platform: string;
  objective: string;
  tone: string;
  headlines: string[];
  primary_texts: string[];
  product_descriptions: string[];
  instagram_caption: string;
  facebook_caption: string;
  pinterest_description: string;
  youtube_description: string;
  google_ads_headlines: string[];
  google_ads_descriptions: string[];
  slogans: string[];
  video_script: string[];
  voiceover_script: string;
  ctas: string[];
  hashtags: string;
}

export interface CreativeConcept {
  concept_code: string;
  concept_name: string;
  headline: string;
  marketing_message: string;
  visual_arrangement: string;
  cta_text: string;
  angle: string;
  heuristic_score: number;
  checks: {
    visual_consistency: string;
    product_visibility: string;
    text_readability: string;
  };
}

export interface HookAnalysis {
  headline: string;
  disclaimer: string;
  total_score: number;
  criteria: Record<string, { score: number; max: number }>;
  explanations: string[];
  improved_alternatives: string[];
}

export interface CtaOption {
  cta_text: string;
  word_count: number;
  heuristic_clarity: number;
  urgency_index: number;
  brand_fit: number;
  best_stage: string;
}

export interface CompetitorAnalysis {
  id: number;
  competitor_name: string;
  screenshot_path: string;
  dominant_colors_json: string;
  layout_notes: string;
  typography_notes: string;
  visual_hierarchy: string;
  headline_structure: string;
  marketing_angle: string;
  cta_placement: string;
  acidmart_recommendation: string;
  created_at: string;
}

export interface AbWinnerResult {
  status: 'insufficient_data' | 'low_sample_warning' | 'winner_detected';
  message: string;
  creatives?: Array<AdMetrics & { creative_name: string; sufficient_sample: boolean }>;
  recommendations: Record<string, AdMetrics & { creative_name: string }>;
}

export interface ProfitResult {
  gross_profit_per_unit: number;
  net_contribution_per_sale_before_ads: number;
  total_ad_cost: number;
  break_even_ad_cost_per_sale: number;
  cac: number;
  net_profit_after_ads: number;
  roas: number;
  break_even_roas: number;
  warnings: string[];
}

export interface CalendarEntry {
  id: number;
  title: string;
  entry_type: string;
  platform: string;
  scheduled_date: string;
  reminder_note: string;
  progress_status: string;
  campaign_id: number | null;
}

export interface VideoProject {
  id: number;
  product_id: number | null;
  title: string;
  aspect_ratio: string;
  scenes_json: string;
  audio_path: string;
  audio_license_confirmed: number;
  status: string;
  output_path: string;
  error_message: string;
  created_at: string;
}

export type StudioModuleId =
  | 'dashboard'
  | 'products'
  | 'brand-kit'
  | 'copywriter'
  | 'image-studio'
  | 'video-studio'
  | 'creative-lab'
  | 'hook-cta'
  | 'competitor-intel'
  | 'campaigns-ab'
  | 'calculator-analytics'
  | 'calendar-projects'
  | 'audience-intel'
  | 'mockup-studio'
  | 'seo-intel'
  | 'retargeting'
  | 'trend-radar'
  | 'content-factory'
  | 'sales-funnel'
  | 'brand-checker'
  | 'revenue-forecasting'
  | 'marketing-strategist'
  | 'launch-simulator'
  | 'pricing-lab'
  | 'creative-autopilot'
  | 'landing-page'
  | 'ad-fatigue'
  | 'review-intel'
  | 'influencers'
  | 'attribution'
  | 'command-centre'
  | 'orders'
  | 'crm'
  | 'retention'
  | 'email-studio'
  | 'workflows'
  | 'launch-manager'
  | 'support-desk'
  | 'growth-intel'
  | 'integrations';

export interface AudienceProfile {
  id: number;
  product_id: number | null;
  persona_name: string;
  age_range: string;
  geographic_market: string;
  fashion_interests: string;
  shopping_preferences: string;
  motivations: string;
  pain_points: string;
  recommended_messages_json: string;
  recommended_formats_json: string;
  data_origin: string;
  created_at: string;
}

export interface MockupProject {
  id: number;
  product_id: number | null;
  title: string;
  garment_type: string;
  view_type: string;
  original_image_path: string;
  scene_style: string;
  layout_preset: string;
  background_color: string;
  exported_path: string;
  representation_notice: string;
  created_at: string;
}

export interface SeoRecord {
  id: number;
  product_id: number | null;
  seo_title: string;
  meta_description: string;
  product_description: string;
  primary_keywords_json: string;
  secondary_keywords_json: string;
  long_tail_keywords_json: string;
  brand_keywords_json: string;
  product_specific_keywords_json: string;
  pinterest_keywords_json: string;
  youtube_keywords_json: string;
  google_ads_keywords_json: string;
  hashtags: string;
  opportunities_json: string;
  metrics_status: string;
  created_at: string;
}

export interface RetargetingPlan {
  id: number;
  campaign_name: string;
  product_id: number | null;
  audience_segment: string;
  platform: string;
  ad_copy: string;
  recommended_message: string;
  consent_checklist_json: string;
  tracking_guidance_json: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spend: number;
  revenue: number;
  integration_verified: number;
  created_at: string;
}

export interface TrendResearchItem {
  id: number;
  category: string;
  theme_name: string;
  aesthetic_notes: string;
  fashion_keywords: string;
  content_format: string;
  graphic_theme: string;
  social_trend_notes: string;
  acidmart_concept: string;
  collection_idea: string;
  data_origin: string;
  created_at: string;
}

export interface SocialContentItem {
  id: number;
  product_id: number | null;
  platform: string;
  content_type: string;
  headline: string;
  caption: string;
  script_or_outline: string;
  cta_text: string;
  hashtags: string;
  scheduled_date: string;
  week_label: string;
  status: string;
  created_at: string;
}

export interface FunnelRecord {
  id: number;
  campaign_name: string;
  product_id: number | null;
  recorded_date: string;
  impressions: number;
  clicks: number;
  website_visits: number;
  product_page_views: number;
  add_to_cart: number;
  checkout_initiation: number;
  purchases: number;
  spend: number;
  revenue: number;
  data_source: string;
  notes: string;
}

export interface FunnelAnalysis {
  stages: Record<string, number>;
  rates: Record<string, number>;
  dropoffs: Array<{
    stage: string;
    from: number;
    to: number;
    dropoff_pct: number;
    recommendation: string;
  }>;
  largest_dropoff: {
    stage: string;
    dropoff_pct: number;
    recommendation: string;
  } | null;
}

export interface BrandAuditRecord {
  id: number;
  creative_title: string;
  uploaded_image_path: string;
  headline_text: string;
  cta_text: string;
  total_score: number;
  checks_json: string;
  corrections_json: string;
  manual_confirmations_json: string;
  created_at: string;
}

export interface ForecastScenario {
  label: string;
  projected_clicks: number;
  projected_sales: number;
  revenue_projection: number;
  variable_costs: number;
  contribution_margin: number;
  ad_expenditure: number;
  expected_profit: number;
  roas: number;
  break_even_sales: number;
  break_even_cvr_pct: number;
  max_affordable_cpa: number;
}

export interface ForecastResult {
  unit_contribution: number;
  max_affordable_cpa: number;
  disclaimer: string;
  scenarios: {
    conservative: ForecastScenario;
    base: ForecastScenario;
    optimistic: ForecastScenario;
  };
}

export interface StrategistReply {
  question: string;
  answer_summary: string;
  recommendations: string[];
  data_gaps: string[];
  grounded_counts: Record<string, number>;
}

export interface LaunchSimulationResult {
  collection_name: string;
  product_name: string;
  break_even_sales_for_ads: number;
  min_sales_cover_launch_expenses: number;
  unit_contribution: number;
  max_affordable_cpa: number;
  scenarios: {
    conservative: { label: string; projected_units: number; revenue_target: number; contribution_margin: number; expected_profit: number; roas: number };
    expected: { label: string; projected_units: number; revenue_target: number; contribution_margin: number; expected_profit: number; roas: number };
    optimistic: { label: string; projected_units: number; revenue_target: number; contribution_margin: number; expected_profit: number; roas: number };
  };
  assets_plan: {
    checklist: string[];
    marketing_calendar: Array<{ phase: string; action: string }>;
    advertising_plan: string;
    social_content_plan: string;
    creative_variations: string[];
    post_launch_review_template: Record<string, string>;
  };
  disclaimer: string;
}

export interface OfferPricingResult {
  effective_selling_price: number;
  gross_profit: number;
  contribution_margin_dollars: number;
  contribution_margin_pct: number;
  profit_per_product: number;
  break_even_selling_price: number;
  break_even_roas: number;
  max_affordable_cac: number;
  discount_impact_dollars: number;
  margin_delta_vs_current: number;
  break_even_units_for_ad_budget: number;
  bundle: {
    bundle_size: number;
    bundle_price: number;
    bundle_cost: number;
    bundle_profit: number;
    bundle_margin_pct: number;
    bundle_break_even_roas: number;
  };
  strategies: Array<{
    strategy: string;
    effective_price: number;
    discount_pct: number;
    profit_per_unit: number;
    margin_pct: number;
    break_even_roas: number;
    max_cac: number;
  }>;
  warnings: string[];
}

export interface CreativeAutopilotPackage {
  id?: number;
  product_id: number | null;
  platform: string;
  objective: string;
  target_audience: string;
  tone: string;
  creative_format: string;
  main_concept: string;
  headline: string;
  primary_text: string;
  short_description: string;
  cta_text: string;
  hashtags: string;
  image_layout: {
    canvas_ratio: string;
    background: string;
    card_surface: string;
    accent_color: string;
    zones: string[];
  };
  video_storyboard: Array<{ second: string; visual: string; overlay: string }>;
  recommended_format: string;
  audience_angle: string;
  created_at?: string;
}

export interface LandingPageAuditResult {
  page_url: string;
  fetch_status: string;
  fetch_note: string;
  conversion_score: number;
  evaluations: Array<{
    criterion: string;
    score: number;
    max: number;
    status: string;
    finding: string;
  }>;
  recommendations: string[];
  optimised_title: string;
  optimised_description: string;
  cta_recommendations: string[];
  suggested_image_order: string[];
}

export interface AdFatigueCreativeReport {
  creative_name: string;
  status: 'insufficient_data' | 'healthy' | 'watch' | 'replace_recommended';
  periods_count: number;
  total_impressions: number;
  latest: {
    date: string;
    impressions: number;
    clicks: number;
    ctr: number;
    cpc: number;
    conversion_rate: number;
    frequency: number;
    engagement_rate: number;
    creative_age_days: number;
  };
  deltas: {
    ctr_change_pct: number;
    cpc_change_pct: number;
    cvr_change_pct: number;
    engagement_change_pct: number | null;
  } | null;
  evidence: string[];
  recommendations: {
    hooks: string[];
    headlines: string[];
    visuals: string[];
    ctas: string[];
  };
}

export interface CustomerReviewAnalysis {
  product_id: number | null;
  report_title: string;
  source_type: string;
  review_count: number;
  raw_reviews: string[];
  positives: string[];
  complaints: string[];
  quality_concerns: string[];
  design_preferences: string[];
  delivery_concerns: string[];
  themes: Array<{ theme: string; mentions: number }>;
  product_improvements: string[];
  ad_angles: string[];
  faq_suggestions: Array<{ question: string; suggested_answer: string }>;
  honesty_notice: string;
}

export interface InfluencerCollab {
  id: number;
  creator_name: string;
  platform: string;
  profile_url: string;
  audience_size: number;
  contact_info: string;
  collaboration_type: string;
  proposed_payment: number;
  commission_pct: number;
  campaign_status: string;
  deliverables: string;
  affiliate_link: string;
  discount_code: string;
  proposal_text: string;
  briefing_doc: string;
  clicks: number;
  conversions: number;
  revenue: number;
  commission_owed: number;
  data_source: string;
  notes: string;
  created_at: string;
}

export interface AttributionRecord {
  id: number;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  base_url: string;
  tracking_url: string;
  platform: string;
  campaign_name: string;
  creative_name: string;
  product_id: number | null;
  website_visits: number;
  product_views: number;
  add_to_carts: number;
  purchases: number;
  revenue: number;
  ad_spend: number;
  data_source: string;
  integration_provider: string;
  recorded_date: string;
  notes: string;
}

export interface CommandCentreData {
  kpis: {
    total_products: number;
    total_creative_assets: number;
    campaigns_in_progress: number;
    total_ad_expenditure: number;
    total_recorded_revenue: number;
    estimated_cogs_from_catalog: number;
    total_recorded_profit: number;
    roas: number;
  };
  best_products: Array<{
    id: number;
    name: string;
    clothing_type: string;
    selling_price: number;
    profit_margin: number;
    recorded_revenue: number;
  }>;
  best_creatives: Array<AdMetrics & { creative_name: string }>;
  campaign_performance: Campaign[];
  upcoming_launches: CalendarEntry[];
  influencer_collaborations: InfluencerCollab[];
  outstanding_tasks: SocialContentItem[];
  pricing_warnings: Array<{ source: string; warning: string }>;
  fatigue_warnings: Array<{ creative_name: string; status: string; evidence: string }>;
  health_indicators: Array<{ indicator: string; value: string; status: string; detail: string }>;
  recent_activity: Array<{ type: string; title: string; meta: string; date: string }>;
  data_transparency_note: string;
}

export interface OrderItem {
  id?: number;
  order_id?: number;
  product_id: number | null;
  product_name: string;
  size: string;
  quantity: number;
  unit_price: number;
  unit_cost: number;
  line_total: number;
  line_profit: number;
}

export interface StudioOrder {
  id: number;
  order_number: string;
  order_date: string;
  customer_id: number | null;
  customer_name: string;
  customer_email: string;
  subtotal: number;
  discount_amount: number;
  shipping_charged: number;
  tax_amount: number;
  total_amount: number;
  production_cost_total: number;
  net_profit: number;
  order_status: string;
  fulfilment_status: string;
  refund_amount: number;
  refund_reason: string;
  cancellation_reason: string;
  source_channel: string;
  data_source: string;
  notes: string;
  items: OrderItem[];
}

export interface StudioCustomer {
  id: number;
  customer_name: string;
  email: string;
  phone: string;
  segment: string;
  total_spend: number;
  order_count: number;
  last_purchase_date: string;
  communication_pref: string;
  marketing_consent: number;
  unsubscribed: number;
  notes: string;
  data_source: string;
  orders?: StudioOrder[];
}

export interface RetentionCampaign {
  id: number;
  campaign_name: string;
  target_segment: string;
  campaign_type: string;
  product_id: number | null;
  offer_details: string;
  message_copy: string;
  loyalty_rule: string;
  scheduled_date: string;
  status: string;
  authorisation_confirmed: number;
  notes: string;
  created_at: string;
}

export interface EmailSubscriber {
  id: number;
  customer_id: number | null;
  email: string;
  full_name: string;
  segment: string;
  marketing_consent: number;
  consent_source: string;
  consent_timestamp: string;
  unsubscribed: number;
  unsubscribed_at: string;
}

export interface EmailCampaign {
  id: number;
  campaign_name: string;
  template_type: string;
  subject_line: string;
  preview_text: string;
  body_markdown: string;
  featured_product_id: number | null;
  cta_text: string;
  cta_url: string;
  target_segment: string;
  scheduled_for: string;
  status: string;
  consent_verified_count: number;
  sent_count: number;
  open_count: number;
  click_count: number;
  conversion_count: number;
  revenue_attributed: number;
  data_source: string;
  created_at: string;
}

export interface BusinessWorkflow {
  id: number;
  workflow_name: string;
  trigger_event: string;
  condition_json: string;
  action_type: string;
  action_config_json: string;
  requires_approval: number;
  is_enabled: number;
}

export interface WorkflowExecution {
  id: number;
  workflow_id: number;
  workflow_name?: string;
  action_type?: string;
  dedup_key: string;
  trigger_event: string;
  entity_ref: string;
  status: 'pending_approval' | 'executed' | 'failed' | 'rejected' | string;
  result_summary: string;
  error_message: string;
  executed_at: string;
}

export interface CollectionLaunch {
  id: number;
  collection_name: string;
  product_id: number | null;
  launch_date: string;
  product_description: string;
  selling_price: number;
  production_cost: number;
  pricing_approved: number;
  creative_approved: number;
  checklist_json: string;
  calendar_json: string;
  campaign_notes: string;
  post_launch_notes: string;
  actual_revenue: number;
  actual_units: number;
  readiness_score: number;
  status: string;
}

export interface SupportTicket {
  id: number;
  ticket_number: string;
  customer_id: number | null;
  customer_name: string;
  customer_email: string;
  order_number: string;
  category: string;
  subject: string;
  enquiry_text: string;
  resolution_status: string;
  satisfaction_rating: number | null;
  suggested_response: string;
  final_response: string;
  policy_notes: string;
  created_at: string;
}

export interface GrowthIntelData {
  actual_metrics: {
    total_orders: number;
    total_customers: number;
    repeat_customers: number;
    repeat_purchase_rate_pct: number;
    average_order_value: number;
    recorded_order_revenue: number;
    recorded_order_profit: number;
    marketing_expenditure: number;
    revenue_growth_pct: number | null;
    profit_growth_pct: number | null;
    growth_status: string;
    active_campaigns: number;
    collection_launches_count: number;
  };
  top_products: Array<{ product_name: string; units_sold: number; revenue: number; profit: number }>;
  collection_performance: Array<{ collection_name: string; launch_date: string; readiness_score: number; actual_revenue: number; actual_units: number; status: string }>;
  opportunities: string[];
  weakness_warnings: string[];
  marketing_priorities: string[];
  data_transparency_note: string;
}

export interface IntegrationConnection {
  id: number;
  provider_key: string;
  provider_name: string;
  connection_status: string;
  permissions_scope: string;
  account_label: string;
  last_sync_at: string;
  last_error: string;
  config_json: string;
}

export interface IntegrationLog {
  id: number;
  provider_key: string;
  action_type: string;
  records_processed: number;
  duplicates_skipped: number;
  status: string;
  message: string;
  created_at: string;
}

export interface DatabaseBackupItem {
  filename: string;
  size_bytes: number;
  modified_at: string;
}



