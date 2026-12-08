from __future__ import annotations

import csv
import io
import math
import re
from collections import Counter, defaultdict
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from acidmart_ad_studio.services.copywriter_service import generate_rule_based_copy
from acidmart_ad_studio.utils.math_helpers import calculate_ad_metrics, safe_div


# ── Module 4 (Step 1): Offer and Pricing Lab ─────────────────────────────────
def simulate_offer_pricing(payload: dict[str, Any]) -> dict[str, Any]:
    prod_cost = max(0.0, float(payload.get("production_cost") or 0.0))
    curr_price = max(0.0, float(payload.get("current_selling_price") or 0.0))
    prop_price = max(0.0, float(payload.get("proposed_selling_price") or curr_price))
    fees = max(0.0, float(payload.get("platform_fees") or 0.0))
    shipping = max(0.0, float(payload.get("shipping_costs") or 0.0))
    discount_pct = min(99.0, max(0.0, float(payload.get("discount_pct") or 0.0)))
    bundle_size = max(1, int(payload.get("bundle_size") or 2))
    bundle_price = max(0.0, float(payload.get("bundle_price") or 0.0))
    ad_spend = max(0.0, float(payload.get("ad_expenditure") or 0.0))

    non_ad_unit_cost = prod_cost + fees + shipping
    effective_price = prop_price * (1.0 - (discount_pct / 100.0))
    gross_profit = prop_price - prod_cost
    unit_contribution = effective_price - non_ad_unit_cost
    margin_pct = safe_div(unit_contribution, effective_price) * 100.0 if effective_price > 0 else 0.0
    discount_dollar_drop = prop_price - effective_price

    baseline_price = curr_price if curr_price > 0 else prop_price
    baseline_contrib = baseline_price - non_ad_unit_cost
    margin_delta_vs_current = unit_contribution - baseline_contrib

    be_roas = safe_div(effective_price, unit_contribution) if unit_contribution > 0 else 0.0
    max_cac = max(0.0, unit_contribution)
    be_units_for_ads = math.ceil(ad_spend / unit_contribution) if (ad_spend > 0 and unit_contribution > 0) else 0

    # Bundle analysis
    bundle_cost = (prod_cost * bundle_size) + fees + shipping
    bundle_profit = bundle_price - bundle_cost if bundle_price > 0 else 0.0
    bundle_margin_pct = safe_div(bundle_profit, bundle_price) * 100.0 if bundle_price > 0 else 0.0
    bundle_be_roas = safe_div(bundle_price, bundle_profit) if bundle_profit > 0 else 0.0

    # Multi-strategy comparison matrix
    strategies = []
    for label, p_override, d_pct in [
        ("Full Price Anchor", prop_price, 0.0),
        ("Proposed Offer", prop_price, discount_pct),
        ("10% Launch Promo", prop_price, 10.0),
        ("20% Flash Clearance", prop_price, 20.0),
    ]:
        s_net = p_override * (1.0 - d_pct / 100.0)
        s_profit = s_net - non_ad_unit_cost
        s_margin = safe_div(s_profit, s_net) * 100.0 if s_net > 0 else 0.0
        s_roas = safe_div(s_net, s_profit) if s_profit > 0 else 0.0
        strategies.append(
            {
                "strategy": label,
                "effective_price": round(s_net, 2),
                "discount_pct": round(d_pct, 1),
                "profit_per_unit": round(s_profit, 2),
                "margin_pct": round(s_margin, 1),
                "break_even_roas": round(s_roas, 2),
                "max_cac": round(max(0.0, s_profit), 2),
            }
        )

    warnings: list[str] = []
    if effective_price <= 0:
        warnings.append("Invalid pricing: effective selling price must be greater than $0.00.")
    elif unit_contribution <= 0:
        warnings.append(
            f"LOSS ALERT: Effective price (${effective_price:.2f}) fails to cover unit costs (${non_ad_unit_cost:.2f}). You lose ${abs(unit_contribution):.2f} per order before ad spend."
        )
    elif margin_pct < 20.0:
        warnings.append(
            f"LOW MARGIN WARNING: Contribution margin is {margin_pct:.1f}% (${unit_contribution:.2f}/unit), leaving very thin headroom for paid acquisition."
        )

    if baseline_contrib > 0 and unit_contribution < (baseline_contrib * 0.55) and unit_contribution > 0:
        warnings.append(
            f"OFFER EROSION WARNING: Proposed discount/price cuts unit profit by {((baseline_contrib - unit_contribution) / baseline_contrib * 100):.1f}% vs current price (${baseline_contrib:.2f} -> ${unit_contribution:.2f})."
        )

    if bundle_price > 0:
        if bundle_profit <= 0:
            warnings.append(
                f"BUNDLE LOSS ALERT: {bundle_size}-pack price (${bundle_price:.2f}) is below bundle cost (${bundle_cost:.2f})."
            )
        elif bundle_margin_pct < 20.0:
            warnings.append(
                f"THIN BUNDLE MARGIN: {bundle_size}-pack clears only {bundle_margin_pct:.1f}% (${bundle_profit:.2f} profit)."
            )

    return {
        "effective_selling_price": round(effective_price, 2),
        "gross_profit": round(gross_profit, 2),
        "contribution_margin_dollars": round(unit_contribution, 2),
        "contribution_margin_pct": round(margin_pct, 2),
        "profit_per_product": round(unit_contribution, 2),
        "break_even_selling_price": round(non_ad_unit_cost, 2),
        "break_even_roas": round(be_roas, 2),
        "max_affordable_cac": round(max_cac, 2),
        "discount_impact_dollars": round(discount_dollar_drop, 2),
        "margin_delta_vs_current": round(margin_delta_vs_current, 2),
        "break_even_units_for_ad_budget": be_units_for_ads,
        "bundle": {
            "bundle_size": bundle_size,
            "bundle_price": round(bundle_price, 2),
            "bundle_cost": round(bundle_cost, 2),
            "bundle_profit": round(bundle_profit, 2),
            "bundle_margin_pct": round(bundle_margin_pct, 2),
            "bundle_break_even_roas": round(bundle_be_roas, 2),
        },
        "strategies": strategies,
        "warnings": warnings,
    }


# ── Module 1 (Step 2): Creative Autopilot ────────────────────────────────────
def generate_creative_autopilot(
    payload: dict[str, Any], product: dict[str, Any], brand_kit: dict[str, Any]
) -> dict[str, Any]:
    platform = str(payload.get("platform") or "Instagram").strip()
    objective = str(payload.get("objective") or "Conversions").strip()
    audience = str(payload.get("target_audience") or "Streetwear collectors 18–32").strip()
    tone = str(payload.get("tone") or "Bold Streetwear").strip()
    c_format = str(payload.get("creative_format") or "9:16 Reels + 4:5 Post").strip()

    copy_pack = generate_rule_based_copy(
        product,
        brand_kit,
        audience=audience,
        platform=platform,
        objective=objective,
        tone=tone,
        campaign_type="Drop Campaign",
    )

    name = str(product.get("name") or "ACIDMART Piece").strip()
    garment_type = str(product.get("clothing_type") or "Streetwear").strip()
    desc = str(product.get("description") or "").strip()
    sizes = str(product.get("available_sizes") or "S, M, L, XL").strip()
    brand = str(brand_kit.get("brand_name") or "ACIDMART").strip()
    cta = str(brand_kit.get("default_cta") or "SHOP NOW").strip()
    primary_color = str(brand_kit.get("primary_color") or "#B6FF00").strip()
    website = str(brand_kit.get("website_url") or "https://acidmart.example.com").strip()

    if not desc:
        short_desc = f"{name} ({garment_type}) by {brand}. Sizes: {sizes}."
    else:
        short_desc = f"{name}: {desc} Sizes: {sizes}."

    format_map = {
        "Instagram": "9:16 Reels (15s fast cut) + 1080x1350 Feed Static",
        "TikTok": "9:16 Vertical Native Hook + Close-Up Texture Cut",
        "YouTube": "9:16 YouTube Shorts + 16:9 Lookbook Bumper",
        "Pinterest": "2:3 Editorial Pin with Bold Headline Strip",
        "Facebook": "1:1 Clean Product Showcase + Carousel Detail",
        "Google Ads": "Responsive Display Square (1080x1080) + Landscape (1200x628)",
    }

    image_layout = {
        "canvas_ratio": "1080x1920" if "Reel" in c_format or platform in {"TikTok", "YouTube"} else "1080x1080",
        "background": "#000000",
        "card_surface": "#151515",
        "accent_color": primary_color,
        "zones": [
            f"Top Safe Zone: {brand} monochrome mark + {objective.upper()} kicker",
            f"Center Hero: Untouched original photograph of {name} centered at 70% scale (zero garment edits)",
            f"Lower Third Scrim: '{copy_pack['headlines'][0]}'",
            f"Bottom Bar: Acid-lime CTA pill [{cta}] + {website}",
        ],
    }

    storyboard = [
        {"second": "0–3s", "visual": f"Macro close-up of original {name} fabric & construction", "overlay": copy_pack["headlines"][0][:48]},
        {"second": "3–8s", "visual": f"Full front/back silhouette cut showing {garment_type} proportions", "overlay": f"CUT IN {sizes}"},
        {"second": "8–12s", "visual": "Clean detail reveal keeping garment artwork & colors completely natural", "overlay": tone.upper()},
        {"second": "12–15s", "visual": f"Obsidian end-card with {brand} identity", "overlay": cta},
    ]

    return {
        "product_id": product.get("id"),
        "platform": platform,
        "objective": objective,
        "target_audience": audience,
        "tone": tone,
        "creative_format": c_format,
        "main_concept": f"{tone} {platform} spotlight centering {name} craftsmanship without altering garment details.",
        "headline": copy_pack["headlines"][0],
        "primary_text": copy_pack["primary_texts"][0],
        "short_description": short_desc,
        "cta_text": cta,
        "hashtags": copy_pack["hashtags"],
        "image_layout": image_layout,
        "video_storyboard": storyboard,
        "recommended_format": format_map.get(platform, c_format),
        "audience_angle": f"Lead with silhouette accuracy, real garment detail, and sizing clarity ({sizes}) for {audience}.",
    }


# ── Module 3 (Step 3): Landing Page Optimiser ────────────────────────────────
def analyse_landing_page(
    payload: dict[str, Any], product: dict[str, Any] | None, brand_kit: dict[str, Any]
) -> dict[str, Any]:
    page_url = str(payload.get("page_url") or (product or {}).get("product_url") or "").strip()
    fetch_status = str(payload.get("fetch_status") or "not_requested")
    fetch_note = str(payload.get("fetch_note") or "").strip()
    if fetch_status == "not_requested" and not fetch_note:
        fetch_note = "Evaluated strictly from user-supplied product information and screenshot—no live webpage crawl was executed."

    title = str(payload.get("manual_title") or payload.get("fetched_title") or (product or {}).get("name") or "").strip()
    desc = str(payload.get("manual_description") or payload.get("fetched_description") or (product or {}).get("description") or "").strip()
    price_txt = str(payload.get("manual_price_text") or (f"${product['selling_price']:.2f}" if product and product.get("selling_price") else "")).strip()
    cta_text = str(payload.get("cta_text") or brand_kit.get("default_cta") or "").strip()
    has_screenshot = bool(payload.get("screenshot_path"))
    img_count = int(payload.get("image_count") or (len(product.get("images", [])) if product else 0))
    has_size_guide = bool(payload.get("has_size_guide"))
    has_reviews = bool(payload.get("has_reviews"))
    has_shipping_info = bool(payload.get("has_shipping_info"))
    observed_colors: list[str] = payload.get("observed_colors") or []

    evaluations: list[dict[str, Any]] = []
    recs: list[str] = []

    def _add(criterion: str, score: int, max_s: int, status: str, finding: str, fix: str = "") -> None:
        evaluations.append({"criterion": criterion, "score": score, "max": max_s, "status": status, "finding": finding})
        if fix:
            recs.append(fix)

    # 1. Product Title
    t_words = len(title.split())
    if 3 <= t_words <= 10:
        _add("Product Title", 10, 10, "pass", f"Concise {t_words}-word title ('{title}').")
    elif title:
        _add("Product Title", 6, 10, "warn", f"Title has {t_words} words; sweet spot is 3–10 scannable words.", "Tighten Fourthwall title to Brand/SKU + Silhouette + Key Fabric Weight.")
    else:
        _add("Product Title", 0, 10, "fail", "No product title provided.", "Add a clear silhouette-led product title.")

    # 2. Product Description
    if len(desc) >= 90:
        _add("Product Description", 10, 10, "pass", f"Detailed {len(desc)}-character product copy.")
    elif desc:
        _add("Product Description", 5, 10, "warn", f"Short description ({len(desc)} chars).", "Expand copy with GSM fabric weight, fit notes (boxy/oversized), care rules, and sizing guidance.")
    else:
        _add("Product Description", 0, 10, "fail", "Missing product description.", "Write clear garment specs so Fourthwall shoppers do not bounce for fit details.")

    # 3. Photography & Presentation
    if img_count >= 3:
        _add("Product Photography", 10, 10, "pass", f"{img_count} garment views mapped (front, back/detail, fit).")
    elif img_count >= 1:
        _add("Product Photography", 6, 10, "warn", f"Only {img_count} product image provided.", "Include at least 3 untouched angles: Front hero, Back print/silhouette, and Macro fabric seam.")
    else:
        _add("Product Photography", 2, 10, "fail", "No product photos attached or detected.", "Upload untouched front, back, and close-up product shots.")

    # 4. Pricing Clarity
    if price_txt:
        _add("Pricing Clarity", 10, 10, "pass", f"Clear price displayed ({price_txt}).")
    else:
        _add("Pricing Clarity", 3, 10, "fail", "Price text missing.", "Display clear currency price above the fold next to the size selector.")

    # 5. CTA Visibility
    if cta_text and len(cta_text.split()) <= 4:
        _add("CTA Visibility", 10, 10, "pass", f"Crisp CTA: '{cta_text}'.")
    else:
        _add("CTA Visibility", 5, 10, "warn", "CTA missing or wordy.", f"Use high-contrast acid-lime CTA button labeled '{brand_kit.get('default_cta', 'ADD TO BAG')}'.")

    # 6. Brand Consistency
    dark_match = any(c in {"#000000", "#151515", "#181818", "#0C0C0C", "#B6FF00"} for c in observed_colors)
    if has_screenshot and dark_match:
        _add("Brand Consistency", 10, 10, "pass", f"Screenshot palette aligns with ACIDMART dark/lime palette ({', '.join(observed_colors[:3])}).")
    elif has_screenshot:
        _add("Brand Consistency", 6, 10, "warn", f"Screenshot palette sampled ({', '.join(observed_colors[:3])}); verify dark theme alignment.", "Align Fourthwall store theme backgrounds (#000/#151515) and accent highlights (#B6FF00).")
    else:
        _add("Brand Consistency", 5, 10, "needs_confirmation", "Upload a store page screenshot to sample real background/accent palette.", "Upload a desktop or mobile screenshot of your Fourthwall page for palette inspection.")

    # 7. Sizing, Trust & Purchase Journey
    trust_pts = (10 if has_size_guide else 0) + (10 if has_reviews else 0) + (10 if has_shipping_info else 0)
    _add(
        "Trust Signals & Size Clarity",
        trust_pts,
        30,
        "pass" if trust_pts >= 20 else "warn",
        f"Confirmed: Size guide={'Yes' if has_size_guide else 'No'}, Verified reviews={'Yes' if has_reviews else 'No'}, Shipping/returns clarity={'Yes' if has_shipping_info else 'No'}.",
        "Add garment chest/length measurements + transparent Fourthwall shipping/returns accordion above the fold." if trust_pts < 30 else "",
    )

    # 8. Mobile Readability
    mobile_pts = 10 if (len(desc) <= 450 and t_words <= 10) else 6
    _add(
        "Mobile Scannability",
        mobile_pts,
        10,
        "pass" if mobile_pts == 10 else "warn",
        "Short title and structured bullet specs read cleanly on 390px screens." if mobile_pts == 10 else "Long title/copy block may push the Buy button below the first mobile fold.",
        "Keep title, price, size selector, and CTA within the first 700px on mobile." if mobile_pts < 10 else "",
    )

    total_score = min(100, sum(e["score"] for e in evaluations))
    brand = brand_kit.get("brand_name", "ACIDMART")
    sizes = (product or {}).get("available_sizes") or "S, M, L, XL"
    optimised_title = f"{title or 'Heavyweight Streetwear Piece'} | {brand} Small-Batch Drop"
    optimised_description = (
        f"{desc or 'Heavyweight streetwear cut engineered for daily structure.'}\n\n"
        f"- Fit & Sizing: True boxy streetwear drape ({sizes})\n"
        f"- Construction: Pre-shrunk heavyweight textile with clean seam finishing\n"
        f"- Dispatch & Care: Cold wash inside out; transparent shipping rates shown at Fourthwall checkout."
    )

    return {
        "page_url": page_url,
        "fetch_status": fetch_status,
        "fetch_note": fetch_note,
        "conversion_score": total_score,
        "evaluations": evaluations,
        "recommendations": recs or ["Page structure covers key conversion essentials—test mobile checkout friction next."],
        "optimised_title": optimised_title,
        "optimised_description": optimised_description,
        "cta_recommendations": [
            brand_kit.get("default_cta", "SHOP NOW"),
            "ADD TO BAG · SELECT SIZE",
            "CLAIM DROP BEFORE SELLOUT",
        ],
        "suggested_image_order": [
            "1. Full Front Hero Garment Shot (Clean Dark/Studio Ground — Untouched Garment)",
            "2. Back Print / Architectural Fit Shot",
            "3. Macro Collar, Stitching & Fabric Weight Close-Up",
            "4. Model Streetwear Proportion Frame with Height & Size Worn Label",
        ],
    }


# ── Module 2 (Step 4): Ad Fatigue Detector ───────────────────────────────────
def detect_ad_fatigue(
    performance_records: list[dict[str, Any]],
    fatigue_snapshots: list[dict[str, Any]],
) -> dict[str, Any]:
    """Compare period-over-period creative telemetry without fabricating fatigue when data is sparse."""
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)

    for r in performance_records:
        m = r.get("metrics") or calculate_ad_metrics(
            r.get("impressions", 0), r.get("clicks", 0), r.get("purchases", 0), r.get("spend", 0), r.get("revenue", 0)
        )
        grouped[str(r.get("creative_name") or "Unnamed Creative")].append(
            {
                "date": str(r.get("recorded_date") or r.get("created_at") or ""),
                "impressions": int(r.get("impressions") or 0),
                "clicks": int(r.get("clicks") or 0),
                "conversions": int(r.get("purchases") or 0),
                "spend": float(r.get("spend") or 0),
                "revenue": float(r.get("revenue") or 0),
                "ctr": float(m.get("ctr") or 0),
                "cpc": float(m.get("cpc") or 0),
                "conversion_rate": float(m.get("conversion_rate") or 0),
                "frequency": 0.0,
                "engagement_rate": 0.0,
                "creative_age_days": 0,
                "data_source": str(r.get("data_source") or "manual"),
            }
        )

    for s in fatigue_snapshots:
        m = calculate_ad_metrics(
            s.get("impressions", 0), s.get("clicks", 0), s.get("conversions", 0), s.get("spend", 0), s.get("revenue", 0)
        )
        grouped[str(s.get("creative_name") or "Unnamed Creative")].append(
            {
                "date": str(s.get("recorded_date") or s.get("created_at") or ""),
                "impressions": int(s.get("impressions") or 0),
                "clicks": int(s.get("clicks") or 0),
                "conversions": int(s.get("conversions") or 0),
                "spend": float(s.get("spend") or 0),
                "revenue": float(s.get("revenue") or 0),
                "ctr": float(m["ctr"]),
                "cpc": float(m["cpc"]),
                "conversion_rate": float(m["conversion_rate"]),
                "frequency": float(s.get("frequency") or 0),
                "engagement_rate": float(s.get("engagement_rate") or 0),
                "creative_age_days": int(s.get("creative_age_days") or 0),
                "data_source": str(s.get("data_source") or "manual"),
            }
        )

    results: list[dict[str, Any]] = []
    warnings_summary: list[dict[str, Any]] = []

    for creative_name, rows in grouped.items():
        ordered = sorted(rows, key=lambda x: x["date"])
        total_imp = sum(x["impressions"] for x in ordered)
        latest = ordered[-1]

        if len(ordered) < 2 or total_imp < 500:
            results.append(
                {
                    "creative_name": creative_name,
                    "status": "insufficient_data",
                    "periods_count": len(ordered),
                    "total_impressions": total_imp,
                    "latest": latest,
                    "previous": ordered[0] if len(ordered) > 1 else None,
                    "deltas": None,
                    "evidence": [
                        f"Only {len(ordered)} reporting period(s) and {total_imp} total impressions logged. Minimum 2 periods and 500 impressions required before diagnosing ad fatigue."
                    ],
                    "recommendations": {
                        "hooks": [],
                        "headlines": [],
                        "visuals": ["Log a second dated performance snapshot for this creative to track CTR/CPC drift."],
                        "ctas": [],
                    },
                }
            )
            continue

        prev = ordered[-2]
        ctr_delta = safe_div(latest["ctr"] - prev["ctr"], prev["ctr"]) * 100.0 if prev["ctr"] > 0 else 0.0
        cpc_delta = safe_div(latest["cpc"] - prev["cpc"], prev["cpc"]) * 100.0 if prev["cpc"] > 0 else 0.0
        cvr_delta = safe_div(latest["conversion_rate"] - prev["conversion_rate"], prev["conversion_rate"]) * 100.0 if prev["conversion_rate"] > 0 else 0.0
        eng_delta = (
            safe_div(latest["engagement_rate"] - prev["engagement_rate"], prev["engagement_rate"]) * 100.0
            if (prev["engagement_rate"] > 0 and latest["engagement_rate"] > 0)
            else None
        )

        evidence: list[str] = []
        if ctr_delta <= -15.0:
            evidence.append(f"CTR declined {abs(ctr_delta):.1f}% ({prev['ctr']}% -> {latest['ctr']}%).")
        if cpc_delta >= 20.0:
            evidence.append(f"CPC rose +{cpc_delta:.1f}% (${prev['cpc']:.2f} -> ${latest['cpc']:.2f}).")
        if cvr_delta <= -20.0:
            evidence.append(f"Conversion rate dropped {abs(cvr_delta):.1f}% ({prev['conversion_rate']}% -> {latest['conversion_rate']}%).")
        if latest["frequency"] >= 3.2 and (ctr_delta < 0 or cvr_delta < 0):
            evidence.append(f"Ad frequency reached {latest['frequency']:.1f} while CTR/CVR softened.")
        if eng_delta is not None and eng_delta <= -15.0:
            evidence.append(f"Engagement rate slipped {abs(eng_delta):.1f}% ({prev['engagement_rate']}% -> {latest['engagement_rate']}%).")
        if latest["creative_age_days"] >= 21 and evidence:
            evidence.append(f"Creative age is {latest['creative_age_days']} days active.")

        if len(evidence) >= 2:
            status = "replace_recommended"
        elif len(evidence) == 1:
            status = "watch"
        else:
            status = "healthy"
            evidence.append(
                f"No fatigue signal: CTR {prev['ctr']}% -> {latest['ctr']}%, CPC ${prev['cpc']:.2f} -> ${latest['cpc']:.2f}."
            )

        recs = {
            "hooks": [
                f"Rotate opening 3-second hook away from '{creative_name}' — open on macro textile stitch texture.",
                "Lead with sizing & fit proof ('Boxy 480gsm Drop Shoulder — True to Size').",
            ],
            "headlines": [
                f"{creative_name.split('·')[0].strip()} — Fresh Angle: Zero Restocks",
                "Heavyweight Construction Built for Repeat Wear",
            ],
            "visuals": [
                "Swap studio frame for outdoor concrete contrast keeping original garment untouched.",
                "Test back-print full-frame view as Slide 1 instead of front hero.",
            ],
            "ctas": ["DISCOVER THE DROP", "EXPLORE ACIDMART", "GET YOURS TODAY"],
        }

        entry = {
            "creative_name": creative_name,
            "status": status,
            "periods_count": len(ordered),
            "total_impressions": total_imp,
            "latest": latest,
            "previous": prev,
            "deltas": {
                "ctr_change_pct": round(ctr_delta, 1),
                "cpc_change_pct": round(cpc_delta, 1),
                "cvr_change_pct": round(cvr_delta, 1),
                "engagement_change_pct": round(eng_delta, 1) if eng_delta is not None else None,
            },
            "evidence": evidence,
            "recommendations": recs if status != "healthy" else {"hooks": [], "headlines": [], "visuals": [], "ctas": []},
        }
        results.append(entry)
        if status in {"replace_recommended", "watch"}:
            warnings_summary.append(
                {"creative_name": creative_name, "status": status, "evidence": evidence[0]}
            )

    return {"creatives": results, "warnings": warnings_summary}


# ── Module 5 (Step 5): Customer Review Intelligence ──────────────────────────
_POS_WORDS = {
    "heavy", "thick", "soft", "love", "clean", "fire", "perfect", "great", "solid",
    "quality", "oversized", "boxy", "fast", "fit", "comfortable", "worth", "stitching",
}
_NEG_WORDS = {
    "thin", "shrink", "shrank", "slow", "late", "delay", "small", "tight", "bad",
    "poor", "crack", "peel", "loose", "expensive", "itchy", "wrong", "missing",
}
_QUALITY_WORDS = {"fabric", "cotton", "gsm", "heavy", "thin", "stitch", "stitching", "seam", "shrink", "shrank", "wash", "peel", "print", "quality"}
_DESIGN_WORDS = {"fit", "boxy", "oversized", "hood", "collar", "pocket", "logo", "graphic", "color", "colour", "cut", "length", "size", "sizing"}
_DELIVERY_WORDS = {"shipping", "delivery", "arrived", "late", "slow", "fast", "package", "tracking", "customs", "wait"}
_STOPWORDS = {
    "the", "and", "for", "with", "this", "that", "was", "are", "very", "but", "have",
    "had", "not", "you", "my", "its", "it", "too", "really", "from", "just", "they", "out",
}


def parse_reviews_input(raw_text: str = "", csv_text: str = "") -> tuple[list[str], str]:
    reviews: list[str] = []
    source_type = "pasted"
    if csv_text and csv_text.strip():
        source_type = "csv"
        if len(csv_text.encode("utf-8", errors="ignore")) > 2 * 1024 * 1024:
            raise ValueError("CSV upload exceeds 2 MB limit.")
        reader = csv.reader(io.StringIO(csv_text.strip()))
        rows = list(reader)
        if not rows:
            raise ValueError("Uploaded CSV file is empty.")
        header = [h.strip().lower() for h in rows[0]]
        target_col = 0
        has_header = False
        for idx, h in enumerate(header):
            if any(k in h for k in ("review", "comment", "feedback", "text", "body", "message")):
                target_col = idx
                has_header = True
                break
        data_rows = rows[1:] if has_header else rows
        for row in data_rows[:2000]:
            if target_col < len(row):
                txt = row[target_col].strip()
                if len(txt) >= 3:
                    reviews.append(txt)
    else:
        for line in (raw_text or "").splitlines():
            clean = line.strip().lstrip("-•*").strip()
            if len(clean) >= 3:
                reviews.append(clean)

    if not reviews:
        raise ValueError("Provide at least one customer review line or CSV row before running analysis.")
    return reviews, source_type


def analyse_customer_reviews(payload: dict[str, Any], product: dict[str, Any] | None) -> dict[str, Any]:
    reviews, source_type = parse_reviews_input(
        str(payload.get("raw_text") or ""),
        str(payload.get("csv_text") or ""),
    )

    positives: list[str] = []
    complaints: list[str] = []
    quality_concerns: list[str] = []
    design_prefs: list[str] = []
    delivery_concerns: list[str] = []
    token_counts: Counter[str] = Counter()

    for rev in reviews:
        low = rev.lower()
        words = [w for w in re.findall(r"[a-z0-9]+", low) if len(w) >= 3 and w not in _STOPWORDS]
        token_counts.update(words)
        wset = set(words)

        pos_hits = len(wset & _POS_WORDS)
        neg_hits = len(wset & _NEG_WORDS)

        if pos_hits > neg_hits:
            positives.append(rev)
        if neg_hits > 0:
            complaints.append(rev)
        if wset & _QUALITY_WORDS:
            quality_concerns.append(rev)
        if wset & _DESIGN_WORDS:
            design_prefs.append(rev)
        if wset & _DELIVERY_WORDS:
            delivery_concerns.append(rev)

    themes = [{"theme": word, "mentions": cnt} for word, cnt in token_counts.most_common(10)]
    prod_name = (product or {}).get("name") or "ACIDMART Piece"

    improvements: list[str] = []
    if quality_concerns:
        improvements.append("Review fabric wash/care card & seam tension on future production runs based on customer quality mentions.")
    if any(w in token_counts for w in ("small", "tight", "size", "sizing", "shrink", "shrank")):
        improvements.append("Publish exact garment flat-lay measurements (chest, length, shoulder) next to 'boxy fit' guidance.")
    if delivery_concerns:
        improvements.append("State dispatch lead times and carrier tracking steps clearly on pre-checkout FAQ.")
    if not improvements:
        improvements.append("Customer sample shows positive reception; preserve current blank GSM weight and print curing spec.")

    ad_angles: list[str] = []
    if positives:
        ad_angles.append(f"Quote customer-verified praise verbatim (attributed cleanly): \"{positives[0][:110]}\"")
    if design_prefs:
        ad_angles.append(f"Spotlight fit & silhouette preferences highlighted by actual buyers in {prod_name} video hooks.")
    if not ad_angles:
        ad_angles.append("Collect 5+ post-delivery customer reviews before running social-proof ad variations.")

    faqs = [
        {
            "question": f"How does the {prod_name} fit?",
            "suggested_answer": "Address real buyer sizing notes directly (include model height, size worn, and whether to size down for a standard fit).",
        },
        {
            "question": "What are shipping and wash-care expectations?",
            "suggested_answer": "State actual dispatch windows from your store settings and cold-wash inside-out care instructions.",
        },
    ]

    return {
        "product_id": (product or {}).get("id"),
        "report_title": str(payload.get("report_title") or f"{prod_name} Review Audit").strip(),
        "source_type": source_type,
        "review_count": len(reviews),
        "raw_reviews": reviews[:200],
        "positives": positives[:25],
        "complaints": complaints[:25],
        "quality_concerns": quality_concerns[:25],
        "design_preferences": design_prefs[:25],
        "delivery_concerns": delivery_concerns[:25],
        "themes": themes,
        "product_improvements": improvements,
        "ad_angles": ad_angles,
        "faq_suggestions": faqs,
        "honesty_notice": "Customer quotes and counts reflect strictly the uploaded/pasted reviews; Recommendations & FAQ drafts are rule-generated suggestions.",
    }


# ── Module 6 (Step 6): Influencer Collaboration Manager ────────────────────────
def build_influencer_assets(
    payload: dict[str, Any], product: dict[str, Any] | None, brand_kit: dict[str, Any]
) -> dict[str, Any]:
    creator = str(payload.get("creator_name") or "Creator").strip()
    platform = str(payload.get("platform") or "Instagram").strip()
    collab_type = str(payload.get("collaboration_type") or "Gifted + Affiliate").strip()
    pay = max(0.0, float(payload.get("proposed_payment") or 0.0))
    comm_pct = max(0.0, float(payload.get("commission_pct") or 10.0))
    deliverables = str(payload.get("deliverables") or "1x 9:16 Reel + 2x Stories with tracking link").strip()
    code_slug = re.sub(r"[^A-Z0-9]", "", creator.upper())[:8] or "CREATOR"
    discount_code = str(payload.get("discount_code") or f"ACID{code_slug}10").strip().upper()
    brand = str(brand_kit.get("brand_name") or "ACIDMART").strip()
    website = str(brand_kit.get("website_url") or "https://acidmart.example.com").strip()
    prod_name = (product or {}).get("name") or "latest ACIDMART drop"

    affiliate_link = str(payload.get("affiliate_link") or "").strip()
    if not affiliate_link:
        affiliate_link = build_utm_tracking_url(
            {
                "base_url": (product or {}).get("product_url") or website,
                "utm_source": platform.lower().replace(" ", "_"),
                "utm_medium": "creator_affiliate",
                "utm_campaign": f"collab_{code_slug.lower()}",
                "utm_content": discount_code.lower(),
            },
            brand_kit,
        )

    proposal_text = (
        f"Hey {creator},\n\n"
        f"We follow your work on {platform} and would love to partner on our {prod_name} release at {brand}.\n"
        f"Structure: {collab_type} (${pay:.2f} flat fee + {comm_pct:.0f}% affiliate commission on tracked sales).\n"
        f"Deliverables: {deliverables}.\n"
        f"Your custom tracking link & code: {affiliate_link} | Code: {discount_code}.\n\n"
        f"Let us know your sizing and shipping details if you'd like to collaborate."
    )

    briefing_doc = (
        f"CREATOR BRIEF — {brand} x {creator} ({platform})\n"
        f"Garment Focus: {prod_name}\n"
        f"Voice & Aesthetic: {brand_kit.get('brand_voice', 'Raw, architectural dark streetwear')}\n"
        f"Do's: Film natural outdoor or concrete lighting; highlight true silhouette drape & fabric texture; include verbal + pinned CTA.\n"
        f"Don'ts: Do not alter garment colors with heavy neon filters or claim unverified discounts.\n"
        f"Tracking Link: {affiliate_link}\n"
        f"Discount Code: {discount_code}\n"
        f"Disclosure Requirement: Tag #ad / #gifted per local advertising guidelines."
    )

    revenue = max(0.0, float(payload.get("revenue") or 0.0))
    commission_owed = round(revenue * (comm_pct / 100.0), 2)

    return {
        "affiliate_link": affiliate_link,
        "discount_code": discount_code,
        "proposal_text": str(payload.get("proposal_text") or proposal_text),
        "briefing_doc": str(payload.get("briefing_doc") or briefing_doc),
        "commission_owed": commission_owed,
        "data_source": str(payload.get("data_source") or "manual"),
    }


# ── Module 7 (Step 7): Campaign Attribution Intelligence ─────────────────────
def build_utm_tracking_url(payload: dict[str, Any], brand_kit: dict[str, Any]) -> str:
    defaults = json_loads_safe(brand_kit.get("utm_defaults_json"), {})
    raw_base = str(payload.get("base_url") or brand_kit.get("website_url") or "https://acidmart.example.com").strip()
    parsed = urlparse(raw_base)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("Base URL must start with http:// or https:// and include a valid domain.")

    params = dict(parse_qsl(parsed.query, keep_blank_values=False))
    utm_pairs = {
        "utm_source": str(payload.get("utm_source") or defaults.get("utm_source") or "instagram").strip(),
        "utm_medium": str(payload.get("utm_medium") or defaults.get("utm_medium") or "paid_social").strip(),
        "utm_campaign": str(payload.get("utm_campaign") or defaults.get("utm_campaign") or "drop_01").strip(),
        "utm_content": str(payload.get("utm_content") or "").strip(),
        "utm_term": str(payload.get("utm_term") or "").strip(),
    }
    for k, v in utm_pairs.items():
        if v:
            params[k] = v

    return urlunparse(
        (parsed.scheme, parsed.netloc, parsed.path or "/", parsed.params, urlencode(params), parsed.fragment)
    )


def summarize_attribution(records: list[dict[str, Any]]) -> dict[str, Any]:
    by_source: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"visits": 0, "views": 0, "atcs": 0, "purchases": 0, "revenue": 0.0, "spend": 0.0}
    )
    for r in records:
        src = str(r.get("data_source") or "manual")
        bucket = by_source[src]
        bucket["visits"] += int(r.get("website_visits") or 0)
        bucket["views"] += int(r.get("product_views") or 0)
        bucket["atcs"] += int(r.get("add_to_carts") or 0)
        bucket["purchases"] += int(r.get("purchases") or 0)
        bucket["revenue"] += float(r.get("revenue") or 0.0)
        bucket["spend"] += float(r.get("ad_spend") or 0.0)

    total_visits = sum(int(r.get("website_visits") or 0) for r in records)
    total_views = sum(int(r.get("product_views") or 0) for r in records)
    total_atcs = sum(int(r.get("add_to_carts") or 0) for r in records)
    total_purchases = sum(int(r.get("purchases") or 0) for r in records)
    total_revenue = round(sum(float(r.get("revenue") or 0.0) for r in records), 2)
    total_spend = round(sum(float(r.get("ad_spend") or 0.0) for r in records), 2)

    return {
        "totals": {
            "website_visits": total_visits,
            "product_views": total_views,
            "add_to_carts": total_atcs,
            "purchases": total_purchases,
            "revenue": total_revenue,
            "ad_spend": total_spend,
            "roas": round(safe_div(total_revenue, total_spend), 2),
            "cpa": round(safe_div(total_spend, total_purchases), 2),
            "visit_to_purchase_pct": round(safe_div(total_purchases, total_visits) * 100.0, 2),
        },
        "by_data_source": dict(by_source),
        "honesty_notice": "Attribution records distinguish Manual, Imported, and Automatic tracking sources. External connectors require explicit IDs & authorization before automatic sync.",
    }


# ── Module 8 (Step 8): ACIDMART Business Command Centre ──────────────────────
def compute_business_command_centre(
    snapshot: dict[str, Any], filters: dict[str, Any]
) -> dict[str, Any]:
    start_date = str(filters.get("start_date") or "").strip()
    end_date = str(filters.get("end_date") or "").strip()
    product_id = int(filters["product_id"]) if filters.get("product_id") else None
    platform_filter = str(filters.get("platform") or "").strip().lower()
    campaign_filter = int(filters["campaign_id"]) if filters.get("campaign_id") else None

    products = snapshot.get("products") or []
    campaigns = snapshot.get("campaigns") or []
    perf = snapshot.get("performance_records") or []
    fatigue_snaps = snapshot.get("fatigue_snapshots") or []
    image_ads = snapshot.get("image_creatives") or []
    videos = snapshot.get("video_projects") or []
    autopilots = snapshot.get("autopilot_packages") or []
    calendar = snapshot.get("calendar_entries") or []
    social = snapshot.get("social_content") or []
    influencers = snapshot.get("influencers") or []
    pricing_scenarios = snapshot.get("pricing_scenarios") or []
    attribution = snapshot.get("attribution_records") or []

    # Map campaign IDs -> product/platform for accurate cross-filtering
    camp_map = {c["id"]: c for c in campaigns}

    filtered_campaigns = []
    for c in campaigns:
        if product_id and c.get("product_id") != product_id:
            continue
        if platform_filter and platform_filter not in str(c.get("platform") or "").lower():
            continue
        if campaign_filter and c.get("id") != campaign_filter:
            continue
        filtered_campaigns.append(c)

    filtered_perf = []
    for r in perf:
        r_date = str(r.get("recorded_date") or "")
        if start_date and r_date and r_date < start_date:
            continue
        if end_date and r_date and r_date > end_date:
            continue
        c_obj = camp_map.get(r.get("campaign_id"))
        if campaign_filter and r.get("campaign_id") != campaign_filter:
            continue
        if product_id and c_obj and c_obj.get("product_id") != product_id:
            continue
        if platform_filter and c_obj and platform_filter not in str(c_obj.get("platform") or "").lower():
            continue
        filtered_perf.append(r)

    filtered_attr = []
    for a in attribution:
        a_date = str(a.get("recorded_date") or "")
        if start_date and a_date and a_date < start_date:
            continue
        if end_date and a_date and a_date > end_date:
            continue
        if product_id and a.get("product_id") != product_id:
            continue
        if platform_filter and platform_filter not in str(a.get("platform") or "").lower():
            continue
        filtered_attr.append(a)

    # Financials strictly summed from recorded data
    perf_spend = sum(float(r.get("spend") or 0.0) for r in filtered_perf)
    perf_rev = sum(float(r.get("revenue") or 0.0) for r in filtered_perf)
    attr_spend = sum(float(a.get("ad_spend") or 0.0) for a in filtered_attr)
    attr_rev = sum(float(a.get("revenue") or 0.0) for a in filtered_attr)

    total_spend = round(perf_spend + attr_spend, 2)
    total_revenue = round(perf_rev + attr_rev, 2)
    # Estimate COGS on matched product campaigns or average product cost ratio where recorded
    avg_cost_ratio = (
        safe_div(
            sum(float(p.get("production_cost") or 0) for p in products),
            sum(float(p.get("selling_price") or 0) for p in products),
        )
        if products
        else 0.0
    )
    estimated_cogs = round(total_revenue * avg_cost_ratio, 2)
    recorded_profit_after_ads = round(total_revenue - estimated_cogs - total_spend, 2)

    # Best performing creatives (from actual logged performance)
    creative_agg: dict[str, dict[str, Any]] = defaultdict(lambda: {"spend": 0.0, "revenue": 0.0, "clicks": 0, "impressions": 0, "purchases": 0})
    for r in filtered_perf:
        b = creative_agg[r["creative_name"]]
        b["spend"] += float(r.get("spend") or 0)
        b["revenue"] += float(r.get("revenue") or 0)
        b["clicks"] += int(r.get("clicks") or 0)
        b["impressions"] += int(r.get("impressions") or 0)
        b["purchases"] += int(r.get("purchases") or 0)

    best_creatives = []
    for cname, b in creative_agg.items():
        m = calculate_ad_metrics(b["impressions"], b["clicks"], b["purchases"], b["spend"], b["revenue"])
        best_creatives.append({"creative_name": cname, **m})
    best_creatives.sort(key=lambda x: (x["roas"], x["conversions"]), reverse=True)

    # Best products (by catalog profit margin + matched logged revenue)
    product_perf: dict[int, float] = defaultdict(float)
    for r in filtered_perf:
        c_obj = camp_map.get(r.get("campaign_id"))
        if c_obj and c_obj.get("product_id"):
            product_perf[int(c_obj["product_id"])] += float(r.get("revenue") or 0)
    for a in filtered_attr:
        if a.get("product_id"):
            product_perf[int(a["product_id"])] += float(a.get("revenue") or 0)

    best_products = []
    for p in products:
        if product_id and p["id"] != product_id:
            continue
        best_products.append(
            {
                "id": p["id"],
                "name": p["name"],
                "clothing_type": p["clothing_type"],
                "selling_price": p["selling_price"],
                "profit_margin": p["profit_margin"],
                "recorded_revenue": round(product_perf.get(p["id"], 0.0), 2),
            }
        )
    best_products.sort(key=lambda x: (x["recorded_revenue"], x["profit_margin"]), reverse=True)

    # Pricing warnings
    pricing_warnings: list[dict[str, Any]] = []
    for p in products:
        if float(p.get("profit_margin") or 0) < 35.0:
            pricing_warnings.append(
                {
                    "source": f"Catalog · {p['name']}",
                    "warning": f"Unit margin {p['profit_margin']}% may tighten paid ad CAC ceiling.",
                }
            )
    for ps in pricing_scenarios:
        ws = json_loads_safe(ps.get("warnings_json"), [])
        for w in ws:
            pricing_warnings.append({"source": f"Pricing Lab · {ps['scenario_name']}", "warning": str(w)})

    # Fatigue warnings
    fatigue_report = detect_ad_fatigue(perf, fatigue_snaps)

    active_campaigns = [c for c in filtered_campaigns if c.get("status") in {"Active", "Ready"}]
    upcoming_launches = [e for e in calendar if e.get("progress_status") != "Completed"]
    outstanding_tasks = [s for s in social if s.get("status") != "Published"]

    # Business health indicators (factual)
    roas_overall = round(safe_div(total_revenue, total_spend), 2)
    health_indicators = [
        {
            "indicator": "Recorded Blended ROAS",
            "value": f"{roas_overall}x" if total_spend > 0 else "No spend logged",
            "status": "healthy" if roas_overall >= 2.5 else ("warn" if total_spend > 0 else "neutral"),
            "detail": "Calculated strictly from logged A/B & attribution records.",
        },
        {
            "indicator": "Catalog Margin Strength",
            "value": f"{round(sum(float(p.get('profit_margin') or 0) for p in products) / len(products), 1)}%" if products else "0%",
            "status": "healthy" if products else "warn",
            "detail": "Average gross product margin across Product Library.",
        },
        {
            "indicator": "Ad Fatigue Risk",
            "value": f"{len(fatigue_report['warnings'])} warning(s)",
            "status": "warn" if fatigue_report["warnings"] else "healthy",
            "detail": "Evaluated across period-over-period creative snapshots.",
        },
        {
            "indicator": "Pricing Lab Warnings",
            "value": f"{len(pricing_warnings)} flag(s)",
            "status": "warn" if pricing_warnings else "healthy",
            "detail": "Checks saved Offer & Pricing scenarios plus low catalog margins.",
        },
    ]

    recent_activity = []
    for c in filtered_campaigns[:4]:
        recent_activity.append({"type": "Campaign", "title": c["campaign_name"], "meta": f"{c['platform']} · {c['status']}", "date": c["created_at"]})
    for ap in autopilots[:3]:
        recent_activity.append({"type": "Autopilot Package", "title": ap["headline"] or "Creative Package", "meta": f"{ap['platform']} · {ap['tone']}", "date": ap["created_at"]})
    for inf in influencers[:3]:
        recent_activity.append({"type": "Influencer", "title": inf["creator_name"], "meta": f"{inf['platform']} · {inf['campaign_status']}", "date": inf["updated_at"]})

    return {
        "kpis": {
            "total_products": len(products),
            "total_creative_assets": len(image_ads) + len(videos) + len(autopilots),
            "campaigns_in_progress": len(active_campaigns),
            "total_ad_expenditure": total_spend,
            "total_recorded_revenue": total_revenue,
            "estimated_cogs_from_catalog": estimated_cogs,
            "total_recorded_profit": recorded_profit_after_ads,
            "roas": roas_overall,
        },
        "best_products": best_products[:5],
        "best_creatives": best_creatives[:5],
        "campaign_performance": filtered_campaigns[:8],
        "upcoming_launches": upcoming_launches[:6],
        "influencer_collaborations": influencers[:6],
        "outstanding_tasks": outstanding_tasks[:8],
        "pricing_warnings": pricing_warnings[:6],
        "fatigue_warnings": fatigue_report["warnings"][:6],
        "health_indicators": health_indicators,
        "recent_activity": recent_activity[:10],
        "data_transparency_note": (
            "Revenue and Ad Spend are calculated solely from recorded performance & attribution logs. "
            "Product COGS is estimated using saved Product Library unit costs; forecasts are excluded from recorded profit."
        ),
    }


def json_loads_safe(raw: Any, fallback: Any) -> Any:
    if isinstance(raw, (dict, list)):
        return raw
    try:
        import json
        return json.loads(raw or "") if raw else fallback
    except Exception:
        return fallback
