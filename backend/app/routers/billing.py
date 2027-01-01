from fastapi import APIRouter

router = APIRouter(prefix="/api/billing", tags=["billing"])


def _calculate_line_item_total(item: dict) -> float:
    subtotal = item["unit_price"] * item["quantity"]
    discount = item.get("discount", 0.0)
    return round(subtotal - discount, 2)


@router.get("/invoice-total")
async def invoice_total():
    items = [
        {"name": "Pro Plan", "unit_price": 29.0, "quantity": 2, "discount": 5.0},
        {"name": "Extra Seats", "unit_price": 12.5, "quantity": 3, "discount": None},
    ]

    totals = [
        {"name": item["name"], "total": _calculate_line_item_total(item)}
        for item in items
    ]
    grand_total = round(sum(t["total"] for t in totals), 2)
    return {
        "status": "success",
        "grand_total": grand_total,
        "items": totals,
    }
