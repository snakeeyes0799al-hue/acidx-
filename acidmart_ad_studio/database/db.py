from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Any

from acidmart_ad_studio.config import Config

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    selling_price REAL NOT NULL DEFAULT 0,
    production_cost REAL NOT NULL DEFAULT 0,
    profit_margin REAL NOT NULL DEFAULT 0,
    product_url TEXT NOT NULL DEFAULT '',
    available_sizes TEXT NOT NULL DEFAULT 'S, M, L, XL',
    clothing_type TEXT NOT NULL DEFAULT 'Hoodie',
    category TEXT NOT NULL DEFAULT 'Streetwear',
    tags TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    view_type TEXT NOT NULL DEFAULT 'front',
    file_path TEXT NOT NULL,
    original_filename TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS brand_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    brand_name TEXT NOT NULL DEFAULT 'ACIDMART',
    logo_path TEXT NOT NULL DEFAULT '',
    primary_color TEXT NOT NULL DEFAULT '#B6FF00',
    secondary_color TEXT NOT NULL DEFAULT '#151515',
    brand_fonts TEXT NOT NULL DEFAULT 'Archivo, Plus Jakarta Sans',
    brand_voice TEXT NOT NULL DEFAULT 'Bold, rebellious, architectural streetwear',
    brand_description TEXT NOT NULL DEFAULT 'Independent heavyweight streetwear engineered for limited drops.',
    website_url TEXT NOT NULL DEFAULT 'https://acidmart.example.com',
    social_urls_json TEXT NOT NULL DEFAULT '{"instagram":"","tiktok":"","youtube":"","pinterest":""}',
    default_cta TEXT NOT NULL DEFAULT 'SHOP NOW',
    default_language TEXT NOT NULL DEFAULT 'English',
    analytics_ga_id TEXT NOT NULL DEFAULT '',
    google_ads_conversion_id TEXT NOT NULL DEFAULT '',
    meta_pixel_id TEXT NOT NULL DEFAULT '',
    utm_defaults_json TEXT NOT NULL DEFAULT '{"utm_source":"instagram","utm_medium":"paid_social","utm_campaign":"drop_01"}',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS advertising_projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    folder_name TEXT NOT NULL DEFAULT 'General Drops',
    project_name TEXT NOT NULL,
    product_id INTEGER,
    project_type TEXT NOT NULL DEFAULT 'multi-channel',
    status TEXT NOT NULL DEFAULT 'Draft',
    notes TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS image_creatives (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER,
    product_id INTEGER,
    template_name TEXT NOT NULL,
    headline TEXT NOT NULL,
    supporting_text TEXT NOT NULL DEFAULT '',
    cta_text TEXT NOT NULL DEFAULT 'SHOP NOW',
    website_url TEXT NOT NULL DEFAULT '',
    aspect_ratio TEXT NOT NULL DEFAULT '1080x1080',
    font_family TEXT NOT NULL DEFAULT 'Archivo',
    primary_color TEXT NOT NULL DEFAULT '#B6FF00',
    background_color TEXT NOT NULL DEFAULT '#000000',
    config_json TEXT NOT NULL DEFAULT '{}',
    exported_path TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES advertising_projects(id) ON DELETE SET NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS video_projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER,
    product_id INTEGER,
    title TEXT NOT NULL,
    aspect_ratio TEXT NOT NULL DEFAULT '9:16',
    scenes_json TEXT NOT NULL DEFAULT '[]',
    audio_path TEXT NOT NULL DEFAULT '',
    audio_license_confirmed INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft',
    output_path TEXT NOT NULL DEFAULT '',
    error_message TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES advertising_projects(id) ON DELETE SET NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_name TEXT NOT NULL,
    product_id INTEGER,
    objective TEXT NOT NULL DEFAULT 'Conversions',
    target_audience TEXT NOT NULL DEFAULT '',
    platform TEXT NOT NULL DEFAULT 'Instagram',
    description TEXT NOT NULL DEFAULT '',
    budget REAL NOT NULL DEFAULT 0,
    start_date TEXT NOT NULL DEFAULT '',
    end_date TEXT NOT NULL DEFAULT '',
    destination_url TEXT NOT NULL DEFAULT '',
    selected_creative TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Draft',
    data_origin TEXT NOT NULL DEFAULT 'planned',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS creative_variations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    concept_code TEXT NOT NULL,
    concept_name TEXT NOT NULL,
    headline TEXT NOT NULL,
    marketing_message TEXT NOT NULL,
    visual_arrangement TEXT NOT NULL,
    cta_text TEXT NOT NULL,
    angle TEXT NOT NULL,
    heuristic_score INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS competitor_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    competitor_name TEXT NOT NULL DEFAULT 'Competitor Reference',
    screenshot_path TEXT NOT NULL DEFAULT '',
    dominant_colors_json TEXT NOT NULL DEFAULT '[]',
    layout_notes TEXT NOT NULL DEFAULT '',
    typography_notes TEXT NOT NULL DEFAULT '',
    visual_hierarchy TEXT NOT NULL DEFAULT '',
    headline_structure TEXT NOT NULL DEFAULT '',
    marketing_angle TEXT NOT NULL DEFAULT '',
    cta_placement TEXT NOT NULL DEFAULT '',
    acidmart_recommendation TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ab_tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    test_name TEXT NOT NULL,
    product_id INTEGER,
    platform TEXT NOT NULL DEFAULT 'Instagram',
    status TEXT NOT NULL DEFAULT 'Running',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS performance_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id INTEGER,
    ab_test_id INTEGER,
    creative_name TEXT NOT NULL,
    recorded_date TEXT NOT NULL DEFAULT '',
    impressions INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    website_visits INTEGER NOT NULL DEFAULT 0,
    add_to_carts INTEGER NOT NULL DEFAULT 0,
    purchases INTEGER NOT NULL DEFAULT 0,
    spend REAL NOT NULL DEFAULT 0,
    revenue REAL NOT NULL DEFAULT 0,
    data_source TEXT NOT NULL DEFAULT 'manual',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL,
    FOREIGN KEY (ab_test_id) REFERENCES ab_tests(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS campaign_calendar_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    entry_type TEXT NOT NULL DEFAULT 'Drop Launch',
    platform TEXT NOT NULL DEFAULT 'Instagram',
    scheduled_date TEXT NOT NULL,
    reminder_note TEXT NOT NULL DEFAULT '',
    progress_status TEXT NOT NULL DEFAULT 'Planned',
    campaign_id INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS cta_experiments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cta_text TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'Instagram',
    heuristic_clarity INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    impressions INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""

PHASE2_SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS audience_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    persona_name TEXT NOT NULL,
    age_range TEXT NOT NULL DEFAULT '18-32',
    geographic_market TEXT NOT NULL DEFAULT '',
    fashion_interests TEXT NOT NULL DEFAULT '',
    shopping_preferences TEXT NOT NULL DEFAULT '',
    motivations TEXT NOT NULL DEFAULT '',
    pain_points TEXT NOT NULL DEFAULT '',
    recommended_messages_json TEXT NOT NULL DEFAULT '[]',
    recommended_formats_json TEXT NOT NULL DEFAULT '[]',
    data_origin TEXT NOT NULL DEFAULT 'user_input_plus_rule_suggestions',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS mockup_projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    title TEXT NOT NULL,
    garment_type TEXT NOT NULL DEFAULT 'Hoodie',
    view_type TEXT NOT NULL DEFAULT 'front',
    original_image_path TEXT NOT NULL DEFAULT '',
    scene_style TEXT NOT NULL DEFAULT 'studio',
    layout_preset TEXT NOT NULL DEFAULT 'single-hero',
    background_color TEXT NOT NULL DEFAULT '#0C0C0C',
    exported_path TEXT NOT NULL DEFAULT '',
    representation_notice TEXT NOT NULL DEFAULT 'Visual mockup composition only — original garment pixels preserved without altering design.',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS seo_keyword_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    seo_title TEXT NOT NULL,
    meta_description TEXT NOT NULL DEFAULT '',
    product_description TEXT NOT NULL DEFAULT '',
    primary_keywords_json TEXT NOT NULL DEFAULT '[]',
    secondary_keywords_json TEXT NOT NULL DEFAULT '[]',
    long_tail_keywords_json TEXT NOT NULL DEFAULT '[]',
    brand_keywords_json TEXT NOT NULL DEFAULT '[]',
    product_specific_keywords_json TEXT NOT NULL DEFAULT '[]',
    pinterest_keywords_json TEXT NOT NULL DEFAULT '[]',
    youtube_keywords_json TEXT NOT NULL DEFAULT '[]',
    google_ads_keywords_json TEXT NOT NULL DEFAULT '[]',
    hashtags TEXT NOT NULL DEFAULT '',
    opportunities_json TEXT NOT NULL DEFAULT '[]',
    metrics_status TEXT NOT NULL DEFAULT 'Search volume, difficulty, and competition metrics unavailable without connected keyword data API.',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS retargeting_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_name TEXT NOT NULL,
    product_id INTEGER,
    audience_segment TEXT NOT NULL DEFAULT 'product_visitors',
    platform TEXT NOT NULL DEFAULT 'Meta + Google Ads',
    ad_copy TEXT NOT NULL DEFAULT '',
    recommended_message TEXT NOT NULL DEFAULT '',
    consent_checklist_json TEXT NOT NULL DEFAULT '[]',
    tracking_guidance_json TEXT NOT NULL DEFAULT '{}',
    impressions INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    conversions INTEGER NOT NULL DEFAULT 0,
    spend REAL NOT NULL DEFAULT 0,
    revenue REAL NOT NULL DEFAULT 0,
    integration_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS trend_research (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL DEFAULT 'Streetwear',
    theme_name TEXT NOT NULL,
    aesthetic_notes TEXT NOT NULL DEFAULT '',
    fashion_keywords TEXT NOT NULL DEFAULT '',
    content_format TEXT NOT NULL DEFAULT '',
    graphic_theme TEXT NOT NULL DEFAULT '',
    social_trend_notes TEXT NOT NULL DEFAULT '',
    acidmart_concept TEXT NOT NULL DEFAULT '',
    collection_idea TEXT NOT NULL DEFAULT '',
    data_origin TEXT NOT NULL DEFAULT 'manual_research',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS social_content_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    platform TEXT NOT NULL,
    content_type TEXT NOT NULL,
    headline TEXT NOT NULL DEFAULT '',
    caption TEXT NOT NULL DEFAULT '',
    script_or_outline TEXT NOT NULL DEFAULT '',
    cta_text TEXT NOT NULL DEFAULT 'SHOP NOW',
    hashtags TEXT NOT NULL DEFAULT '',
    scheduled_date TEXT NOT NULL DEFAULT '',
    week_label TEXT NOT NULL DEFAULT 'Week 1',
    status TEXT NOT NULL DEFAULT 'Draft',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS funnel_analytics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_name TEXT NOT NULL,
    product_id INTEGER,
    recorded_date TEXT NOT NULL DEFAULT '',
    impressions INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    website_visits INTEGER NOT NULL DEFAULT 0,
    product_page_views INTEGER NOT NULL DEFAULT 0,
    add_to_cart INTEGER NOT NULL DEFAULT 0,
    checkout_initiation INTEGER NOT NULL DEFAULT 0,
    purchases INTEGER NOT NULL DEFAULT 0,
    spend REAL NOT NULL DEFAULT 0,
    revenue REAL NOT NULL DEFAULT 0,
    data_source TEXT NOT NULL DEFAULT 'manual',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS brand_audits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    creative_title TEXT NOT NULL,
    uploaded_image_path TEXT NOT NULL DEFAULT '',
    headline_text TEXT NOT NULL DEFAULT '',
    cta_text TEXT NOT NULL DEFAULT '',
    total_score INTEGER NOT NULL DEFAULT 0,
    checks_json TEXT NOT NULL DEFAULT '[]',
    corrections_json TEXT NOT NULL DEFAULT '[]',
    manual_confirmations_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS revenue_forecasts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    forecast_name TEXT NOT NULL,
    product_id INTEGER,
    selling_price REAL NOT NULL DEFAULT 0,
    production_cost REAL NOT NULL DEFAULT 0,
    platform_fees REAL NOT NULL DEFAULT 0,
    shipping_costs REAL NOT NULL DEFAULT 0,
    other_variable_expenses REAL NOT NULL DEFAULT 0,
    ad_budget REAL NOT NULL DEFAULT 0,
    estimated_clicks INTEGER NOT NULL DEFAULT 0,
    estimated_conversion_rate REAL NOT NULL DEFAULT 0,
    expected_sales INTEGER NOT NULL DEFAULT 0,
    scenarios_json TEXT NOT NULL DEFAULT '{}',
    disclaimer TEXT NOT NULL DEFAULT 'Hypothetical financial projection based on user assumptions — not a guaranteed outcome.',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS marketing_recommendations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL,
    answer_summary TEXT NOT NULL DEFAULT '',
    recommendations_json TEXT NOT NULL DEFAULT '[]',
    data_gaps_json TEXT NOT NULL DEFAULT '[]',
    grounded_records_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS launch_simulations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collection_name TEXT NOT NULL,
    product_name TEXT NOT NULL DEFAULT '',
    product_count INTEGER NOT NULL DEFAULT 1,
    selling_price REAL NOT NULL DEFAULT 0,
    production_cost REAL NOT NULL DEFAULT 0,
    available_sizes TEXT NOT NULL DEFAULT 'S, M, L, XL',
    expected_demand INTEGER NOT NULL DEFAULT 0,
    marketing_budget REAL NOT NULL DEFAULT 0,
    target_market TEXT NOT NULL DEFAULT '',
    launch_date TEXT NOT NULL DEFAULT '',
    campaign_duration_days INTEGER NOT NULL DEFAULT 14,
    expected_conversion_rate REAL NOT NULL DEFAULT 2.0,
    scenarios_json TEXT NOT NULL DEFAULT '{}',
    assets_plan_json TEXT NOT NULL DEFAULT '{}',
    disclaimer TEXT NOT NULL DEFAULT 'Launch scenario simulation only — does not guarantee sales or profitability.',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audience_product ON audience_profiles(product_id);
CREATE INDEX IF NOT EXISTS idx_mockup_product ON mockup_projects(product_id);
CREATE INDEX IF NOT EXISTS idx_seo_product ON seo_keyword_records(product_id);
CREATE INDEX IF NOT EXISTS idx_retargeting_product ON retargeting_plans(product_id);
CREATE INDEX IF NOT EXISTS idx_trend_category ON trend_research(category);
CREATE INDEX IF NOT EXISTS idx_social_product_date ON social_content_items(product_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_funnel_date ON funnel_analytics(recorded_date);
"""

PHASE3_SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS offer_pricing_scenarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scenario_name TEXT NOT NULL,
    product_id INTEGER,
    production_cost REAL NOT NULL DEFAULT 0,
    current_selling_price REAL NOT NULL DEFAULT 0,
    proposed_selling_price REAL NOT NULL DEFAULT 0,
    platform_fees REAL NOT NULL DEFAULT 0,
    shipping_costs REAL NOT NULL DEFAULT 0,
    discount_pct REAL NOT NULL DEFAULT 0,
    bundle_size INTEGER NOT NULL DEFAULT 2,
    bundle_price REAL NOT NULL DEFAULT 0,
    ad_expenditure REAL NOT NULL DEFAULT 0,
    results_json TEXT NOT NULL DEFAULT '{}',
    warnings_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS creative_autopilot_packages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    platform TEXT NOT NULL DEFAULT 'Instagram',
    objective TEXT NOT NULL DEFAULT 'Conversions',
    target_audience TEXT NOT NULL DEFAULT '',
    tone TEXT NOT NULL DEFAULT 'Bold Streetwear',
    creative_format TEXT NOT NULL DEFAULT 'Reels + Carousel',
    main_concept TEXT NOT NULL DEFAULT '',
    headline TEXT NOT NULL DEFAULT '',
    primary_text TEXT NOT NULL DEFAULT '',
    short_description TEXT NOT NULL DEFAULT '',
    cta_text TEXT NOT NULL DEFAULT 'SHOP NOW',
    hashtags TEXT NOT NULL DEFAULT '',
    image_layout_json TEXT NOT NULL DEFAULT '{}',
    video_storyboard_json TEXT NOT NULL DEFAULT '[]',
    recommended_format TEXT NOT NULL DEFAULT '',
    audience_angle TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS landing_page_audits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    page_url TEXT NOT NULL DEFAULT '',
    fetch_status TEXT NOT NULL DEFAULT 'not_requested',
    fetch_note TEXT NOT NULL DEFAULT '',
    screenshot_path TEXT NOT NULL DEFAULT '',
    manual_title TEXT NOT NULL DEFAULT '',
    manual_description TEXT NOT NULL DEFAULT '',
    manual_price_text TEXT NOT NULL DEFAULT '',
    conversion_score INTEGER NOT NULL DEFAULT 0,
    evaluations_json TEXT NOT NULL DEFAULT '[]',
    recommendations_json TEXT NOT NULL DEFAULT '[]',
    optimised_title TEXT NOT NULL DEFAULT '',
    optimised_description TEXT NOT NULL DEFAULT '',
    cta_recommendations_json TEXT NOT NULL DEFAULT '[]',
    suggested_image_order_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS fatigue_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    creative_name TEXT NOT NULL,
    product_id INTEGER,
    recorded_date TEXT NOT NULL DEFAULT '',
    impressions INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    conversions INTEGER NOT NULL DEFAULT 0,
    spend REAL NOT NULL DEFAULT 0,
    revenue REAL NOT NULL DEFAULT 0,
    frequency REAL NOT NULL DEFAULT 0,
    engagement_rate REAL NOT NULL DEFAULT 0,
    creative_age_days INTEGER NOT NULL DEFAULT 0,
    data_source TEXT NOT NULL DEFAULT 'manual',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS customer_review_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    report_title TEXT NOT NULL DEFAULT 'Customer Review Audit',
    source_type TEXT NOT NULL DEFAULT 'pasted',
    review_count INTEGER NOT NULL DEFAULT 0,
    raw_reviews_json TEXT NOT NULL DEFAULT '[]',
    positives_json TEXT NOT NULL DEFAULT '[]',
    complaints_json TEXT NOT NULL DEFAULT '[]',
    quality_concerns_json TEXT NOT NULL DEFAULT '[]',
    design_preferences_json TEXT NOT NULL DEFAULT '[]',
    delivery_concerns_json TEXT NOT NULL DEFAULT '[]',
    themes_json TEXT NOT NULL DEFAULT '[]',
    product_improvements_json TEXT NOT NULL DEFAULT '[]',
    ad_angles_json TEXT NOT NULL DEFAULT '[]',
    faq_suggestions_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS influencer_collaborations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    creator_name TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'Instagram',
    profile_url TEXT NOT NULL DEFAULT '',
    audience_size INTEGER NOT NULL DEFAULT 0,
    contact_info TEXT NOT NULL DEFAULT '',
    collaboration_type TEXT NOT NULL DEFAULT 'Gifted + Affiliate',
    proposed_payment REAL NOT NULL DEFAULT 0,
    commission_pct REAL NOT NULL DEFAULT 10,
    campaign_status TEXT NOT NULL DEFAULT 'Outreach',
    deliverables TEXT NOT NULL DEFAULT '',
    affiliate_link TEXT NOT NULL DEFAULT '',
    discount_code TEXT NOT NULL DEFAULT '',
    proposal_text TEXT NOT NULL DEFAULT '',
    briefing_doc TEXT NOT NULL DEFAULT '',
    clicks INTEGER NOT NULL DEFAULT 0,
    conversions INTEGER NOT NULL DEFAULT 0,
    revenue REAL NOT NULL DEFAULT 0,
    commission_owed REAL NOT NULL DEFAULT 0,
    data_source TEXT NOT NULL DEFAULT 'manual',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attribution_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    utm_source TEXT NOT NULL DEFAULT '',
    utm_medium TEXT NOT NULL DEFAULT '',
    utm_campaign TEXT NOT NULL DEFAULT '',
    utm_content TEXT NOT NULL DEFAULT '',
    utm_term TEXT NOT NULL DEFAULT '',
    base_url TEXT NOT NULL DEFAULT '',
    tracking_url TEXT NOT NULL DEFAULT '',
    platform TEXT NOT NULL DEFAULT 'Instagram',
    campaign_name TEXT NOT NULL DEFAULT '',
    creative_name TEXT NOT NULL DEFAULT '',
    product_id INTEGER,
    website_visits INTEGER NOT NULL DEFAULT 0,
    product_views INTEGER NOT NULL DEFAULT 0,
    add_to_carts INTEGER NOT NULL DEFAULT 0,
    purchases INTEGER NOT NULL DEFAULT 0,
    revenue REAL NOT NULL DEFAULT 0,
    ad_spend REAL NOT NULL DEFAULT 0,
    data_source TEXT NOT NULL DEFAULT 'manual',
    integration_provider TEXT NOT NULL DEFAULT 'none',
    recorded_date TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_pricing_product ON offer_pricing_scenarios(product_id);
CREATE INDEX IF NOT EXISTS idx_autopilot_product ON creative_autopilot_packages(product_id);
CREATE INDEX IF NOT EXISTS idx_landing_product ON landing_page_audits(product_id);
CREATE INDEX IF NOT EXISTS idx_fatigue_creative ON fatigue_snapshots(creative_name, recorded_date);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON customer_review_reports(product_id);
CREATE INDEX IF NOT EXISTS idx_influencer_status ON influencer_collaborations(campaign_status);
CREATE INDEX IF NOT EXISTS idx_attribution_date ON attribution_records(recorded_date, platform);
"""

PHASE4_SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS studio_auth (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    passcode_hash TEXT NOT NULL,
    passcode_salt TEXT NOT NULL,
    claimed_by TEXT NOT NULL DEFAULT 'studio_admin',
    claimed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    segment TEXT NOT NULL DEFAULT 'Interested Prospect',
    total_spend REAL NOT NULL DEFAULT 0,
    order_count INTEGER NOT NULL DEFAULT 0,
    last_purchase_date TEXT NOT NULL DEFAULT '',
    communication_pref TEXT NOT NULL DEFAULT 'Email',
    marketing_consent INTEGER NOT NULL DEFAULT 0,
    unsubscribed INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    data_source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    order_date TEXT NOT NULL,
    customer_id INTEGER,
    customer_name TEXT NOT NULL DEFAULT '',
    customer_email TEXT NOT NULL DEFAULT '',
    subtotal REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    shipping_charged REAL NOT NULL DEFAULT 0,
    tax_amount REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL DEFAULT 0,
    production_cost_total REAL NOT NULL DEFAULT 0,
    net_profit REAL NOT NULL DEFAULT 0,
    order_status TEXT NOT NULL DEFAULT 'Confirmed',
    fulfilment_status TEXT NOT NULL DEFAULT 'Unfulfilled',
    refund_amount REAL NOT NULL DEFAULT 0,
    refund_reason TEXT NOT NULL DEFAULT '',
    cancellation_reason TEXT NOT NULL DEFAULT '',
    source_channel TEXT NOT NULL DEFAULT 'Fourthwall Store',
    data_source TEXT NOT NULL DEFAULT 'manual',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER,
    product_name TEXT NOT NULL,
    size TEXT NOT NULL DEFAULT 'L',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL DEFAULT 0,
    unit_cost REAL NOT NULL DEFAULT 0,
    line_total REAL NOT NULL DEFAULT 0,
    line_profit REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS retention_campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_name TEXT NOT NULL,
    target_segment TEXT NOT NULL DEFAULT 'Returning',
    campaign_type TEXT NOT NULL DEFAULT 'Thank-You',
    product_id INTEGER,
    offer_details TEXT NOT NULL DEFAULT '',
    message_copy TEXT NOT NULL DEFAULT '',
    loyalty_rule TEXT NOT NULL DEFAULT '',
    scheduled_date TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Planned',
    authorisation_confirmed INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS email_subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL DEFAULT '',
    segment TEXT NOT NULL DEFAULT 'Interested Prospect',
    marketing_consent INTEGER NOT NULL DEFAULT 0,
    consent_source TEXT NOT NULL DEFAULT 'manual_opt_in',
    consent_timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    unsubscribed INTEGER NOT NULL DEFAULT 0,
    unsubscribed_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS email_campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_name TEXT NOT NULL,
    template_type TEXT NOT NULL DEFAULT 'Drop Announcement',
    subject_line TEXT NOT NULL,
    preview_text TEXT NOT NULL DEFAULT '',
    body_markdown TEXT NOT NULL DEFAULT '',
    featured_product_id INTEGER,
    cta_text TEXT NOT NULL DEFAULT 'SHOP THE DROP',
    cta_url TEXT NOT NULL DEFAULT '',
    target_segment TEXT NOT NULL DEFAULT 'All Consented',
    scheduled_for TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Draft',
    consent_verified_count INTEGER NOT NULL DEFAULT 0,
    sent_count INTEGER NOT NULL DEFAULT 0,
    open_count INTEGER NOT NULL DEFAULT 0,
    click_count INTEGER NOT NULL DEFAULT 0,
    conversion_count INTEGER NOT NULL DEFAULT 0,
    revenue_attributed REAL NOT NULL DEFAULT 0,
    data_source TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (featured_product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS workflows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workflow_name TEXT NOT NULL,
    trigger_event TEXT NOT NULL,
    condition_json TEXT NOT NULL DEFAULT '{}',
    action_type TEXT NOT NULL,
    action_config_json TEXT NOT NULL DEFAULT '{}',
    requires_approval INTEGER NOT NULL DEFAULT 1,
    is_enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workflow_executions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workflow_id INTEGER NOT NULL,
    dedup_key TEXT NOT NULL UNIQUE,
    trigger_event TEXT NOT NULL,
    entity_ref TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'executed',
    result_summary TEXT NOT NULL DEFAULT '',
    error_message TEXT NOT NULL DEFAULT '',
    executed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS collection_launches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collection_name TEXT NOT NULL,
    product_id INTEGER,
    launch_date TEXT NOT NULL DEFAULT '',
    product_description TEXT NOT NULL DEFAULT '',
    selling_price REAL NOT NULL DEFAULT 0,
    production_cost REAL NOT NULL DEFAULT 0,
    pricing_approved INTEGER NOT NULL DEFAULT 0,
    creative_approved INTEGER NOT NULL DEFAULT 0,
    checklist_json TEXT NOT NULL DEFAULT '[]',
    calendar_json TEXT NOT NULL DEFAULT '[]',
    campaign_notes TEXT NOT NULL DEFAULT '',
    post_launch_notes TEXT NOT NULL DEFAULT '',
    actual_revenue REAL NOT NULL DEFAULT 0,
    actual_units INTEGER NOT NULL DEFAULT 0,
    readiness_score INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Planning',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS support_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_number TEXT NOT NULL UNIQUE,
    customer_id INTEGER,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL DEFAULT '',
    order_number TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'General',
    subject TEXT NOT NULL,
    enquiry_text TEXT NOT NULL,
    resolution_status TEXT NOT NULL DEFAULT 'Open',
    satisfaction_rating INTEGER,
    suggested_response TEXT NOT NULL DEFAULT '',
    final_response TEXT NOT NULL DEFAULT '',
    policy_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS integration_connections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider_key TEXT NOT NULL UNIQUE,
    provider_name TEXT NOT NULL,
    connection_status TEXT NOT NULL DEFAULT 'disconnected',
    permissions_scope TEXT NOT NULL DEFAULT '',
    account_label TEXT NOT NULL DEFAULT '',
    last_sync_at TEXT NOT NULL DEFAULT '',
    last_error TEXT NOT NULL DEFAULT '',
    config_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS integration_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider_key TEXT NOT NULL,
    action_type TEXT NOT NULL,
    records_processed INTEGER NOT NULL DEFAULT 0,
    duplicates_skipped INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'success',
    message TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(order_date, order_status);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_customers_segment ON customers(segment);
CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);
CREATE INDEX IF NOT EXISTS idx_email_subs_consent ON email_subscribers(marketing_consent, unsubscribed);
CREATE INDEX IF NOT EXISTS idx_workflow_exec_status ON workflow_executions(status, workflow_id);
CREATE INDEX IF NOT EXISTS idx_launches_date ON collection_launches(launch_date, status);
CREATE INDEX IF NOT EXISTS idx_support_status ON support_tickets(resolution_status, category);
"""


def get_connection(db_path: Path | None = None) -> sqlite3.Connection:
    path = db_path or Config.DATABASE_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: Path | None = None) -> Path:
    path = db_path or Config.DATABASE_PATH
    pre_existing_needs_migration = False
    if path.exists():
        with get_connection(path) as check_conn:
            has_products = check_conn.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='products'"
            ).fetchone()
            has_p2 = check_conn.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='audience_profiles'"
            ).fetchone()
            has_p3 = check_conn.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='offer_pricing_scenarios'"
            ).fetchone()
            has_p4 = check_conn.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='orders'"
            ).fetchone()
            if has_products and (not has_p2 or not has_p3 or not has_p4):
                pre_existing_needs_migration = True

    if pre_existing_needs_migration:
        backup_database(path, path.parent / "backups")

    with get_connection(path) as conn:
        conn.executescript(SCHEMA_SQL)
        conn.executescript(PHASE2_SCHEMA_SQL)
        conn.executescript(PHASE3_SCHEMA_SQL)
        conn.executescript(PHASE4_SCHEMA_SQL)
        conn.execute("INSERT OR IGNORE INTO brand_settings (id) VALUES (1);")
        _seed_phase4_defaults(conn)
        product_count = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        if product_count == 0:
            _seed_initial_catalog(conn)
        conn.commit()
    return path


def _seed_phase4_defaults(conn: sqlite3.Connection) -> None:
    """Seed real default workflow rules and integration readiness states without fabricating external connections."""
    wf_count = conn.execute("SELECT COUNT(*) FROM workflows").fetchone()[0]
    if wf_count == 0:
        default_workflows = [
            (
                "New Product -> Launch Checklist",
                "product_created",
                json.dumps({}),
                "create_launch_checklist",
                json.dumps({"days_offset": 7}),
                0,
                1,
            ),
            (
                "Campaign Completed -> Request Performance Data",
                "campaign_completed",
                json.dumps({}),
                "request_performance_data",
                json.dumps({"note": "Log final impressions, clicks, spend, and revenue in A/B Tracker."}),
                0,
                1,
            ),
            (
                "Low Profit Threshold -> Margin Warning",
                "profit_below_threshold",
                json.dumps({"min_profit": 10.0}),
                "create_profit_warning",
                json.dumps({"severity": "warning"}),
                0,
                1,
            ),
            (
                "New Order -> Sync Customer CRM History",
                "order_recorded",
                json.dumps({}),
                "sync_customer_crm",
                json.dumps({}),
                0,
                1,
            ),
            (
                "Approaching Launch -> Schedule Reminder",
                "launch_date_approaching",
                json.dumps({"within_days": 7}),
                "create_launch_reminder",
                json.dumps({}),
                0,
                1,
            ),
            (
                "Repeat Purchase -> Queue Retention Offer Draft",
                "repeat_purchase_detected",
                json.dumps({"min_orders": 2}),
                "queue_retention_draft",
                json.dumps({"offer": "10% Returning Collector Appreciation"}),
                1,
                1,
            ),
        ]
        for wf in default_workflows:
            conn.execute(
                """
                INSERT INTO workflows (
                    workflow_name, trigger_event, condition_json, action_type,
                    action_config_json, requires_approval, is_enabled
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                wf,
            )

    default_integrations = [
        ("fourthwall", "Fourthwall Storefront", "csv_ready", "CSV Order & Product Export", "Local CSV Import Ready", ""),
        ("ga4", "Google Analytics 4", "disconnected", "Read Measurement ID / UTM Analytics (No Live OAuth)", "", ""),
        ("google_ads", "Google Ads", "disconnected", "Conversion Tag Metadata Only", "", ""),
        ("meta_ads", "Meta Advertising", "disconnected", "Pixel ID Metadata Only", "", ""),
        ("pinterest", "Pinterest Ads & Catalog", "disconnected", "Tag / Keyword Export Ready", "", ""),
        ("email_provider", "Email Marketing Provider", "csv_ready", "Consented Subscriber CSV Export", "Consented Export Ready", ""),
        ("csv_imports", "CSV Data Importer", "connected", "Orders, Customers, Reviews & Attribution CSV", "Built-in Local Importer", ""),
    ]
    for row in default_integrations:
        conn.execute(
            """
            INSERT OR IGNORE INTO integration_connections (
                provider_key, provider_name, connection_status, permissions_scope, account_label, last_error
            ) VALUES (?, ?, ?, ?, ?, ?)
            """,
            row,
        )


def _seed_initial_catalog(conn: sqlite3.Connection) -> None:
    """Seed realistic ACIDMART starter products and sample manual campaign records."""
    starter_products = [
        (
            "ACID-01 Heavyweight Boxy Hoodie",
            "480gsm garment-dyed French terry with acid-lime woven chest tab and drop shoulder fit.",
            125.00,
            34.50,
            72.4,
            "https://acidmart.example.com/products/acid-01-boxy-hoodie",
            "S, M, L, XL, XXL",
            "Hoodie",
            "Core Drop",
            "heavyweight,hoodie,boxy,drop-01",
        ),
        (
            "MONO-02 Graphic Oversized Tee",
            "260gsm combed cotton oversized tee with front geometric print and thick ribbed collar.",
            58.00,
            13.20,
            77.2,
            "https://acidmart.example.com/products/mono-02-tee",
            "S, M, L, XL",
            "T-Shirt",
            "Graphic Series",
            "oversized,260gsm,tee,graphic",
        ),
        (
            "TECH-03 Utility Cargo Pant",
            "Ripstop twill utility cargo with articulated knees, concealed zip pockets, and snap cuffs.",
            140.00,
            41.00,
            70.7,
            "https://acidmart.example.com/products/tech-03-cargo",
            "28, 30, 32, 34, 36",
            "Bottoms",
            "Technical",
            "cargo,utility,ripstop,bottoms",
        ),
    ]
    for row in starter_products:
        conn.execute(
            """
            INSERT INTO products (
                name, description, selling_price, production_cost, profit_margin,
                product_url, available_sizes, clothing_type, category, tags
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            row,
        )

    starter_images = [
        (1, "front", "/src/assets/images/acidmart_heavy_hoodie_1796720397515.jpg", "acidmart_heavy_hoodie.jpg"),
        (1, "lifestyle", "/src/assets/images/acidmart_streetwear_model_1796720399582.jpg", "acidmart_streetwear_model.jpg"),
        (2, "front", "/src/assets/images/acidmart_graphic_tee_1796720398867.jpg", "acidmart_graphic_tee.jpg"),
        (3, "front", "/src/assets/images/acidmart_utility_cargo_1796720399089.jpg", "acidmart_utility_cargo.jpg"),
    ]
    for img_row in starter_images:
        conn.execute(
            """
            INSERT INTO product_images (product_id, view_type, file_path, original_filename)
            VALUES (?, ?, ?, ?)
            """,
            img_row,
        )

    conn.execute(
        """
        INSERT INTO advertising_projects (folder_name, project_name, product_id, project_type, status, notes, payload_json)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "Drop 01 Launch",
            "ACID-01 Hoodie Launch Kit",
            1,
            "Full Campaign",
            "Ready",
            "4:5 IG carousel + 9:16 Reels sequence + 5 Creative Lab concepts.",
            json.dumps({"formats": ["1080x1920", "1080x1080"]}),
        ),
    )

    conn.execute(
        """
        INSERT INTO campaigns (
            campaign_name, product_id, objective, target_audience, platform,
            description, budget, start_date, end_date, destination_url,
            selected_creative, status, data_origin
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "DROP 01 · ACID-01 Hoodie Launch",
            1,
            "Conversions",
            "Streetwear collectors 18–32, urban metro areas",
            "Instagram",
            "Launch Reels + Square showcase driving traffic to ACID-01 product page.",
            450.00,
            "2026-12-01",
            "2026-12-21",
            "https://acidmart.example.com/products/acid-01-boxy-hoodie?utm_source=instagram&utm_medium=paid_social&utm_campaign=drop01",
            "Concept C · Bold Headline",
            "Active",
            "manual",
        ),
    )

    conn.execute(
        """
        INSERT INTO ab_tests (test_name, product_id, platform, status)
        VALUES (?, ?, ?, ?)
        """,
        ("ACID-01 Angle Split: Product vs Bold Headline", 1, "Instagram", "Running"),
    )

    sample_perf = [
        (1, 1, "Concept A · Macro Fleece Detail", "2026-12-02", 8400, 210, 192, 26, 9, 145.0, 1125.0, "manual"),
        (1, 1, "Concept C · Bold Acid-Lime Hook", "2026-12-04", 9600, 326, 298, 41, 15, 165.0, 1875.0, "manual"),
    ]
    for p in sample_perf:
        conn.execute(
            """
            INSERT INTO performance_records (
                campaign_id, ab_test_id, creative_name, recorded_date,
                impressions, clicks, website_visits, add_to_carts,
                purchases, spend, revenue, data_source
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            p,
        )

    conn.execute(
        """
        INSERT INTO campaign_calendar_entries (title, entry_type, platform, scheduled_date, reminder_note, progress_status, campaign_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "ACID-01 Heavyweight Hoodie Teaser Reel",
            "Drop Launch",
            "Instagram",
            "2026-12-10",
            "Publish 9:16 teaser 48h before checkout opens.",
            "Scheduled",
            1,
        ),
    )


def backup_database(db_path: Path | None = None, backup_dir: Path | None = None) -> Path:
    """Create a timestamped hot SQLite backup safely."""
    src = db_path or Config.DATABASE_PATH
    dest_dir = backup_dir or Config.BACKUP_DIR
    dest_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S_%f")
    dest = dest_dir / f"acidmart_backup_{stamp}.db"
    counter = 1
    while dest.exists():
        dest = dest_dir / f"acidmart_backup_{stamp}_{counter}.db"
        counter += 1
    with sqlite3.connect(str(src)) as source_conn, sqlite3.connect(str(dest)) as dest_conn:
        source_conn.backup(dest_conn)
    return dest


def list_backups(backup_dir: Path | None = None) -> list[dict[str, Any]]:
    dest_dir = backup_dir or Config.BACKUP_DIR
    dest_dir.mkdir(parents=True, exist_ok=True)
    items: list[dict[str, Any]] = []
    for f in sorted(dest_dir.glob("*.db"), key=lambda p: p.stat().st_mtime, reverse=True):
        st = f.stat()
        items.append(
            {
                "filename": f.name,
                "size_bytes": st.st_size,
                "modified_at": datetime.utcfromtimestamp(st.st_mtime).strftime("%Y-%m-%d %H:%M:%S"),
            }
        )
    return items


def restore_database(
    backup_filename: str,
    db_path: Path | None = None,
    backup_dir: Path | None = None,
) -> dict[str, Any]:
    """Validate SQLite integrity, take a safety snapshot, and restore safely."""
    target = db_path or Config.DATABASE_PATH
    bdir = (backup_dir or Config.BACKUP_DIR).resolve()
    safe_name = Path(str(backup_filename or "")).name
    if not safe_name or not safe_name.endswith(".db"):
        raise ValueError("Invalid backup filename.")
    candidate = (bdir / safe_name).resolve()
    if not str(candidate).startswith(str(bdir) + os.sep):
        raise ValueError("Backup path escapes backup directory.")
    if not candidate.exists():
        raise ValueError("Selected backup file does not exist.")

    with sqlite3.connect(str(candidate)) as check_conn:
        check = check_conn.execute("PRAGMA integrity_check;").fetchone()
        if not check or check[0] != "ok":
            raise ValueError("Backup file failed SQLite integrity check.")

    safety_backup = None
    if target.exists():
        safety_backup = backup_database(target, bdir)

    with sqlite3.connect(str(candidate)) as src_conn, sqlite3.connect(str(target)) as dst_conn:
        src_conn.backup(dst_conn)

    return {
        "restored_from": safe_name,
        "safety_backup": safety_backup.name if safety_backup else "",
    }


def rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(r) for r in rows]
