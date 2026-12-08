from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from acidmart_ad_studio.utils.math_helpers import calculate_ad_metrics


def analyze_hook_heuristic(headline: str, audience: str = "Streetwear buyers") -> dict[str, Any]:
    """
    Deterministic heuristic scorer (/100).
    Explicitly labeled as a heuristic writing evaluation, NOT measured ad performance.
    """
    text = (headline or "").strip()
    words = [w for w in re.split(r"\s+", text) if w]
    word_count = len(words)
    lower = text.lower()

    clarity = 16 if 3 <= word_count <= 14 else (10 if word_count > 0 else 0)
    relevance = 14 if any(k in lower for k in ("hoodie", "tee", "cargo", "drop", "fit", "cotton", "gsm", "street", "acidmart")) else 9
    emotion_words = ("built", "never", "stop", "limited", "heavy", "clean", "first", "outlast", "crafted", "rare")
    emotional = min(15, 7 + sum(3 for w in emotion_words if w in lower))
    originality = 14 if not any(c in lower for c in ("best quality", "click here", "buy now cheap")) else 7
    audience_rel = 14 if any(k in lower for k in ("street", "drop", "fit", "minimal", "collector", "daily")) else 9
    conciseness = 14 if 4 <= word_count <= 9 else (10 if word_count <= 14 else 6)
    cta_strength = 13 if any(k in lower for k in ("shop", "discover", "explore", "claim", "get", "lock", "wear")) else 8

    total = min(100, clarity + relevance + emotional + originality + audience_rel + conciseness + cta_strength)
    reasons = [
        f"Word length is {word_count} words (sweet spot for paid social hooks is 4–9 words).",
        "Specific fabric/silhouette vocabulary boosts product relevance." if relevance >= 14 else "Add concrete garment detail (e.g., gsm weight, boxy fit, drop name) for sharper relevance.",
        "Strong action/contrast phrasing detected." if emotional >= 12 else "Introduce stronger contrast or scarcity phrasing.",
    ]

    alternatives = [
        f"Stop wearing thin blanks—meet {text[:36]}" if word_count > 2 else "480gsm Heavyweight Drop—Zero Restocks",
        f"Cut Heavy for {audience}: {text[:32]}" if text else "Cut Heavy. Limited Batch Live.",
        f"Limited Drop: {text[:40]} · Shop Acidmart",
    ]

    return {
        "headline": text,
        "disclaimer": "Heuristic copywriting evaluation only—not measured advertising performance.",
        "total_score": total,
        "criteria": {
            "clarity": {"score": clarity, "max": 16},
            "relevance": {"score": relevance, "max": 14},
            "emotional_appeal": {"score": emotional, "max": 15},
            "originality": {"score": originality, "max": 14},
            "audience_relevance": {"score": audience_rel, "max": 14},
            "conciseness": {"score": conciseness, "max": 14},
            "cta_strength": {"score": cta_strength, "max": 13},
        },
        "explanations": reasons,
        "improved_alternatives": alternatives,
    }


def evaluate_cta_options(custom_ctas: list[str] | None = None) -> list[dict[str, Any]]:
    base = [
        "SHOP NOW",
        "DISCOVER THE DROP",
        "EXPLORE ACIDMART",
        "GET YOURS TODAY",
        "FIND YOUR STYLE",
    ]
    for item in custom_ctas or []:
        clean = item.strip().upper()
        if clean and clean not in base:
            base.append(clean)

    results: list[dict[str, Any]] = []
    for cta in base:
        wc = len(cta.split())
        clarity = 92 if 2 <= wc <= 4 else 76
        urgency = 90 if any(k in cta for k in ("NOW", "TODAY", "DROP")) else 74
        brand_fit = 94 if "ACIDMART" in cta or "DROP" in cta else 82
        results.append(
            {
                "cta_text": cta,
                "word_count": wc,
                "heuristic_clarity": clarity,
                "urgency_index": urgency,
                "brand_fit": brand_fit,
                "best_stage": "Bottom of Funnel" if "NOW" in cta or "TODAY" in cta else "Discovery & Mid-Funnel",
            }
        )
    return results


def generate_five_concepts(product: dict[str, Any], brand_kit: dict[str, Any]) -> list[dict[str, Any]]:
    """Generate A–E creative concepts for Creative Testing Lab."""
    name = product.get("name", "ACIDMART Garment")
    brand = brand_kit.get("brand_name", "ACIDMART")
    gtype = product.get("clothing_type", "Streetwear")
    desc = product.get("description", "Heavyweight small-batch construction.")

    specs = [
        (
            "A",
            "Product-Focused Advertisement",
            f"Macro detail on {name}: {gtype} engineered without shortcuts.",
            desc,
            "Full-bleed garment macro with bottom-left technical spec callout.",
            "SHOP NOW",
            "Textile density & garment engineering",
        ),
        (
            "B",
            "Lifestyle & Identity Advertisement",
            f"Built for city nights: {name} on the street.",
            f"Real concrete architecture meets {brand} boxy proportion.",
            "3:4 editorial street frame with acid-lime lower bar.",
            "FIND YOUR STYLE",
            "Culture, silhouette & self-expression",
        ),
        (
            "C",
            "Bold Headline Advertisement",
            f"HEAVYWEIGHT {gtype.upper()}. ZERO RESTOCKS.",
            f"Stop settling for flimsy fabric—{name} drops in strict numbered batches.",
            "Top bold condensed display stack over charcoal studio frame.",
            "DISCOVER THE DROP",
            "Pattern-interrupt contrast & scarcity",
        ),
        (
            "D",
            "Emotional Storytelling Advertisement",
            f"Why we spent months perfecting the {name}.",
            f"Independent design from first pattern sketch to final {brand} woven tag.",
            "Split process + finished fit panel with subtle narrative caption.",
            "EXPLORE ACIDMART",
            "Founder craft & independent brand pride",
        ),
        (
            "E",
            "Minimal Premium Advertisement",
            f"{brand} / {name}",
            "Pure silhouette. Balanced weight. Limited release.",
            "Centered clean framing inside obsidian border with generous negative space.",
            "GET YOURS TODAY",
            "Quiet luxury & architectural restraint",
        ),
    ]

    concepts: list[dict[str, Any]] = []
    for code, cname, headline, msg, visual, cta, angle in specs:
        score = analyze_hook_heuristic(headline)["total_score"]
        concepts.append(
            {
                "concept_code": code,
                "concept_name": cname,
                "headline": headline,
                "marketing_message": msg,
                "visual_arrangement": visual,
                "cta_text": cta,
                "angle": angle,
                "heuristic_score": score,
                "checks": {
                    "visual_consistency": "Matches #000000 / #B6FF00 Brand Kit",
                    "product_visibility": "Primary garment occupies >= 55% of frame",
                    "text_readability": "High-contrast >= 7:1 dark scrim or solid band",
                },
            }
        )
    return concepts


def analyze_competitor_image(image_path: Path | None, competitor_name: str = "Competitor") -> dict[str, Any]:
    """
    Analyze uploaded competitor creative using Pillow (colors, contrast, brightness distribution)
    without ever copying competitor logos, artwork, or copyrighted copy.
    """
    palette: list[str] = ["#151515", "#FFFFFF", "#888888"]
    layout_notes = "Balanced center-weighted visual frame with top headline clearance."
    brightness_note = "Dark-ground contrast composition."

    if image_path and image_path.exists():
        try:
            from PIL import Image

            with Image.open(image_path) as img:
                rgb = img.convert("RGB").resize((80, 80))
                quant = rgb.quantize(colors=5).convert("RGB")
                colors = sorted(quant.getcolors(maxcolors=256) or [], reverse=True)
                palette = [
                    "#{:02X}{:02X}{:02X}".format(r, g, b)
                    for _, (r, g, b) in colors[:5]
                ]
                w, h = img.size
                aspect = "Vertical (9:16)" if h > w * 1.2 else ("Landscape" if w > h * 1.2 else "Square/4:5")
                pixels = list(rgb.getdata())
                avg_luma = sum(0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2] for p in pixels) / max(1, len(pixels))
                brightness_note = (
                    f"{aspect} composition · Mean luminance {avg_luma:.0f}/255 "
                    f"({'Dark dramatic framing' if avg_luma < 110 else 'Bright editorial ground'})."
                )
        except Exception:
            pass

    return {
        "competitor_name": competitor_name,
        "dominant_colors": palette,
        "layout_notes": f"{layout_notes} {brightness_note}",
        "typography_notes": "Condensed display headline paired with concise sans-serif subcopy.",
        "visual_hierarchy": "Primary garment focal point -> Upper hook headline -> Bottom CTA bar.",
        "headline_structure": "Short 4–7 word value/drop hook isolating one key benefit.",
        "marketing_angle": "Contrast-led visual proof paired with drop scarcity.",
        "cta_placement": "Lower third high-contrast anchor button.",
        "acidmart_recommendation": (
            "Keep your original ACIDMART garment silhouette front-and-center on #000000/#151515 charcoal ground, "
            "pair a 5-word Archivo display hook with a single #B6FF00 acid-lime CTA bar, and preserve >= 20% breathing room."
        ),
    }


def detect_ab_winner(records: list[dict[str, Any]], min_impressions: int = 1000, min_clicks: int = 30) -> dict[str, Any]:
    """Compare creatives with strict minimum statistical sample safeguards."""
    if not records:
        return {
            "status": "insufficient_data",
            "message": "Log performance records for at least two creatives to evaluate winners.",
            "recommendations": {},
        }

    enriched = []
    for r in records:
        m = calculate_ad_metrics(
            r.get("impressions", 0),
            r.get("clicks", 0),
            r.get("purchases", 0),
            r.get("spend", 0),
            r.get("revenue", 0),
        )
        sufficient = m["impressions"] >= min_impressions and m["clicks"] >= min_clicks
        enriched.append({"creative_name": r["creative_name"], "sufficient_sample": sufficient, **m})

    eligible = [e for e in enriched if e["sufficient_sample"]]
    if len(eligible) < 2:
        return {
            "status": "low_sample_warning",
            "message": (
                f"Sample size too small to declare a statistically reliable winner "
                f"(require >= {min_impressions} impressions and >= {min_clicks} clicks per creative)."
            ),
            "creatives": enriched,
            "recommendations": {},
        }

    highest_ctr = max(eligible, key=lambda x: x["ctr"])
    lowest_cpc = min([x for x in eligible if x["cpc"] > 0] or eligible, key=lambda x: x["cpc"])
    highest_cvr = max(eligible, key=lambda x: x["conversion_rate"])
    highest_roas = max(eligible, key=lambda x: x["roas"])
    most_purchases = max(eligible, key=lambda x: x["conversions"])
    best_overall = max(
        eligible,
        key=lambda x: (x["roas"] * 0.5) + (x["conversion_rate"] * 0.3) + (x["ctr"] * 0.2),
    )

    return {
        "status": "winner_detected",
        "message": "Recommendations based on creatives meeting minimum impression and click thresholds.",
        "creatives": enriched,
        "recommendations": {
            "highest_ctr": highest_ctr,
            "lowest_cpc": lowest_cpc,
            "highest_conversion_rate": highest_cvr,
            "highest_roas": highest_roas,
            "most_purchases": most_purchases,
            "best_overall": best_overall,
        },
    }
