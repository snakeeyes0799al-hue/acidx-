from __future__ import annotations

import csv
import io
from pathlib import Path
from flask import Blueprint, Response, current_app, jsonify, request, send_file

from acidmart_ad_studio.config import Config
from acidmart_ad_studio.database.db import backup_database, list_backups, restore_database
from acidmart_ad_studio.models.repositories import StudioRepository
from acidmart_ad_studio.services.analysis_service import (
    analyze_competitor_image,
    analyze_hook_heuristic,
    detect_ab_winner,
    evaluate_cta_options,
    generate_five_concepts,
)
from acidmart_ad_studio.services.copywriter_service import generate_rule_based_copy
from acidmart_ad_studio.services.media_service import render_image_ad, render_video_ad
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
from acidmart_ad_studio.utils.math_helpers import calculate_profitability
from acidmart_ad_studio.utils.security import (
    resolve_safe_path,
    safe_csv_cell,
    sanitize_filename,
    validate_image_magic_bytes,
)

api_bp = Blueprint("api", __name__, url_prefix="/api")


def _repo() -> StudioRepository:
    return StudioRepository(current_app.config.get("DATABASE_PATH"))


@api_bp.get("/health")
def health():
    return jsonify({"status": "ok", "app": Config.APP_NAME})


@api_bp.get("/dashboard")
def dashboard():
    start_date = request.args.get("start_date") or None
    end_date = request.args.get("end_date") or None
    return jsonify(_repo().get_dashboard_summary(start_date, end_date))


@api_bp.get("/brand-kit")
def get_brand_kit():
    return jsonify(_repo().get_brand_kit())


@api_bp.put("/brand-kit")
def update_brand_kit():
    payload = request.get_json(silent=True) or {}
    return jsonify(_repo().update_brand_kit(payload))


@api_bp.get("/products")
def list_products():
    return jsonify(_repo().list_products())


@api_bp.post("/products")
def create_product():
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("name", "")).strip():
        return jsonify({"error": "Product name is required."}), 400
    return jsonify(_repo().create_product(payload)), 201


@api_bp.put("/products/<int:product_id>")
def update_product(product_id: int):
    payload = request.get_json(silent=True) or {}
    updated = _repo().update_product(product_id, payload)
    if not updated:
        return jsonify({"error": "Product not found."}), 404
    return jsonify(updated)


@api_bp.delete("/products/<int:product_id>")
def delete_product(product_id: int):
    if not _repo().delete_product(product_id):
        return jsonify({"error": "Product not found."}), 404
    return jsonify({"deleted": True})


@api_bp.post("/products/<int:product_id>/images")
def upload_product_image(product_id: int):
    repo = _repo()
    if not repo.get_product(product_id):
        return jsonify({"error": "Product not found."}), 404
    file = request.files.get("file")
    view_type = request.form.get("view_type", "front")
    if not file or not file.filename:
        return jsonify({"error": "Image file is required."}), 400
    header = file.stream.read(16)
    file.stream.seek(0)
    if not validate_image_magic_bytes(header):
        return jsonify({"error": "Invalid image signature. Upload JPG, PNG, or WEBP."}), 400
    try:
        safe_name = sanitize_filename(file.filename, Config.ALLOWED_IMAGE_EXTENSIONS)
        dest = resolve_safe_path(Config.UPLOAD_FOLDER, safe_name)
        file.save(dest)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    record = repo.add_product_image(
        product_id, view_type, f"/static/uploads/{safe_name}", file.filename
    )
    return jsonify(record), 201


@api_bp.post("/copywriter/generate")
def copywriter_generate():
    payload = request.get_json(silent=True) or {}
    repo = _repo()
    brand = repo.get_brand_kit()
    pid = payload.get("product_id")
    product = repo.get_product(int(pid)) if pid else {"name": payload.get("product_name", "ACIDMART Piece")}
    if not product:
        return jsonify({"error": "Selected product not found."}), 404
    result = generate_rule_based_copy(
        product,
        brand,
        audience=payload.get("audience", "Streetwear collectors 18–32"),
        platform=payload.get("platform", "Instagram"),
        objective=payload.get("objective", "Conversions"),
        tone=payload.get("tone", "Bold Streetwear"),
        campaign_type=payload.get("campaign_type", "New Drop"),
    )
    return jsonify(result)


@api_bp.post("/image-ads/render")
def render_image_creative():
    payload = request.get_json(silent=True) or {}
    repo = _repo()
    brand = repo.get_brand_kit()
    img_rel = str(payload.get("image_path") or "").strip()
    img_path: Path | None = None
    if img_rel:
        img_path = resolve_safe_path(Config.UPLOAD_FOLDER, Path(img_rel).name)

    out_path = render_image_ad(
        product_image_path=img_path,
        headline=payload.get("headline", "DROP 01 LIVE NOW"),
        supporting_text=payload.get("supporting_text", ""),
        cta_text=payload.get("cta_text") or brand.get("default_cta", "SHOP NOW"),
        website_url=payload.get("website_url") or brand.get("website_url", ""),
        brand_name=brand.get("brand_name", "ACIDMART"),
        aspect_key=payload.get("aspect_ratio", "1080x1080"),
        primary_color=payload.get("primary_color") or brand.get("primary_color", "#B6FF00"),
        background_color=payload.get("background_color", "#000000"),
    )
    saved = repo.save_image_creative(
        {
            **payload,
            "exported_path": f"/exports/{out_path.name}",
        }
    )
    return jsonify({"creative": saved, "download_url": f"/exports/{out_path.name}"})


@api_bp.post("/video-ads/render")
def render_video_creative():
    payload = request.get_json(silent=True) or {}
    repo = _repo()
    raw_paths = payload.get("image_paths") or []
    resolved_paths = [
        resolve_safe_path(Config.UPLOAD_FOLDER, Path(str(p)).name) for p in raw_paths if p
    ]
    audio_rel = str(payload.get("audio_path") or "").strip()
    audio_path = resolve_safe_path(Config.AUDIO_FOLDER, Path(audio_rel).name) if audio_rel else None
    try:
        out_path = render_video_ad(
            image_paths=resolved_paths,
            scenes=payload.get("scenes") or [],
            aspect_ratio=payload.get("aspect_ratio", "9:16"),
            audio_path=audio_path,
            audio_license_confirmed=bool(payload.get("audio_license_confirmed")),
        )
        saved = repo.save_video_project(
            {
                **payload,
                "status": "completed",
                "output_path": f"/exports/{out_path.name}",
            }
        )
        return jsonify({"video": saved, "download_url": f"/exports/{out_path.name}"})
    except (ValueError, RuntimeError) as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.post("/testing-lab/concepts")
def testing_lab_concepts():
    payload = request.get_json(silent=True) or {}
    repo = _repo()
    pid = payload.get("product_id")
    product = repo.get_product(int(pid)) if pid else {"name": "ACIDMART Capsule Piece"}
    if not product:
        return jsonify({"error": "Product not found."}), 404
    concepts = generate_five_concepts(product, repo.get_brand_kit())
    if payload.get("save"):
        repo.save_creative_variations(int(pid) if pid else None, concepts)
    return jsonify({"concepts": concepts})


@api_bp.post("/hook-analyser")
def hook_analyser():
    payload = request.get_json(silent=True) or {}
    headline = str(payload.get("headline") or "").strip()
    if not headline:
        return jsonify({"error": "Enter a headline to analyse."}), 400
    return jsonify(analyze_hook_heuristic(headline, payload.get("audience", "Streetwear buyers")))


@api_bp.route("/cta-optimiser", methods=["GET", "POST"])
def cta_optimiser():
    repo = _repo()
    if request.method == "GET":
        return jsonify({"options": evaluate_cta_options(), "saved": repo.list_cta_experiments()})
    payload = request.get_json(silent=True) or {}
    custom = payload.get("custom_ctas") or []
    if payload.get("save_cta"):
        saved = repo.save_cta_experiment(payload)
        return jsonify({"saved": saved, "options": evaluate_cta_options(custom)}), 201
    return jsonify({"options": evaluate_cta_options(custom)})


@api_bp.route("/competitor", methods=["GET", "POST"])
def competitor_intelligence():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_competitor_analyses())
    name = request.form.get("competitor_name", "Competitor Reference")
    file = request.files.get("screenshot")
    saved_path: Path | None = None
    rel_url = ""
    if file and file.filename:
        header = file.stream.read(16)
        file.stream.seek(0)
        if not validate_image_magic_bytes(header):
            return jsonify({"error": "Invalid screenshot file."}), 400
        safe_name = sanitize_filename(file.filename, Config.ALLOWED_IMAGE_EXTENSIONS)
        saved_path = resolve_safe_path(Config.UPLOAD_FOLDER, safe_name)
        file.save(saved_path)
        rel_url = f"/static/uploads/{safe_name}"
    report = analyze_competitor_image(saved_path, name)
    report["screenshot_path"] = rel_url
    return jsonify(repo.save_competitor_analysis(report)), 201


@api_bp.route("/campaigns", methods=["GET", "POST"])
def campaigns():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_campaigns())
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("campaign_name", "")).strip():
        return jsonify({"error": "Campaign name is required."}), 400
    return jsonify(repo.create_campaign(payload)), 201


@api_bp.patch("/campaigns/<int:campaign_id>/status")
def update_campaign_status(campaign_id: int):
    payload = request.get_json(silent=True) or {}
    status = str(payload.get("status", "Draft"))
    if status not in {"Draft", "Ready", "Active", "Paused", "Completed"}:
        return jsonify({"error": "Invalid campaign status."}), 400
    updated = _repo().update_campaign_status(campaign_id, status)
    if not updated:
        return jsonify({"error": "Campaign not found."}), 404
    return jsonify(updated)


@api_bp.route("/ab-tracker", methods=["GET", "POST"])
def ab_tracker():
    repo = _repo()
    if request.method == "GET":
        records = repo.list_performance_records()
        winner = detect_ab_winner(records)
        return jsonify({"records": records, "winner_analysis": winner})
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("creative_name", "")).strip():
        return jsonify({"error": "Creative name is required."}), 400
    created = repo.add_performance_record(payload)
    return jsonify(created), 201


@api_bp.post("/calculator/profit")
def profit_calculator():
    payload = request.get_json(silent=True) or {}
    res = calculate_profitability(
        selling_price=float(payload.get("selling_price") or 0),
        production_cost=float(payload.get("production_cost") or 0),
        platform_fees=float(payload.get("platform_fees") or 0),
        shipping_absorbed=float(payload.get("shipping_absorbed") or 0),
        other_variable_costs=float(payload.get("other_variable_costs") or 0),
        ad_spend=float(payload.get("ad_spend") or 0),
        sales_count=int(payload.get("sales_count") or 0),
    )
    return jsonify(res)


@api_bp.get("/analytics/export.csv")
def export_analytics_csv():
    records = _repo().list_performance_records()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Date",
            "Creative Name",
            "Source",
            "Impressions",
            "Clicks",
            "CTR %",
            "Purchases",
            "Conversion Rate %",
            "Spend",
            "Revenue",
            "CPC",
            "CPA",
            "ROAS",
        ]
    )
    for r in records:
        m = r["metrics"]
        writer.writerow(
            [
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
            ]
        )
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=acidmart_analytics_report.csv"},
    )


@api_bp.route("/calendar", methods=["GET", "POST"])
def calendar():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_calendar_entries())
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("title", "")).strip() or not str(payload.get("scheduled_date", "")).strip():
        return jsonify({"error": "Title and scheduled date are required."}), 400
    return jsonify(repo.create_calendar_entry(payload)), 201


@api_bp.route("/projects", methods=["GET", "POST"])
def projects():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_projects())
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("project_name", "")).strip():
        return jsonify({"error": "Project name is required."}), 400
    return jsonify(repo.create_project(payload)), 201


@api_bp.delete("/projects/<int:project_id>")
def delete_project(project_id: int):
    if not _repo().delete_project(project_id):
        return jsonify({"error": "Project not found."}), 404
    return jsonify({"deleted": True})


@api_bp.post("/database/backup")
def database_backup():
    dest = backup_database(current_app.config.get("DATABASE_PATH"))
    return send_file(dest, as_attachment=True, download_name=dest.name)


@api_bp.route("/audiences", methods=["GET", "POST"])
def audiences():
    repo = _repo()
    if request.method == "GET":
        pid = request.args.get("product_id")
        return jsonify(repo.list_audience_profiles(int(pid) if pid else None))
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("persona_name", "")).strip():
        return jsonify({"error": "Persona name is required."}), 400
    pid = payload.get("product_id")
    rec = build_audience_recommendations(payload, repo.get_product(int(pid)) if pid else None)
    return jsonify(repo.create_audience_profile({**payload, **rec})), 201


@api_bp.route("/mockups", methods=["GET", "POST"])
def mockups():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_mockup_projects())
    return jsonify(repo.save_mockup_project(request.get_json(silent=True) or {})), 201


@api_bp.route("/seo", methods=["GET", "POST"])
def seo_intel():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_seo_records())
    payload = request.get_json(silent=True) or {}
    pid = payload.get("product_id")
    product = repo.get_product(int(pid)) if pid else {"name": payload.get("product_name", "ACIDMART Piece")}
    if not product:
        return jsonify({"error": "Product not found."}), 404
    seo = generate_seo_intelligence(product, repo.get_brand_kit())
    return jsonify(repo.save_seo_record({"product_id": int(pid) if pid else None, **seo})), 201


@api_bp.route("/retargeting", methods=["GET", "POST"])
def retargeting():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_retargeting_plans())
    payload = request.get_json(silent=True) or {}
    pid = payload.get("product_id")
    plan = build_retargeting_plan(payload, repo.get_product(int(pid)) if pid else None, repo.get_brand_kit())
    return jsonify(repo.save_retargeting_plan({**payload, **plan})), 201


@api_bp.route("/trends", methods=["GET", "POST"])
def trends():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_trend_research(request.args.get("category")))
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("theme_name", "")).strip():
        return jsonify({"error": "Theme name is required."}), 400
    concept = build_trend_concept(payload)
    return jsonify(repo.create_trend_research({**payload, **concept})), 201


@api_bp.route("/social-content", methods=["GET", "POST"])
def social_content():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_social_content())
    payload = request.get_json(silent=True) or {}
    pid = payload.get("product_id")
    product = repo.get_product(int(pid)) if pid else (repo.list_products()[0] if repo.list_products() else {"name": "ACIDMART Capsule"})
    items = generate_content_factory_package(product, repo.get_brand_kit(), payload.get("start_date"))
    return jsonify(repo.save_social_content_batch(items)), 201


@api_bp.route("/funnel", methods=["GET", "POST"])
def funnel():
    repo = _repo()
    if request.method == "GET":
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
        return jsonify({"records": rows, "analysis": analyze_sales_funnel(agg)})
    return jsonify(repo.add_funnel_record(request.get_json(silent=True) or {})), 201


@api_bp.route("/brand-checker", methods=["GET", "POST"])
def brand_checker():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_brand_audits())
    payload = request.get_json(silent=True) or {}
    res = evaluate_brand_consistency(payload, repo.get_brand_kit(), payload.get("observed_colors"))
    return jsonify(repo.save_brand_audit({**payload, **res})), 201


@api_bp.route("/forecasting", methods=["GET", "POST"])
def forecasting():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_revenue_forecasts())
    payload = request.get_json(silent=True) or {}
    res = compute_revenue_forecast(payload)
    if payload.get("save"):
        return jsonify({"forecast": res, "saved": repo.save_revenue_forecast(payload, res)}), 201
    return jsonify({"forecast": res})


@api_bp.route("/strategist", methods=["GET", "POST"])
def strategist():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_marketing_recommendations())
    payload = request.get_json(silent=True) or {}
    question = str(payload.get("question") or "").strip()
    if not question:
        return jsonify({"error": "Enter a question."}), 400
    ans = answer_marketing_strategist(question, repo.get_strategist_snapshot())
    saved = repo.save_marketing_recommendation(ans)
    return jsonify({**ans, "saved": saved}), 201


@api_bp.route("/launch-simulator", methods=["GET", "POST"])
def launch_simulator():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_launch_simulations())
    payload = request.get_json(silent=True) or {}
    sim = compute_launch_simulation(payload, repo.get_brand_kit())
    if payload.get("save"):
        return jsonify({"simulation": sim, "saved": repo.save_launch_simulation(payload, sim)}), 201
    return jsonify({"simulation": sim})


@api_bp.route("/pricing-lab", methods=["GET", "POST"])
def pricing_lab():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_pricing_scenarios())
    payload = request.get_json(silent=True) or {}
    res = simulate_offer_pricing(payload)
    if payload.get("save"):
        return jsonify({"simulation": res, "saved": repo.save_pricing_scenario(payload, res)}), 201
    return jsonify({"simulation": res})


@api_bp.route("/autopilot", methods=["GET", "POST"])
def autopilot():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_autopilot_packages())
    payload = request.get_json(silent=True) or {}
    if payload.get("save"):
        return jsonify(repo.save_autopilot_package(payload)), 201
    pid = payload.get("product_id")
    product = repo.get_product(int(pid)) if pid else (repo.list_products()[0] if repo.list_products() else {"name": "ACIDMART Piece"})
    return jsonify(generate_creative_autopilot(payload, product, repo.get_brand_kit()))


@api_bp.route("/landing-page", methods=["GET", "POST"])
def landing_page():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_landing_page_audits())
    payload = request.get_json(silent=True) or {}
    pid = payload.get("product_id")
    res = analyse_landing_page(payload, repo.get_product(int(pid)) if pid else None, repo.get_brand_kit())
    saved = repo.save_landing_page_audit(payload, res)
    return jsonify({"audit": res, "saved": saved}), 201


@api_bp.route("/fatigue", methods=["GET", "POST"])
def fatigue():
    repo = _repo()
    if request.method == "GET":
        return jsonify({"report": detect_ad_fatigue(repo.list_performance_records(), repo.list_fatigue_snapshots()), "snapshots": repo.list_fatigue_snapshots()})
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("creative_name", "")).strip():
        return jsonify({"error": "Creative name is required."}), 400
    return jsonify(repo.add_fatigue_snapshot(payload)), 201


@api_bp.route("/reviews", methods=["GET", "POST"])
def reviews():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_review_reports())
    payload = request.get_json(silent=True) or {}
    pid = payload.get("product_id")
    try:
        res = analyse_customer_reviews(payload, repo.get_product(int(pid)) if pid else None)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify({"report": res, "saved": repo.save_review_report(res)}), 201


@api_bp.route("/influencers", methods=["GET", "POST"])
def influencers():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_influencers())
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("creator_name", "")).strip():
        return jsonify({"error": "Creator name is required."}), 400
    pid = payload.get("product_id")
    assets = build_influencer_assets(payload, repo.get_product(int(pid)) if pid else None, repo.get_brand_kit())
    return jsonify(repo.create_influencer({**payload, **assets})), 201


@api_bp.patch("/influencers/<int:collab_id>")
def update_influencer(collab_id: int):
    updated = _repo().update_influencer(collab_id, request.get_json(silent=True) or {})
    if not updated:
        return jsonify({"error": "Collaboration not found."}), 404
    return jsonify(updated)


@api_bp.route("/attribution", methods=["GET", "POST"])
def attribution():
    repo = _repo()
    if request.method == "GET":
        recs = repo.list_attribution_records()
        return jsonify({"records": recs, "summary": summarize_attribution(recs)})
    payload = request.get_json(silent=True) or {}
    try:
        url = payload.get("tracking_url") or build_utm_tracking_url(payload, repo.get_brand_kit())
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify(repo.create_attribution_record({**payload, "tracking_url": url})), 201


@api_bp.get("/command-centre")
def command_centre():
    filters = {
        "start_date": request.args.get("start_date", ""),
        "end_date": request.args.get("end_date", ""),
        "product_id": request.args.get("product_id") or None,
        "platform": request.args.get("platform", ""),
        "campaign_id": request.args.get("campaign_id") or None,
    }
    return jsonify(compute_business_command_centre(_repo().get_command_centre_snapshot(), filters))


@api_bp.get("/database/backups")
def database_backups():
    return jsonify(list_backups())


@api_bp.post("/database/restore")
def database_restore():
    payload = request.get_json(silent=True) or {}
    try:
        return jsonify(restore_database(str(payload.get("filename") or ""), current_app.config.get("DATABASE_PATH")))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.route("/orders", methods=["GET", "POST"])
def orders():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_orders(request.args.get("search", ""), request.args.get("order_status", ""), request.args.get("fulfilment_status", "")))
    try:
        return jsonify(repo.create_order(request.get_json(silent=True) or {})), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.patch("/orders/<int:order_id>")
def update_order(order_id: int):
    updated = _repo().update_order(order_id, request.get_json(silent=True) or {})
    if not updated:
        return jsonify({"error": "Order not found."}), 404
    return jsonify(updated)


@api_bp.post("/orders/import-csv")
def import_orders_csv():
    repo = _repo()
    payload = request.get_json(silent=True) or {}
    try:
        by_name = {str(p["name"]).lower(): p for p in repo.list_products()}
        rows = parse_orders_csv(str(payload.get("csv_text") or ""), by_name)
        return jsonify(repo.import_orders_batch(rows))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.route("/customers", methods=["GET", "POST"])
def customers():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_customers(request.args.get("search", ""), request.args.get("segment", "")))
    try:
        return jsonify(repo.upsert_customer(request.get_json(silent=True) or {})), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.get("/customers/<int:customer_id>")
def customer_detail(customer_id: int):
    detail = _repo().get_customer_detail(customer_id)
    if not detail:
        return jsonify({"error": "Customer not found."}), 404
    return jsonify(detail)


@api_bp.post("/customers/import-csv")
def import_customers_csv():
    try:
        rows = parse_customers_csv(str((request.get_json(silent=True) or {}).get("csv_text") or ""))
        return jsonify(_repo().import_customers_batch(rows))
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.route("/retention", methods=["GET", "POST"])
def retention():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_retention_campaigns())
    payload = request.get_json(silent=True) or {}
    if payload.get("save"):
        return jsonify(repo.create_retention_campaign(payload)), 201
    pid = payload.get("product_id")
    prods = repo.list_products()
    return jsonify(generate_retention_campaign(payload, repo.get_product(int(pid)) if pid else None, repo.get_brand_kit(), prods))


@api_bp.post("/retention/<int:campaign_id>/approve")
def approve_retention(campaign_id: int):
    updated = _repo().approve_retention_campaign(campaign_id, bool((request.get_json(silent=True) or {}).get("confirm", True)))
    if not updated:
        return jsonify({"error": "Retention campaign not found."}), 404
    return jsonify(updated)


@api_bp.get("/email")
def email_studio():
    repo = _repo()
    subs = repo.list_email_subscribers()
    return jsonify({"subscribers": subs, "campaigns": repo.list_email_campaigns(), "consented_count": len(filter_consented_subscribers(subs, "All Consented"))})


@api_bp.post("/email/generate")
def email_generate():
    repo = _repo()
    payload = request.get_json(silent=True) or {}
    pid = payload.get("product_id")
    return jsonify(generate_email_campaign_pack(payload, repo.get_product(int(pid)) if pid else None, repo.get_brand_kit()))


@api_bp.post("/email/campaigns")
def email_create_campaign():
    try:
        return jsonify(_repo().create_email_campaign(request.get_json(silent=True) or {})), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.patch("/email/campaigns/<int:campaign_id>")
def email_update_campaign(campaign_id: int):
    try:
        updated = _repo().update_email_campaign(campaign_id, request.get_json(silent=True) or {})
        if not updated:
            return jsonify({"error": "Email campaign not found."}), 404
        return jsonify(updated)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.post("/email/subscribers")
def email_upsert_subscriber():
    try:
        return jsonify(_repo().upsert_email_subscriber(request.get_json(silent=True) or {})), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.patch("/email/subscribers/<int:sub_id>/unsubscribe")
def email_unsubscribe(sub_id: int):
    updated = _repo().toggle_subscriber_unsubscribe(sub_id, bool((request.get_json(silent=True) or {}).get("unsubscribed", True)))
    if not updated:
        return jsonify({"error": "Subscriber not found."}), 404
    return jsonify(updated)


@api_bp.get("/email/export-consented.csv")
def email_export_consented():
    subs = filter_consented_subscribers(_repo().list_email_subscribers(), request.args.get("segment", "All Consented"))
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["email", "full_name", "segment", "consent_source", "consent_timestamp"])
    for s in subs:
        writer.writerow([safe_csv_cell(s["email"]), safe_csv_cell(s["full_name"]), safe_csv_cell(s["segment"]), safe_csv_cell(s["consent_source"]), safe_csv_cell(s["consent_timestamp"])])
    return Response(buf.getvalue(), mimetype="text/csv", headers={"Content-Disposition": "attachment; filename=acidmart_consented_subscribers.csv"})


@api_bp.route("/workflows", methods=["GET", "POST"])
def workflows():
    repo = _repo()
    if request.method == "GET":
        return jsonify({"workflows": repo.list_workflows(), "executions": repo.list_workflow_executions()})
    try:
        return jsonify(repo.create_workflow(request.get_json(silent=True) or {})), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.patch("/workflows/<int:wf_id>")
def update_workflow(wf_id: int):
    updated = _repo().update_workflow(wf_id, request.get_json(silent=True) or {})
    if not updated:
        return jsonify({"error": "Workflow not found."}), 404
    return jsonify(updated)


@api_bp.post("/workflows/executions/<int:exec_id>/resolve")
def resolve_workflow_exec(exec_id: int):
    updated = _repo().resolve_workflow_execution(exec_id, str((request.get_json(silent=True) or {}).get("decision", "approve")))
    if not updated:
        return jsonify({"error": "Execution not found."}), 404
    return jsonify(updated)


@api_bp.route("/launches", methods=["GET", "POST"])
def launches():
    repo = _repo()
    if request.method == "GET":
        return jsonify(repo.list_collection_launches())
    try:
        return jsonify(repo.save_collection_launch(request.get_json(silent=True) or {})), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.patch("/launches/<int:launch_id>")
def update_launch(launch_id: int):
    updated = _repo().update_collection_launch(launch_id, request.get_json(silent=True) or {})
    if not updated:
        return jsonify({"error": "Launch not found."}), 404
    return jsonify(updated)


@api_bp.route("/support", methods=["GET", "POST"])
def support():
    repo = _repo()
    if request.method == "GET":
        return jsonify({"tickets": repo.list_support_tickets(request.args.get("status", ""), request.args.get("category", "")), "faqs": SUPPORT_FAQS})
    try:
        return jsonify(repo.create_support_ticket(request.get_json(silent=True) or {})), 201
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@api_bp.patch("/support/<int:ticket_id>")
def update_support(ticket_id: int):
    updated = _repo().update_support_ticket(ticket_id, request.get_json(silent=True) or {})
    if not updated:
        return jsonify({"error": "Ticket not found."}), 404
    return jsonify(updated)


@api_bp.get("/growth-intel")
def growth_intel():
    return jsonify(compute_growth_intelligence(_repo().get_growth_snapshot()))


@api_bp.get("/integrations")
def integrations():
    repo = _repo()
    return jsonify({"connections": repo.list_integrations(), "logs": repo.list_integration_logs()})


@api_bp.patch("/integrations/<provider_key>")
def update_integration(provider_key: str):
    updated = _repo().update_integration(provider_key, request.get_json(silent=True) or {})
    if not updated:
        return jsonify({"error": "Provider not found."}), 404
    return jsonify(updated)

