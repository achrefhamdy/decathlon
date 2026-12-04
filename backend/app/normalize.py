"""Turn a raw Decathlon product JSON (the challenge format) into a clean view model.

Tolerant by design: any missing field is simply absent, so uploaded or AI-generated
products with partial data still render.
"""
from __future__ import annotations

import html
import re
from typing import Any

SIZE_CHART_RE = re.compile(r"^\s*(XXS|XS|S|M|L|XL|XXL|XXXL|\d{2,3})\s*:\s*(\d{2,3})\s*[-–à]\s*(\d{2,3})\s*cm", re.I | re.M)
COMPOSITION_RE = re.compile(r"(\d+(?:[.,]\d+)?)\s*%\s*([A-Za-zÀ-ÿ' -]+?)(?=,|$|\n)")
YEARS_RE = re.compile(r"^\s*(\d{1,2})\b")


def _list(v: Any) -> list:
    return v if isinstance(v, list) else []


def _str(v: Any) -> str:
    return v.strip() if isinstance(v, str) else ""


def _num(v: Any) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def strip_html(text: str) -> list[str]:
    text = re.sub(r"<\s*(br|/p|/li|/h\d)\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    return [p.strip() for p in text.split("\n") if p.strip()]


def parse_composition(text: str) -> list[dict]:
    if ":" in text:
        text = text.split(":", 1)[1]
    parts = [{"material": m.strip().capitalize(), "pct": float(p.replace(",", "."))} for p, m in COMPOSITION_RE.findall(text)]
    return sorted(parts, key=lambda x: -x["pct"])


def parse_size_chart(functionalities: list[dict]) -> list[dict]:
    for f in functionalities:
        rows = SIZE_CHART_RE.findall(f.get("value", ""))
        if len(rows) >= 2:
            return [{"size": s.upper(), "min": int(a), "max": int(b)} for s, a, b in rows]
    return []


def normalize(raw: dict[str, Any], pid: str, source: str) -> dict[str, Any]:
    models_raw = _list(raw.get("models"))
    models, all_prices, previous, discount = [], [], [], []
    currency, discount_end, item_qty, per_unit = "EUR", None, None, None
    any_online = False

    for m in models_raw:
        if not isinstance(m, dict):
            continue
        color = (_list(m.get("colors")) or [{}])[0]
        media_items = [i for i in _list(((m.get("medias") or {}).get("images") or {}).get("product")) if isinstance(i, dict) and i.get("url")]
        images = [i["url"] for i in media_items]
        image_meta = [{"label": _str((i.get("media") or {}).get("label")), "credit": i.get("credit")} for i in media_items]
        sizes = []
        for s in _list(m.get("skus")):
            if not isinstance(s, dict):
                continue
            price = _num(s.get("price"))
            if price is not None:
                all_prices.append(price)
            if _num(s.get("previousPrice")):
                previous.append(_num(s["previousPrice"]))
            if _num(s.get("discountRate")):
                discount.append(_num(s["discountRate"]))
            currency = s.get("currency") or currency
            discount_end = s.get("discountEndDate") or discount_end
            item_qty = s.get("itemQuantity") or item_qty
            per_unit = _num(s.get("pricePerUnit")) or per_unit
            available = bool(s.get("availableOnline", s.get("availability", True))) and not s.get("outOfStock")
            any_online = any_online or available
            sizes.append({
                "label": _str(s.get("sizeValueLabel") or s.get("size")) or "U",
                "order": int(_num(s.get("sizeValueSortOrder")) or 0),
                "available": available,
                "price": price,
                "previousPrice": _num(s.get("previousPrice")),
            })
        sizes.sort(key=lambda x: x["order"])
        models.append({
            "id": str(m.get("modelId", len(models))),
            "label": _str(m.get("webLabel")),
            "colorLabel": _str(color.get("colorLabel")) or "—",
            "colorHex": color.get("colorHexa") or "#888888",
            "images": images,
            "imageMeta": image_meta,
            "composition": parse_composition(_str(m.get("composition"))),
            "compositionText": _str(m.get("composition")),
            "url": f"https://www.decathlon.fr/{m['url']}" if _str(m.get("url")) else None,
            "available": any(s["available"] for s in sizes) if sizes else bool(m.get("availableOnline")),
            "sizes": sizes,
        })

    # Prefer a model that is in stock as the default one.
    models.sort(key=lambda m: not m["available"])

    functionalities = [
        {"title": _str(f.get("functionalityTitle")).capitalize(), "value": _str(f.get("functionalityValue"))}
        for f in _list(raw.get("functionalities")) if isinstance(f, dict)
    ]
    guarantee_text = _str(raw.get("guarantee"))
    gy = YEARS_RE.match(guarantee_text)
    climate = raw.get("climateImpactKgCO2e") if isinstance(raw.get("climateImpactKgCO2e"), dict) else None
    reviews = raw.get("reviews") if isinstance(raw.get("reviews"), dict) else None
    weight = _str(raw.get("communicationWeight"))

    title = models[0]["label"] if models and models[0]["label"] else _str(raw.get("webLabel")) or _str(raw.get("natureLabel")) or "Produit"

    return {
        "id": pid,
        "source": source,
        "generated": bool(raw.get("_generated")),
        "mediaSource": (raw.get("_media") or {}).get("source"),
        "clipPage": (raw.get("_clip") or {}).get("page"),
        "era": raw.get("_era"),
        "title": title,
        "brand": _str(raw.get("brandLabel")) or "DECATHLON",
        "brandLogo": raw.get("brandLogoUrl"),
        "nature": _str(raw.get("natureLabel")),
        "group1": _str((raw.get("productNatureGroupLevel1") or {}).get("label")),
        "group2": _str((raw.get("productNatureGroupLevel2") or {}).get("label")),
        "parentNature": _str(raw.get("parentProductNatureLabel")),
        "catchline": _str(raw.get("catchline")),
        "designedFor": _str(raw.get("designedFor")),
        "description": strip_html(_str(raw.get("description"))),
        "price": {
            "min": min(all_prices) if all_prices else None,
            "max": max(all_prices) if all_prices else None,
            "previous": max(previous) if previous else None,
            "discountRate": max(discount) if discount else None,
            "discountEnd": discount_end,
            "currency": currency,
            "itemQuantity": item_qty,
            "perUnit": per_unit,
        },
        "rating": {"value": _num(reviews.get("notation")), "count": int(_num(reviews.get("count")) or 0)} if reviews else None,
        "models": models,
        "availableOnline": any_online,
        "benefits": [
            {"label": _str(b.get("productBenefitLabel")), "value": _str(b.get("productBenefitValue"))}
            for b in _list(raw.get("productBenefits")) if isinstance(b, dict)
        ],
        "functionalities": functionalities,
        "sizeChart": parse_size_chart([{"value": f["value"]} for f in functionalities]),
        "guarantee": {"years": int(gy.group(1)) if gy else None, "text": guarantee_text[gy.end():].strip() if gy else guarantee_text},
        "care": {
            "symbols": [_str(c.get("careSymbolLabel")) for c in _list(raw.get("careSymbols")) if isinstance(c, dict)],
            "maintenance": _str(raw.get("maintenanceAdv")),
            "storage": _str(raw.get("storageAdv")),
        },
        "labTests": _str(raw.get("labTests")),
        "usageRestriction": _str(raw.get("usageRestriction")),
        "notice": raw.get("notice") if isinstance(raw.get("notice"), str) else None,
        "climate": {k: round(float(v), 3) for k, v in climate.items() if _num(v) is not None} if climate else None,
        "sports": [_str(s.get("sportLabel")) for s in _list(raw.get("sports")) if isinstance(s, dict) and s.get("sportLabel")],
        "activities": [_str(s.get("name")) for s in _list(raw.get("sportActivities")) if isinstance(s, dict) and s.get("name")],
        "weight": weight,
        "genders": [_str(g.get("genderLabel")).capitalize() for g in _list(raw.get("genders")) if isinstance(g, dict)],
    }


def looks_like_product(raw: Any) -> str | None:
    """Return an error message when the JSON cannot be a Decathlon product."""
    if not isinstance(raw, dict):
        return "The file must contain one JSON object (a product)."
    models = raw.get("models")
    if not isinstance(models, list) or not models:
        return "Missing a non-empty 'models' array — is this a Decathlon product JSON?"
    if not any(isinstance(m, dict) and (m.get("webLabel") or m.get("skus")) for m in models):
        return "No model has a 'webLabel' or 'skus'."
    return None
