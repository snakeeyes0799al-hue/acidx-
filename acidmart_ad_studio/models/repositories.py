from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from acidmart_ad_studio.database.db import get_connection, rows_to_dicts
from acidmart_ad_studio.services.phase4_service import (
    ALLOWED_ORDER_STATUSES,
    ALLOWED_RESOLUTION_STATUSES,
    ALLOWED_SEGMENTS,
    calculate_order_financials,
    compute_launch_readiness,
    derive_customer_segment,
    evaluate_workflow_condition,
    filter_consented_subscribers,
    generate_support_suggestion,
    normalize_email,
    sanitize_phone,
)
from acidmart_ad_studio.utils.math_helpers import calculate_ad_metrics


class StudioRepository:
    """SQLite data access layer for ACIDMART AD STUDIO."""

    def __init__(self, db_path: Path | None = None) -> None:
        self.db_path = db_path

    # ── Brand Kit ────────────────────────────────────────────────────────────
    def get_brand_kit(self) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM brand_settings WHERE id = 1").fetchone()
            if not row:
                conn.execute("INSERT OR IGNORE INTO brand_settings (id) VALUES (1);")
                conn.commit()
                row = conn.execute("SELECT * FROM brand_settings WHERE id = 1").fetchone()
            data = dict(row)
            data["social_urls"] = json.loads(data.get("social_urls_json") or "{}")
            data["utm_defaults"] = json.loads(data.get("utm_defaults_json") or "{}")
            return data

    def update_brand_kit(self, payload: dict[str, Any]) -> dict[str, Any]:
        current = self.get_brand_kit()
        social_json = json.dumps(payload.get("social_urls", current["social_urls"]))
        utm_json = json.dumps(payload.get("utm_defaults", current["utm_defaults"]))
        with get_connection(self.db_path) as conn:
            conn.execute(
                """
                UPDATE brand_settings SET
                    brand_name = ?,
                    logo_path = ?,
                    primary_color = ?,
                    secondary_color = ?,
                    brand_fonts = ?,
                    brand_voice = ?,
                    brand_description = ?,
                    website_url = ?,
                    social_urls_json = ?,
                    default_cta = ?,
                    default_language = ?,
                    analytics_ga_id = ?,
                    google_ads_conversion_id = ?,
                    meta_pixel_id = ?,
                    utm_defaults_json = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = 1
                """,
                (
                    payload.get("brand_name", current["brand_name"]),
                    payload.get("logo_path", current["logo_path"]),
                    payload.get("primary_color", current["primary_color"]),
                    payload.get("secondary_color", current["secondary_color"]),
                    payload.get("brand_fonts", current["brand_fonts"]),
                    payload.get("brand_voice", current["brand_voice"]),
                    payload.get("brand_description", current["brand_description"]),
                    payload.get("website_url", current["website_url"]),
                    social_json,
                    payload.get("default_cta", current["default_cta"]),
                    payload.get("default_language", current["default_language"]),
                    payload.get("analytics_ga_id", current["analytics_ga_id"]),
                    payload.get("google_ads_conversion_id", current["google_ads_conversion_id"]),
                    payload.get("meta_pixel_id", current["meta_pixel_id"]),
                    utm_json,
                ),
            )
            conn.commit()
        return self.get_brand_kit()

    # ── Products & Artwork Images ────────────────────────────────────────────
    def list_products(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            products = rows_to_dicts(
                conn.execute("SELECT * FROM products ORDER BY id DESC").fetchall()
            )
            images = rows_to_dicts(
                conn.execute("SELECT * FROM product_images ORDER BY id ASC").fetchall()
            )
        by_pid: dict[int, list[dict[str, Any]]] = {}
        for img in images:
            by_pid.setdefault(img["product_id"], []).append(img)
        for p in products:
            p["images"] = by_pid.get(p["id"], [])
        return products

    def get_product(self, product_id: int) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
            if not row:
                return None
            p = dict(row)
            imgs = conn.execute(
                "SELECT * FROM product_images WHERE product_id = ? ORDER BY id ASC",
                (product_id,),
            ).fetchall()
            p["images"] = rows_to_dicts(imgs)
            return p

    def create_product(self, payload: dict[str, Any]) -> dict[str, Any]:
        selling = max(0.0, float(payload.get("selling_price") or 0))
        cost = max(0.0, float(payload.get("production_cost") or 0))
        margin = (
            float(payload["profit_margin"])
            if payload.get("profit_margin") not in (None, "")
            else round(((selling - cost) / selling) * 100.0, 2) if selling > 0 else 0.0
        )
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO products (
                    name, description, selling_price, production_cost, profit_margin,
                    product_url, available_sizes, clothing_type, category, tags
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload["name"]).strip(),
                    str(payload.get("description", "")).strip(),
                    selling,
                    cost,
                    margin,
                    str(payload.get("product_url", "")).strip(),
                    str(payload.get("available_sizes", "S, M, L, XL")).strip(),
                    str(payload.get("clothing_type", "Hoodie")).strip(),
                    str(payload.get("category", "Streetwear")).strip(),
                    str(payload.get("tags", "")).strip(),
                ),
            )
            conn.commit()
            pid = int(cur.lastrowid)
        prod = self.get_product(pid) or {}
        self._safe_run_workflows(
            "product_created",
            f"product:{pid}",
            {"product_id": pid, "product_name": prod.get("name", "")},
        )
        return prod

    def update_product(self, product_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        existing = self.get_product(product_id)
        if not existing:
            return None
        selling = max(0.0, float(payload.get("selling_price", existing["selling_price"])))
        cost = max(0.0, float(payload.get("production_cost", existing["production_cost"])))
        margin = (
            float(payload["profit_margin"])
            if payload.get("profit_margin") not in (None, "")
            else round(((selling - cost) / selling) * 100.0, 2) if selling > 0 else 0.0
        )
        with get_connection(self.db_path) as conn:
            conn.execute(
                """
                UPDATE products SET
                    name = ?, description = ?, selling_price = ?, production_cost = ?,
                    profit_margin = ?, product_url = ?, available_sizes = ?,
                    clothing_type = ?, category = ?, tags = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (
                    str(payload.get("name", existing["name"])).strip(),
                    str(payload.get("description", existing["description"])).strip(),
                    selling,
                    cost,
                    margin,
                    str(payload.get("product_url", existing["product_url"])).strip(),
                    str(payload.get("available_sizes", existing["available_sizes"])).strip(),
                    str(payload.get("clothing_type", existing["clothing_type"])).strip(),
                    str(payload.get("category", existing["category"])).strip(),
                    str(payload.get("tags", existing["tags"])).strip(),
                    product_id,
                ),
            )
            conn.commit()
        return self.get_product(product_id)

    def delete_product(self, product_id: int) -> bool:
        with get_connection(self.db_path) as conn:
            cur = conn.execute("DELETE FROM products WHERE id = ?", (product_id,))
            conn.commit()
            return cur.rowcount > 0

    def add_product_image(
        self, product_id: int, view_type: str, file_path: str, original_filename: str
    ) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO product_images (product_id, view_type, file_path, original_filename)
                VALUES (?, ?, ?, ?)
                """,
                (product_id, view_type, file_path, original_filename),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM product_images WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    # ── Creatives, Video, Campaigns, A/B, Projects, Calendar ─────────────────
    def save_image_creative(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO image_creatives (
                    project_id, product_id, template_name, headline, supporting_text,
                    cta_text, website_url, aspect_ratio, font_family, primary_color,
                    background_color, config_json, exported_path
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("project_id"),
                    payload.get("product_id"),
                    payload.get("template_name", "Drop Launch"),
                    payload.get("headline", ""),
                    payload.get("supporting_text", ""),
                    payload.get("cta_text", "SHOP NOW"),
                    payload.get("website_url", ""),
                    payload.get("aspect_ratio", "1080x1080"),
                    payload.get("font_family", "Archivo"),
                    payload.get("primary_color", "#B6FF00"),
                    payload.get("background_color", "#000000"),
                    json.dumps(payload.get("config", {})),
                    payload.get("exported_path", ""),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM image_creatives WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    def save_video_project(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO video_projects (
                    project_id, product_id, title, aspect_ratio, scenes_json,
                    audio_path, audio_license_confirmed, status, output_path, error_message
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("project_id"),
                    payload.get("product_id"),
                    payload.get("title", "ACIDMART Promo Reel"),
                    payload.get("aspect_ratio", "9:16"),
                    json.dumps(payload.get("scenes", [])),
                    payload.get("audio_path", ""),
                    1 if payload.get("audio_license_confirmed") else 0,
                    payload.get("status", "ready"),
                    payload.get("output_path", ""),
                    payload.get("error_message", ""),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM video_projects WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    def list_campaigns(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute("SELECT * FROM campaigns ORDER BY id DESC").fetchall()
            )

    def create_campaign(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO campaigns (
                    campaign_name, product_id, objective, target_audience, platform,
                    description, budget, start_date, end_date, destination_url,
                    selected_creative, status, data_origin
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload["campaign_name"],
                    payload.get("product_id"),
                    payload.get("objective", "Conversions"),
                    payload.get("target_audience", ""),
                    payload.get("platform", "Instagram"),
                    payload.get("description", ""),
                    float(payload.get("budget") or 0),
                    payload.get("start_date", ""),
                    payload.get("end_date", ""),
                    payload.get("destination_url", ""),
                    payload.get("selected_creative", ""),
                    payload.get("status", "Draft"),
                    "planned",
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM campaigns WHERE id = ?", (cur.lastrowid,)).fetchone()
            return dict(row)

    def update_campaign_status(self, campaign_id: int, status: str) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            conn.execute("UPDATE campaigns SET status = ? WHERE id = ?", (status, campaign_id))
            conn.commit()
            row = conn.execute("SELECT * FROM campaigns WHERE id = ?", (campaign_id,)).fetchone()
            out = dict(row) if row else None
        if out and status == "Completed":
            self._safe_run_workflows(
                "campaign_completed",
                f"campaign:{campaign_id}",
                {"campaign_id": campaign_id, "campaign_name": out.get("campaign_name", "")},
            )
        return out

    def list_performance_records(
        self, start_date: str | None = None, end_date: str | None = None
    ) -> list[dict[str, Any]]:
        sql = "SELECT * FROM performance_records WHERE 1=1"
        params: list[Any] = []
        if start_date:
            sql += " AND recorded_date >= ?"
            params.append(start_date)
        if end_date:
            sql += " AND recorded_date <= ?"
            params.append(end_date)
        sql += " ORDER BY recorded_date ASC, id ASC"
        with get_connection(self.db_path) as conn:
            rows = rows_to_dicts(conn.execute(sql, params).fetchall())
        for row in rows:
            row["metrics"] = calculate_ad_metrics(
                row["impressions"],
                row["clicks"],
                row["purchases"],
                row["spend"],
                row["revenue"],
            )
        return rows

    def add_performance_record(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO performance_records (
                    campaign_id, ab_test_id, creative_name, recorded_date,
                    impressions, clicks, website_visits, add_to_carts,
                    purchases, spend, revenue, data_source, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("campaign_id"),
                    payload.get("ab_test_id"),
                    payload["creative_name"],
                    payload.get("recorded_date", ""),
                    int(payload.get("impressions") or 0),
                    int(payload.get("clicks") or 0),
                    int(payload.get("website_visits") or 0),
                    int(payload.get("add_to_carts") or 0),
                    int(payload.get("purchases") or 0),
                    float(payload.get("spend") or 0),
                    float(payload.get("revenue") or 0),
                    payload.get("data_source", "manual"),
                    payload.get("notes", ""),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM performance_records WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            out = dict(row)
            out["metrics"] = calculate_ad_metrics(
                out["impressions"], out["clicks"], out["purchases"], out["spend"], out["revenue"]
            )
            return out

    def get_dashboard_summary(
        self, start_date: str | None = None, end_date: str | None = None
    ) -> dict[str, Any]:
        records = self.list_performance_records(start_date, end_date)
        total_imp = sum(r["impressions"] for r in records)
        total_clk = sum(r["clicks"] for r in records)
        total_conv = sum(r["purchases"] for r in records)
        total_spend = sum(r["spend"] for r in records)
        total_rev = sum(r["revenue"] for r in records)
        agg = calculate_ad_metrics(total_imp, total_clk, total_conv, total_spend, total_rev)

        best_creative = None
        if records:
            best_row = max(records, key=lambda r: (r["metrics"]["roas"], r["metrics"]["ctr"]))
            best_creative = {
                "creative_name": best_row["creative_name"],
                "ctr": best_row["metrics"]["ctr"],
                "roas": best_row["metrics"]["roas"],
                "purchases": best_row["purchases"],
                "data_source": best_row["data_source"],
            }

        with get_connection(self.db_path) as conn:
            counts = {
                "total_products": conn.execute("SELECT COUNT(*) FROM products").fetchone()[0],
                "total_projects": conn.execute("SELECT COUNT(*) FROM advertising_projects").fetchone()[0],
                "image_ads_generated": conn.execute("SELECT COUNT(*) FROM image_creatives").fetchone()[0],
                "video_ads_generated": conn.execute("SELECT COUNT(*) FROM video_projects").fetchone()[0],
                "campaigns_created": conn.execute("SELECT COUNT(*) FROM campaigns").fetchone()[0],
            }
            recent_projects = rows_to_dicts(
                conn.execute("SELECT * FROM advertising_projects ORDER BY id DESC LIMIT 5").fetchall()
            )
            recent_campaigns = rows_to_dicts(
                conn.execute("SELECT * FROM campaigns ORDER BY id DESC LIMIT 5").fetchall()
            )

        return {
            **counts,
            "total_impressions": agg["impressions"],
            "total_clicks": agg["clicks"],
            "avg_ctr": agg["ctr"],
            "total_conversions": agg["conversions"],
            "total_spend": agg["spend"],
            "total_revenue": agg["revenue"],
            "roas": agg["roas"],
            "best_performing_creative": best_creative,
            "recent_projects": recent_projects,
            "recent_campaigns": recent_campaigns,
            "records": records,
        }

    # ── Projects, Calendar, Competitor, CTA, Creative Variations ─────────────
    def list_projects(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute("SELECT * FROM advertising_projects ORDER BY updated_at DESC, id DESC").fetchall()
            )

    def create_project(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO advertising_projects (
                    folder_name, project_name, product_id, project_type, status, notes, payload_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("folder_name", "General Drops"),
                    payload["project_name"],
                    payload.get("product_id"),
                    payload.get("project_type", "multi-channel"),
                    payload.get("status", "Draft"),
                    payload.get("notes", ""),
                    json.dumps(payload.get("payload", {})),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM advertising_projects WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    def delete_project(self, project_id: int) -> bool:
        with get_connection(self.db_path) as conn:
            cur = conn.execute("DELETE FROM advertising_projects WHERE id = ?", (project_id,))
            conn.commit()
            return cur.rowcount > 0

    def list_calendar_entries(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute("SELECT * FROM campaign_calendar_entries ORDER BY scheduled_date ASC").fetchall()
            )

    def create_calendar_entry(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO campaign_calendar_entries (
                    title, entry_type, platform, scheduled_date, reminder_note, progress_status, campaign_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload["title"],
                    payload.get("entry_type", "Drop Launch"),
                    payload.get("platform", "Instagram"),
                    payload["scheduled_date"],
                    payload.get("reminder_note", ""),
                    payload.get("progress_status", "Planned"),
                    payload.get("campaign_id"),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM campaign_calendar_entries WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    def list_competitor_analyses(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute("SELECT * FROM competitor_analyses ORDER BY id DESC").fetchall()
            )

    def save_competitor_analysis(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO competitor_analyses (
                    competitor_name, screenshot_path, dominant_colors_json, layout_notes,
                    typography_notes, visual_hierarchy, headline_structure, marketing_angle,
                    cta_placement, acidmart_recommendation
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("competitor_name", "Competitor Reference"),
                    payload.get("screenshot_path", ""),
                    json.dumps(payload.get("dominant_colors", [])),
                    payload.get("layout_notes", ""),
                    payload.get("typography_notes", ""),
                    payload.get("visual_hierarchy", ""),
                    payload.get("headline_structure", ""),
                    payload.get("marketing_angle", ""),
                    payload.get("cta_placement", ""),
                    payload.get("acidmart_recommendation", ""),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM competitor_analyses WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    def save_cta_experiment(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO cta_experiments (cta_text, platform, heuristic_clarity, clicks, impressions, notes)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    payload["cta_text"],
                    payload.get("platform", "Instagram"),
                    int(payload.get("heuristic_clarity") or 0),
                    int(payload.get("clicks") or 0),
                    int(payload.get("impressions") or 0),
                    payload.get("notes", ""),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM cta_experiments WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    def list_cta_experiments(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute("SELECT * FROM cta_experiments ORDER BY id DESC").fetchall()
            )

    def save_creative_variations(self, product_id: int | None, concepts: list[dict[str, Any]]) -> list[dict[str, Any]]:
        saved: list[dict[str, Any]] = []
        with get_connection(self.db_path) as conn:
            for c in concepts:
                cur = conn.execute(
                    """
                    INSERT INTO creative_variations (
                        product_id, concept_code, concept_name, headline,
                        marketing_message, visual_arrangement, cta_text, angle, heuristic_score
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        product_id,
                        c["concept_code"],
                        c["concept_name"],
                        c["headline"],
                        c["marketing_message"],
                        c["visual_arrangement"],
                        c["cta_text"],
                        c["angle"],
                        int(c.get("heuristic_score") or 0),
                    ),
                )
                row = conn.execute(
                    "SELECT * FROM creative_variations WHERE id = ?", (cur.lastrowid,)
                ).fetchone()
                saved.append(dict(row))
            conn.commit()
        return saved

    def list_creative_variations(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute("SELECT * FROM creative_variations ORDER BY id DESC").fetchall()
            )

    def list_image_creatives(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute("SELECT * FROM image_creatives ORDER BY id DESC").fetchall()
            )

    def list_video_projects(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute("SELECT * FROM video_projects ORDER BY id DESC").fetchall()
            )

    def duplicate_project(self, project_id: int) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute(
                "SELECT * FROM advertising_projects WHERE id = ?", (project_id,)
            ).fetchone()
            if not row:
                return None
            orig = dict(row)
            cur = conn.execute(
                """
                INSERT INTO advertising_projects (
                    folder_name, project_name, product_id, project_type, status, notes, payload_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    orig["folder_name"],
                    f"{orig['project_name']} (Copy)",
                    orig["product_id"],
                    orig["project_type"],
                    "Draft",
                    orig["notes"],
                    orig["payload_json"],
                ),
            )
            conn.commit()
            new_row = conn.execute(
                "SELECT * FROM advertising_projects WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(new_row)

    def update_calendar_status(self, entry_id: int, progress_status: str) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            conn.execute(
                "UPDATE campaign_calendar_entries SET progress_status = ? WHERE id = ?",
                (progress_status, entry_id),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM campaign_calendar_entries WHERE id = ?", (entry_id,)
            ).fetchone()
            return dict(row) if row else None

    def delete_calendar_entry(self, entry_id: int) -> bool:
        with get_connection(self.db_path) as conn:
            cur = conn.execute("DELETE FROM campaign_calendar_entries WHERE id = ?", (entry_id,))
            conn.commit()
            return cur.rowcount > 0

    def list_ab_tests(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM ab_tests ORDER BY id DESC").fetchall())

    def create_ab_test(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO ab_tests (test_name, product_id, platform, status)
                VALUES (?, ?, ?, ?)
                """,
                (
                    str(payload.get("test_name", "Untitled Split Test")).strip(),
                    payload.get("product_id"),
                    payload.get("platform", "Instagram"),
                    payload.get("status", "Running"),
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM ab_tests WHERE id = ?", (cur.lastrowid,)).fetchone()
            return dict(row)

    # ── Phase 2 Repositories ──────────────────────────────────────────────────
    def list_audience_profiles(self, product_id: int | None = None) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            if product_id is not None:
                rows = conn.execute(
                    "SELECT * FROM audience_profiles WHERE product_id = ? ORDER BY id DESC",
                    (product_id,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM audience_profiles ORDER BY id DESC").fetchall()
            return rows_to_dicts(rows)

    def create_audience_profile(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO audience_profiles (
                    product_id, persona_name, age_range, geographic_market, fashion_interests,
                    shopping_preferences, motivations, pain_points, recommended_messages_json,
                    recommended_formats_json, data_origin
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("product_id"),
                    str(payload["persona_name"]).strip(),
                    str(payload.get("age_range", "18-32")).strip(),
                    str(payload.get("geographic_market", "")).strip(),
                    str(payload.get("fashion_interests", "")).strip(),
                    str(payload.get("shopping_preferences", "")).strip(),
                    str(payload.get("motivations", "")).strip(),
                    str(payload.get("pain_points", "")).strip(),
                    json.dumps(payload.get("recommended_messages", [])),
                    json.dumps(payload.get("recommended_formats", [])),
                    str(payload.get("data_origin", "user_input_plus_rule_suggestions")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM audience_profiles WHERE id = ?", (cur.lastrowid,)).fetchone())

    def delete_audience_profile(self, profile_id: int) -> bool:
        with get_connection(self.db_path) as conn:
            cur = conn.execute("DELETE FROM audience_profiles WHERE id = ?", (profile_id,))
            conn.commit()
            return cur.rowcount > 0

    def list_mockup_projects(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM mockup_projects ORDER BY id DESC").fetchall())

    def save_mockup_project(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO mockup_projects (
                    product_id, title, garment_type, view_type, original_image_path,
                    scene_style, layout_preset, background_color, exported_path
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("product_id"),
                    str(payload.get("title", "ACIDMART Visual Mockup")).strip(),
                    str(payload.get("garment_type", "Hoodie")).strip(),
                    str(payload.get("view_type", "front")).strip(),
                    str(payload.get("original_image_path", "")).strip(),
                    str(payload.get("scene_style", "studio")).strip(),
                    str(payload.get("layout_preset", "single-hero")).strip(),
                    str(payload.get("background_color", "#0C0C0C")).strip(),
                    str(payload.get("exported_path", "")).strip(),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM mockup_projects WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_seo_records(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM seo_keyword_records ORDER BY id DESC").fetchall())

    def save_seo_record(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO seo_keyword_records (
                    product_id, seo_title, meta_description, product_description,
                    primary_keywords_json, secondary_keywords_json, long_tail_keywords_json,
                    brand_keywords_json, product_specific_keywords_json, pinterest_keywords_json,
                    youtube_keywords_json, google_ads_keywords_json, hashtags, opportunities_json, metrics_status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("product_id"),
                    str(payload.get("seo_title", "ACIDMART Product SEO")).strip(),
                    str(payload.get("meta_description", "")).strip(),
                    str(payload.get("product_description", "")).strip(),
                    json.dumps(payload.get("primary_keywords", [])),
                    json.dumps(payload.get("secondary_keywords", [])),
                    json.dumps(payload.get("long_tail_keywords", [])),
                    json.dumps(payload.get("brand_keywords", [])),
                    json.dumps(payload.get("product_specific_keywords", [])),
                    json.dumps(payload.get("pinterest_keywords", [])),
                    json.dumps(payload.get("youtube_keywords", [])),
                    json.dumps(payload.get("google_ads_keywords", [])),
                    str(payload.get("hashtags", "")).strip(),
                    json.dumps(payload.get("opportunities", [])),
                    str(payload.get("metrics_status", "")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM seo_keyword_records WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_retargeting_plans(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM retargeting_plans ORDER BY id DESC").fetchall())

    def save_retargeting_plan(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO retargeting_plans (
                    campaign_name, product_id, audience_segment, platform, ad_copy,
                    recommended_message, consent_checklist_json, tracking_guidance_json,
                    impressions, clicks, conversions, spend, revenue, integration_verified
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("campaign_name", "Retargeting Plan")).strip(),
                    payload.get("product_id"),
                    str(payload.get("audience_segment", "product_visitors")),
                    str(payload.get("platform", "Meta + Google Ads")),
                    str(payload.get("ad_copy", "")),
                    str(payload.get("recommended_message", "")),
                    json.dumps(payload.get("consent_checklist", [])),
                    json.dumps(payload.get("tracking_guidance", {})),
                    int(payload.get("impressions") or 0),
                    int(payload.get("clicks") or 0),
                    int(payload.get("conversions") or 0),
                    float(payload.get("spend") or 0.0),
                    float(payload.get("revenue") or 0.0),
                    1 if payload.get("integration_verified") else 0,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM retargeting_plans WHERE id = ?", (cur.lastrowid,)).fetchone())

    def update_retargeting_results(self, plan_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            conn.execute(
                """
                UPDATE retargeting_plans SET impressions = ?, clicks = ?, conversions = ?, spend = ?, revenue = ?
                WHERE id = ?
                """,
                (
                    int(payload.get("impressions") or 0),
                    int(payload.get("clicks") or 0),
                    int(payload.get("conversions") or 0),
                    float(payload.get("spend") or 0.0),
                    float(payload.get("revenue") or 0.0),
                    plan_id,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM retargeting_plans WHERE id = ?", (plan_id,)).fetchone()
            return dict(row) if row else None

    def list_trend_research(self, category: str | None = None) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            if category and category != "ALL":
                rows = conn.execute(
                    "SELECT * FROM trend_research WHERE category = ? ORDER BY id DESC", (category,)
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM trend_research ORDER BY id DESC").fetchall()
            return rows_to_dicts(rows)

    def create_trend_research(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO trend_research (
                    category, theme_name, aesthetic_notes, fashion_keywords, content_format,
                    graphic_theme, social_trend_notes, acidmart_concept, collection_idea, data_origin
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("category", "Streetwear")).strip(),
                    str(payload["theme_name"]).strip(),
                    str(payload.get("aesthetic_notes", "")).strip(),
                    str(payload.get("fashion_keywords", "")).strip(),
                    str(payload.get("content_format", "")).strip(),
                    str(payload.get("graphic_theme", "")).strip(),
                    str(payload.get("social_trend_notes", "")).strip(),
                    str(payload.get("acidmart_concept", "")).strip(),
                    str(payload.get("collection_idea", "")).strip(),
                    str(payload.get("data_origin", "manual_research")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM trend_research WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_social_content(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM social_content_items ORDER BY scheduled_date ASC, id DESC").fetchall())

    def save_social_content_batch(self, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        saved = []
        with get_connection(self.db_path) as conn:
            for item in items:
                cur = conn.execute(
                    """
                    INSERT INTO social_content_items (
                        product_id, platform, content_type, headline, caption,
                        script_or_outline, cta_text, hashtags, scheduled_date, week_label, status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item.get("product_id"),
                        str(item.get("platform", "Instagram")),
                        str(item.get("content_type", "Instagram Post")),
                        str(item.get("headline", "")),
                        str(item.get("caption", "")),
                        str(item.get("script_or_outline", "")),
                        str(item.get("cta_text", "SHOP NOW")),
                        str(item.get("hashtags", "")),
                        str(item.get("scheduled_date", "")),
                        str(item.get("week_label", "Week 1")),
                        str(item.get("status", "Draft")),
                    ),
                )
                saved.append(dict(conn.execute("SELECT * FROM social_content_items WHERE id = ?", (cur.lastrowid,)).fetchone()))
            conn.commit()
        return saved

    def update_social_content_item(self, item_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM social_content_items WHERE id = ?", (item_id,)).fetchone()
            if not row:
                return None
            existing = dict(row)
            conn.execute(
                """
                UPDATE social_content_items SET headline = ?, caption = ?, status = ?, scheduled_date = ?
                WHERE id = ?
                """,
                (
                    str(payload.get("headline", existing["headline"])),
                    str(payload.get("caption", existing["caption"])),
                    str(payload.get("status", existing["status"])),
                    str(payload.get("scheduled_date", existing["scheduled_date"])),
                    item_id,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM social_content_items WHERE id = ?", (item_id,)).fetchone())

    def list_funnel_records(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM funnel_analytics ORDER BY recorded_date DESC, id DESC").fetchall())

    def add_funnel_record(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO funnel_analytics (
                    campaign_name, product_id, recorded_date, impressions, clicks,
                    website_visits, product_page_views, add_to_cart, checkout_initiation,
                    purchases, spend, revenue, data_source, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("campaign_name", "Campaign Funnel")).strip(),
                    payload.get("product_id"),
                    str(payload.get("recorded_date", "")),
                    int(payload.get("impressions") or 0),
                    int(payload.get("clicks") or 0),
                    int(payload.get("website_visits") or 0),
                    int(payload.get("product_page_views") or 0),
                    int(payload.get("add_to_cart") or 0),
                    int(payload.get("checkout_initiation") or 0),
                    int(payload.get("purchases") or 0),
                    float(payload.get("spend") or 0.0),
                    float(payload.get("revenue") or 0.0),
                    str(payload.get("data_source", "manual")),
                    str(payload.get("notes", "")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM funnel_analytics WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_brand_audits(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM brand_audits ORDER BY id DESC").fetchall())

    def save_brand_audit(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO brand_audits (
                    creative_title, uploaded_image_path, headline_text, cta_text,
                    total_score, checks_json, corrections_json, manual_confirmations_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("creative_title", "Creative Audit")).strip(),
                    str(payload.get("uploaded_image_path", "")),
                    str(payload.get("headline_text", "")),
                    str(payload.get("cta_text", "")),
                    int(payload.get("total_score") or 0),
                    json.dumps(payload.get("checks", [])),
                    json.dumps(payload.get("corrections", [])),
                    json.dumps(payload.get("manual_confirmations", {})),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM brand_audits WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_revenue_forecasts(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM revenue_forecasts ORDER BY id DESC").fetchall())

    def save_revenue_forecast(self, payload: dict[str, Any], result: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO revenue_forecasts (
                    forecast_name, product_id, selling_price, production_cost, platform_fees,
                    shipping_costs, other_variable_expenses, ad_budget, estimated_clicks,
                    estimated_conversion_rate, expected_sales, scenarios_json, disclaimer
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("forecast_name", "Drop Forecast")).strip(),
                    payload.get("product_id"),
                    float(payload.get("selling_price") or 0),
                    float(payload.get("production_cost") or 0),
                    float(payload.get("platform_fees") or 0),
                    float(payload.get("shipping_costs") or 0),
                    float(payload.get("other_variable_expenses") or 0),
                    float(payload.get("ad_budget") or 0),
                    int(payload.get("estimated_clicks") or 0),
                    float(payload.get("estimated_conversion_rate") or 0),
                    int(payload.get("expected_sales") or 0),
                    json.dumps(result.get("scenarios", {})),
                    str(result.get("disclaimer", "")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM revenue_forecasts WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_marketing_recommendations(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM marketing_recommendations ORDER BY id DESC LIMIT 15").fetchall())

    def save_marketing_recommendation(self, result: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO marketing_recommendations (
                    question, answer_summary, recommendations_json, data_gaps_json, grounded_records_json
                ) VALUES (?, ?, ?, ?, ?)
                """,
                (
                    str(result.get("question", "")),
                    str(result.get("answer_summary", "")),
                    json.dumps(result.get("recommendations", [])),
                    json.dumps(result.get("data_gaps", [])),
                    json.dumps(result.get("grounded_counts", {})),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM marketing_recommendations WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_launch_simulations(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM launch_simulations ORDER BY id DESC").fetchall())

    def save_launch_simulation(self, payload: dict[str, Any], result: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO launch_simulations (
                    collection_name, product_name, product_count, selling_price, production_cost,
                    available_sizes, expected_demand, marketing_budget, target_market, launch_date,
                    campaign_duration_days, expected_conversion_rate, scenarios_json, assets_plan_json, disclaimer
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("collection_name", "DROP 02")).strip(),
                    str(payload.get("product_name", "")).strip(),
                    int(payload.get("product_count") or 1),
                    float(payload.get("selling_price") or 0),
                    float(payload.get("production_cost") or 0),
                    str(payload.get("available_sizes", "S, M, L, XL")),
                    int(payload.get("expected_demand") or 60),
                    float(payload.get("marketing_budget") or 0),
                    str(payload.get("target_market", "")),
                    str(payload.get("launch_date", "")),
                    int(payload.get("campaign_duration_days") or 14),
                    float(payload.get("expected_conversion_rate") or 2.0),
                    json.dumps(result.get("scenarios", {})),
                    json.dumps(result.get("assets_plan", {})),
                    str(result.get("disclaimer", "")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM launch_simulations WHERE id = ?", (cur.lastrowid,)).fetchone())

    def get_strategist_snapshot(self) -> dict[str, Any]:
        return {
            "products": self.list_products(),
            "brand_kit": self.get_brand_kit(),
            "image_creatives": self.list_image_creatives(),
            "video_projects": self.list_video_projects(),
            "campaigns": self.list_campaigns(),
            "performance_records": self.list_performance_records(),
            "audience_profiles": self.list_audience_profiles(),
            "seo_records": self.list_seo_records(),
            "social_content": self.list_social_content(),
            "funnel_records": self.list_funnel_records(),
            "trends": self.list_trend_research(),
        }

    # ── Phase 3 Repository Operations ─────────────────────────────────────────
    def list_pricing_scenarios(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM offer_pricing_scenarios ORDER BY id DESC").fetchall())

    def save_pricing_scenario(self, payload: dict[str, Any], result: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO offer_pricing_scenarios (
                    scenario_name, product_id, production_cost, current_selling_price,
                    proposed_selling_price, platform_fees, shipping_costs, discount_pct,
                    bundle_size, bundle_price, ad_expenditure, results_json, warnings_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("scenario_name") or "Offer Pricing Scenario").strip(),
                    payload.get("product_id"),
                    float(payload.get("production_cost") or 0),
                    float(payload.get("current_selling_price") or 0),
                    float(payload.get("proposed_selling_price") or 0),
                    float(payload.get("platform_fees") or 0),
                    float(payload.get("shipping_costs") or 0),
                    float(payload.get("discount_pct") or 0),
                    int(payload.get("bundle_size") or 2),
                    float(payload.get("bundle_price") or 0),
                    float(payload.get("ad_expenditure") or 0),
                    json.dumps(result),
                    json.dumps(result.get("warnings", [])),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM offer_pricing_scenarios WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_autopilot_packages(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM creative_autopilot_packages ORDER BY id DESC").fetchall())

    def save_autopilot_package(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO creative_autopilot_packages (
                    product_id, platform, objective, target_audience, tone, creative_format,
                    main_concept, headline, primary_text, short_description, cta_text, hashtags,
                    image_layout_json, video_storyboard_json, recommended_format, audience_angle
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("product_id"),
                    str(payload.get("platform", "Instagram")),
                    str(payload.get("objective", "Conversions")),
                    str(payload.get("target_audience", "")),
                    str(payload.get("tone", "Bold Streetwear")),
                    str(payload.get("creative_format", "Reels + Carousel")),
                    str(payload.get("main_concept", "")),
                    str(payload.get("headline", "")),
                    str(payload.get("primary_text", "")),
                    str(payload.get("short_description", "")),
                    str(payload.get("cta_text", "SHOP NOW")),
                    str(payload.get("hashtags", "")),
                    json.dumps(payload.get("image_layout", {})),
                    json.dumps(payload.get("video_storyboard", [])),
                    str(payload.get("recommended_format", "")),
                    str(payload.get("audience_angle", "")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM creative_autopilot_packages WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_landing_page_audits(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM landing_page_audits ORDER BY id DESC").fetchall())

    def save_landing_page_audit(self, payload: dict[str, Any], result: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO landing_page_audits (
                    product_id, page_url, fetch_status, fetch_note, screenshot_path,
                    manual_title, manual_description, manual_price_text, conversion_score,
                    evaluations_json, recommendations_json, optimised_title,
                    optimised_description, cta_recommendations_json, suggested_image_order_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.get("product_id"),
                    str(result.get("page_url", "")),
                    str(result.get("fetch_status", "not_requested")),
                    str(result.get("fetch_note", "")),
                    str(payload.get("screenshot_path", "")),
                    str(payload.get("manual_title", "")),
                    str(payload.get("manual_description", "")),
                    str(payload.get("manual_price_text", "")),
                    int(result.get("conversion_score") or 0),
                    json.dumps(result.get("evaluations", [])),
                    json.dumps(result.get("recommendations", [])),
                    str(result.get("optimised_title", "")),
                    str(result.get("optimised_description", "")),
                    json.dumps(result.get("cta_recommendations", [])),
                    json.dumps(result.get("suggested_image_order", [])),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM landing_page_audits WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_fatigue_snapshots(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM fatigue_snapshots ORDER BY recorded_date ASC, id ASC").fetchall())

    def add_fatigue_snapshot(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO fatigue_snapshots (
                    creative_name, product_id, recorded_date, impressions, clicks,
                    conversions, spend, revenue, frequency, engagement_rate,
                    creative_age_days, data_source, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("creative_name", "")).strip(),
                    payload.get("product_id"),
                    str(payload.get("recorded_date", "")),
                    int(payload.get("impressions") or 0),
                    int(payload.get("clicks") or 0),
                    int(payload.get("conversions") or 0),
                    float(payload.get("spend") or 0),
                    float(payload.get("revenue") or 0),
                    float(payload.get("frequency") or 0),
                    float(payload.get("engagement_rate") or 0),
                    int(payload.get("creative_age_days") or 0),
                    str(payload.get("data_source", "manual")),
                    str(payload.get("notes", "")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM fatigue_snapshots WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_review_reports(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM customer_review_reports ORDER BY id DESC").fetchall())

    def save_review_report(self, result: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO customer_review_reports (
                    product_id, report_title, source_type, review_count, raw_reviews_json,
                    positives_json, complaints_json, quality_concerns_json,
                    design_preferences_json, delivery_concerns_json, themes_json,
                    product_improvements_json, ad_angles_json, faq_suggestions_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    result.get("product_id"),
                    str(result.get("report_title", "Customer Review Audit")),
                    str(result.get("source_type", "pasted")),
                    int(result.get("review_count") or 0),
                    json.dumps(result.get("raw_reviews", [])),
                    json.dumps(result.get("positives", [])),
                    json.dumps(result.get("complaints", [])),
                    json.dumps(result.get("quality_concerns", [])),
                    json.dumps(result.get("design_preferences", [])),
                    json.dumps(result.get("delivery_concerns", [])),
                    json.dumps(result.get("themes", [])),
                    json.dumps(result.get("product_improvements", [])),
                    json.dumps(result.get("ad_angles", [])),
                    json.dumps(result.get("faq_suggestions", [])),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM customer_review_reports WHERE id = ?", (cur.lastrowid,)).fetchone())

    def list_influencers(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM influencer_collaborations ORDER BY id DESC").fetchall())

    def create_influencer(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO influencer_collaborations (
                    creator_name, platform, profile_url, audience_size, contact_info,
                    collaboration_type, proposed_payment, commission_pct, campaign_status,
                    deliverables, affiliate_link, discount_code, proposal_text, briefing_doc,
                    clicks, conversions, revenue, commission_owed, data_source, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("creator_name", "")).strip(),
                    str(payload.get("platform", "Instagram")),
                    str(payload.get("profile_url", "")),
                    int(payload.get("audience_size") or 0),
                    str(payload.get("contact_info", "")),
                    str(payload.get("collaboration_type", "Gifted + Affiliate")),
                    float(payload.get("proposed_payment") or 0),
                    float(payload.get("commission_pct") or 10),
                    str(payload.get("campaign_status", "Outreach")),
                    str(payload.get("deliverables", "")),
                    str(payload.get("affiliate_link", "")),
                    str(payload.get("discount_code", "")),
                    str(payload.get("proposal_text", "")),
                    str(payload.get("briefing_doc", "")),
                    int(payload.get("clicks") or 0),
                    int(payload.get("conversions") or 0),
                    float(payload.get("revenue") or 0),
                    float(payload.get("commission_owed") or 0),
                    str(payload.get("data_source", "manual")),
                    str(payload.get("notes", "")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM influencer_collaborations WHERE id = ?", (cur.lastrowid,)).fetchone())

    def update_influencer(self, collab_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            existing = conn.execute("SELECT * FROM influencer_collaborations WHERE id = ?", (collab_id,)).fetchone()
            if not existing:
                return None
            row = dict(existing)
            comm_pct = float(payload.get("commission_pct", row["commission_pct"]))
            revenue = float(payload.get("revenue", row["revenue"]))
            comm_owed = round(revenue * (comm_pct / 100.0), 2)
            conn.execute(
                """
                UPDATE influencer_collaborations SET
                    campaign_status = ?, clicks = ?, conversions = ?, revenue = ?,
                    commission_pct = ?, commission_owed = ?, data_source = ?, notes = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (
                    str(payload.get("campaign_status", row["campaign_status"])),
                    int(payload.get("clicks", row["clicks"]) or 0),
                    int(payload.get("conversions", row["conversions"]) or 0),
                    revenue,
                    comm_pct,
                    comm_owed,
                    str(payload.get("data_source", row["data_source"])),
                    str(payload.get("notes", row["notes"])),
                    collab_id,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM influencer_collaborations WHERE id = ?", (collab_id,)).fetchone())

    def list_attribution_records(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM attribution_records ORDER BY recorded_date DESC, id DESC").fetchall())

    def create_attribution_record(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO attribution_records (
                    utm_source, utm_medium, utm_campaign, utm_content, utm_term,
                    base_url, tracking_url, platform, campaign_name, creative_name,
                    product_id, website_visits, product_views, add_to_carts, purchases,
                    revenue, ad_spend, data_source, integration_provider, recorded_date, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("utm_source", "")),
                    str(payload.get("utm_medium", "")),
                    str(payload.get("utm_campaign", "")),
                    str(payload.get("utm_content", "")),
                    str(payload.get("utm_term", "")),
                    str(payload.get("base_url", "")),
                    str(payload.get("tracking_url", "")),
                    str(payload.get("platform", "Instagram")),
                    str(payload.get("campaign_name", "")),
                    str(payload.get("creative_name", "")),
                    payload.get("product_id"),
                    int(payload.get("website_visits") or 0),
                    int(payload.get("product_views") or 0),
                    int(payload.get("add_to_carts") or 0),
                    int(payload.get("purchases") or 0),
                    float(payload.get("revenue") or 0),
                    float(payload.get("ad_spend") or 0),
                    str(payload.get("data_source", "manual")),
                    str(payload.get("integration_provider", "none")),
                    str(payload.get("recorded_date", "")),
                    str(payload.get("notes", "")),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM attribution_records WHERE id = ?", (cur.lastrowid,)).fetchone())

    def get_command_centre_snapshot(self) -> dict[str, Any]:
        return {
            **self.get_strategist_snapshot(),
            "calendar_entries": self.list_calendar_entries(),
            "fatigue_snapshots": self.list_fatigue_snapshots(),
            "autopilot_packages": self.list_autopilot_packages(),
            "pricing_scenarios": self.list_pricing_scenarios(),
            "influencers": self.list_influencers(),
            "attribution_records": self.list_attribution_records(),
        }

    # ── Phase 4: Auth Helpers ────────────────────────────────────────────────
    def get_auth_state(self) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM studio_auth WHERE id = 1").fetchone()
            return dict(row) if row else None

    def claim_studio_passcode(self, passcode_hash: str, passcode_salt: str) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            existing = conn.execute("SELECT id FROM studio_auth WHERE id = 1").fetchone()
            if existing:
                raise ValueError("Studio admin passcode has already been claimed.")
            conn.execute(
                """
                INSERT INTO studio_auth (id, passcode_hash, passcode_salt, claimed_by)
                VALUES (1, ?, ?, 'studio_admin')
                """,
                (passcode_hash, passcode_salt),
            )
            conn.commit()
            return dict(conn.execute("SELECT id, claimed_by, claimed_at FROM studio_auth WHERE id = 1").fetchone())

    # ── Phase 4: Customers (CRM) ─────────────────────────────────────────────
    def list_customers(self, search: str = "", segment: str = "") -> list[dict[str, Any]]:
        sql = "SELECT * FROM customers WHERE 1=1"
        params: list[Any] = []
        if search.strip():
            like = f"%{search.strip()}%"
            sql += " AND (customer_name LIKE ? OR email LIKE ? OR phone LIKE ?)"
            params.extend([like, like, like])
        if segment.strip():
            sql += " AND segment = ?"
            params.append(segment.strip())
        sql += " ORDER BY updated_at DESC, id DESC"
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute(sql, params).fetchall())

    def get_customer_detail(self, customer_id: int) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone()
            if not row:
                return None
            cust = dict(row)
            orders = rows_to_dicts(
                conn.execute(
                    "SELECT * FROM orders WHERE customer_id = ? ORDER BY order_date DESC, id DESC",
                    (customer_id,),
                ).fetchall()
            )
            cust["orders"] = orders
            return cust

    def upsert_customer(self, payload: dict[str, Any]) -> dict[str, Any]:
        name = str(payload.get("customer_name") or "").strip()
        if not name:
            raise ValueError("Customer name is required.")
        email = normalize_email(payload.get("email") or "")
        phone = sanitize_phone(payload.get("phone") or "")
        comm_pref = str(payload.get("communication_pref") or "Email").strip()
        consent = 1 if int(payload.get("marketing_consent") or 0) == 1 else 0
        unsub = 1 if int(payload.get("unsubscribed") or 0) == 1 else 0
        segment = str(payload.get("segment") or "Interested Prospect").strip()
        if segment not in ALLOWED_SEGMENTS:
            segment = "Interested Prospect"
        notes = str(payload.get("notes") or "").strip()
        source = str(payload.get("data_source") or "manual").strip()

        with get_connection(self.db_path) as conn:
            existing = None
            if payload.get("id"):
                existing = conn.execute("SELECT * FROM customers WHERE id = ?", (int(payload["id"]),)).fetchone()
            elif email:
                existing = conn.execute("SELECT * FROM customers WHERE LOWER(email) = ?", (email,)).fetchone()

            if existing:
                cid = int(existing["id"])
                conn.execute(
                    """
                    UPDATE customers SET
                        customer_name = ?, email = ?, phone = ?, communication_pref = ?,
                        marketing_consent = ?, unsubscribed = ?, notes = ?, segment = ?,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                    """,
                    (
                        name or existing["customer_name"],
                        email or existing["email"],
                        phone if "phone" in payload else existing["phone"],
                        comm_pref,
                        consent,
                        unsub,
                        notes if "notes" in payload else existing["notes"],
                        segment if payload.get("segment") else existing["segment"],
                        cid,
                    ),
                )
            else:
                cur = conn.execute(
                    """
                    INSERT INTO customers (
                        customer_name, email, phone, segment, communication_pref,
                        marketing_consent, unsubscribed, notes, data_source
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (name, email, phone, segment, comm_pref, consent, unsub, notes, source),
                )
                cid = int(cur.lastrowid)

            if email:
                conn.execute(
                    """
                    INSERT INTO email_subscribers (customer_id, email, full_name, segment, marketing_consent, consent_source, unsubscribed)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(email) DO UPDATE SET
                        customer_id = excluded.customer_id,
                        full_name = excluded.full_name,
                        segment = excluded.segment,
                        marketing_consent = excluded.marketing_consent,
                        unsubscribed = excluded.unsubscribed
                    """,
                    (cid, email, name, segment, consent, source, unsub),
                )
            conn.commit()
            return dict(conn.execute("SELECT * FROM customers WHERE id = ?", (cid,)).fetchone())

    def import_customers_batch(self, rows: list[dict[str, Any]]) -> dict[str, Any]:
        imported = 0
        duplicates_skipped = 0
        with get_connection(self.db_path) as conn:
            existing_emails = {
                str(r["email"]).lower()
                for r in conn.execute("SELECT email FROM customers WHERE email != ''").fetchall()
            }
        for row in rows:
            em = str(row.get("email") or "").lower()
            if em and em in existing_emails:
                duplicates_skipped += 1
                continue
            self.upsert_customer(row)
            if em:
                existing_emails.add(em)
            imported += 1
        self.add_integration_log("csv_imports", "customer_csv_import", imported, duplicates_skipped, "success", f"Imported {imported} customers, skipped {duplicates_skipped} duplicates.")
        return {"imported": imported, "duplicates_skipped": duplicates_skipped}

    def recompute_customer_stats(self, customer_id: int) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            cust = conn.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone()
            if not cust:
                return None
            orders = rows_to_dicts(
                conn.execute(
                    "SELECT * FROM orders WHERE customer_id = ? AND order_status != 'Cancelled' ORDER BY order_date DESC",
                    (customer_id,),
                ).fetchall()
            )
            order_count = len(orders)
            total_spend = round(
                sum(max(0.0, float(o.get("total_amount") or 0) - float(o.get("refund_amount") or 0)) for o in orders),
                2,
            )
            last_date = str(orders[0]["order_date"]) if orders else ""
            seg = derive_customer_segment(order_count, total_spend, last_date)
            conn.execute(
                """
                UPDATE customers SET
                    order_count = ?, total_spend = ?, last_purchase_date = ?,
                    segment = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (order_count, total_spend, last_date, seg, customer_id),
            )
            conn.execute(
                "UPDATE email_subscribers SET segment = ? WHERE customer_id = ?",
                (seg, customer_id),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone())

    # ── Phase 4: E-Commerce Order Management ─────────────────────────────────
    def list_orders(
        self, search: str = "", order_status: str = "", fulfilment_status: str = ""
    ) -> list[dict[str, Any]]:
        sql = "SELECT * FROM orders WHERE 1=1"
        params: list[Any] = []
        if search.strip():
            like = f"%{search.strip()}%"
            sql += " AND (order_number LIKE ? OR customer_name LIKE ? OR customer_email LIKE ?)"
            params.extend([like, like, like])
        if order_status.strip():
            sql += " AND order_status = ?"
            params.append(order_status.strip())
        if fulfilment_status.strip():
            sql += " AND fulfilment_status = ?"
            params.append(fulfilment_status.strip())
        sql += " ORDER BY order_date DESC, id DESC"
        with get_connection(self.db_path) as conn:
            orders = rows_to_dicts(conn.execute(sql, params).fetchall())
            items = rows_to_dicts(conn.execute("SELECT * FROM order_items ORDER BY id ASC").fetchall())
        by_oid: dict[int, list[dict[str, Any]]] = {}
        for it in items:
            by_oid.setdefault(it["order_id"], []).append(it)
        for o in orders:
            o["items"] = by_oid.get(o["id"], [])
        return orders

    def get_order(self, order_id: int) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
            if not row:
                return None
            out = dict(row)
            out["items"] = rows_to_dicts(
                conn.execute("SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC", (order_id,)).fetchall()
            )
            return out

    def create_order(self, payload: dict[str, Any]) -> dict[str, Any]:
        order_num = str(payload.get("order_number") or "").strip()
        if not order_num:
            order_num = f"ACID-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        order_date = str(payload.get("order_date") or datetime.utcnow().strftime("%Y-%m-%d"))[:10]
        cname = str(payload.get("customer_name") or "").strip()
        cemail = normalize_email(payload.get("customer_email") or "")
        if not cname and cemail:
            cname = cemail.split("@")[0]
        if not cname:
            cname = "Walk-in / Manual Customer"

        products = self.list_products()
        by_id = {int(p["id"]): p for p in products}
        by_name = {str(p["name"]).lower(): p for p in products}
        fin = calculate_order_financials(payload, by_id, by_name)

        customer_id = payload.get("customer_id")
        if not customer_id and cemail:
            with get_connection(self.db_path) as conn:
                crow = conn.execute("SELECT id FROM customers WHERE LOWER(email) = ?", (cemail,)).fetchone()
                if crow:
                    customer_id = int(crow["id"])
        if not customer_id:
            created_c = self.upsert_customer(
                {
                    "customer_name": cname,
                    "email": cemail,
                    "marketing_consent": int(payload.get("marketing_consent") or 0),
                    "data_source": str(payload.get("data_source") or "order_sync"),
                }
            )
            customer_id = int(created_c["id"])

        with get_connection(self.db_path) as conn:
            dup = conn.execute("SELECT id FROM orders WHERE order_number = ?", (order_num,)).fetchone()
            if dup:
                raise ValueError(f"Duplicate order number '{order_num}' already exists.")
            cur = conn.execute(
                """
                INSERT INTO orders (
                    order_number, order_date, customer_id, customer_name, customer_email,
                    subtotal, discount_amount, shipping_charged, tax_amount, total_amount,
                    production_cost_total, net_profit, order_status, fulfilment_status,
                    refund_amount, refund_reason, cancellation_reason, source_channel, data_source, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    order_num,
                    order_date,
                    customer_id,
                    cname,
                    cemail,
                    fin["subtotal"],
                    fin["discount_amount"],
                    fin["shipping_charged"],
                    fin["tax_amount"],
                    fin["total_amount"],
                    fin["production_cost_total"],
                    fin["net_profit"],
                    fin["order_status"],
                    fin["fulfilment_status"],
                    fin["refund_amount"],
                    str(payload.get("refund_reason") or ""),
                    str(payload.get("cancellation_reason") or ""),
                    str(payload.get("source_channel") or "Fourthwall Store"),
                    str(payload.get("data_source") or "manual"),
                    str(payload.get("notes") or ""),
                ),
            )
            oid = int(cur.lastrowid)
            for item in fin["items"]:
                conn.execute(
                    """
                    INSERT INTO order_items (
                        order_id, product_id, product_name, size, quantity,
                        unit_price, unit_cost, line_total, line_profit
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        oid,
                        item["product_id"],
                        item["product_name"],
                        item["size"],
                        item["quantity"],
                        item["unit_price"],
                        item["unit_cost"],
                        item["line_total"],
                        item["line_profit"],
                    ),
                )
            conn.commit()

        # Execute real workflow triggers tied to order creation
        if customer_id:
            self._safe_run_workflows(
                "order_recorded",
                f"order:{order_num}",
                {"order_id": oid, "customer_id": customer_id, "total_amount": fin["total_amount"], "net_profit": fin["net_profit"]},
            )
            cust = self.recompute_customer_stats(int(customer_id))
            if cust and int(cust.get("order_count") or 0) >= 2:
                self._safe_run_workflows(
                    "repeat_purchase_detected",
                    f"customer:{customer_id}:order:{cust['order_count']}",
                    {"customer_id": customer_id, "customer_name": cust["customer_name"], "order_count": cust["order_count"]},
                )

        if fin["net_profit"] < 10.0 and fin["order_status"] != "Cancelled":
            self._safe_run_workflows(
                "profit_below_threshold",
                f"order:{order_num}",
                {"order_number": order_num, "net_profit": fin["net_profit"]},
            )

        return self.get_order(oid) or {}

    def update_order(self, order_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        existing = self.get_order(order_id)
        if not existing:
            return None
        ostatus = str(payload.get("order_status") or existing["order_status"]).strip()
        if ostatus not in ALLOWED_ORDER_STATUSES:
            ostatus = existing["order_status"]
        fstatus = str(payload.get("fulfilment_status") or existing["fulfilment_status"]).strip()
        refund = max(0.0, float(payload["refund_amount"]) if payload.get("refund_amount") not in (None, "") else float(existing["refund_amount"]))
        if ostatus == "Refunded" and refund == 0:
            refund = float(existing["total_amount"])
        effective_rev = max(0.0, float(existing["total_amount"]) - refund) if ostatus != "Cancelled" else 0.0
        cost = 0.0 if ostatus == "Cancelled" else float(existing["production_cost_total"])
        net_profit = round(effective_rev - cost, 2)

        with get_connection(self.db_path) as conn:
            conn.execute(
                """
                UPDATE orders SET
                    order_status = ?, fulfilment_status = ?, refund_amount = ?,
                    refund_reason = ?, cancellation_reason = ?, net_profit = ?,
                    notes = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (
                    ostatus,
                    fstatus,
                    round(refund, 2),
                    str(payload.get("refund_reason", existing["refund_reason"])),
                    str(payload.get("cancellation_reason", existing["cancellation_reason"])),
                    net_profit,
                    str(payload.get("notes", existing["notes"])),
                    order_id,
                ),
            )
            conn.commit()
        if existing.get("customer_id"):
            self.recompute_customer_stats(int(existing["customer_id"]))
        return self.get_order(order_id)

    def import_orders_batch(self, rows: list[dict[str, Any]]) -> dict[str, Any]:
        imported = 0
        duplicates_skipped = 0
        with get_connection(self.db_path) as conn:
            existing_nums = {str(r["order_number"]) for r in conn.execute("SELECT order_number FROM orders").fetchall()}
        for r in rows:
            if r["order_number"] in existing_nums:
                duplicates_skipped += 1
                continue
            self.create_order(r)
            existing_nums.add(r["order_number"])
            imported += 1
        self.add_integration_log("fourthwall", "orders_csv_import", imported, duplicates_skipped, "success", f"Imported {imported} orders, skipped {duplicates_skipped} duplicates.")
        return {"imported": imported, "duplicates_skipped": duplicates_skipped}

    # ── Phase 4: Customer Retention Engine ───────────────────────────────────
    def list_retention_campaigns(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM retention_campaigns ORDER BY id DESC").fetchall())

    def create_retention_campaign(self, payload: dict[str, Any]) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO retention_campaigns (
                    campaign_name, target_segment, campaign_type, product_id,
                    offer_details, message_copy, loyalty_rule, scheduled_date,
                    status, authorisation_confirmed, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("campaign_name") or "Retention Campaign").strip(),
                    str(payload.get("target_segment") or "Returning").strip(),
                    str(payload.get("campaign_type") or "Thank-You").strip(),
                    payload.get("product_id"),
                    str(payload.get("offer_details") or ""),
                    str(payload.get("message_copy") or ""),
                    str(payload.get("loyalty_rule") or ""),
                    str(payload.get("scheduled_date") or ""),
                    str(payload.get("status") or "Planned"),
                    1 if int(payload.get("authorisation_confirmed") or 0) == 1 else 0,
                    str(payload.get("notes") or ""),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM retention_campaigns WHERE id = ?", (cur.lastrowid,)).fetchone())

    def approve_retention_campaign(self, campaign_id: int, confirm: bool = True) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM retention_campaigns WHERE id = ?", (campaign_id,)).fetchone()
            if not row:
                return None
            conn.execute(
                "UPDATE retention_campaigns SET authorisation_confirmed = ?, status = ? WHERE id = ?",
                (1 if confirm else 0, "Approved" if confirm else "Paused", campaign_id),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM retention_campaigns WHERE id = ?", (campaign_id,)).fetchone())

    # ── Phase 4: Email Marketing Studio ──────────────────────────────────────
    def list_email_subscribers(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM email_subscribers ORDER BY id DESC").fetchall())

    def upsert_email_subscriber(self, payload: dict[str, Any]) -> dict[str, Any]:
        email = normalize_email(payload.get("email") or "")
        if not email:
            raise ValueError("Valid subscriber email is required.")
        full_name = str(payload.get("full_name") or email.split("@")[0]).strip()
        segment = str(payload.get("segment") or "Interested Prospect").strip()
        consent = 1 if int(payload.get("marketing_consent") or 0) == 1 else 0
        unsub = 1 if int(payload.get("unsubscribed") or 0) == 1 else 0
        with get_connection(self.db_path) as conn:
            conn.execute(
                """
                INSERT INTO email_subscribers (email, full_name, segment, marketing_consent, consent_source, unsubscribed)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(email) DO UPDATE SET
                    full_name = excluded.full_name,
                    segment = excluded.segment,
                    marketing_consent = excluded.marketing_consent,
                    unsubscribed = excluded.unsubscribed,
                    unsubscribed_at = CASE WHEN excluded.unsubscribed = 1 THEN CURRENT_TIMESTAMP ELSE '' END
                """,
                (email, full_name, segment, consent, str(payload.get("consent_source") or "manual_opt_in"), unsub),
            )
            conn.execute(
                "UPDATE customers SET marketing_consent = ?, unsubscribed = ? WHERE LOWER(email) = ?",
                (consent, unsub, email),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM email_subscribers WHERE LOWER(email) = ?", (email,)).fetchone())

    def toggle_subscriber_unsubscribe(self, sub_id: int, unsubscribed: bool) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM email_subscribers WHERE id = ?", (sub_id,)).fetchone()
            if not row:
                return None
            flag = 1 if unsubscribed else 0
            conn.execute(
                """
                UPDATE email_subscribers SET
                    unsubscribed = ?,
                    unsubscribed_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE '' END
                WHERE id = ?
                """,
                (flag, flag, sub_id),
            )
            conn.execute("UPDATE customers SET unsubscribed = ? WHERE LOWER(email) = ?", (flag, str(row["email"]).lower()))
            conn.commit()
            return dict(conn.execute("SELECT * FROM email_subscribers WHERE id = ?", (sub_id,)).fetchone())

    def list_email_campaigns(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM email_campaigns ORDER BY id DESC").fetchall())

    def create_email_campaign(self, payload: dict[str, Any]) -> dict[str, Any]:
        subject = str(payload.get("subject_line") or "").strip()
        if not subject:
            raise ValueError("Email subject line is required.")
        target_seg = str(payload.get("target_segment") or "All Consented").strip()
        eligible = filter_consented_subscribers(self.list_email_subscribers(), target_seg)
        status = str(payload.get("status") or "Draft").strip()
        if status in ("Scheduled", "Ready for Provider Export", "Recorded Sent") and len(eligible) == 0:
            raise ValueError("Consent gate blocked send/schedule: zero opted-in, non-unsubscribed subscribers match this target segment.")

        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO email_campaigns (
                    campaign_name, template_type, subject_line, preview_text, body_markdown,
                    featured_product_id, cta_text, cta_url, target_segment, scheduled_for,
                    status, consent_verified_count, sent_count, open_count, click_count,
                    conversion_count, revenue_attributed, data_source
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(payload.get("campaign_name") or subject[:48]).strip(),
                    str(payload.get("template_type") or "Drop Announcement"),
                    subject,
                    str(payload.get("preview_text") or ""),
                    str(payload.get("body_markdown") or ""),
                    payload.get("featured_product_id"),
                    str(payload.get("cta_text") or "SHOP THE DROP"),
                    str(payload.get("cta_url") or ""),
                    target_seg,
                    str(payload.get("scheduled_for") or ""),
                    status,
                    len(eligible),
                    int(payload.get("sent_count") or 0),
                    int(payload.get("open_count") or 0),
                    int(payload.get("click_count") or 0),
                    int(payload.get("conversion_count") or 0),
                    float(payload.get("revenue_attributed") or 0.0),
                    str(payload.get("data_source") or "manual"),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM email_campaigns WHERE id = ?", (cur.lastrowid,)).fetchone())

    def update_email_campaign(self, campaign_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM email_campaigns WHERE id = ?", (campaign_id,)).fetchone()
            if not row:
                return None
            existing = dict(row)
            new_status = str(payload.get("status", existing["status"]))
            eligible = filter_consented_subscribers(self.list_email_subscribers(), existing["target_segment"])
            if new_status in ("Scheduled", "Ready for Provider Export", "Recorded Sent") and len(eligible) == 0:
                raise ValueError("Consent gate blocked status change: zero opted-in subscribers match this segment.")
            conn.execute(
                """
                UPDATE email_campaigns SET
                    status = ?, consent_verified_count = ?, sent_count = ?, open_count = ?,
                    click_count = ?, conversion_count = ?, revenue_attributed = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (
                    new_status,
                    len(eligible),
                    int(payload.get("sent_count", existing["sent_count"]) or 0),
                    int(payload.get("open_count", existing["open_count"]) or 0),
                    int(payload.get("click_count", existing["click_count"]) or 0),
                    int(payload.get("conversion_count", existing["conversion_count"]) or 0),
                    float(payload.get("revenue_attributed", existing["revenue_attributed"]) or 0),
                    campaign_id,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM email_campaigns WHERE id = ?", (campaign_id,)).fetchone())

    # ── Phase 4: Automated Business Workflows ────────────────────────────────
    def list_workflows(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM workflows ORDER BY id ASC").fetchall())

    def create_workflow(self, payload: dict[str, Any]) -> dict[str, Any]:
        wname = str(payload.get("workflow_name") or "").strip()
        trig = str(payload.get("trigger_event") or "").strip()
        act = str(payload.get("action_type") or "").strip()
        if not wname or not trig or not act:
            raise ValueError("Workflow name, trigger, and action are required.")
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO workflows (
                    workflow_name, trigger_event, condition_json, action_type,
                    action_config_json, requires_approval, is_enabled
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    wname,
                    trig,
                    json.dumps(payload.get("condition") or {}),
                    act,
                    json.dumps(payload.get("action_config") or {}),
                    1 if int(payload.get("requires_approval", 1)) == 1 else 0,
                    1 if int(payload.get("is_enabled", 1)) == 1 else 0,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM workflows WHERE id = ?", (cur.lastrowid,)).fetchone())

    def update_workflow(self, wf_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM workflows WHERE id = ?", (wf_id,)).fetchone()
            if not row:
                return None
            cur = dict(row)
            conn.execute(
                """
                UPDATE workflows SET
                    workflow_name = ?, condition_json = ?, action_config_json = ?,
                    requires_approval = ?, is_enabled = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (
                    str(payload.get("workflow_name", cur["workflow_name"])),
                    json.dumps(payload["condition"]) if "condition" in payload else cur["condition_json"],
                    json.dumps(payload["action_config"]) if "action_config" in payload else cur["action_config_json"],
                    int(payload.get("requires_approval", cur["requires_approval"])),
                    int(payload.get("is_enabled", cur["is_enabled"])),
                    wf_id,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM workflows WHERE id = ?", (wf_id,)).fetchone())

    def list_workflow_executions(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(
                conn.execute(
                    """
                    SELECT we.*, w.workflow_name, w.action_type
                    FROM workflow_executions we
                    JOIN workflows w ON w.id = we.workflow_id
                    ORDER BY we.id DESC LIMIT 100
                    """
                ).fetchall()
            )

    def _safe_run_workflows(
        self, trigger_event: str, entity_ref: str, context: dict[str, Any]
    ) -> list[dict[str, Any]]:
        try:
            return self.run_workflows_for_trigger(trigger_event, entity_ref, context)
        except Exception:
            return []

    def _apply_workflow_action(self, wf: dict[str, Any], entity_ref: str, context: dict[str, Any]) -> str:
        act = wf["action_type"]
        today = datetime.utcnow().strftime("%Y-%m-%d")
        if act == "create_launch_checklist":
            pname = context.get("product_name") or entity_ref
            self.save_collection_launch(
                {
                    "collection_name": f"Launch Plan · {pname}",
                    "product_id": context.get("product_id"),
                    "launch_date": (datetime.utcnow() + timedelta(days=14)).strftime("%Y-%m-%d"),
                    "product_description": f"Auto-prepared checklist triggered when {pname} entered Product Library.",
                    "status": "Checklist Ready",
                }
            )
            return f"Created Launch Manager checklist for {pname}."
        if act == "request_performance_data":
            cname = context.get("campaign_name") or entity_ref
            self.add_calendar_entry(
                {
                    "title": f"Log Final Metrics · {cname}",
                    "entry_type": "Performance Review",
                    "platform": "Studio",
                    "scheduled_date": today,
                    "reminder_note": "Campaign marked Completed — enter final impressions, clicks, spend, and revenue in A/B Tracker.",
                    "progress_status": "Action Needed",
                    "campaign_id": context.get("campaign_id"),
                }
            )
            return f"Scheduled performance data prompt for campaign {cname}."
        if act == "create_profit_warning":
            onum = context.get("order_number") or entity_ref
            net_p = float(context.get("net_profit") or 0.0)
            self.add_calendar_entry(
                {
                    "title": f"Margin Warning ({onum}): ${net_p:.2f} net profit",
                    "entry_type": "Margin Alert",
                    "platform": "Pricing Lab",
                    "scheduled_date": today,
                    "reminder_note": f"Recorded profit (${net_p:.2f}) fell below workflow threshold.",
                    "progress_status": "Action Needed",
                }
            )
            return f"Logged margin warning for {onum} (${net_p:.2f})."
        if act == "sync_customer_crm":
            cid = context.get("customer_id")
            if cid:
                self.recompute_customer_stats(int(cid))
            return f"Synchronized CRM purchase history for {entity_ref}."
        if act == "create_launch_reminder":
            col = context.get("collection_name") or entity_ref
            ldate = context.get("launch_date") or today
            self.add_calendar_entry(
                {
                    "title": f"Upcoming Drop Reminder · {col}",
                    "entry_type": "Drop Reminder",
                    "platform": "Instagram",
                    "scheduled_date": ldate,
                    "reminder_note": f"Launch date {ldate} is approaching—confirm pricing & creative approvals.",
                    "progress_status": "Scheduled",
                }
            )
            return f"Created approaching launch reminder for {col} ({ldate})."
        if act == "queue_retention_draft":
            cname = context.get("customer_name") or entity_ref
            self.create_retention_campaign(
                {
                    "campaign_name": f"Repeat Buyer Appreciation · {cname}",
                    "target_segment": "Returning",
                    "campaign_type": "Returning Offer",
                    "offer_details": "10% Returning Collector Appreciation (Requires Manual Approval)",
                    "message_copy": f"Thank you for your repeat order with ACIDMART, {cname}. Draft awaiting admin approval.",
                    "status": "Planned",
                    "authorisation_confirmed": 0,
                }
            )
            return f"Queued unapproved retention draft for repeat buyer {cname}."
        return f"Executed action {act} on {entity_ref}."

    def run_workflows_for_trigger(
        self, trigger_event: str, entity_ref: str, context: dict[str, Any]
    ) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        with get_connection(self.db_path) as conn:
            wfs = rows_to_dicts(
                conn.execute(
                    "SELECT * FROM workflows WHERE trigger_event = ? AND is_enabled = 1",
                    (trigger_event,),
                ).fetchall()
            )
        for wf in wfs:
            cond = json.loads(wf.get("condition_json") or "{}")
            if not evaluate_workflow_condition(cond, context):
                continue
            dedup_key = f"{wf['id']}:{trigger_event}:{entity_ref}"
            with get_connection(self.db_path) as conn:
                already = conn.execute("SELECT id FROM workflow_executions WHERE dedup_key = ?", (dedup_key,)).fetchone()
            if already:
                continue

            if int(wf.get("requires_approval") or 0) == 1 and not context.get("approved_override"):
                with get_connection(self.db_path) as conn:
                    cur = conn.execute(
                        """
                        INSERT INTO workflow_executions (
                            workflow_id, dedup_key, trigger_event, entity_ref, status, result_summary
                        ) VALUES (?, ?, ?, ?, 'pending_approval', ?)
                        """,
                        (wf["id"], dedup_key, trigger_event, entity_ref, f"Awaiting manual approval for {wf['action_type']} ({json.dumps(context)})"),
                    )
                    conn.commit()
                    results.append(dict(conn.execute("SELECT * FROM workflow_executions WHERE id = ?", (cur.lastrowid,)).fetchone()))
                continue

            try:
                summary = self._apply_workflow_action(wf, entity_ref, context)
                status = "executed"
                err_msg = ""
            except Exception as exc:
                summary = "Workflow execution failed"
                status = "failed"
                err_msg = str(exc)

            with get_connection(self.db_path) as conn:
                cur = conn.execute(
                    """
                    INSERT INTO workflow_executions (
                        workflow_id, dedup_key, trigger_event, entity_ref, status, result_summary, error_message
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (wf["id"], dedup_key, trigger_event, entity_ref, status, summary, err_msg),
                )
                conn.commit()
                results.append(dict(conn.execute("SELECT * FROM workflow_executions WHERE id = ?", (cur.lastrowid,)).fetchone()))
        return results

    def resolve_workflow_execution(self, exec_id: int, decision: str) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM workflow_executions WHERE id = ?", (exec_id,)).fetchone()
            if not row:
                return None
            ex = dict(row)
            wf = dict(conn.execute("SELECT * FROM workflows WHERE id = ?", (ex["workflow_id"],)).fetchone())
        if decision == "reject":
            with get_connection(self.db_path) as conn:
                conn.execute("UPDATE workflow_executions SET status = 'rejected', result_summary = 'Manually rejected.' WHERE id = ?", (exec_id,))
                conn.commit()
                return dict(conn.execute("SELECT * FROM workflow_executions WHERE id = ?", (exec_id,)).fetchone())
        try:
            summary = self._apply_workflow_action(wf, ex["entity_ref"], {"approved_override": True})
            with get_connection(self.db_path) as conn:
                conn.execute(
                    "UPDATE workflow_executions SET status = 'executed', result_summary = ?, error_message = '' WHERE id = ?",
                    (summary, exec_id),
                )
                conn.commit()
                return dict(conn.execute("SELECT * FROM workflow_executions WHERE id = ?", (exec_id,)).fetchone())
        except Exception as exc:
            with get_connection(self.db_path) as conn:
                conn.execute(
                    "UPDATE workflow_executions SET status = 'failed', error_message = ? WHERE id = ?",
                    (str(exc), exec_id),
                )
                conn.commit()
                return dict(conn.execute("SELECT * FROM workflow_executions WHERE id = ?", (exec_id,)).fetchone())

    # ── Phase 4: Product & Collection Launch Manager ─────────────────────────
    def list_collection_launches(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            rows = rows_to_dicts(conn.execute("SELECT * FROM collection_launches ORDER BY launch_date ASC, id DESC").fetchall())
        # Trigger approaching launch check safely for active dates
        now = datetime.utcnow()
        for r in rows:
            dt_str = str(r.get("launch_date") or "").strip()[:10]
            if dt_str and r.get("status") not in ("Completed", "Cancelled"):
                try:
                    days_until = (datetime.strptime(dt_str, "%Y-%m-%d") - now).days
                    if 0 <= days_until <= 7:
                        self._safe_run_workflows(
                            "launch_date_approaching",
                            f"launch:{r['id']}:{dt_str}",
                            {"launch_id": r["id"], "collection_name": r["collection_name"], "launch_date": dt_str, "days_until_launch": days_until},
                        )
                except ValueError:
                    pass
        return rows

    def save_collection_launch(self, payload: dict[str, Any]) -> dict[str, Any]:
        cname = str(payload.get("collection_name") or "").strip()
        if not cname:
            raise ValueError("Collection name is required.")
        readiness = compute_launch_readiness(payload)
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO collection_launches (
                    collection_name, product_id, launch_date, product_description,
                    selling_price, production_cost, pricing_approved, creative_approved,
                    checklist_json, calendar_json, campaign_notes, post_launch_notes,
                    actual_revenue, actual_units, readiness_score, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    cname,
                    payload.get("product_id"),
                    str(payload.get("launch_date") or ""),
                    str(payload.get("product_description") or ""),
                    float(payload.get("selling_price") or 0),
                    float(payload.get("production_cost") or 0),
                    1 if int(payload.get("pricing_approved") or 0) == 1 else 0,
                    1 if int(payload.get("creative_approved") or 0) == 1 else 0,
                    json.dumps(readiness["checklist"]),
                    json.dumps(payload.get("calendar") or []),
                    str(payload.get("campaign_notes") or ""),
                    str(payload.get("post_launch_notes") or ""),
                    float(payload.get("actual_revenue") or 0),
                    int(payload.get("actual_units") or 0),
                    readiness["readiness_score"],
                    str(payload.get("status") or "Planning"),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM collection_launches WHERE id = ?", (cur.lastrowid,)).fetchone())

    def update_collection_launch(self, launch_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM collection_launches WHERE id = ?", (launch_id,)).fetchone()
            if not row:
                return None
            existing = dict(row)
        merged = {**existing, **payload}
        readiness = compute_launch_readiness(merged)
        with get_connection(self.db_path) as conn:
            conn.execute(
                """
                UPDATE collection_launches SET
                    collection_name = ?, launch_date = ?, product_description = ?,
                    pricing_approved = ?, creative_approved = ?, checklist_json = ?,
                    campaign_notes = ?, post_launch_notes = ?, actual_revenue = ?,
                    actual_units = ?, readiness_score = ?, status = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (
                    str(merged.get("collection_name")),
                    str(merged.get("launch_date") or ""),
                    str(merged.get("product_description") or ""),
                    1 if int(merged.get("pricing_approved") or 0) == 1 else 0,
                    1 if int(merged.get("creative_approved") or 0) == 1 else 0,
                    json.dumps(readiness["checklist"]),
                    str(merged.get("campaign_notes") or ""),
                    str(merged.get("post_launch_notes") or ""),
                    float(merged.get("actual_revenue") or 0),
                    int(merged.get("actual_units") or 0),
                    readiness["readiness_score"],
                    str(merged.get("status") or "Planning"),
                    launch_id,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM collection_launches WHERE id = ?", (launch_id,)).fetchone())

    # ── Phase 4: Customer Support Intelligence ───────────────────────────────
    def list_support_tickets(self, status: str = "", category: str = "") -> list[dict[str, Any]]:
        sql = "SELECT * FROM support_tickets WHERE 1=1"
        params: list[Any] = []
        if status.strip():
            sql += " AND resolution_status = ?"
            params.append(status.strip())
        if category.strip():
            sql += " AND category = ?"
            params.append(category.strip())
        sql += " ORDER BY id DESC"
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute(sql, params).fetchall())

    def create_support_ticket(self, payload: dict[str, Any]) -> dict[str, Any]:
        cname = str(payload.get("customer_name") or "").strip()
        subject = str(payload.get("subject") or "").strip()
        enquiry = str(payload.get("enquiry_text") or "").strip()
        if not cname or not subject or not enquiry:
            raise ValueError("Customer name, subject, and enquiry text are required.")

        order_num = str(payload.get("order_number") or "").strip()
        order = None
        if order_num:
            with get_connection(self.db_path) as conn:
                orow = conn.execute("SELECT * FROM orders WHERE order_number = ?", (order_num,)).fetchone()
                if orow:
                    order = dict(orow)

        suggested = generate_support_suggestion(payload, order, self.get_brand_kit())
        tnum = f"SUP-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO support_tickets (
                    ticket_number, customer_id, customer_name, customer_email, order_number,
                    category, subject, enquiry_text, resolution_status, satisfaction_rating,
                    suggested_response, final_response, policy_notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    tnum,
                    payload.get("customer_id") or (order["customer_id"] if order else None),
                    cname,
                    normalize_email(payload.get("customer_email") or ""),
                    order_num,
                    str(payload.get("category") or "General"),
                    subject,
                    enquiry,
                    "Open",
                    payload.get("satisfaction_rating"),
                    suggested,
                    str(payload.get("final_response") or ""),
                    str(payload.get("policy_notes") or ""),
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM support_tickets WHERE id = ?", (cur.lastrowid,)).fetchone())

    def update_support_ticket(self, ticket_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM support_tickets WHERE id = ?", (ticket_id,)).fetchone()
            if not row:
                return None
            cur = dict(row)
            status = str(payload.get("resolution_status", cur["resolution_status"]))
            if status not in ALLOWED_RESOLUTION_STATUSES:
                status = cur["resolution_status"]
            rating = payload.get("satisfaction_rating", cur["satisfaction_rating"])
            if rating not in (None, ""):
                rating = max(1, min(5, int(rating)))
            else:
                rating = None
            conn.execute(
                """
                UPDATE support_tickets SET
                    resolution_status = ?, satisfaction_rating = ?,
                    final_response = ?, policy_notes = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (
                    status,
                    rating,
                    str(payload.get("final_response", cur["final_response"])),
                    str(payload.get("policy_notes", cur["policy_notes"])),
                    ticket_id,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM support_tickets WHERE id = ?", (ticket_id,)).fetchone())

    # ── Phase 4: Growth Snapshot & Integration Centre ────────────────────────
    def get_growth_snapshot(self) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            order_items = rows_to_dicts(conn.execute("SELECT * FROM order_items").fetchall())
        return {
            **self.get_command_centre_snapshot(),
            "orders": self.list_orders(),
            "order_items": order_items,
            "customers": self.list_customers(),
            "collection_launches": self.list_collection_launches(),
        }

    def list_integrations(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM integration_connections ORDER BY id ASC").fetchall())

    def update_integration(self, provider_key: str, payload: dict[str, Any]) -> dict[str, Any] | None:
        with get_connection(self.db_path) as conn:
            row = conn.execute("SELECT * FROM integration_connections WHERE provider_key = ?", (provider_key,)).fetchone()
            if not row:
                return None
            cur = dict(row)
            # Never mark external APIs as 'connected' unless real verification flag was passed
            status = str(payload.get("connection_status", cur["connection_status"]))
            if status == "connected" and provider_key != "csv_imports" and not payload.get("verified_live_connection"):
                status = "configured_unverified"
            conn.execute(
                """
                UPDATE integration_connections SET
                    connection_status = ?, account_label = ?, last_error = ?,
                    config_json = ?, updated_at = CURRENT_TIMESTAMP
                WHERE provider_key = ?
                """,
                (
                    status,
                    str(payload.get("account_label", cur["account_label"])),
                    str(payload.get("last_error", cur["last_error"])),
                    json.dumps(payload.get("config") or json.loads(cur.get("config_json") or "{}")),
                    provider_key,
                ),
            )
            conn.commit()
            return dict(conn.execute("SELECT * FROM integration_connections WHERE provider_key = ?", (provider_key,)).fetchone())

    def list_integration_logs(self) -> list[dict[str, Any]]:
        with get_connection(self.db_path) as conn:
            return rows_to_dicts(conn.execute("SELECT * FROM integration_logs ORDER BY id DESC LIMIT 50").fetchall())

    def add_integration_log(
        self,
        provider_key: str,
        action_type: str,
        records_processed: int = 0,
        duplicates_skipped: int = 0,
        status: str = "success",
        message: str = "",
    ) -> dict[str, Any]:
        with get_connection(self.db_path) as conn:
            cur = conn.execute(
                """
                INSERT INTO integration_logs (
                    provider_key, action_type, records_processed, duplicates_skipped, status, message
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (provider_key, action_type, records_processed, duplicates_skipped, status, message),
            )
            if status == "success":
                conn.execute(
                    "UPDATE integration_connections SET last_sync_at = CURRENT_TIMESTAMP, last_error = '' WHERE provider_key = ?",
                    (provider_key,),
                )
            else:
                conn.execute(
                    "UPDATE integration_connections SET last_error = ? WHERE provider_key = ?",
                    (message, provider_key),
                )
            conn.commit()
            return dict(conn.execute("SELECT * FROM integration_logs WHERE id = ?", (cur.lastrowid,)).fetchone())




