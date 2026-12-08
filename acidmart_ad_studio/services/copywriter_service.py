from __future__ import annotations

from typing import Any


def generate_rule_based_copy(
    product: dict[str, Any],
    brand_kit: dict[str, Any],
    *,
    audience: str = "Streetwear collectors 18–32",
    platform: str = "Instagram",
    objective: str = "Conversions",
    tone: str = "Bold Streetwear",
    campaign_type: str = "New Drop",
) -> dict[str, Any]:
    """Local deterministic streetwear copy generator requiring zero paid APIs."""
    brand = (brand_kit.get("brand_name") or "ACIDMART").strip()
    cta = (brand_kit.get("default_cta") or "SHOP NOW").strip()
    website = (brand_kit.get("website_url") or "https://acidmart.example.com").strip()
    name = (product.get("name") or "ACIDMART Piece").strip()
    garment_type = (product.get("clothing_type") or "Apparel").strip()
    desc = (product.get("description") or "Heavyweight small-batch cut built for daily wear.").strip()
    sizes = (product.get("available_sizes") or "S, M, L, XL").strip()

    tone_prefixes = {
        "Bold Streetwear": ("BUILT TO OUTLAST THE HYPE.", "Raw heavyweight silhouette. Zero compromise."),
        "Minimal Editorial": ("Precision cut. Quiet power.", "Architectural drape in limited numbers."),
        "High Urgency": ("SMALL BATCH DROP LIVE NOW.", "Once this run sells through, zero restocks."),
        "Technical Utility": ("Engineered fabric. Functional hardware.", "Reinforced seams tested for movement."),
    }
    lead, sub = tone_prefixes.get(tone, tone_prefixes["Bold Streetwear"])

    headlines = [
        f"{brand}: {name} — {lead}",
        f"Meet the {name} ({campaign_type})",
        f"{lead} New {garment_type} by {brand}",
        f"Engineered {garment_type}: {name}",
        f"For {audience}: {name} Drop",
    ]

    primary_texts = [
        f"{lead} {desc} Tailored by {brand} for {audience}. Available in {sizes}. {cta} at {website}.",
        f"{sub} The {name} pairs crisp proportions with heavy textile weight—built to lead your {campaign_type.lower()} rotation. {cta}.",
        f"Stop settling for disposable basics. {name} delivers real {garment_type.lower()} structure without shortcuts. Limited sizes: {sizes}.",
    ]

    hashtags = (
        f"#{brand.replace(' ', '')} #AcidmartDrop #StreetwearCulture "
        f"#{garment_type.replace(' ', '')}Drop #IndependentStreetwear #LimitedRelease"
    )

    video_script = [
        f"[0–3s HOOK] Macro shot of {name} fabric texture. Text overlay: '{lead}'",
        f"[3–8s REVEAL] Wide studio silhouette cut showing full {garment_type.lower()} drape and hardware.",
        f"[8–14s DETAIL] Close-up on collar/seam stitching + woven {brand} label. Sizes {sizes}.",
        f"[14–20s CTA] Clean dark end card with {brand} logo: '{cta} · {website}'",
    ]

    voiceover = (
        f"Most streetwear fades after five washes. {name} from {brand} was cut to hold its "
        f"shape from day one. {desc} Tap {cta} before this {campaign_type.lower()} clears."
    )

    return {
        "brand_name": brand,
        "product_name": name,
        "platform": platform,
        "objective": objective,
        "tone": tone,
        "headlines": headlines,
        "primary_texts": primary_texts,
        "product_descriptions": [
            f"{name} by {brand}. {desc} Cut in {sizes} for {audience}.",
            f"Limited {campaign_type} release: {name}. Engineered textile density and sharp street fit.",
        ],
        "instagram_caption": f"{lead}\n\n{name} — {desc}\nSizes: {sizes}\n{cta} via link in bio.\n\n{hashtags}",
        "facebook_caption": f"{name} ({campaign_type}) — {sub}\n\n{desc}\nDesigned for {audience}. {cta}: {website}",
        "pinterest_description": f"{brand} {name} streetwear lookbook inspiration. Minimal heavyweight {garment_type.lower()} styling. {cta}.",
        "youtube_description": f"{name} | {brand} {campaign_type} Campaign\n\n{desc}\nExplore the full release: {website}\n\n{hashtags}",
        "google_ads_headlines": [
            f"{brand} {garment_type} Drop",
            f"Shop {name[:26]}",
            f"Heavyweight {garment_type} Fit",
        ],
        "google_ads_descriptions": [
            f"{desc[:82]} {cta}.",
            f"Independent {brand} {campaign_type.lower()} release. Limited sizes {sizes}.",
        ],
        "slogans": [
            "CREATE. PROMOTE. CONVERT.",
            "CUT HEAVY. MOVE LOUD.",
            f"{brand}: NO FILLER, ONLY FABRIC.",
        ],
        "video_script": video_script,
        "voiceover_script": voiceover,
        "ctas": [cta, "DISCOVER THE DROP", "EXPLORE ACIDMART", "GET YOURS TODAY", "FIND YOUR STYLE"],
        "hashtags": hashtags,
    }
