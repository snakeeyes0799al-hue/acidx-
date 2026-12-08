from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from acidmart_ad_studio.database.db import backup_database, init_db
from acidmart_ad_studio.models.repositories import StudioRepository
from acidmart_ad_studio.services.analysis_service import (
    analyze_hook_heuristic,
    detect_ab_winner,
    generate_five_concepts,
)
from acidmart_ad_studio.services.copywriter_service import generate_rule_based_copy
from acidmart_ad_studio.utils.math_helpers import calculate_ad_metrics, calculate_profitability
from acidmart_ad_studio.utils.security import safe_csv_cell, sanitize_filename, validate_image_magic_bytes


class AcidmartCoreTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "test_acidmart.db"
        init_db(self.db_path)
        self.repo = StudioRepository(self.db_path)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_seeded_products_and_crud(self) -> None:
        products = self.repo.list_products()
        self.assertGreaterEqual(len(products), 3)
        created = self.repo.create_product(
            {
                "name": "ACID-04 Nylon Shell",
                "selling_price": 160.0,
                "production_cost": 48.0,
                "clothing_type": "Jacket",
            }
        )
        self.assertEqual(created["name"], "ACID-04 Nylon Shell")
        self.assertAlmostEqual(created["profit_margin"], 70.0, places=1)
        self.assertTrue(self.repo.delete_product(created["id"]))

    def test_metrics_zero_division_safety(self) -> None:
        metrics = calculate_ad_metrics(0, 0, 0, 0.0, 0.0)
        self.assertEqual(metrics["ctr"], 0.0)
        self.assertEqual(metrics["cpc"], 0.0)
        self.assertEqual(metrics["roas"], 0.0)

    def test_profitability_loss_warning(self) -> None:
        res = calculate_profitability(
            selling_price=100.0,
            production_cost=40.0,
            platform_fees=5.0,
            shipping_absorbed=10.0,
            other_variable_costs=5.0,
            ad_spend=200.0,
            sales_count=2,
        )
        self.assertEqual(res["net_contribution_per_sale_before_ads"], 40.0)
        self.assertEqual(res["net_profit_after_ads"], -120.0)
        self.assertTrue(len(res["warnings"]) >= 1)

    def test_winner_detection_low_sample_guard(self) -> None:
        tiny = [
            {"creative_name": "Concept A", "impressions": 120, "clicks": 3, "purchases": 1, "spend": 10, "revenue": 100},
            {"creative_name": "Concept B", "impressions": 150, "clicks": 4, "purchases": 2, "spend": 10, "revenue": 200},
        ]
        res = detect_ab_winner(tiny)
        self.assertEqual(res["status"], "low_sample_warning")

        valid = [
            {"creative_name": "Concept A", "impressions": 4000, "clicks": 120, "purchases": 8, "spend": 120, "revenue": 960},
            {"creative_name": "Concept B", "impressions": 4500, "clicks": 195, "purchases": 16, "spend": 140, "revenue": 1920},
        ]
        win = detect_ab_winner(valid)
        self.assertEqual(win["status"], "winner_detected")
        self.assertEqual(win["recommendations"]["highest_roas"]["creative_name"], "Concept B")

    def test_copywriter_and_hook_and_lab(self) -> None:
        brand = self.repo.get_brand_kit()
        product = self.repo.list_products()[0]
        copy_out = generate_rule_based_copy(product, brand)
        self.assertGreaterEqual(len(copy_out["headlines"]), 5)
        hook = analyze_hook_heuristic(copy_out["headlines"][0])
        self.assertIn("Heuristic copywriting evaluation only", hook["disclaimer"])
        concepts = generate_five_concepts(product, brand)
        self.assertEqual([c["concept_code"] for c in concepts], ["A", "B", "C", "D", "E"])

    def test_security_helpers_and_backup(self) -> None:
        safe = sanitize_filename("../../evil hoodie.png", {"png", "jpg"})
        self.assertTrue(safe.endswith(".png"))
        self.assertNotIn("..", safe)
        self.assertTrue(validate_image_magic_bytes(b"\x89PNG\r\n\x1a\n12345678"))
        self.assertFalse(validate_image_magic_bytes(b"#!/bin/bash_not_img"))
        self.assertEqual(safe_csv_cell("=CMD()"), "'=CMD()")
        backup = backup_database(self.db_path, Path(self.tmp.name) / "backups")
        self.assertTrue(backup.exists())


if __name__ == "__main__":
    unittest.main()
