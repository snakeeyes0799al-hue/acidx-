from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from acidmart_ad_studio.database.db import get_connection, init_db
from acidmart_ad_studio.models.repositories import StudioRepository
from acidmart_ad_studio.services.phase2_service import (
    analyze_sales_funnel,
    answer_marketing_strategist,
    build_audience_recommendations,
    build_retargeting_plan,
    build_trend_concept,
    compute_launch_simulation,
    compute_revenue_forecast,
    evaluate_brand_consistency,
    generate_content_factory_package,
    generate_seo_intelligence,
)


class AcidmartPhase2Tests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "phase2_test.db"
        init_db(self.db_path)
        self.repo = StudioRepository(self.db_path)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_safe_migration_preserves_existing_records_and_creates_backup(self) -> None:
        # Simulate pre-Phase-2 database having products & without audience_profiles
        legacy_db = Path(self.tmp.name) / "legacy.db"
        with get_connection(legacy_db) as conn:
            conn.execute("CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);")
            conn.execute("INSERT INTO products (name) VALUES ('LEGACY ACID HOODIE');")
            conn.commit()

        # Running init_db must back up legacy DB and migrate without wiping LEGACY ACID HOODIE
        init_db(legacy_db)
        backups = list((Path(self.tmp.name) / "backups").glob("acidmart_backup_*.db"))
        self.assertGreaterEqual(len(backups), 1)
        with get_connection(legacy_db) as conn:
            row = conn.execute("SELECT name FROM products WHERE name='LEGACY ACID HOODIE'").fetchone()
            self.assertIsNotNone(row)
            has_p2 = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='audience_profiles'").fetchone()
            self.assertIsNotNone(has_p2)

    def test_audience_and_mockup_persistence(self) -> None:
        product = self.repo.list_products()[0]
        rec = build_audience_recommendations({"persona_name": "Nairobi Street Collector"}, product)
        saved_aud = self.repo.create_audience_profile(
            {
                "product_id": product["id"],
                "persona_name": "Urban Skate Creative",
                "age_range": "19-28",
                **rec,
            }
        )
        self.assertEqual(saved_aud["persona_name"], "Urban Skate Creative")
        self.assertEqual(len(self.repo.list_audience_profiles(product["id"])), 1)

        mockup = self.repo.save_mockup_project(
            {
                "product_id": product["id"],
                "title": "ACID-01 Concrete Wall Layout",
                "scene_style": "urban",
            }
        )
        self.assertIn("Visual mockup composition only", mockup["representation_notice"])

    def test_seo_no_fabricated_metrics_and_retargeting_unverified(self) -> None:
        product = self.repo.list_products()[0]
        brand = self.repo.get_brand_kit()
        seo = generate_seo_intelligence(product, brand)
        self.assertIn("unavailable", seo["metrics_status"].lower())
        saved_seo = self.repo.save_seo_record({"product_id": product["id"], **seo})
        self.assertTrue(saved_seo["seo_title"])

        rt = build_retargeting_plan({"audience_segment": "abandoned_cart"}, product, brand)
        saved_rt = self.repo.save_retargeting_plan({"campaign_name": "Cart Recovery", "product_id": product["id"], **rt})
        self.assertEqual(saved_rt["integration_verified"], 0)

    def test_trend_radar_and_content_factory_distinct_assets(self) -> None:
        product = self.repo.list_products()[0]
        brand = self.repo.get_brand_kit()
        trend = build_trend_concept({"category": "Graffiti culture", "theme_name": "Raw Stencil Oversize"})
        saved_t = self.repo.create_trend_research({"category": "Graffiti culture", "theme_name": "Raw Stencil Oversize", **trend})
        self.assertEqual(saved_t["data_origin"], "manual_research")

        pack = generate_content_factory_package(product, brand, "2026-12-10")
        self.assertEqual(len(pack), 8)
        captions = {item["caption"] for item in pack}
        self.assertEqual(len(captions), 8)  # Zero duplicated captions across platforms
        saved_pack = self.repo.save_social_content_batch(pack)
        self.assertEqual(len(saved_pack), 8)

    def test_funnel_brand_checker_forecast_strategist_launch(self) -> None:
        funnel = analyze_sales_funnel(
            {
                "impressions": 10000,
                "clicks": 300,
                "website_visits": 280,
                "product_page_views": 210,
                "add_to_cart": 28,
                "checkout_initiation": 14,
                "purchases": 7,
                "spend": 140,
                "revenue": 875,
            }
        )
        self.assertEqual(funnel["rates"]["ctr"], 3.0)
        self.assertEqual(funnel["largest_dropoff"]["stage"], "Impressions -> Clicks")

        brand = self.repo.get_brand_kit()
        audit = evaluate_brand_consistency({"headline_text": "Heavyweight Boxy Drop", "cta_text": "SHOP NOW"}, brand, ["#000000", "#B6FF00"])
        needs_conf = [c for c in audit["checks"] if c["status"] == "needs_confirmation"]
        self.assertGreaterEqual(len(needs_conf), 4)

        forecast = compute_revenue_forecast(
            {
                "selling_price": 120,
                "production_cost": 35,
                "platform_fees": 5,
                "shipping_costs": 10,
                "other_variable_expenses": 0,
                "ad_budget": 350,
                "estimated_clicks": 500,
                "estimated_conversion_rate": 3.0,
            }
        )
        self.assertIn("Hypothetical", forecast["disclaimer"])
        self.assertEqual(forecast["scenarios"]["base"]["projected_sales"], 15)

        snap = self.repo.get_strategist_snapshot()
        ans = answer_marketing_strategist("Which product should I promote next?", snap)
        self.assertIn("MONO-02", ans["answer_summary"])
        self.assertIn("77.2%", ans["answer_summary"])

        sim = compute_launch_simulation({"collection_name": "DROP 03", "selling_price": 120, "production_cost": 40, "expected_demand": 50, "marketing_budget": 400}, brand)
        saved_sim = self.repo.save_launch_simulation({"collection_name": "DROP 03", "selling_price": 120, "production_cost": 40, "expected_demand": 50, "marketing_budget": 400}, sim)
        self.assertIn("does not guarantee sales", saved_sim["disclaimer"])


if __name__ == "__main__":
    unittest.main()
