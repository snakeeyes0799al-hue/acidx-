from __future__ import annotations

from dataclasses import dataclass
from typing import Any


def safe_div(numerator: float, denominator: float, default: float = 0.0) -> float:
    """Divide safely without ZeroDivisionError."""
    if denominator is None or abs(float(denominator)) < 1e-12:
        return default
    return float(numerator) / float(denominator)


def calculate_ad_metrics(
    impressions: int,
    clicks: int,
    conversions: int,
    spend: float,
    revenue: float,
) -> dict[str, float]:
    """Compute core advertising metrics with zero-safe division."""
    imp = max(0, int(impressions or 0))
    clk = max(0, int(clicks or 0))
    conv = max(0, int(conversions or 0))
    ad_spend = max(0.0, float(spend or 0.0))
    rev = max(0.0, float(revenue or 0.0))

    ctr = safe_div(clk, imp) * 100.0
    conversion_rate = safe_div(conv, clk) * 100.0
    cpc = safe_div(ad_spend, clk)
    cpa = safe_div(ad_spend, conv)
    roas = safe_div(rev, ad_spend)

    return {
        "impressions": imp,
        "clicks": clk,
        "conversions": conv,
        "spend": round(ad_spend, 2),
        "revenue": round(rev, 2),
        "ctr": round(ctr, 2),
        "conversion_rate": round(conversion_rate, 2),
        "cpc": round(cpc, 2),
        "cpa": round(cpa, 2),
        "roas": round(roas, 2),
    }


@dataclass
class ProfitCalculationResult:
    gross_profit_per_unit: float
    net_contribution_per_sale_before_ads: float
    total_ad_cost: float
    break_even_ad_cost_per_sale: float
    cac: float
    net_profit_after_ads: float
    roas: float
    break_even_roas: float
    warnings: list[str]

    def to_dict(self) -> dict[str, Any]:
        return {
            "gross_profit_per_unit": round(self.gross_profit_per_unit, 2),
            "net_contribution_per_sale_before_ads": round(
                self.net_contribution_per_sale_before_ads, 2
            ),
            "total_ad_cost": round(self.total_ad_cost, 2),
            "break_even_ad_cost_per_sale": round(self.break_even_ad_cost_per_sale, 2),
            "cac": round(self.cac, 2),
            "net_profit_after_ads": round(self.net_profit_after_ads, 2),
            "roas": round(self.roas, 2),
            "break_even_roas": round(self.break_even_roas, 2),
            "warnings": self.warnings,
        }


def calculate_profitability(
    selling_price: float,
    production_cost: float,
    platform_fees: float,
    shipping_absorbed: float,
    other_variable_costs: float,
    ad_spend: float,
    sales_count: int,
) -> dict[str, Any]:
    """Calculate ACIDMART drop profitability, break-even ROAS, and loss warnings."""
    price = max(0.0, float(selling_price or 0.0))
    prod = max(0.0, float(production_cost or 0.0))
    fees = max(0.0, float(platform_fees or 0.0))
    ship = max(0.0, float(shipping_absorbed or 0.0))
    other = max(0.0, float(other_variable_costs or 0.0))
    spend = max(0.0, float(ad_spend or 0.0))
    sales = max(0, int(sales_count or 0))

    gross_unit = price - prod
    net_contrib = price - (prod + fees + ship + other)
    break_even_ad_per_sale = max(0.0, net_contrib)
    total_revenue = price * sales
    cac = safe_div(spend, sales)
    net_profit = (net_contrib * sales) - spend
    roas = safe_div(total_revenue, spend)
    break_even_roas = safe_div(price, net_contrib) if net_contrib > 0 else 0.0

    warnings: list[str] = []
    if net_contrib <= 0:
        warnings.append(
            "Unit economics warning: variable costs equal or exceed selling price before any ad spend."
        )
    if spend > 0 and sales == 0:
        warnings.append(
            "Zero recorded purchases against active ad spend—do not scale budget based on impressions or engagement alone."
        )
    elif spend > 0 and net_profit < 0:
        warnings.append(
            f"Campaign is currently losing {abs(net_profit):.2f}. CAC ({cac:.2f}) exceeds unit contribution ({net_contrib:.2f})."
        )
    if break_even_roas > 0 and roas > 0 and roas < break_even_roas:
        warnings.append(
            f"ROAS ({roas:.2f}x) is below Break-Even ROAS ({break_even_roas:.2f}x)."
        )

    return ProfitCalculationResult(
        gross_profit_per_unit=gross_unit,
        net_contribution_per_sale_before_ads=net_contrib,
        total_ad_cost=spend,
        break_even_ad_cost_per_sale=break_even_ad_per_sale,
        cac=cac,
        net_profit_after_ads=net_profit,
        roas=roas,
        break_even_roas=break_even_roas,
        warnings=warnings,
    ).to_dict()
