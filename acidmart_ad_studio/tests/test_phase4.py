from __future__ import annotations

import sqlite3
import tempfile
import unittest
from pathlib import Path

from acidmart_ad_studio.database.db import backup_database, init_db, list_backups, restore_database
from acidmart_ad_studio.models.repositories import StudioRepository
from acidmart_ad_studio.services.phase4_service import (
    compute_growth_intelligence,
    compute_launch_readiness,
    generate_retention_campaign,
    parse_customers_csv,
    parse_orders_csv,
)


class AcidmartPhase4Tests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "acidmart_p4.db"
        self.backup_dir = Path(self.tmp.name) / "backups"
        init_db(self.db_path)
        self.repo = StudioRepository(self.db_path)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_orders_crm_sync_and_csv_dedup(self) -> None:
        # 1. Create order -> auto-creates customer, computes profit, runs order_recorded workflow
        order1 = self.repo.create_order(
            {
                "order_number": "FW-1001",
                "order_date": "2026-12-01",
                "customer_name": "Kira Vance",
                "customer_email": "Kira@AcidmartTest.com",
                "product_id": 1,
                "size": "L",
                "quantity": 1,
                "order_status": "Confirmed",
                "fulfilment_status": "Shipped",
            }
        )
        self.assertEqual(order1["total_amount"], 125.0)
        self.assertGreater(order1["net_profit"], 80.0)

        customers = self.repo.list_customers("Kira")
        self.assertEqual(len(customers), 1)
        self.assertEqual(customers[0]["email"], "kira@acidmarttest.com")
        self.assertEqual(customers[0]["segment"], "First-Time")
        self.assertEqual(customers[0]["order_count"], 1)

        # 2. Second order -> promotes customer to High-Value/Returning and queues approval-gated repeat workflow
        self.repo.create_order(
            {
                "order_number": "FW-1002",
                "order_date": "2026-12-05",
                "customer_name": "Kira Vance",
                "customer_email": "kira@acidmarttest.com",
                "product_id": 1,
                "size": "L",
                "quantity": 2,
                "order_status": "Confirmed",
                "fulfilment_status": "Delivered",
            }
        )
        updated_cust = self.repo.list_customers("kira@acidmarttest.com")[0]
        self.assertEqual(updated_cust["order_count"], 2)
        self.assertEqual(updated_cust["segment"], "High-Value")  # >= 250 spend

        execs = self.repo.list_workflow_executions()
        pending = [e for e in execs if e["status"] == "pending_approval"]
        self.assertGreaterEqual(len(pending), 1)

        # Duplicate order number blocked
        with self.assertRaises(ValueError):
            self.repo.create_order({"order_number": "FW-1001", "product_id": 1, "quantity": 1})

        # CSV import skips duplicate FW-1001 and imports FW-1003
        csv_text = (
            "order_number,order_date,customer_name,customer_email,product_name,size,quantity,total_amount\n"
            "FW-1001,2026-12-01,Kira Vance,kira@acidmarttest.com,ACID-01 Heavyweight Boxy Hoodie,L,1,125\n"
            "FW-1003,2026-12-06,Devon Cole,devon@example.com,MONO-02 Graphic Oversized Tee,M,1,58\n"
        )
        by_name = {str(p["name"]).lower(): p for p in self.repo.list_products()}
        parsed = parse_orders_csv(csv_text, by_name)
        summary = self.repo.import_orders_batch(parsed)
        self.assertEqual(summary["imported"], 1)
        self.assertEqual(summary["duplicates_skipped"], 1)

    def test_retention_and_email_consent_gate(self) -> None:
        # Unconsented subscriber must be blocked from scheduling/sending
        self.repo.upsert_email_subscriber(
            {
                "email": "optout@example.com",
                "full_name": "Opt Out User",
                "segment": "First-Time",
                "marketing_consent": 0,
            }
        )
        with self.assertRaises(ValueError):
            self.repo.create_email_campaign(
                {
                    "campaign_name": "Drop 02 Dispatch",
                    "subject_line": "ACIDMART Drop 02",
                    "target_segment": "First-Time",
                    "status": "Scheduled",
                }
            )

        # Consented subscriber succeeds, then unsubscribe removes eligibility
        sub = self.repo.upsert_email_subscriber(
            {
                "email": "collector@example.com",
                "full_name": "Consented Collector",
                "segment": "First-Time",
                "marketing_consent": 1,
            }
        )
        camp = self.repo.create_email_campaign(
            {
                "campaign_name": "Drop 02 Dispatch",
                "subject_line": "ACIDMART Drop 02",
                "target_segment": "First-Time",
                "status": "Scheduled",
            }
        )
        self.assertEqual(camp["consent_verified_count"], 1)

        self.repo.toggle_subscriber_unsubscribe(sub["id"], True)
        with self.assertRaises(ValueError):
            self.repo.update_email_campaign(camp["id"], {"status": "Recorded Sent"})

        # Retention generation never auto-sends without approval
        draft = generate_retention_campaign(
            {"campaign_type": "Returning Offer", "target_segment": "Returning"},
            self.repo.get_product(1),
            self.repo.get_brand_kit(),
            self.repo.list_products(),
        )
        self.assertIn("never sent automatically", draft["sending_notice"].lower())

    def test_workflows_dedup_launches_support_growth_and_restore(self) -> None:
        # Creating a product triggers product_created -> Launch Manager checklist
        new_prod = self.repo.create_product(
            {
                "name": "ACID-99 Archival Zip",
                "description": "Heavyweight 500gsm zip hoodie for Drop 04.",
                "selling_price": 150,
                "production_cost": 42,
            }
        )
        launches = self.repo.list_collection_launches()
        self.assertTrue(any("ACID-99 Archival Zip" in l["collection_name"] for l in launches))

        # Re-running same trigger/entity_ref prevents duplicate workflow execution
        dup_runs = self.repo.run_workflows_for_trigger(
            "product_created", f"product:{new_prod['id']}", {"product_id": new_prod["id"], "product_name": new_prod["name"]}
        )
        self.assertEqual(len(dup_runs), 0)

        # Launch readiness scoring
        readiness = compute_launch_readiness(
            {
                "pricing_approved": 1,
                "creative_approved": 1,
                "product_description": "Full architectural spec description ready for drop day.",
                "launch_date": "2026-12-20",
                "checklist": [{"task": "t1", "done": True}, {"task": "t2", "done": True}],
            }
        )
        self.assertEqual(readiness["readiness_score"], 100)

        # Support ticket refuses unconfirmed refund promises
        self.repo.create_order(
            {
                "order_number": "FW-9001",
                "order_date": "2026-12-03",
                "customer_name": "Marcus",
                "customer_email": "marcus@example.com",
                "product_id": 1,
                "quantity": 1,
                "order_status": "Confirmed",
                "fulfilment_status": "Packed",
            }
        )
        ticket = self.repo.create_support_ticket(
            {
                "customer_name": "Marcus",
                "customer_email": "marcus@example.com",
                "order_number": "FW-9001",
                "category": "Refund Enquiry",
                "subject": "Order refund request",
                "enquiry_text": "Can I refund my hoodie?",
            }
        )
        self.assertIn("no refund has been issued yet", ticket["suggested_response"].lower())

        # Growth intelligence computes real order metrics
        growth = compute_growth_intelligence(self.repo.get_growth_snapshot())
        self.assertEqual(growth["actual_metrics"]["total_orders"], 1)
        self.assertEqual(growth["actual_metrics"]["average_order_value"], 125.0)

        # Backup & safe restore preserves integrity
        bpath = backup_database(self.db_path, self.backup_dir)
        backups = list_backups(self.backup_dir)
        self.assertEqual(backups[0]["filename"], bpath.name)

        # Add a temporary customer after backup, then restore and confirm snapshot reverted
        self.repo.upsert_customer({"customer_name": "After Backup User", "email": "after@example.com"})
        self.assertEqual(len(self.repo.list_customers("after@example.com")), 1)
        res = restore_database(bpath.name, self.db_path, self.backup_dir)
        self.assertEqual(res["restored_from"], bpath.name)
        self.assertEqual(len(self.repo.list_customers("after@example.com")), 0)

    def test_customer_csv_validation(self) -> None:
        csv_text = "customer_name,email,marketing_consent\nZara,zara@example.com,yes\n"
        rows = parse_customers_csv(csv_text)
        out = self.repo.import_customers_batch(rows)
        self.assertEqual(out["imported"], 1)
        dup_out = self.repo.import_customers_batch(rows)
        self.assertEqual(dup_out["duplicates_skipped"], 1)


if __name__ == "__main__":
    unittest.main()
