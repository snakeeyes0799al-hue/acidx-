from __future__ import annotations

import csv
import io
import json
import sys
from pathlib import Path
from typing import Any

# Ensure workspace root is on sys.path when invoked as script
ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from acidmart_ad_studio.config import Config
from acidmart_ad_studio.database.db import (
    backup_database,
    get_connection,
    init_db,
    list_backups,
    restore_database,
)
from acidmart_ad_studio.models.repositories import StudioRepository
from acidmart_ad_studio.services.analysis_service import (
    analyze_competitor_image,
    analyze_hook_heuristic,
    detect_ab_winner,
    evaluate_cta_options,
    generate_five_concepts,
)
from acidmart_ad_studio.services.copywriter_service import generate_rule_based_copy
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
from acidmart_ad_studio.services.phase4_service import (
    SUPPORT_FAQS,
    compute_growth_intelligence,
    filter_consented_subscribers,
    generate_email_campaign_pack,
    generate_retention_campaign,
    parse_customers_csv,
    parse_orders_csv,
)
from acidmart_ad_studio.utils.logger import get_studio_logger
from acidmart_ad_studio.utils.math_helpers import calculate_profitability
from acidmart_ad_studio.utils.security import safe_csv_cell

_logger = get_studio_logger("cli_bridge")


def _ensure_starter_images() -> None:
    """Attach generated starter garment imagery if products exist with zero linked images."""
    with get_connection() as conn:
        img_count = conn.execute("SELECT COUNT(*) FROM product_images").fetchone()[0]
        if img_count == 0:
            prod_rows = conn.execute("SELECT id, name FROM products ORDER BY id ASC").fetchall()
            defaults = [
                ("ACID-01", "/src/assets/images/acidmart_heavy_hoodie_1796720397515.jpg", "front", "acidmart_heavy_hoodie.jpg"),
                ("ACID-01", "/src/assets/images/acidmart_streetwear_model_1796720399582.jpg", "lifestyle", "acidmart_streetwear_model.jpg"),
                ("MONO-02", "/src/assets/images/acidmart_graphic_tee_1796720398867.jpg", "front", "acidmart_graphic_tee.jpg"),
                ("TECH-03", "/src/assets/images/acidmart_utility_cargo_1796720399089.jpg", "front", "acidmart_utility_cargo.jpg"),
            ]
            for row in prod_rows:
                for prefix, path_url, view_type, fname in defaults:
                    if prefix in row["name"]:
                        conn.execute(
                            "INSERT INTO product_images (product_id, view_type, file_path, original_filename) VALUES (?, ?, ?, ?)",
                            (row["id"], view_type, path_url, fname),
                        )
            conn.commit()


def dispatch(action: str, payload: dict[str, Any]) -> Any:
    Config.ensure_directories()
    init_db()
    _ensure_starter_images()
    repo = StudioRepository()

    if action == "dashboard":
        return repo.get_dashboard_summary(payload.get("start_date") or None, payload.get("end_date") or None)

    if action == "get_brand_kit":
        return repo.get_brand_kit()
    if action == "update_brand_kit":
        return repo.update_brand_kit(payload)

    if action == "list_products":
        return repo.list_products()
    if action == "create_product":
        if not str(payload.get("name", "")).strip():
            raise ValueError("Product name is required.")
        return repo.create_product(payload)
    if action == "update_product":
        pid = int(payload["id"])
        updated = repo.update_product(pid, payload)
        if not updated:
            raise ValueError("Product not found.")
        return updated
    if action == "delete_product":
        pid = int(payload["id"])
        if not repo.delete_product(pid):
            raise ValueError("Product not found.")
        return {"deleted": True}
    if action == "add_product_image":
        pid = int(payload["product_id"])
        if not repo.get_product(pid):
            raise ValueError("Product not found.")
        return repo.add_product_image(
            pid,
            str(payload.get("view_type", "front")),
            str(payload["file_path"]),
            str(payload.get("original_filename", "upload.png")),
        )

    if action == "copywriter_generate":
        brand = repo.get_brand_kit()
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else {"name": payload.get("product_name", "ACIDMART Piece")}
        if not product:
            raise ValueError("Selected product not found.")
        return generate_rule_based_copy(
            product,
            brand,
            audience=str(payload.get("audience") or "Streetwear collectors 18–32"),
            platform=str(payload.get("platform") or "Instagram"),
            objective=str(payload.get("objective") or "Conversions"),
            tone=str(payload.get("tone") or "Bold Streetwear"),
            campaign_type=str(payload.get("campaign_type") or "New Drop"),
        )

    if action == "list_image_creatives":
        return repo.list_image_creatives()
    if action == "save_image_creative":
        return repo.save_image_creative(payload)

    if action == "list_video_projects":
        return repo.list_video_projects()
    if action == "save_video_project":
        return repo.save_video_project(payload)

    if action == "testing_lab_concepts":
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else {"name": "ACIDMART Capsule Piece"}
        if not product:
            raise ValueError("Product not found.")
        concepts = generate_five_concepts(product, repo.get_brand_kit())
        if payload.get("save"):
            repo.save_creative_variations(int(pid) if pid else None, concepts)
        return {"concepts": concepts, "saved": repo.list_creative_variations()}
    if action == "list_creative_variations":
        return repo.list_creative_variations()

    if action == "hook_analyser":
        headline = str(payload.get("headline") or "").strip()
        if not headline:
            raise ValueError("Enter a headline to analyse.")
        return analyze_hook_heuristic(headline, str(payload.get("audience") or "Streetwear buyers"))

    if action == "cta_optimiser":
        custom = payload.get("custom_ctas") or []
        saved = None
        if payload.get("save_cta"):
            if not str(payload.get("cta_text") or "").strip():
                raise ValueError("CTA text is required.")
            saved = repo.save_cta_experiment(payload)
        return {
            "options": evaluate_cta_options(custom),
            "saved": repo.list_cta_experiments(),
            "created": saved,
        }

    if action == "list_competitors":
        return repo.list_competitor_analyses()
    if action == "save_competitor":
        img_rel = payload.get("local_image_path")
        img_path = Path(img_rel) if img_rel else None
        report = analyze_competitor_image(img_path, str(payload.get("competitor_name") or "Competitor Reference"))
        if payload.get("dominant_colors"):
            report["dominant_colors"] = payload["dominant_colors"]
        if payload.get("layout_notes_override"):
            report["layout_notes"] = payload["layout_notes_override"]
        report["screenshot_path"] = str(payload.get("screenshot_path") or "")
        return repo.save_competitor_analysis(report)

    if action == "list_campaigns":
        return repo.list_campaigns()
    if action == "create_campaign":
        if not str(payload.get("campaign_name", "")).strip():
            raise ValueError("Campaign name is required.")
        return repo.create_campaign(payload)
    if action == "update_campaign_status":
        status = str(payload.get("status", "Draft"))
        if status not in {"Draft", "Ready", "Active", "Paused", "Completed"}:
            raise ValueError("Invalid campaign status.")
        updated = repo.update_campaign_status(int(payload["id"]), status)
        if not updated:
            raise ValueError("Campaign not found.")
        return updated

    if action == "get_ab_tracker":
        records = repo.list_performance_records()
        return {
            "tests": repo.list_ab_tests(),
            "records": records,
            "winner_analysis": detect_ab_winner(records),
        }
    if action == "create_ab_test":
        return repo.create_ab_test(payload)
    if action == "add_performance_record":
        if not str(payload.get("creative_name", "")).strip():
            raise ValueError("Creative name is required.")
        return repo.add_performance_record(payload)

    if action == "calculate_profit":
        return calculate_profitability(
            selling_price=float(payload.get("selling_price") or 0),
            production_cost=float(payload.get("production_cost") or 0),
            platform_fees=float(payload.get("platform_fees") or 0),
            shipping_absorbed=float(payload.get("shipping_absorbed") or 0),
            other_variable_costs=float(payload.get("other_variable_costs") or 0),
            ad_spend=float(payload.get("ad_spend") or 0),
            sales_count=int(payload.get("sales_count") or 0),
        )

    if action == "export_analytics_csv":
        records = repo.list_performance_records()
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "Date", "Creative Name", "Source", "Impressions", "Clicks",
            "CTR %", "Purchases", "Conversion Rate %", "Spend", "Revenue",
            "CPC", "CPA", "ROAS",
        ])
        for r in records:
            m = r["metrics"]
            writer.writerow([
                safe_csv_cell(r["recorded_date"]),
                safe_csv_cell(r["creative_name"]),
                safe_csv_cell(r["data_source"]),
                m["impressions"],
                m["clicks"],
                m["ctr"],
                m["conversions"],
                m["conversion_rate"],
                m["spend"],
                m["revenue"],
                m["cpc"],
                m["cpa"],
                m["roas"],
            ])
        return {"csv": buf.getvalue()}

    if action == "list_calendar":
        return repo.list_calendar_entries()
    if action == "create_calendar":
        if not str(payload.get("title", "")).strip() or not str(payload.get("scheduled_date", "")).strip():
            raise ValueError("Title and scheduled date are required.")
        return repo.create_calendar_entry(payload)
    if action == "update_calendar_status":
        updated = repo.update_calendar_status(int(payload["id"]), str(payload.get("progress_status", "Planned")))
        if not updated:
            raise ValueError("Calendar entry not found.")
        return updated
    if action == "delete_calendar_entry":
        if not repo.delete_calendar_entry(int(payload["id"])):
            raise ValueError("Calendar entry not found.")
        return {"deleted": True}

    if action == "list_projects":
        return repo.list_projects()
    if action == "create_project":
        if not str(payload.get("project_name", "")).strip():
            raise ValueError("Project name is required.")
        return repo.create_project(payload)
    if action == "duplicate_project":
        dup = repo.duplicate_project(int(payload["id"]))
        if not dup:
            raise ValueError("Project not found.")
        return dup
    if action == "delete_project":
        if not repo.delete_project(int(payload["id"])):
            raise ValueError("Project not found.")
        return {"deleted": True}

    if action == "backup_database":
        dest = backup_database()
        return {"path": str(dest), "filename": dest.name}

    # ── Phase 2 Actions ───────────────────────────────────────────────────────
    if action == "list_audiences":
        pid = payload.get("product_id")
        return repo.list_audience_profiles(int(pid) if pid else None)
    if action == "create_audience":
        if not str(payload.get("persona_name", "")).strip():
            raise ValueError("Persona name is required.")
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else None
        rec = build_audience_recommendations(payload, product)
        return repo.create_audience_profile({**payload, **rec})
    if action == "delete_audience":
        if not repo.delete_audience_profile(int(payload["id"])):
            raise ValueError("Audience profile not found.")
        return {"deleted": True}

    if action == "list_mockups":
        return repo.list_mockup_projects()
    if action == "save_mockup":
        return repo.save_mockup_project(payload)

    if action == "list_seo":
        return repo.list_seo_records()
    if action == "generate_seo":
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else {"name": payload.get("product_name", "ACIDMART Piece")}
        if not product:
            raise ValueError("Product not found.")
        seo = generate_seo_intelligence(product, repo.get_brand_kit())
        return repo.save_seo_record({"product_id": int(pid) if pid else None, **seo})
    if action == "export_seo_csv":
        records = repo.list_seo_records()
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["ID", "SEO Title", "Meta Description", "Primary Keywords", "Long-Tail Keywords", "Hashtags", "Metrics Status"])
        for r in records:
            writer.writerow([
                r["id"],
                safe_csv_cell(r["seo_title"]),
                safe_csv_cell(r["meta_description"]),
                safe_csv_cell(r["primary_keywords_json"]),
                safe_csv_cell(r["long_tail_keywords_json"]),
                safe_csv_cell(r["hashtags"]),
                safe_csv_cell(r["metrics_status"]),
            ])
        return {"csv": buf.getvalue()}

    if action == "list_retargeting":
        return repo.list_retargeting_plans()
    if action == "create_retargeting":
        if not str(payload.get("campaign_name", "")).strip():
            raise ValueError("Retargeting campaign name is required.")
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else None
        plan = build_retargeting_plan(payload, product, repo.get_brand_kit())
        return repo.save_retargeting_plan({**payload, **plan})
    if action == "update_retargeting_results":
        updated = repo.update_retargeting_results(int(payload["id"]), payload)
        if not updated:
            raise ValueError("Retargeting plan not found.")
        return updated

    if action == "list_trends":
        return repo.list_trend_research(payload.get("category"))
    if action == "create_trend":
        if not str(payload.get("theme_name", "")).strip():
            raise ValueError("Trend theme name is required.")
        concept = build_trend_concept(payload)
        return repo.create_trend_research({**payload, **concept})

    if action == "list_social_content":
        return repo.list_social_content()
    if action == "generate_social_content":
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else (repo.list_products()[0] if repo.list_products() else {"name": "ACIDMART Capsule"})
        items = generate_content_factory_package(product, repo.get_brand_kit(), payload.get("start_date"))
        return repo.save_social_content_batch(items)
    if action == "update_social_content":
        updated = repo.update_social_content_item(int(payload["id"]), payload)
        if not updated:
            raise ValueError("Content item not found.")
        return updated

    if action == "list_funnel":
        rows = repo.list_funnel_records()
        agg = {
            "impressions": sum(r["impressions"] for r in rows),
            "clicks": sum(r["clicks"] for r in rows),
            "website_visits": sum(r["website_visits"] for r in rows),
            "product_page_views": sum(r["product_page_views"] for r in rows),
            "add_to_cart": sum(r["add_to_cart"] for r in rows),
            "checkout_initiation": sum(r["checkout_initiation"] for r in rows),
            "purchases": sum(r["purchases"] for r in rows),
            "spend": sum(r["spend"] for r in rows),
            "revenue": sum(r["revenue"] for r in rows),
        }
        return {"records": rows, "analysis": analyze_sales_funnel(agg)}
    if action == "add_funnel":
        return repo.add_funnel_record(payload)

    if action == "list_brand_audits":
        return repo.list_brand_audits()
    if action == "audit_brand_creative":
        res = evaluate_brand_consistency(payload, repo.get_brand_kit(), payload.get("observed_colors"))
        return repo.save_brand_audit({**payload, **res})

    if action == "list_forecasts":
        return repo.list_revenue_forecasts()
    if action == "compute_forecast":
        res = compute_revenue_forecast(payload)
        if payload.get("save"):
            saved = repo.save_revenue_forecast(payload, res)
            return {"forecast": res, "saved": saved}
        return {"forecast": res}

    if action == "list_strategist":
        return repo.list_marketing_recommendations()
    if action == "ask_strategist":
        question = str(payload.get("question") or "").strip()
        if not question:
            raise ValueError("Enter a marketing strategy question.")
        snap = repo.get_strategist_snapshot()
        ans = answer_marketing_strategist(question, snap)
        saved = repo.save_marketing_recommendation(ans)
        return {**ans, "saved": saved}

    if action == "list_launch_sims":
        return repo.list_launch_simulations()
    if action == "run_launch_sim":
        sim = compute_launch_simulation(payload, repo.get_brand_kit())
        if payload.get("save"):
            saved = repo.save_launch_simulation(payload, sim)
            return {"simulation": sim, "saved": saved}
        return {"simulation": sim}

    # ── Phase 3 Actions ───────────────────────────────────────────────────────
    if action == "list_pricing":
        return repo.list_pricing_scenarios()
    if action == "simulate_pricing":
        res = simulate_offer_pricing(payload)
        if payload.get("save"):
            saved = repo.save_pricing_scenario(payload, res)
            return {"simulation": res, "saved": saved}
        return {"simulation": res}

    if action == "list_autopilot":
        return repo.list_autopilot_packages()
    if action == "generate_autopilot":
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else (repo.list_products()[0] if repo.list_products() else {"name": "ACIDMART Piece"})
        if not product:
            raise ValueError("Selected product not found.")
        pack = generate_creative_autopilot(payload, product, repo.get_brand_kit())
        return pack
    if action == "save_autopilot":
        if not str(payload.get("headline", "")).strip():
            raise ValueError("Headline is required before saving an autopilot package.")
        return repo.save_autopilot_package(payload)

    if action == "list_landing_audits":
        return repo.list_landing_page_audits()
    if action == "analyse_landing_page":
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else None
        res = analyse_landing_page(payload, product, repo.get_brand_kit())
        saved = repo.save_landing_page_audit(payload, res)
        return {"audit": res, "saved": saved}

    if action == "get_fatigue_report":
        return {
            "report": detect_ad_fatigue(repo.list_performance_records(), repo.list_fatigue_snapshots()),
            "snapshots": repo.list_fatigue_snapshots(),
        }
    if action == "add_fatigue_snapshot":
        if not str(payload.get("creative_name", "")).strip():
            raise ValueError("Creative name is required.")
        return repo.add_fatigue_snapshot(payload)

    if action == "list_reviews":
        return repo.list_review_reports()
    if action == "analyse_reviews":
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else None
        res = analyse_customer_reviews(payload, product)
        saved = repo.save_review_report(res)
        return {"report": res, "saved": saved}

    if action == "list_influencers":
        return repo.list_influencers()
    if action == "create_influencer":
        if not str(payload.get("creator_name", "")).strip():
            raise ValueError("Creator name is required.")
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else None
        assets = build_influencer_assets(payload, product, repo.get_brand_kit())
        return repo.create_influencer({**payload, **assets})
    if action == "update_influencer":
        updated = repo.update_influencer(int(payload["id"]), payload)
        if not updated:
            raise ValueError("Influencer collaboration not found.")
        return updated

    if action == "list_attribution":
        records = repo.list_attribution_records()
        return {"records": records, "summary": summarize_attribution(records)}
    if action == "build_utm":
        return {"tracking_url": build_utm_tracking_url(payload, repo.get_brand_kit())}
    if action == "create_attribution":
        tracking_url = payload.get("tracking_url") or build_utm_tracking_url(payload, repo.get_brand_kit())
        return repo.create_attribution_record({**payload, "tracking_url": tracking_url})

    if action == "command_centre":
        return compute_business_command_centre(repo.get_command_centre_snapshot(), payload)

    # ── Phase 4 Actions ───────────────────────────────────────────────────────
    if action == "auth_state":
        return repo.get_auth_state()
    if action == "auth_claim":
        return repo.claim_studio_passcode(
            str(payload["passcode_hash"]),
            str(payload["passcode_salt"]),
        )

    if action == "list_backups":
        return list_backups()
    if action == "restore_backup":
        return restore_database(str(payload.get("filename") or ""))

    if action == "list_orders":
        return repo.list_orders(
            str(payload.get("search") or ""),
            str(payload.get("order_status") or ""),
            str(payload.get("fulfilment_status") or ""),
        )
    if action == "create_order":
        return repo.create_order(payload)
    if action == "update_order":
        updated = repo.update_order(int(payload["id"]), payload)
        if not updated:
            raise ValueError("Order not found.")
        return updated
    if action == "import_orders_csv":
        products = repo.list_products()
        by_name = {str(p["name"]).lower(): p for p in products}
        rows = parse_orders_csv(str(payload.get("csv_text") or ""), by_name)
        return repo.import_orders_batch(rows)

    if action == "list_customers":
        return repo.list_customers(
            str(payload.get("search") or ""),
            str(payload.get("segment") or ""),
        )
    if action == "get_customer":
        detail = repo.get_customer_detail(int(payload["id"]))
        if not detail:
            raise ValueError("Customer not found.")
        return detail
    if action == "upsert_customer":
        return repo.upsert_customer(payload)
    if action == "import_customers_csv":
        rows = parse_customers_csv(str(payload.get("csv_text") or ""))
        return repo.import_customers_batch(rows)

    if action == "list_retention":
        return repo.list_retention_campaigns()
    if action == "generate_retention":
        pid = payload.get("product_id")
        prods = repo.list_products()
        product = repo.get_product(int(pid)) if pid else (prods[0] if prods else None)
        return generate_retention_campaign(payload, product, repo.get_brand_kit(), prods)
    if action == "create_retention":
        return repo.create_retention_campaign(payload)
    if action == "approve_retention":
        updated = repo.approve_retention_campaign(int(payload["id"]), bool(payload.get("confirm", True)))
        if not updated:
            raise ValueError("Retention campaign not found.")
        return updated

    if action == "list_email":
        subs = repo.list_email_subscribers()
        campaigns = repo.list_email_campaigns()
        consented_count = len(filter_consented_subscribers(subs, "All Consented"))
        return {"subscribers": subs, "campaigns": campaigns, "consented_count": consented_count}
    if action == "generate_email":
        pid = payload.get("product_id")
        product = repo.get_product(int(pid)) if pid else None
        return generate_email_campaign_pack(payload, product, repo.get_brand_kit())
    if action == "create_email_campaign":
        return repo.create_email_campaign(payload)
    if action == "update_email_campaign":
        updated = repo.update_email_campaign(int(payload["id"]), payload)
        if not updated:
            raise ValueError("Email campaign not found.")
        return updated
    if action == "upsert_subscriber":
        return repo.upsert_email_subscriber(payload)
    if action == "toggle_unsubscribe":
        updated = repo.toggle_subscriber_unsubscribe(int(payload["id"]), bool(payload.get("unsubscribed", True)))
        if not updated:
            raise ValueError("Subscriber not found.")
        return updated
    if action == "export_consented_csv":
        subs = filter_consented_subscribers(repo.list_email_subscribers(), str(payload.get("segment") or "All Consented"))
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["email", "full_name", "segment", "consent_source", "consent_timestamp"])
        for s in subs:
            writer.writerow([
                safe_csv_cell(s["email"]),
                safe_csv_cell(s["full_name"]),
                safe_csv_cell(s["segment"]),
                safe_csv_cell(s["consent_source"]),
                safe_csv_cell(s["consent_timestamp"]),
            ])
        return {"csv": buf.getvalue(), "count": len(subs)}

    if action == "list_workflows":
        return {"workflows": repo.list_workflows(), "executions": repo.list_workflow_executions()}
    if action == "create_workflow":
        return repo.create_workflow(payload)
    if action == "update_workflow":
        updated = repo.update_workflow(int(payload["id"]), payload)
        if not updated:
            raise ValueError("Workflow not found.")
        return updated
    if action == "run_workflow_trigger":
        return repo.run_workflows_for_trigger(
            str(payload.get("trigger_event") or ""),
            str(payload.get("entity_ref") or f"manual:{payload.get('trigger_event')}"),
            payload.get("context") or {},
        )
    if action == "resolve_workflow_exec":
        updated = repo.resolve_workflow_execution(int(payload["id"]), str(payload.get("decision") or "approve"))
        if not updated:
            raise ValueError("Workflow execution record not found.")
        return updated

    if action == "list_launches":
        return repo.list_collection_launches()
    if action == "save_launch":
        return repo.save_collection_launch(payload)
    if action == "update_launch":
        updated = repo.update_collection_launch(int(payload["id"]), payload)
        if not updated:
            raise ValueError("Launch record not found.")
        return updated

    if action == "list_support":
        return {
            "tickets": repo.list_support_tickets(str(payload.get("status") or ""), str(payload.get("category") or "")),
            "faqs": SUPPORT_FAQS,
        }
    if action == "create_support":
        return repo.create_support_ticket(payload)
    if action == "update_support":
        updated = repo.update_support_ticket(int(payload["id"]), payload)
        if not updated:
            raise ValueError("Support ticket not found.")
        return updated

    if action == "growth_intel":
        return compute_growth_intelligence(repo.get_growth_snapshot())

    if action == "list_integrations":
        return {"connections": repo.list_integrations(), "logs": repo.list_integration_logs()}
    if action == "update_integration":
        updated = repo.update_integration(str(payload.get("provider_key") or ""), payload)
        if not updated:
            raise ValueError("Integration provider not found.")
        return updated

    raise ValueError(f"Unknown action: {action}")


def main() -> None:
    try:
        raw = sys.stdin.read()
        req = json.loads(raw or "{}")
        action = str(req.get("action") or "")
        payload = req.get("payload") or {}
        if not isinstance(payload, dict):
            raise ValueError("Invalid payload object.")
        result = dispatch(action, payload)
        sys.stdout.write(json.dumps({"ok": True, "data": result}))
    except Exception as exc:
        _logger.exception("Bridge error in action: %s", exc)
        sys.stdout.write(json.dumps({"ok": False, "error": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
