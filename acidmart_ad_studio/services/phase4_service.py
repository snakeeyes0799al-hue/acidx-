from __future__ import annotations

import csv
import io
import json
import re
from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any

from acidmart_ad_studio.utils.math_helpers import safe_div

MAX_CSV_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_CSV_ROWS = 2000
EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

ALLOWED_ORDER_STATUSES = {"Pending", "Confirmed", "Processing", "Completed", "Cancelled", "Refunded"}
ALLOWED_FULFILMENT_STATUSES = {"Unfulfilled", "Packed", "Shipped", "Delivered", "Returned"}
ALLOWED_SEGMENTS = {
    "First-Time",
    "Returning",
    "High-Value",
    "Inactive",
    "Interested Prospect",
}
ALLOWED_TICKET_CATEGORIES = {
    "Refund Enquiry",
    "Delivery Status",
    "Sizing & Fit",
    "Quality Issue",
    "Order Change",
    "General",
}
ALLOWED_RESOLUTION_STATUSES = {"Open", "Investigating", "Awaiting Customer", "Resolved"}


def normalize_email(raw: Any) -> str:
    val = str(raw or "").strip().lower()
    if not val:
        return ""
    if not EMAIL_REGEX.match(val):
        raise ValueError(f"Invalid email address: {val}")
    return val


def sanitize_phone(raw: Any) -> str:
    val = str(raw or "").strip()
    if not val:
        return ""
    cleaned = re.sub(r"[^0-9+\-() ]+", "", val)[:32].strip()
    return cleaned


def _parse_iso_date(raw: str) -> datetime | None:
    txt = str(raw or "").strip()[:10]
    if not txt:
        return None
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%d-%m-%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(txt, fmt)
        except ValueError:
            continue
    return None


# ── 1. E-COMMERCE ORDER MANAGEMENT ────────────────────────────────────────────
def calculate_order_financials(
    payload: dict[str, Any], products_by_id: dict[int, dict[str, Any]], products_by_name: dict[str, dict[str, Any]]
) -> dict[str, Any]:
    raw_items = payload.get("items") or []
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        # Support single-line quick order payload
        pname = str(payload.get("product_name") or "").strip()
        pid = payload.get("product_id")
        if not pname and not pid:
            raise ValueError("Add at least one order item.")
        raw_items = [
            {
                "product_id": pid,
                "product_name": pname,
                "size": payload.get("size", "L"),
                "quantity": payload.get("quantity", 1),
                "unit_price": payload.get("unit_price"),
                "unit_cost": payload.get("unit_cost"),
            }
        ]

    normalized_items: list[dict[str, Any]] = []
    subtotal = 0.0
    cost_total = 0.0

    for item in raw_items:
        pid = item.get("product_id")
        prod = None
        if pid is not None and str(pid).isdigit():
            prod = products_by_id.get(int(pid))
        pname = str(item.get("product_name") or (prod["name"] if prod else "")).strip()
        if not prod and pname:
            prod = products_by_name.get(pname.lower())
        if not pname:
            raise ValueError("Every order item must specify a product.")

        qty = max(1, int(item.get("quantity") or 1))
        default_price = float(prod["selling_price"]) if prod else 0.0
        default_cost = float(prod["production_cost"]) if prod else 0.0
        unit_price = max(0.0, float(item["unit_price"]) if item.get("unit_price") not in (None, "") else default_price)
        unit_cost = max(0.0, float(item["unit_cost"]) if item.get("unit_cost") not in (None, "") else default_cost)

        line_total = round(unit_price * qty, 2)
        line_cost = round(unit_cost * qty, 2)
        line_profit = round(line_total - line_cost, 2)
        subtotal += line_total
        cost_total += line_cost
        normalized_items.append(
            {
                "product_id": prod["id"] if prod else (int(pid) if pid and str(pid).isdigit() else None),
                "product_name": pname,
                "size": str(item.get("size") or "L").strip() or "L",
                "quantity": qty,
                "unit_price": round(unit_price, 2),
                "unit_cost": round(unit_cost, 2),
                "line_total": line_total,
                "line_profit": line_profit,
            }
        )

    discount = max(0.0, float(payload.get("discount_amount") or 0.0))
    shipping = max(0.0, float(payload.get("shipping_charged") or 0.0))
    tax = max(0.0, float(payload.get("tax_amount") or 0.0))
    refund_amount = max(0.0, float(payload.get("refund_amount") or 0.0))
    total = round(max(0.0, subtotal - discount + shipping + tax), 2)
    order_status = str(payload.get("order_status") or "Confirmed").strip()
    if order_status not in ALLOWED_ORDER_STATUSES:
        order_status = "Confirmed"
    fulfilment_status = str(payload.get("fulfilment_status") or "Unfulfilled").strip()
    if fulfilment_status not in ALLOWED_FULFILMENT_STATUSES:
        fulfilment_status = "Unfulfilled"

    if order_status in ("Cancelled", "Refunded") and refund_amount == 0 and order_status == "Refunded":
        refund_amount = total
    effective_revenue = max(0.0, total - refund_amount) if order_status != "Cancelled" else 0.0
    effective_cost = 0.0 if order_status == "Cancelled" else cost_total
    net_profit = round(effective_revenue - effective_cost, 2)

    return {
        "items": normalized_items,
        "subtotal": round(subtotal, 2),
        "discount_amount": round(discount, 2),
        "shipping_charged": round(shipping, 2),
        "tax_amount": round(tax, 2),
        "total_amount": total,
        "production_cost_total": round(effective_cost, 2),
        "refund_amount": round(refund_amount, 2),
        "net_profit": net_profit,
        "order_status": order_status,
        "fulfilment_status": fulfilment_status,
    }


def parse_orders_csv(
    csv_text: str, products_by_name: dict[str, dict[str, Any]]
) -> list[dict[str, Any]]:
    raw = str(csv_text or "")
    if len(raw.encode("utf-8")) > MAX_CSV_BYTES:
        raise ValueError("Orders CSV exceeds the 2 MB upload limit.")
    if not raw.strip():
        raise ValueError("Uploaded CSV is empty.")

    reader = csv.DictReader(io.StringIO(raw))
    if not reader.fieldnames:
        raise ValueError("CSV header row is missing.")

    parsed: list[dict[str, Any]] = []
    for idx, row in enumerate(reader):
        if idx >= MAX_CSV_ROWS:
            raise ValueError(f"Orders CSV exceeds {MAX_CSV_ROWS} rows maximum.")
        norm = {str(k or "").strip().lower().replace(" ", "_"): str(v or "").strip() for k, v in row.items()}
        order_num = (
            norm.get("order_number")
            or norm.get("order_id")
            or norm.get("id")
            or norm.get("name")
            or ""
        )
        if not order_num:
            continue
        pname = norm.get("product_name") or norm.get("product") or norm.get("item") or "ACIDMART Piece"
        qty = max(1, int(float(norm.get("quantity") or norm.get("qty") or 1)))
        total_str = norm.get("total_amount") or norm.get("total") or norm.get("price") or norm.get("unit_price") or "0"
        unit_price_str = norm.get("unit_price") or ""
        try:
            total_val = float(total_str.replace("$", "").replace(",", ""))
        except ValueError:
            total_val = 0.0
        try:
            unit_val = float(unit_price_str.replace("$", "").replace(",", "")) if unit_price_str else safe_div(total_val, qty)
        except ValueError:
            unit_val = 0.0

        prod = products_by_name.get(pname.lower())
        parsed.append(
            {
                "order_number": order_num,
                "order_date": (norm.get("order_date") or norm.get("date") or norm.get("created_at") or datetime.utcnow().strftime("%Y-%m-%d"))[:10],
                "customer_name": norm.get("customer_name") or norm.get("customer") or "Imported Customer",
                "customer_email": norm.get("customer_email") or norm.get("email") or "",
                "order_status": norm.get("order_status") or norm.get("status") or "Confirmed",
                "fulfilment_status": norm.get("fulfilment_status") or norm.get("fulfillment_status") or "Unfulfilled",
                "discount_amount": float((norm.get("discount_amount") or norm.get("discount") or "0").replace("$", "") or 0),
                "shipping_charged": float((norm.get("shipping_charged") or norm.get("shipping") or "0").replace("$", "") or 0),
                "source_channel": norm.get("source_channel") or "CSV / Fourthwall Import",
                "data_source": "csv_import",
                "items": [
                    {
                        "product_id": prod["id"] if prod else None,
                        "product_name": pname,
                        "size": norm.get("size") or "L",
                        "quantity": qty,
                        "unit_price": round(unit_val, 2),
                        "unit_cost": float(prod["production_cost"]) if prod else 0.0,
                    }
                ],
            }
        )
    if not parsed:
        raise ValueError("No valid order rows found in CSV (need order_number/order_id column).")
    return parsed


# ── 2. CUSTOMER RELATIONSHIP MANAGEMENT (CRM) ────────────────────────────────
def derive_customer_segment(
    order_count: int, total_spend: float, last_purchase_date: str
) -> str:
    if order_count <= 0:
        return "Interested Prospect"
    dt = _parse_iso_date(last_purchase_date)
    if dt and (datetime.utcnow() - dt) > timedelta(days=90):
        return "Inactive"
    if total_spend >= 250.0 or order_count >= 3:
        return "High-Value"
    if order_count >= 2:
        return "Returning"
    return "First-Time"


def parse_customers_csv(csv_text: str) -> list[dict[str, Any]]:
    raw = str(csv_text or "")
    if len(raw.encode("utf-8")) > MAX_CSV_BYTES:
        raise ValueError("Customers CSV exceeds the 2 MB upload limit.")
    if not raw.strip():
        raise ValueError("Uploaded CSV is empty.")

    reader = csv.DictReader(io.StringIO(raw))
    if not reader.fieldnames:
        raise ValueError("CSV header row is missing.")

    rows: list[dict[str, Any]] = []
    for idx, row in enumerate(reader):
        if idx >= MAX_CSV_ROWS:
            raise ValueError(f"Customers CSV exceeds {MAX_CSV_ROWS} rows maximum.")
        norm = {str(k or "").strip().lower().replace(" ", "_"): str(v or "").strip() for k, v in row.items()}
        name = norm.get("customer_name") or norm.get("full_name") or norm.get("name") or ""
        email = norm.get("email") or norm.get("customer_email") or ""
        if not name and not email:
            continue
        if email:
            email = normalize_email(email)
        consent_raw = (norm.get("marketing_consent") or norm.get("consent") or "0").lower()
        consent = 1 if consent_raw in ("1", "true", "yes", "opted_in") else 0
        rows.append(
            {
                "customer_name": name or email.split("@")[0],
                "email": email,
                "phone": sanitize_phone(norm.get("phone") or norm.get("contact_number") or ""),
                "communication_pref": norm.get("communication_pref") or "Email",
                "marketing_consent": consent,
                "notes": norm.get("notes") or "",
                "data_source": "csv_import",
            }
        )
    if not rows:
        raise ValueError("No valid customer rows found in CSV.")
    return rows


# ── 3. CUSTOMER RETENTION ENGINE ──────────────────────────────────────────────
def generate_retention_campaign(
    payload: dict[str, Any],
    product: dict[str, Any] | None,
    brand_kit: dict[str, Any],
    all_products: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    brand = str(brand_kit.get("brand_name") or "ACIDMART").strip()
    website = str(brand_kit.get("website_url") or "https://acidmart.example.com").strip()
    ctype = str(payload.get("campaign_type") or "Thank-You").strip()
    segment = str(payload.get("target_segment") or "Returning").strip()
    offer = str(payload.get("offer_details") or "").strip()
    pname = str(product.get("name") or "latest ACIDMART drop").strip() if product else "latest ACIDMART drop"

    if ctype == "Thank-You":
        msg = (
            f"Thank you for backing {brand} and picking up {pname}. "
            f"Every garment is built for repeat wear—tag us in your fit check and check care notes before first wash."
        )
        loyalty_rule = "Award +1 Drop Point per completed order (tracked manually in CRM)."
    elif ctype == "New Collection":
        msg = (
            f"Early preview for {brand} {segment} collectors: {pname} is approaching release at {website}. "
            f"{offer or 'Priority catalog sizing window opens for opted-in members.'}"
        )
        loyalty_rule = "Early-access window for High-Value & Returning segments."
    elif ctype == "Product Recommendation":
        others = [p["name"] for p in (all_products or []) if not product or p["id"] != product.get("id")]
        rec_name = others[0] if others else pname
        msg = (
            f"Built to pair with your {pname}: explore {rec_name} from {brand}. "
            f"Same heavyweight architectural fit—see available sizing at {website}."
        )
        loyalty_rule = "Cross-sell based strictly on saved catalog pairings."
    elif ctype == "Returning Offer":
        offer_line = offer or "Private returning-collector appreciation code"
        msg = (
            f"Welcome back to {brand}. Because you belong to our {segment} community, here is your draft offer for {pname}: {offer_line}. "
            f"Redeem directly at {website}."
        )
        loyalty_rule = "Eligible after 2+ completed orders with active marketing consent."
    else:
        msg = (
            f"Quick fit & quality check from {brand}: how is {pname} holding up? "
            f"Share honest sizing or fabric notes so we can improve our next production batch."
        )
        loyalty_rule = "Log buyer reply inside Review Intelligence after explicit feedback response."

    recs = []
    if all_products:
        for p in all_products:
            if not product or p["id"] != product.get("id"):
                recs.append(
                    {
                        "product_id": p["id"],
                        "name": p["name"],
                        "clothing_type": p["clothing_type"],
                        "selling_price": p["selling_price"],
                        "pairing_reason": f"Complementary {p['clothing_type']} silhouette alongside {pname}.",
                    }
                )

    return {
        "campaign_type": ctype,
        "target_segment": segment,
        "offer_details": offer,
        "message_copy": msg,
        "loyalty_rule": loyalty_rule,
        "recommendations": recs[:4],
        "sending_notice": "Draft only — messages are never sent automatically without explicit authorization and verified marketing consent.",
    }


# ── 4. EMAIL MARKETING STUDIO ─────────────────────────────────────────────────
def generate_email_campaign_pack(
    payload: dict[str, Any], product: dict[str, Any] | None, brand_kit: dict[str, Any]
) -> dict[str, Any]:
    brand = str(brand_kit.get("brand_name") or "ACIDMART").strip()
    website = str(brand_kit.get("website_url") or "https://acidmart.example.com").strip()
    cta = str(payload.get("cta_text") or brand_kit.get("default_cta") or "SHOP THE DROP").strip()
    template_type = str(payload.get("template_type") or "Drop Announcement").strip()
    pname = str(product.get("name") or "ACIDMART Capsule Piece").strip() if product else "ACIDMART Capsule Piece"
    desc = str(product.get("description") or "").strip() if product else ""
    sizes = str(product.get("available_sizes") or "S, M, L, XL").strip() if product else "S, M, L, XL"
    prod_url = str(product.get("product_url") or website).strip() if product else website

    subject_lines = [
        f"{brand} | {pname} — {template_type}",
        f"Inside the Drop: {pname} ({sizes})",
        f"{brand} Studio Dispatch: {pname} Details & Sizing",
    ]
    preview_text = f"{pname} — heavyweight streetwear construction from {brand}."
    body = (
        f"## {brand} · {template_type.upper()}\n\n"
        f"**Featured Piece:** {pname}\n"
        f"{desc or 'Engineered in small batches with heavyweight textile weight and clean silhouette proportions.'}\n\n"
        f"**Available Sizing:** {sizes}\n\n"
        f"### Product Showcase\n"
        f"- Garment: {pname}\n"
        f"- Destination: {prod_url}\n"
        f"- Primary Action: [{cta}]({prod_url})\n\n"
        f"---\n"
        f"You are receiving this draft because you opted in to {brand} updates. "
        f"Reply UNSUBSCRIBE or update preferences anytime."
    )
    return {
        "template_type": template_type,
        "subject_lines": subject_lines,
        "subject_line": subject_lines[0],
        "preview_text": preview_text,
        "body_markdown": body,
        "cta_text": cta,
        "cta_url": prod_url,
    }


def filter_consented_subscribers(
    subscribers: list[dict[str, Any]], target_segment: str = "All Consented"
) -> list[dict[str, Any]]:
    eligible: list[dict[str, Any]] = []
    for sub in subscribers:
        if int(sub.get("unsubscribed") or 0) == 1:
            continue
        if int(sub.get("marketing_consent") or 0) != 1:
            continue
        if target_segment and target_segment != "All Consented":
            if str(sub.get("segment") or "").lower() != target_segment.lower():
                continue
        eligible.append(sub)
    return eligible


# ── 5. AUTOMATED BUSINESS WORKFLOWS ───────────────────────────────────────────
def evaluate_workflow_condition(
    condition: dict[str, Any], context: dict[str, Any]
) -> bool:
    if not condition:
        return True
    if "min_profit" in condition:
        profit = float(context.get("net_profit") or 0.0)
        if profit >= float(condition["min_profit"]):
            return False
    if "min_orders" in condition:
        orders_cnt = int(context.get("order_count") or 0)
        if orders_cnt < int(condition["min_orders"]):
            return False
    if "within_days" in condition:
        days_until = context.get("days_until_launch")
        if days_until is None or int(days_until) > int(condition["within_days"]) or int(days_until) < 0:
            return False
    if "min_order_total" in condition:
        total = float(context.get("total_amount") or 0.0)
        if total < float(condition["min_order_total"]):
            return False
    return True


# ── 6. PRODUCT & COLLECTION LAUNCH MANAGER ────────────────────────────────────
def compute_launch_readiness(payload: dict[str, Any]) -> dict[str, Any]:
    checklist = payload.get("checklist")
    if checklist is None and isinstance(payload.get("checklist_json"), str):
        try:
            checklist = json.loads(payload["checklist_json"])
        except ValueError:
            checklist = []
    checklist = checklist if isinstance(checklist, list) else []

    if len(checklist) == 0:
        checklist = [
            {"task": "Lock tech-pack & garment specifications", "done": False},
            {"task": "Shoot clean Front, Back & Macro detail photos", "done": False},
            {"task": "Approve unit economics in Offer & Pricing Lab", "done": bool(payload.get("pricing_approved"))},
            {"task": "Approve primary image & 9:16 Reels creatives", "done": bool(payload.get("creative_approved"))},
            {"task": "Verify Fourthwall product page title, size chart & UTM links", "done": False},
            {"task": "Schedule teaser & drop-day content calendar entries", "done": False},
        ]

    pricing_ok = bool(int(payload.get("pricing_approved") or 0))
    creative_ok = bool(int(payload.get("creative_approved") or 0))
    desc_ok = len(str(payload.get("product_description") or "").strip()) >= 25
    date_ok = bool(str(payload.get("launch_date") or "").strip())

    done_tasks = sum(1 for item in checklist if isinstance(item, dict) and item.get("done"))
    total_tasks = max(1, len(checklist))

    score = 0
    score += 25 if pricing_ok else 0
    score += 25 if creative_ok else 0
    score += 10 if desc_ok else 0
    score += 10 if date_ok else 0
    score += round((done_tasks / total_tasks) * 30)
    score = max(0, min(100, int(score)))

    return {
        "checklist": checklist,
        "readiness_score": score,
        "completed_tasks": done_tasks,
        "total_tasks": len(checklist),
    }


# ── 7. CUSTOMER SUPPORT INTELLIGENCE ──────────────────────────────────────────
SUPPORT_FAQS = [
    {
        "category": "Sizing & Fit",
        "question": "How do ACIDMART heavyweight hoodies and tees fit?",
        "answer": "Share exact chest/length garment measurements recorded on the Product Library / Fourthwall page rather than guessing.",
    },
    {
        "category": "Delivery Status",
        "question": "When will my order ship?",
        "answer": "Quote only the current recorded fulfilment status and confirmed carrier tracking details if available.",
    },
    {
        "category": "Refund Enquiry",
        "question": "Can I return or exchange my item?",
        "answer": "Cite only the store's published return/refund policy entered in Policy Notes; never promise an unapproved refund.",
    },
]


def generate_support_suggestion(
    ticket: dict[str, Any],
    order: dict[str, Any] | None,
    brand_kit: dict[str, Any],
) -> str:
    brand = str(brand_kit.get("brand_name") or "ACIDMART").strip()
    cname = str(ticket.get("customer_name") or "there").strip()
    cat = str(ticket.get("category") or "General").strip()
    policy = str(ticket.get("policy_notes") or "").strip()

    order_facts = ""
    if order:
        order_facts = (
            f"Recorded Order {order['order_number']} ({order['order_date']}): "
            f"Order Status = {order['order_status']}, Fulfilment Status = {order['fulfilment_status']}."
        )
    elif ticket.get("order_number"):
        order_facts = (
            f"Order reference {ticket['order_number']} was provided, but no matching order record exists in local Studio Orders yet."
        )

    if cat == "Delivery Status":
        core = (
            f"{order_facts or 'We are checking your shipment details manually with our fulfilment queue.'}\n"
            "Note: We can confirm exact carrier dates only once a tracking number is posted in our order log."
        )
    elif cat == "Refund Enquiry":
        core = (
            f"{order_facts or 'Thank you for sharing your order reference.'}\n"
            + (
                f"Applicable Policy Summary: {policy}"
                if policy
                else "Pending Review: Refund eligibility will be confirmed by a team member against store policy—no refund has been issued yet."
            )
        )
    elif cat == "Sizing & Fit":
        core = (
            "Please share your height/preferred fit and which garment you ordered so we can match against our confirmed garment spec table."
        )
    else:
        core = (
            f"We have logged your enquiry under {cat}. "
            + (order_facts if order_facts else "Our support desk is reviewing the details provided.")
        )

    return f"Hi {cname},\n\nThanks for reaching out to {brand} Support.\n\n{core}\n\nBest,\n{brand} Support Desk"


# ── 8. BUSINESS GROWTH INTELLIGENCE ───────────────────────────────────────────
def compute_growth_intelligence(snapshot: dict[str, Any]) -> dict[str, Any]:
    orders = snapshot.get("orders") or []
    customers = snapshot.get("customers") or []
    perf = snapshot.get("performance_records") or []
    campaigns = snapshot.get("campaigns") or []
    products = snapshot.get("products") or []
    launches = snapshot.get("collection_launches") or []
    attribution = snapshot.get("attribution_records") or []

    active_orders = [o for o in orders if o.get("order_status") != "Cancelled"]
    total_orders = len(active_orders)
    actual_revenue = round(sum(max(0.0, float(o.get("total_amount") or 0) - float(o.get("refund_amount") or 0)) for o in active_orders), 2)
    actual_order_profit = round(sum(float(o.get("net_profit") or 0) for o in active_orders), 2)
    aov = round(safe_div(actual_revenue, total_orders), 2)

    perf_spend = sum(float(r.get("spend") or 0) for r in perf)
    attr_spend = sum(float(r.get("ad_spend") or 0) for r in attribution)
    marketing_spend = round(perf_spend + attr_spend, 2)

    total_customers = len(customers)
    repeat_customers = sum(1 for c in customers if int(c.get("order_count") or 0) >= 2)
    buyer_customers = sum(1 for c in customers if int(c.get("order_count") or 0) >= 1)
    repeat_rate_pct = round(safe_div(repeat_customers, max(1, buyer_customers)) * 100.0, 1) if buyer_customers > 0 else 0.0

    # Revenue growth comparing older half vs newer half of recorded orders by date
    sorted_orders = sorted(active_orders, key=lambda o: str(o.get("order_date") or ""))
    revenue_growth_pct: float | None = None
    profit_growth_pct: float | None = None
    growth_status = "insufficient_history"
    if len(sorted_orders) >= 2:
        mid = len(sorted_orders) // 2
        prev_slice = sorted_orders[:mid]
        curr_slice = sorted_orders[mid:]
        prev_rev = sum(max(0.0, float(o.get("total_amount") or 0) - float(o.get("refund_amount") or 0)) for o in prev_slice)
        curr_rev = sum(max(0.0, float(o.get("total_amount") or 0) - float(o.get("refund_amount") or 0)) for o in curr_slice)
        prev_prof = sum(float(o.get("net_profit") or 0) for o in prev_slice)
        curr_prof = sum(float(o.get("net_profit") or 0) for o in curr_slice)
        if prev_rev > 0:
            revenue_growth_pct = round(((curr_rev - prev_rev) / prev_rev) * 100.0, 1)
            growth_status = "computed_from_orders"
        if prev_prof != 0:
            profit_growth_pct = round(((curr_prof - prev_prof) / abs(prev_prof)) * 100.0, 1)

    # Product performance breakdown from order items + catalog
    prod_perf: dict[str, dict[str, Any]] = {}
    for item in snapshot.get("order_items") or []:
        name = str(item.get("product_name") or "Product")
        bucket = prod_perf.setdefault(name, {"product_name": name, "units_sold": 0, "revenue": 0.0, "profit": 0.0})
        bucket["units_sold"] += int(item.get("quantity") or 0)
        bucket["revenue"] += float(item.get("line_total") or 0)
        bucket["profit"] += float(item.get("line_profit") or 0)

    top_products = sorted(prod_perf.values(), key=lambda x: x["revenue"], reverse=True)[:5]

    opportunities: list[str] = []
    warnings: list[str] = []
    priorities: list[str] = []

    if total_orders == 0:
        warnings.append("No recorded customer orders yet—import CSV orders or record store orders to unlock AOV and repeat-rate analysis.")
        priorities.append("Log or CSV-import initial customer orders to link ad spend directly with realised order margin.")
    else:
        if repeat_rate_pct < 20.0:
            opportunities.append(
                f"Repeat purchase rate is {repeat_rate_pct}%. Launch a consented Returning Offer or Product Recommendation campaign for {buyer_customers} past buyers."
            )
        if aov > 0:
            opportunities.append(f"Current recorded AOV is ${aov:.2f}. Test 2-piece capsule bundles in Offer & Pricing Lab to lift basket margin.")

    if marketing_spend > 0 and actual_revenue == 0:
        warnings.append(f"${marketing_spend:.2f} in ad expenditure is logged without matched Store Order revenue yet.")

    inactive_count = sum(1 for c in customers if c.get("segment") == "Inactive")
    if inactive_count > 0:
        opportunities.append(f"{inactive_count} customer(s) are in Inactive (>90 days). Queue a consented re-engagement drop preview.")

    unconsented_count = sum(1 for c in customers if int(c.get("marketing_consent") or 0) == 0 and c.get("email"))
    if unconsented_count > 0:
        priorities.append(f"{unconsented_count} CRM profile(s) lack email marketing consent—keep excluded from email sends until opted in.")

    low_margin_catalog = [p for p in products if float(p.get("profit_margin") or 0) < 40.0]
    if low_margin_catalog:
        warnings.append(f"{len(low_margin_catalog)} catalog product(s) have gross margin under 40%—review pricing before scaling paid ads.")

    if not priorities:
        priorities.append("Keep recording UTM-tagged orders and weekly creative snapshots so Growth Intel compares real period deltas.")

    return {
        "actual_metrics": {
            "total_orders": total_orders,
            "total_customers": total_customers,
            "repeat_customers": repeat_customers,
            "repeat_purchase_rate_pct": repeat_rate_pct,
            "average_order_value": aov,
            "recorded_order_revenue": actual_revenue,
            "recorded_order_profit": actual_order_profit,
            "marketing_expenditure": marketing_spend,
            "revenue_growth_pct": revenue_growth_pct,
            "profit_growth_pct": profit_growth_pct,
            "growth_status": growth_status,
            "active_campaigns": sum(1 for c in campaigns if c.get("status") == "Active"),
            "collection_launches_count": len(launches),
        },
        "top_products": top_products,
        "collection_performance": [
            {
                "collection_name": l["collection_name"],
                "launch_date": l["launch_date"],
                "readiness_score": l["readiness_score"],
                "actual_revenue": l["actual_revenue"],
                "actual_units": l["actual_units"],
                "status": l["status"],
            }
            for l in launches
        ],
        "opportunities": opportunities,
        "weakness_warnings": warnings,
        "marketing_priorities": priorities,
        "data_transparency_note": "Order revenue, AOV, repeat rate, and profit are calculated exclusively from stored Orders, Customers, and Performance logs. Growth percentages report 'insufficient_history' until at least 2 dated orders exist.",
    }
