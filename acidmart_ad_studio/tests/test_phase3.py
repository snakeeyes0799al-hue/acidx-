from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from acidmart_ad_studio.database.db import get_connection, init_db
from acidmart_ad_studio.models.repositories import StudioRepository
from acidmart_ad_studio.services.phase3_service import (
    analyse_customer_reviews,
    analyse_landing_page,
    build_influencer_assets,
    build_utm_tracking_url,
    compute_business_command_centre,
    detect_ad_fatigue,
    generate_creative_autopilot,
    simulate_offer_pricing,
    summarize_attribution,
)


class AcidmartPhase3Tests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "phase3_test.db"
        init_db(self.db_path)
        self.repo = StudioRepository(self.db_path)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_phase3_migration_preserves_phase1_and_phase2_data(self) -> None:
        legacy_db = Path(self.tmp.name) / "p2_existing.db"
        with get_connection(legacy_db) as conn:
            conn.execute("CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);")
            conn.execute("CREATE TABLE audience_profiles (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER, persona_name TEXT NOT NULL);")
            conn.execute("INSERT INTO products (name) VALUES ('ARCHIVE CARGO PANT');")
            conn.execute("INSERT INTO audience_profiles (persona_name) VALUES ('Night Skate Scene');")
            conn.commit()

        init_db(legacy_db)
        backups = list((Path(self.tmp.name) / "backups").glob("acidmart_backup_*.db"))
        self.assertGreaterEqual(len(backups), 1)
        with get_connection(legacy_db) as conn:
            p = conn.execute("SELECT name FROM products WHERE name='ARCHIVE CARGO PANT'").fetchone()
            a = conn.execute("SELECT persona_name FROM audience_profiles WHERE persona_name='Night Skate Scene'").fetchone()
            p3 = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='offer_pricing_scenarios'").fetchone()
            self.assertIsNotNone(p)
            self.assertIsNotNone(a)
            self.assertIsNotNone(p3)

    def test_offer_pricing_lab_calculations_and_loss_warning(self) -> None:
        loss_res = simulate_offer_pricing(
            {
                "production_cost": 40,
                "current_selling_price": 120,
                "proposed_selling_price": 80,
                "platform_fees": 5,
                "shipping_costs": 12,
                "discount_pct": 40,
                "bundle_size": 2,
                "bundle_price": 90,
                "ad_expenditure": 200,
            }
        )
        # 80 * 0.6 = 48 net price; costs = 40+5+12 = 57 -> -9 unit loss
        self.assertEqual(loss_res["effective_selling_price"], 48.0)
        self.assertEqual(loss_res["contribution_margin_dollars"], -9.0)
        self.assertTrue(any("LOSS ALERT" in w for w in loss_res["warnings"]))
        self.assertTrue(any("BUNDLE LOSS ALERT" in w for w in loss_res["warnings"]))

        saved = self.repo.save_pricing_scenario({"scenario_name": "40% Clearance Test", "production_cost": 40, "proposed_selling_price": 80}, loss_res)
        self.assertEqual(saved["scenario_name"], "40% Clearance Test")

    def test_creative_autopilot_and_landing_page_optimiser_honesty(self) -> None:
        product = self.repo.list_products()[0]
        brand = self.repo.get_brand_kit()
        pack = generate_creative_autopilot(
            {"platform": "Instagram", "objective": "Conversions", "target_audience": "Streetwear buyers", "tone": "Bold Streetwear"},
            product,
            brand,
        )
        self.assertIn(product["name"], pack["headline"] + pack["primary_text"])
        self.assertEqual(len(pack["video_storyboard"]), 4)
        saved_pack = self.repo.save_autopilot_package(pack)
        self.assertEqual(saved_pack["platform"], "Instagram")

        audit = analyse_landing_page(
            {
                "page_url": "https://acidmart-shop.fourthwall.com/products/acid-01",
                "fetch_status": "unavailable",
                "fetch_note": "Live fetch skipped or unreachable; evaluated from user-provided details.",
                "manual_title": product["name"],
                "manual_description": product["description"],
                "manual_price_text": "$125.00",
                "has_size_guide": True,
            },
            product,
            brand,
        )
        self.assertEqual(audit["fetch_status"], "unavailable")
        self.assertGreater(audit["conversion_score"], 40)
        saved_audit = self.repo.save_landing_page_audit({"product_id": product["id"], "manual_title": product["name"]}, audit)
        self.assertTrue(saved_audit["optimised_title"])

    def test_ad_fatigue_detector_requires_sufficient_data_and_flags_decay(self) -> None:
        sparse = detect_ad_fatigue([], [{"creative_name": "Solo Run", "recorded_date": "2026-12-01", "impressions": 200, "clicks": 6}])
        self.assertEqual(sparse["creatives"][0]["status"], "insufficient_data")

        decay = detect_ad_fatigue(
            [],
            [
                {"creative_name": "Hoodie Hero", "recorded_date": "2026-12-01", "impressions": 3000, "clicks": 120, "conversions": 9, "spend": 120, "revenue": 1125, "frequency": 1.6, "engagement_rate": 4.2, "creative_age_days": 5},
                {"creative_name": "Hoodie Hero", "recorded_date": "2026-12-25", "impressions": 3200, "clicks": 64, "conversions": 2, "spend": 140, "revenue": 250, "frequency": 3.8, "engagement_rate": 2.4, "creative_age_days": 29},
            ],
        )
        self.assertEqual(decay["creatives"][0]["status"], "replace_recommended")
        self.assertGreaterEqual(len(decay["warnings"]), 1)

    def test_reviews_influencers_attribution_and_command_centre(self) -> None:
        product = self.repo.list_products()[0]
        brand = self.repo.get_brand_kit()

        with self.assertRaises(ValueError):
            analyse_customer_reviews({"raw_text": "   "}, product)

        rev = analyse_customer_reviews(
            {"raw_text": "Heavyweight fabric feels solid and boxy fit is clean\nShipping was slow and hoodie runs slightly small"},
            product,
        )
        self.assertEqual(rev["review_count"], 2)
        self.assertGreaterEqual(len(rev["positives"]), 1)
        self.assertGreaterEqual(len(rev["delivery_concerns"]), 1)
        self.repo.save_review_report(rev)

        assets = build_influencer_assets(
            {"creator_name": "KAI STREETS", "platform": "TikTok", "proposed_payment": 150, "commission_pct": 12, "revenue": 500},
            product,
            brand,
        )
        self.assertEqual(assets["commission_owed"], 60.0)
        inf = self.repo.create_influencer({"creator_name": "KAI STREETS", "platform": "TikTok", "proposed_payment": 150, "commission_pct": 12, "revenue": 500, **assets})
        self.assertEqual(inf["data_source"], "manual")

        with self.assertRaises(ValueError):
            build_utm_tracking_url({"base_url": "javascript:alert(1)"}, brand)

        utm_url = build_utm_tracking_url({"base_url": product["product_url"], "utm_source": "tiktok", "utm_medium": "creator", "utm_campaign": "drop01"}, brand)
        self.assertIn("utm_source=tiktok", utm_url)
        self.repo.create_attribution_record({"base_url": product["product_url"], "tracking_url": utm_url, "platform": "TikTok", "product_id": product["id"], "website_visits": 120, "purchases": 4, "revenue": 500, "ad_spend": 100, "data_source": "manual"})
        attr_sum = summarize_attribution(self.repo.list_attribution_records())
        self.assertEqual(attr_sum["totals"]["purchases"], 4)

        cmd = compute_business_command_centre(self.repo.get_command_centre_snapshot(), {})
        self.assertGreaterEqual(cmd["kpis"]["total_products"], 3)
        self.assertGreater(cmd["kpis"]["total_recorded_revenue"], 0)


if __name__ == "__main__":
    unittest.main()
