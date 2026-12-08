from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from acidmart_ad_studio.utils.math_helpers import safe_div


# ── 1. Audience Intelligence ─────────────────────────────────────────────────
def build_audience_recommendations(payload: dict[str, Any], product: dict[str, Any] | None) -> dict[str, Any]:
    """Generate rule-based messaging & content format suggestions distinct from user inputs."""
    p_name = (product or {}).get("name") or "ACIDMART Capsule Piece"
    gtype = (product or {}).get("clothing_type") or "Streetwear"
    age = str(payload.get("age_range") or "18-32").strip()
    geo = str(payload.get("geographic_market") or "Urban Metro Areas").strip()
    interests = str(payload.get("fashion_interests") or "Heavyweight silhouettes, independent streetwear").strip()
    prefs = str(payload.get("shopping_preferences") or "Limited online drops, mobile checkout").strip()
    motivations = str(payload.get("motivations") or "Distinctive fit and lasting fabric weight").strip()
    pains = str(payload.get("pain_points") or "Thin blanks that shrink or lose shape quickly").strip()

    messages = [
        f"Hook ({age} · {geo}): Tired of {pains.lower()}? {p_name} answers with heavy-gauge {gtype.lower()} engineering.",
        f"Identity Angle: Built for buyers into {interests.lower()} — {motivations}.",
        f"Conversion Hook: Tailored for {prefs.lower()} before this numbered {gtype.lower()} run clears.",
    ]
    formats = [
        "9:16 Reels / TikTok 15s Macro Fabric Proof + Fit Check",
        "1080x1080 Carousel: Front Fit -> Fabric Close-Up -> Size Chart",
        "YouTube Short: Heavyweight Drape & Construction Breakdown",
    ]
    return {
        "recommended_messages": messages,
        "recommended_formats": formats,
        "data_origin": "user_input_plus_rule_suggestions",
    }


# ── 3. SEO & Keyword Intelligence ────────────────────────────────────────────
def generate_seo_intelligence(product: dict[str, Any], brand_kit: dict[str, Any]) -> dict[str, Any]:
    """Generate structured SEO copy & grouped keywords without fabricating search volume/difficulty."""
    brand = (brand_kit.get("brand_name") or "ACIDMART").strip()
    name = (product.get("name") or "Heavyweight Streetwear").strip()
    gtype = (product.get("clothing_type") or "Hoodie").strip()
    category = (product.get("category") or "Streetwear").strip()
    desc = (product.get("description") or "Small-batch heavyweight streetwear cut.").strip()
    tags = [t.strip() for t in str(product.get("tags") or "").split(",") if t.strip()]

    seo_title = f"{name} | {brand} {gtype}"[:60]
    meta_desc = f"Explore {name} by {brand}. {desc} Small-batch {category.lower()} silhouette built for lasting drape."[:158]
    full_desc = (
        f"{name} from {brand} delivers architectural streetwear proportions in our {category} series. "
        f"{desc} Engineered as a standalone {gtype.lower()} essential for collectors seeking structured fit and clean detailing."
    )

    primary_kw = [
        {"keyword": f"{gtype.lower()} streetwear", "relevance": "High Direct Product Match"},
        {"keyword": f"heavyweight {gtype.lower()}", "relevance": "High Fabric Intent"},
        {"keyword": f"{brand.lower()} {gtype.lower()}", "relevance": "Brand + Product Core"},
    ]
    secondary_kw = [
        {"keyword": f"independent {category.lower()} brand", "relevance": "Category Discovery"},
        {"keyword": f"limited drop {gtype.lower()}", "relevance": "Launch Intent"},
        {"keyword": f"boxy fit {gtype.lower()}", "relevance": "Silhouette Intent"},
    ]
    long_tail_kw = [
        {"keyword": f"best heavyweight {gtype.lower()} independent streetwear", "relevance": "High Purchase Spec"},
        {"keyword": f"oversized {gtype.lower()} structured cotton streetwear", "relevance": "Fabric & Cut Spec"},
        {"keyword": f"where to buy limited edition {gtype.lower()} online", "relevance": "Transactional"},
    ]
    brand_kw = [
        {"keyword": brand.lower(), "relevance": "Exact Brand"},
        {"keyword": f"{brand.lower()} clothing", "relevance": "Brand Category"},
        {"keyword": f"{brand.lower()} new drop", "relevance": "Drop Search"},
    ]
    product_kw = [{"keyword": name.lower(), "relevance": "Exact SKU"}] + [
        {"keyword": f"{t.lower()} {gtype.lower()}", "relevance": "Product Tag"} for t in tags[:4]
    ]

    pinterest_kw = [
        f"dark minimalist {gtype.lower()} outfit",
        f"heavyweight streetwear lookbook {gtype.lower()}",
        f"monochrome urban {gtype.lower()} fit inspo",
    ]
    youtube_kw = [
        f"{brand.lower()} {gtype.lower()} lookbook",
        f"how to style heavyweight {gtype.lower()}",
        f"independent streetwear brand drop review",
    ]
    google_ads_kw = [
        f"[{brand.lower()} {gtype.lower()}]",
        f"\"heavyweight streetwear {gtype.lower()}\"",
        f"\"limited drop {gtype.lower()}\"",
    ]
    opportunities = [
        f"Create size & garment weight FAQ section on the {name} product page targeting 'heavyweight {gtype.lower()} gsm'.",
        f"Add alt-text across front/back/close-up photos describing '{brand} {name} {gtype.lower()} back seam & fabric'.",
        "Pair Pinterest lookbook pins with direct product UTM links to capture visual fit searchers.",
    ]
    hashtags = f"#{brand.replace(' ', '')} #{gtype.replace(' ', '')} #StreetwearSEO #HeavyweightApparel #LimitedDrop"

    return {
        "seo_title": seo_title,
        "meta_description": meta_desc,
        "product_description": full_desc,
        "primary_keywords": primary_kw,
        "secondary_keywords": secondary_kw,
        "long_tail_keywords": long_tail_kw,
        "brand_keywords": brand_kw,
        "product_specific_keywords": product_kw,
        "pinterest_keywords": pinterest_kw,
        "youtube_keywords": youtube_kw,
        "google_ads_keywords": google_ads_kw,
        "opportunities": opportunities,
        "hashtags": hashtags,
        "metrics_status": "Search volume, keyword difficulty, and competition metrics unavailable without connected external keyword API (not fabricated).",
    }


# ── 4. Customer Retargeting Planner ──────────────────────────────────────────
def build_retargeting_plan(
    payload: dict[str, Any],
    product: dict[str, Any] | None,
    brand_kit: dict[str, Any],
) -> dict[str, Any]:
    brand = (brand_kit.get("brand_name") or "ACIDMART").strip()
    p_name = (product or {}).get("name") or "ACIDMART Capsule Piece"
    segment = str(payload.get("audience_segment") or "product_visitors")

    segment_profiles = {
        "product_visitors": {
            "label": "Product-Page Visitors (14-Day Window, Non-Purchasers)",
            "message": f"Show fabric close-up proof and fit angles for {p_name} to resolve sizing hesitation.",
            "ad_copy": f"Still sizing up the {p_name}? Heavyweight cut, clean silhouette—check garment details before sizes clear.",
        },
        "abandoned_cart": {
            "label": "Cart Initiators (7-Day Window, Checkout Not Completed)",
            "message": f"Direct reminder highlighting limited batch availability on {p_name} with clear checkout CTA.",
            "ad_copy": f"Your {p_name} selection is waiting. Batch quantities stay strictly limited once this drop sells out.",
        },
        "previous_customers": {
            "label": "Previous ACIDMART Buyers (60–180 Day Repeat Drop Audience)",
            "message": f"Reward past collectors with early lookbook access to {p_name} and pairing styling.",
            "ad_copy": f"Already wearing {brand}? Pair your rotation with the new {p_name} small-batch release.",
        },
    }
    chosen = segment_profiles.get(segment, segment_profiles["product_visitors"])

    ga_id = brand_kit.get("analytics_ga_id") or "Not configured (enter in Brand Kit)"
    gads_id = brand_kit.get("google_ads_conversion_id") or "Not configured (enter in Brand Kit)"
    meta_id = brand_kit.get("meta_pixel_id") or "Not configured (enter in Brand Kit)"

    tracking_guidance = {
        "google_ads_remarketing": f"Tag ID: {gads_id}. Map ViewContent/AddToCart events and require minimum active list threshold (100+ Search / 1,000+ Display) before bidding.",
        "meta_pixel": f"Pixel ID: {meta_id}. Configure ViewContent, AddToCart, Purchase events with deduplication and respect iOS/consent opt-outs.",
        "ga4_audiences": f"GA4 ID: {ga_id}. Enable Google Signals only after regional user consent, then export remarketing audiences to linked Google Ads.",
        "status_notice": "Audience status is PLANNED ONLY (unverified)—live retargeting requires active pixel/tag installation and platform confirmation.",
    }
    consent_checklist = [
        "Cookie & tracking consent banner blocks ad pixels until opt-in where required by law (GDPR/CCPA/local rules).",
        "Exclude recent purchasers (last 7–14 days) from acquisition & abandoned-cart ads to prevent wasted spend.",
        "Apply frequency caps (max 2–3 impressions per user per 7 days) and avoid sensitive personal attribute copy.",
    ]
    return {
        "segment_label": chosen["label"],
        "recommended_message": payload.get("recommended_message") or chosen["message"],
        "ad_copy": payload.get("ad_copy") or chosen["ad_copy"],
        "tracking_guidance": tracking_guidance,
        "consent_checklist": consent_checklist,
        "integration_verified": 0,
    }


# ── 5. Streetwear Trend Radar ────────────────────────────────────────────────
def build_trend_concept(payload: dict[str, Any]) -> dict[str, Any]:
    category = str(payload.get("category") or "Streetwear").strip()
    theme = str(payload.get("theme_name") or "Heavyweight Monochrome Utility").strip()
    aesthetic = str(payload.get("aesthetic_notes") or "Boxy drop shoulder, tonal stitchwork").strip()
    keywords = str(payload.get("fashion_keywords") or "480gsm, boxy fit, matte black").strip()

    concept = (
        f"ACIDMART Original Concept [{category}]: Pair '{theme}' silhouette energy ({aesthetic}) "
        f"with stark #000000/#151515 textile panels, exposed double-needle seams, and a subtle #B6FF00 woven hem tab."
    )
    collection = (
        f"Capsule Suggestion — 'ACID/{category.upper().replace(' ', '-')[:10]}': "
        f"3-SKU micro-drop (1 heavyweight hero outer, 1 structured graphic tee, 1 technical bottom) anchored around keywords: {keywords}."
    )
    return {
        "acidmart_concept": payload.get("acidmart_concept") or concept,
        "collection_idea": payload.get("collection_idea") or collection,
        "data_origin": "manual_research",
    }


# ── 6. Social Media Content Factory ──────────────────────────────────────────
def generate_content_factory_package(
    product: dict[str, Any],
    brand_kit: dict[str, Any],
    start_date_str: str | None = None,
) -> list[dict[str, Any]]:
    """Turn 1 product into 8 distinct, non-duplicate platform assets over a 4-week cadence."""
    brand = (brand_kit.get("brand_name") or "ACIDMART").strip()
    cta = (brand_kit.get("default_cta") or "SHOP NOW").strip()
    website = (brand_kit.get("website_url") or "https://acidmart.example.com").strip()
    name = (product.get("name") or "ACIDMART Piece").strip()
    gtype = (product.get("clothing_type") or "Hoodie").strip()
    desc = (product.get("description") or "Heavyweight independent construction.").strip()
    sizes = (product.get("available_sizes") or "S, M, L, XL").strip()

    try:
        base_dt = datetime.strptime(start_date_str or datetime.utcnow().strftime("%Y-%m-%d"), "%Y-%m-%d")
    except ValueError:
        base_dt = datetime.utcnow()

    blueprints = [
        (
            "Instagram",
            "Instagram Post",
            f"INSIDE THE PATTERN: {name.upper()}",
            f"Every millimeter of the {name} was cut for structural drape—not off-the-shelf blanks. {desc}\nAvailable in {sizes}. Tap link in bio to inspect fit measurements.",
            "Carousel Slide 1: Full dark studio silhouette | Slide 2: Fabric weave macro | Slide 3: Fit & size spec grid",
            cta,
            f"#{brand} #StreetwearDesign #{gtype}Drop",
            0,
            "Week 1",
        ),
        (
            "Instagram",
            "Instagram Story",
            f"DROP POLL: STYLING THE {name.upper()}",
            f"How are you layering the {name} this week—oversized solo or layered over technical cargos? Vote below before sizes move.",
            "Frame 1: Close-up stitchwork sticker poll | Frame 2: Back silhouette | Frame 3: Direct product link sticker",
            "VIEW SIZES",
            f"#{brand}Stories #DropCheck",
            2,
            "Week 1",
        ),
        (
            "Instagram",
            "Instagram Reel Script",
            f"STOP BUYING THIN {gtype.upper()}S",
            f"Compare how standard blanks collapse at the collar vs the heavyweight structure of {name}. Built by {brand} to hold proportion wash after wash.",
            "0-3s: Collar snap sound + macro texture | 3-9s: Side-by-side drape test | 9-15s: On-body street walk + CTA end card",
            cta,
            f"#{brand}Reels #HeavyweightStreetwear #FitCheck",
            4,
            "Week 2",
        ),
        (
            "TikTok",
            "TikTok Video Concept",
            f"POV: BUILDING A CAPSULE AROUND {name.upper()}",
            f"3 clean monochromatic fits anchored by the {name}. Zero loud logos—just heavy cotton and clean proportion.",
            "Beat 1: Garment laid flat on concrete | Beat 2: Quick-cut outfit transitions | Beat 3: Final mirror fit + sizing overlay",
            "FIND YOUR STYLE",
            f"#StreetwearTok #{brand} #OutfitBreakdown",
            7,
            "Week 2",
        ),
        (
            "YouTube",
            "YouTube Short Script",
            f"60-SECOND FABRIC AUDIT: {name}",
            f"Why weight and stitch density decide whether a {gtype.lower()} lasts six months or five years. Breakdown of our {name}.",
            "0-5s Hook: Hold garment to scale | 5-25s Seam & collar tension zoom | 25-45s Full fit rotation | 45-60s Drop link",
            "EXPLORE ACIDMART",
            f"#Shorts #{brand} #StreetwearQuality",
            10,
            "Week 3",
        ),
        (
            "YouTube",
            "YouTube Description",
            f"{name} | {brand} Official Drop Breakdown",
            f"Full lookbook & garment breakdown for the {name}.\n\nFabric & Cut: {desc}\nSizes Produced: {sizes}\nOfficial Store: {website}",
            "00:00 Silhouette Overview | 00:20 Textile Close-Up | 00:45 Sizing Fit Guide",
            cta,
            f"#{brand} #Lookbook #StreetwearCollection",
            14,
            "Week 3",
        ),
        (
            "Pinterest",
            "Pinterest Pin",
            f"Architectural Streetwear Styling — {name}",
            f"Dark monochrome outfit inspiration featuring {brand} {name}. Clean boxy proportions styled for everyday urban wear.",
            "2:3 vertical editorial lookbook pin with direct product link metadata",
            "DISCOVER THE DROP",
            f"#StreetwearInspo #MinimalStreetwear #{brand}",
            18,
            "Week 4",
        ),
        (
            "Facebook",
            "Facebook Post",
            f"Independent Small-Batch Release: {name}",
            f"When we engineered the {name}, our goal was simple—zero shortcuts on textile density or hardware. {desc} Inspect the full size run ({sizes}) at {website}.",
            "Square high-contrast hero graphic paired with sizing chart preview",
            "GET YOURS TODAY",
            f"#{brand} #IndependentClothing",
            21,
            "Week 4",
        ),
    ]

    items: list[dict[str, Any]] = []
    for plat, ctype, head, cap, script, c_cta, tags, offset, wk in blueprints:
        dt = (base_dt + timedelta(days=offset)).strftime("%Y-%m-%d")
        items.append(
            {
                "product_id": product.get("id"),
                "platform": plat,
                "content_type": ctype,
                "headline": head,
                "caption": cap,
                "script_or_outline": script,
                "cta_text": c_cta,
                "hashtags": tags,
                "scheduled_date": dt,
                "week_label": wk,
                "status": "Draft",
            }
        )
    return items


# ── 7. Sales Funnel Intelligence ─────────────────────────────────────────────
def analyze_sales_funnel(stages: dict[str, Any]) -> dict[str, Any]:
    imp = max(0, int(stages.get("impressions") or 0))
    clk = max(0, int(stages.get("clicks") or 0))
    visits = max(0, int(stages.get("website_visits") or 0))
    pviews = max(0, int(stages.get("product_page_views") or 0))
    atc = max(0, int(stages.get("add_to_cart") or 0))
    checkout = max(0, int(stages.get("checkout_initiation") or 0))
    purchases = max(0, int(stages.get("purchases") or 0))
    spend = max(0.0, float(stages.get("spend") or 0.0))
    rev = max(0.0, float(stages.get("revenue") or 0.0))

    ctr = round(safe_div(clk, imp) * 100.0, 2)
    landing_cvr = round(safe_div(visits, clk) * 100.0, 2)
    product_view_rate = round(safe_div(pviews, visits) * 100.0, 2)
    atc_rate = round(safe_div(atc, pviews) * 100.0, 2)
    checkout_init_rate = round(safe_div(checkout, atc) * 100.0, 2)
    checkout_comp_rate = round(safe_div(purchases, checkout) * 100.0, 2)
    purchase_cvr = round(safe_div(purchases, visits) * 100.0, 2)
    cpa = round(safe_div(spend, purchases), 2)
    rev_per_visitor = round(safe_div(rev, visits), 2)

    transitions = [
        ("Impressions -> Clicks", imp, clk, "Refresh first 3-second visual hook and contrast headline."),
        ("Clicks -> Website Visits", clk, visits, "Verify page load speed and UTM link redirect reliability."),
        ("Visits -> Product Views", visits, pviews, "Link ads directly to the product page rather than a generic homepage."),
        ("Product Views -> Add to Cart", pviews, atc, "Clarify sizing guide, fabric weight specs, and front/back garment photos."),
        ("Add to Cart -> Checkout", atc, checkout, "Surface shipping cost transparency and express mobile checkout earlier."),
        ("Checkout -> Purchase", checkout, purchases, "Remove unexpected checkout fees and simplify payment methods."),
    ]
    dropoffs = []
    for label, start_v, end_v, rec in transitions:
        if start_v > 0:
            drop_pct = round(max(0.0, ((start_v - end_v) / start_v) * 100.0), 2)
            dropoffs.append({"stage": label, "from": start_v, "to": end_v, "dropoff_pct": drop_pct, "recommendation": rec})

    largest_dropoff = max(dropoffs, key=lambda d: d["dropoff_pct"]) if dropoffs else None

    return {
        "stages": {
            "impressions": imp,
            "clicks": clk,
            "website_visits": visits,
            "product_page_views": pviews,
            "add_to_cart": atc,
            "checkout_initiation": checkout,
            "purchases": purchases,
        },
        "rates": {
            "ctr": ctr,
            "landing_page_cvr": landing_cvr,
            "product_view_rate": product_view_rate,
            "add_to_cart_rate": atc_rate,
            "checkout_completion_rate": checkout_comp_rate,
            "purchase_conversion_rate": purchase_cvr,
            "cpa": cpa,
            "revenue_per_visitor": rev_per_visitor,
        },
        "dropoffs": dropoffs,
        "largest_dropoff": largest_dropoff,
    }


# ── 8. Brand Consistency Checker ─────────────────────────────────────────────
def evaluate_brand_consistency(
    payload: dict[str, Any],
    brand_kit: dict[str, Any],
    observed_colors: list[str] | None = None,
) -> dict[str, Any]:
    """
    Evaluate uploaded creative using actual text/image inspection where measurable,
    explicitly requesting user confirmation for subjective/unreadable visual checks.
    """
    headline = str(payload.get("headline_text") or "").strip()
    cta = str(payload.get("cta_text") or "").strip()
    has_image = bool(payload.get("uploaded_image_path"))
    img_width = int(payload.get("image_width") or 0)
    img_height = int(payload.get("image_height") or 0)
    confirmations: dict[str, str] = payload.get("manual_confirmations") or {}

    brand_accent = (brand_kit.get("primary_color") or "#B6FF00").upper()
    default_cta = (brand_kit.get("default_cta") or "SHOP NOW").upper()
    brand_name = (brand_kit.get("brand_name") or "ACIDMART").upper()

    # Check palette distance if observed_colors provided
    palette_ok = False
    if observed_colors:
        palette_ok = any(
            c.upper() in {brand_accent, "#000000", "#151515", "#181818", "#FFFFFF"}
            for c in observed_colors
        )

    def _confirm_or_score(key: str, label: str, weight: int, fix_hint: str) -> dict[str, Any]:
        val = confirmations.get(key)
        if val == "pass":
            return {"key": key, "label": label, "status": "pass", "score": weight, "max": weight, "detail": "Confirmed by reviewer.", "fix": ""}
        if val == "fail":
            return {"key": key, "label": label, "status": "fail", "score": 0, "max": weight, "detail": "Flagged by reviewer.", "fix": fix_hint}
        return {"key": key, "label": label, "status": "needs_confirmation", "score": 0, "max": weight, "detail": "Cannot inspect reliably without OCR/human check — please confirm.", "fix": fix_hint}

    checks: list[dict[str, Any]] = [
        {
            "key": "color_palette",
            "label": "ACIDMART Colour Palette (#000000 / #151515 / #FFFFFF / Accent)",
            "status": "pass" if (has_image and palette_ok) else ("needs_confirmation" if not has_image else "fail"),
            "score": 14 if (has_image and palette_ok) else 0,
            "max": 14,
            "detail": f"Sampled palette: {', '.join(observed_colors or [])}" if observed_colors else "Upload an image to sample dominant pixels.",
            "fix": f"Anchor layout with #000000/#151515 backdrop and {brand_accent} accent.",
        },
        {
            "key": "image_quality",
            "label": "Export Resolution & Image Quality",
            "status": "pass" if img_width >= 720 and img_height >= 720 else ("needs_confirmation" if not has_image else "fail"),
            "score": 12 if img_width >= 720 and img_height >= 720 else 0,
            "max": 12,
            "detail": f"Detected {img_width}x{img_height}px" if img_width else "Upload creative image to read dimensions.",
            "fix": "Export at least 1080px on shortest side for social placements.",
        },
        {
            "key": "cta_visibility",
            "label": "Call-to-Action Text Alignment",
            "status": "pass" if cta and (cta.upper() == default_cta or len(cta.split()) <= 4) else "fail",
            "score": 12 if cta and (cta.upper() == default_cta or len(cta.split()) <= 4) else 0,
            "max": 12,
            "detail": f"CTA entered: '{cta}'" if cta else "No CTA text entered.",
            "fix": f"Include crisp 2–4 word CTA (Brand Kit default: {default_cta}).",
        },
        {
            "key": "brand_messaging",
            "label": "Brand Voice & Headline Conciseness",
            "status": "pass" if 3 <= len(headline.split()) <= 12 else "fail",
            "score": 12 if 3 <= len(headline.split()) <= 12 else 4,
            "max": 12,
            "detail": f"Headline length: {len(headline.split())} words ({brand_name} standard: 3–12 words).",
            "fix": "Tighten headline into a direct 3–12 word streetwear statement.",
        },
        _confirm_or_score("logo_usage", "ACIDMART Logo Placement & Safe Margin", 10, "Place monochrome or acid-lime ACIDMART mark with >= 24px margin."),
        _confirm_or_score("font_consistency", "Brand Kit Typography (Archivo / Plus Jakarta)", 10, f"Switch display font to {brand_kit.get('brand_fonts', 'Archivo')}."),
        _confirm_or_score("text_readability", "Text Readability & Contrast Ratio", 10, "Place dark #000000 scrim behind headline text."),
        _confirm_or_score("product_visibility", "Garment Unobscured & True Proportions", 10, "Keep logos and overlays off garment artwork."),
        _confirm_or_score("layout_consistency", "Balanced Studio Framing & Grid", 10, "Align headline, CTA, and product inside consistent safe margins."),
    ]

    total = sum(c["score"] for c in checks)
    corrections = [c["fix"] for c in checks if c["status"] != "pass" and c["fix"]]
    return {
        "total_score": min(100, total),
        "checks": checks,
        "corrections": corrections,
        "manual_confirmations": confirmations,
    }


# ── 9. Revenue Forecasting Engine ────────────────────────────────────────────
def compute_revenue_forecast(payload: dict[str, Any]) -> dict[str, Any]:
    price = max(0.0, float(payload.get("selling_price") or 0))
    cost = max(0.0, float(payload.get("production_cost") or 0))
    fees = max(0.0, float(payload.get("platform_fees") or 0))
    ship = max(0.0, float(payload.get("shipping_costs") or 0))
    other = max(0.0, float(payload.get("other_variable_expenses") or 0))
    budget = max(0.0, float(payload.get("ad_budget") or 0))
    est_clicks = max(0, int(payload.get("estimated_clicks") or 0))
    est_cvr = max(0.0, float(payload.get("estimated_conversion_rate") or 0))
    expected_sales_in = int(payload.get("expected_sales") or 0)

    unit_var_cost = cost + fees + ship + other
    unit_contrib = price - unit_var_cost
    base_sales = expected_sales_in if expected_sales_in > 0 else round(est_clicks * (est_cvr / 100.0))

    def _scenario(label: str, mult: float) -> dict[str, Any]:
        s_clicks = round(est_clicks * mult)
        s_sales = max(0, round(base_sales * mult))
        s_rev = round(price * s_sales, 2)
        s_var = round(unit_var_cost * s_sales, 2)
        s_contrib = round(unit_contrib * s_sales, 2)
        s_profit = round(s_contrib - budget, 2)
        s_roas = round(safe_div(s_rev, budget), 2)
        be_sales = int(-(-budget // unit_contrib)) if unit_contrib > 0 else 0
        be_cvr = round(safe_div(be_sales, s_clicks) * 100.0, 2) if s_clicks > 0 else 0.0
        return {
            "label": label,
            "projected_clicks": s_clicks,
            "projected_sales": s_sales,
            "revenue_projection": s_rev,
            "variable_costs": s_var,
            "contribution_margin": s_contrib,
            "ad_expenditure": round(budget, 2),
            "expected_profit": s_profit,
            "roas": s_roas,
            "break_even_sales": be_sales,
            "break_even_cvr_pct": be_cvr,
            "max_affordable_cpa": round(max(0.0, unit_contrib), 2),
        }

    return {
        "unit_contribution": round(unit_contrib, 2),
        "max_affordable_cpa": round(max(0.0, unit_contrib), 2),
        "disclaimer": "Hypothetical financial projection based on user assumptions — not a guaranteed outcome.",
        "scenarios": {
            "conservative": _scenario("Conservative (0.7x)", 0.7),
            "base": _scenario("Base Case (1.0x)", 1.0),
            "optimistic": _scenario("Optimistic (1.35x)", 1.35),
        },
    }


# ── 10. ACID Marketing Strategist ────────────────────────────────────────────
def answer_marketing_strategist(question: str, snapshot: dict[str, Any]) -> dict[str, Any]:
    """Rule-based intelligence strictly grounded in actual SQLite records with transparent gap notices."""
    q = (question or "").strip()
    ql = q.lower()
    products: list[dict[str, Any]] = snapshot.get("products") or []
    records: list[dict[str, Any]] = snapshot.get("performance_records") or []
    campaigns: list[dict[str, Any]] = snapshot.get("campaigns") or []
    audiences: list[dict[str, Any]] = snapshot.get("audience_profiles") or []
    seo_list: list[dict[str, Any]] = snapshot.get("seo_records") or []
    social: list[dict[str, Any]] = snapshot.get("social_content") or []
    trends: list[dict[str, Any]] = snapshot.get("trends") or []
    creatives: list[dict[str, Any]] = snapshot.get("image_creatives") or []

    recs: list[str] = []
    gaps: list[str] = []

    if not records:
        gaps.append("No logged performance records found in A/B Tracker.")
    if not audiences:
        gaps.append("No customer personas saved yet in Audience Intelligence.")
    if not seo_list:
        gaps.append("No SEO keyword records generated yet in SEO Intelligence.")

    best_margin_prod = max(products, key=lambda p: float(p.get("profit_margin") or 0)) if products else None
    best_perf = max(records, key=lambda r: float((r.get("metrics") or {}).get("roas") or 0)) if records else None
    low_ctr = [r for r in records if float((r.get("metrics") or {}).get("ctr") or 0) < 1.5]

    if "promote next" in ql or "which product" in ql:
        if best_margin_prod:
            summary = (
                f"Prioritize '{best_margin_prod['name']}' ({best_margin_prod['clothing_type']}): "
                f"highest unit margin at {best_margin_prod['profit_margin']}% (${best_margin_prod['selling_price']} retail / ${best_margin_prod['production_cost']} cost)."
            )
            recs.append(f"Pair {best_margin_prod['name']} with 5 Creative Lab angles before scaling ad spend.")
        else:
            summary = "Insufficient catalog data: add products with selling price and production cost first."
            gaps.append("Product catalog is empty.")
    elif "performed best" in ql or "best ad" in ql:
        if best_perf:
            m = best_perf["metrics"]
            summary = (
                f"Highest recorded creative is '{best_perf['creative_name']}' (source: {best_perf['data_source']}) "
                f"with {m['roas']}x ROAS, {m['ctr']}% CTR, and {m['conversions']} purchases on ${m['spend']} spend."
            )
            recs.append("Remember: verify >= 1,000 impressions and >= 30 clicks before declaring statistical winners.")
        else:
            summary = "No campaign performance rows recorded yet—cannot identify a top advertisement without logged metrics."
    elif "ctr low" in ql or "ctr" in ql:
        if records:
            avg_ctr = round(sum(r["metrics"]["ctr"] for r in records) / len(records), 2)
            summary = f"Logged creative average CTR is {avg_ctr}%. {'Flagged low-CTR assets: ' + ', '.join(r['creative_name'] for r in low_ctr) if low_ctr else 'No assets below 1.5% CTR in current logs.'}"
            recs.extend([
                "Audit first 3-second Reel hooks inside Hook Analyser targeting >= 75/100 clarity & relevance.",
                "Test Concept C (Bold Headline) against Concept A (Macro Product Detail) with fresh thumbnail contrast.",
            ])
        else:
            summary = "No impression/click logs saved yet—enter actual campaign CTR data in A/B Tracker or Sales Funnel first."
    elif "creative should i test" in ql or "which creative" in ql:
        if best_margin_prod:
            summary = (
                f"Run a clean A/B split for '{best_margin_prod['name']}' pitting Concept A (Macro Fabric Detail) against Concept C (Bold Heavyweight Headline); "
                f"you currently have {len(creatives)} saved image ad render(s) in archive."
            )
            recs.extend([
                "Run your candidate creative through Brand Checker first to confirm >= 80/100 Brand Kit alignment.",
                "Ensure >= 1,000 impressions per variant in A/B Tracker before pausing either variation.",
            ])
        else:
            summary = "Add at least one garment in Product Library to generate testable creative concepts."
    elif "campaign should i improve" in ql or "improve" in ql:
        if low_ctr:
            worst = min(records, key=lambda r: float((r.get("metrics") or {}).get("roas") or 0))
            summary = (
                f"Prioritize tightening '{worst['creative_name']}' ({worst['metrics']['ctr']}% CTR, {worst['metrics']['roas']}x ROAS) "
                f"and auditing funnel drop-offs across your {len(campaigns)} saved campaign(s)."
            )
            recs.append("Log full 7-stage funnel numbers in Sales Funnel Intelligence to isolate Landing CVR vs Checkout drop-offs.")
        elif campaigns:
            summary = (
                f"Across {len(campaigns)} saved campaign(s), focus on campaigns in 'Draft' or 'Ready' state and confirm UTM links + pixel readiness in Retargeting Planner."
            )
            recs.append("Refresh bottom-quartile creatives via Creative Testing Lab and verify max affordable CPA first.")
        else:
            summary = "No campaigns or underperforming logs found yet—create a campaign in Campaign Planner or log results first."
            gaps.append("Campaign list is empty.")
    elif "next clothing drop" in ql or "drop look like" in ql:
        if trends:
            latest_t = trends[0]
            summary = (
                f"Latest Trend Radar entry ({latest_t['category']}): '{latest_t['theme_name']}' — "
                f"{latest_t['acidmart_concept'] or latest_t['collection_idea']}."
            )
            recs.append("Stress-test production outlay and break-even units inside ACIDMART Launch Simulator before manufacturing.")
        elif best_margin_prod:
            summary = (
                f"Build DROP 02 around your highest-margin silhouette category ({best_margin_prod['clothing_type']} at {best_margin_prod['profit_margin']}% margin), "
                f"anchored by heavyweight minimal black/acid-lime visuals."
            )
            gaps.append("No manual Streetwear Trend Radar notes saved yet—log aesthetic observations to refine drop concepts.")
        else:
            summary = "No catalog or Trend Radar entries saved yet—add manual streetwear trend observations or products first."
    elif "post today" in ql or "content" in ql:
        drafts = [s for s in social if s.get("status") != "Published"]
        if drafts:
            nxt = drafts[0]
            summary = f"Next scheduled studio piece: [{nxt['platform']} · {nxt['content_type']}] '{nxt['headline']}' scheduled for {nxt['scheduled_date'] or 'upcoming slot'}."
            recs.append(f"Publish or export copy from Social Content Factory ({len(drafts)} draft assets queued).")
        else:
            summary = "No queued posts found in Social Content Factory. Generate an 8-asset weekly package for your lead product."
    elif "afford" in ql or "cpa" in ql or "profitable" in ql:
        if best_margin_prod:
            max_cpa = round(float(best_margin_prod["selling_price"]) - float(best_margin_prod["production_cost"]), 2)
            summary = (
                f"Before checkout fees & shipping, '{best_margin_prod['name']}' yields ${max_cpa} gross contribution per unit—your absolute ceiling CAC before losing money on unit economics."
            )
            recs.append("Run exact checkout fees and absorbed shipping inside Profit Calculator or Revenue Forecasting Engine.")
        else:
            summary = "Insufficient product cost/price data to calculate maximum affordable CPA."
    else:
        summary = (
            f"Grounded Studio Snapshot: {len(products)} products, {len(creatives)} saved image ads, "
            f"{len(campaigns)} campaigns, {len(records)} performance rows, and {len(audiences)} audience personas."
        )
        if best_margin_prod:
            recs.append(f"Lead creative testing on {best_margin_prod['name']} ({best_margin_prod['profit_margin']}% margin).")
        if best_perf:
            recs.append(f"Iterate on top-ROAS reference '{best_perf['creative_name']}' ({best_perf['metrics']['roas']}x).")

    if not recs:
        recs.append("Populate missing performance or audience inputs to unlock deeper cross-module recommendations.")

    return {
        "question": q,
        "answer_summary": summary,
        "recommendations": recs,
        "data_gaps": gaps,
        "grounded_counts": {
            "products": len(products),
            "performance_records": len(records),
            "campaigns": len(campaigns),
            "audiences": len(audiences),
            "seo_records": len(seo_list),
            "social_items": len(social),
        },
    }


# ── 11. ACIDMART Launch Simulator ────────────────────────────────────────────
def compute_launch_simulation(payload: dict[str, Any], brand_kit: dict[str, Any]) -> dict[str, Any]:
    brand = (brand_kit.get("brand_name") or "ACIDMART").strip()
    collection = str(payload.get("collection_name") or "DROP 02").strip()
    product_name = str(payload.get("product_name") or "Capsule Garment").strip()
    p_count = max(1, int(payload.get("product_count") or 1))
    price = max(0.0, float(payload.get("selling_price") or 0))
    cost = max(0.0, float(payload.get("production_cost") or 0))
    demand = max(1, int(payload.get("expected_demand") or 60))
    budget = max(0.0, float(payload.get("marketing_budget") or 0))
    cvr = max(0.1, float(payload.get("expected_conversion_rate") or 2.0))
    days = max(1, int(payload.get("campaign_duration_days") or 14))
    launch_date = str(payload.get("launch_date") or datetime.utcnow().strftime("%Y-%m-%d"))
    market = str(payload.get("target_market") or "Urban streetwear buyers").strip()

    unit_contrib = price - cost
    total_production_outlay = round(cost * demand, 2)
    min_sales_cover_launch = (
        int(-(-(total_production_outlay + budget) // price)) if price > 0 else 0
    )
    be_sales_ads = int(-(-budget // unit_contrib)) if unit_contrib > 0 else 0

    def _sim(label: str, mult: float) -> dict[str, Any]:
        units = max(0, round(demand * mult))
        rev = round(units * price, 2)
        contrib = round(units * unit_contrib, 2)
        profit = round(contrib - budget, 2)
        return {
            "label": label,
            "projected_units": units,
            "revenue_target": rev,
            "contribution_margin": contrib,
            "expected_profit": profit,
            "roas": round(safe_div(rev, budget), 2),
        }

    checklist = [
        f"Upload untouched front/back/close-up photography for all {p_count} SKU(s) in {collection}.",
        "Verify Brand Kit consistency (>= 80/100 score in Brand Checker) across all launch creatives.",
        f"Install UTM tracking parameters across {market} ad links before launch day ({launch_date}).",
        "Confirm licensed commercial audio on all 9:16 video reels prior to export.",
    ]
    calendar = [
        {"phase": "T-7 Days", "action": f"Publish organic teaser Reel & Story poll for {product_name}"},
        {"phase": "T-2 Days", "action": "Open VIP/previous-buyer early lookbook preview"},
        {"phase": f"Launch ({launch_date})", "action": f"Activate paid social tests across {days}-day sprint"},
        {"phase": "T+5 Days", "action": "Audit A/B Tracker & Funnel drop-offs; reallocate spend to winners"},
    ]
    assets_plan = {
        "checklist": checklist,
        "marketing_calendar": calendar,
        "advertising_plan": f"Allocate ${budget:.2f} over {days} days targeting {market}; required traffic ~{round((demand / (cvr / 100.0)))} clicks at {cvr}% CVR.",
        "social_content_plan": f"Deploy 8 platform-native assets via Social Content Factory showcasing {product_name} fabric & silhouette.",
        "creative_variations": [
            "Concept A: Macro Textile Detail",
            "Concept C: Bold Heavyweight Hook",
            "Concept E: Minimal Obsidian Frame",
        ],
        "post_launch_review_template": {
            "actual_units_sold": "Enter post-launch units",
            "actual_ad_spend": "Enter final spend",
            "actual_cpa_vs_max_cpa": f"Compare actual CPA against ${max(0.0, unit_contrib):.2f} ceiling",
            "biggest_funnel_bottleneck": "Log in Sales Funnel Intelligence",
        },
    }

    return {
        "collection_name": collection,
        "product_name": product_name,
        "break_even_sales_for_ads": be_sales_ads,
        "min_sales_cover_launch_expenses": min_sales_cover_launch,
        "unit_contribution": round(unit_contrib, 2),
        "max_affordable_cpa": round(max(0.0, unit_contrib), 2),
        "scenarios": {
            "conservative": _sim("A. Conservative Launch (0.65x)", 0.65),
            "expected": _sim("B. Expected Launch (1.0x)", 1.0),
            "optimistic": _sim("C. Optimistic Launch (1.4x)", 1.4),
        },
        "assets_plan": assets_plan,
        "disclaimer": f"{brand} Launch Simulator models hypothetical outcomes only — does not guarantee sales or profitability.",
    }
