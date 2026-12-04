"""Deterministic product profiling: the explainable half of the 'smart description'.

It reads only the normalized product and outputs scores + an archetype. The AI layer
(spec.py) may rewrite copy and reorder sections, but never overrides these facts.
"""
from __future__ import annotations

import colorsys
import math
from typing import Any

ARCHETYPES = {
    # considered purchase, technical → cinematic, immersive, reassuring
    "expedition": {"accent": "#D9B88F", "accent2": "#5E7B52", "mood": "terrain", "motion": "cinematic", "density": "airy", "hero": "immersive"},
    # impulse / consumable → fast, punchy, one-tap buying
    "sprint": {"accent": "#C6FF3D", "accent2": "#4F5BFF", "mood": "electric", "motion": "snappy", "density": "compact", "hero": "punch"},
    # in-between
    "balanced": {"accent": "#4FD1C5", "accent2": "#F2994A", "mood": "flow", "motion": "smooth", "density": "regular", "hero": "split"},
}


def _clamp(x: float) -> float:
    return max(0.0, min(1.0, x))


def _usable_accent(hex_color: str) -> str | None:
    """Use the product's own colour as accent when it is not black/white/grey."""
    try:
        h = hex_color.lstrip("#")
        r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    except (ValueError, IndexError):
        return None
    _, l, s = colorsys.rgb_to_hls(r, g, b)
    return hex_color if s > 0.18 and 0.25 < l < 0.9 else None


# rough rates, only used to put foreign-currency prices in the right tier
FX_TO_EUR = {"EUR": 1.0, "TND": 0.30, "MAD": 0.092, "USD": 0.92, "GBP": 1.17, "CHF": 1.05, "CAD": 0.67}


def _money(v: float, cur: str) -> str:
    n = f"{v:.2f}".rstrip("0").rstrip(".")
    return f"€{n}" if cur == "EUR" else f"{n} {cur}"


def profile(p: dict[str, Any]) -> dict[str, Any]:
    price = p["price"]["min"] or 0
    currency = (p["price"].get("currency") or "EUR").upper()
    eur = price * FX_TO_EUR.get(currency, 1.0)       # tiers are defined in euros (decathlon.tn → TND, …)
    tier = "impulse" if eur < 25 else "considered" if eur < 250 else "investment"

    technicality = _clamp(
        min(len(p["functionalities"]), 14) / 14 * 0.4
        + min(len(p["benefits"]), 6) / 6 * 0.15
        + (0.15 if len(p["labTests"]) > 200 else 0.07 if p["labTests"] else 0)
        + (0.1 if p["notice"] else 0)
        + (0.08 if p["usageRestriction"] else 0)
        + (0.12 if p["sizeChart"] else 0)
    )
    count = (p["rating"] or {}).get("count") or 0
    value = (p["rating"] or {}).get("value") or 0
    social = _clamp(math.log10(count + 1) / 4 * (value / 5 if value else 0.5))
    category = "apparel" if p["parentNature"].upper() == "HABILLEMENT" or p["group1"].lower() == "textile" else "gear"
    colors = len({m["colorHex"] for m in p["models"]})
    sizes = len({s["label"] for m in p["models"] for s in m["sizes"]})
    multipack = bool(p["price"]["itemQuantity"] and p["price"]["itemQuantity"] > 1)

    if tier == "investment" or technicality >= 0.62:
        archetype = "expedition"
    elif tier == "impulse" and technicality < 0.45:
        archetype = "sprint"
    else:
        archetype = "balanced"

    base = dict(ARCHETYPES[archetype])
    own = _usable_accent(p["models"][0]["colorHex"]) if p["models"] else None
    if own:
        base["accent"] = own

    return {
        "archetype": archetype,
        "priceTier": tier,
        "price": price,
        "currency": currency,
        "technicality": round(technicality, 2),
        "socialProof": round(social, 2),
        "reviewCount": count,
        "rating": value,
        "category": category,
        "colors": colors,
        "sizes": sizes,
        "multipack": multipack,
        "eco": bool(p["climate"]),
        "sportsCount": len(p["sports"]) + len(p["activities"]),
        "discount": p["price"]["discountRate"],
        "theme": base,
    }


REASONS = {
    "tier": {
        "fr": {"impulse": "Prix de {price} → achat d'impulsion : on va droit au but.",
               "considered": "Prix de {price} → achat réfléchi : on rassure et on compare.",
               "investment": "Prix de {price} → investissement : on prend le temps, on démontre."},
        "en": {"impulse": "{price} price → impulse buy: get straight to the point.",
               "considered": "{price} price → considered purchase: reassure and compare.",
               "investment": "{price} price → investment: take time, prove every claim."},
    },
    "tech_hi": {"fr": "Technicité {t:.0%} ({n} blocs techniques) → explorateur de specs mis en avant.",
                "en": "Technicality {t:.0%} ({n} technical blocks) → spec explorer brought forward."},
    "tech_lo": {"fr": "Technicité {t:.0%} → pas de jargon, bénéfices concrets.",
                "en": "Technicality {t:.0%} → no jargon, concrete benefits."},
    "social": {"fr": "{c} avis à {v}/5 → la preuve sociale devient un argument central.",
               "en": "{c} reviews at {v}/5 → social proof becomes a headline argument."},
    "sizechart": {"fr": "Grille de tailles détectée dans la fiche → assistant « quelle taille pour moi ? ».",
                  "en": "Size chart found in the data → “which size fits me?” assistant."},
    "multipack": {"fr": "Vendu en lot de {q} → achat en un geste, quantité mise en avant.",
                  "en": "Sold as a pack of {q} → one-tap buying, quantity front and centre."},
    "eco": {"fr": "Empreinte carbone disponible ({kg} kg CO₂e) → carte d'impact affichée.",
            "en": "Carbon footprint available ({kg} kg CO₂e) → impact card shown."},
    "guarantee": {"fr": "Garantie longue → rassurer sur la durée.",
                  "en": "Long warranty → reassure about durability."},
    "sports": {"fr": "Polyvalent : {n} sports → nuage de pratiques.",
               "en": "Versatile: {n} sports → practice cloud."},
    "accent": {"fr": "Couleur du produit ({hex}) reprise comme couleur d'accent de la page.",
               "en": "Product colour ({hex}) reused as the page accent."},
    "persona": {
        "fr": {"beginner": "Profil débutant → taille et usage d'abord, specs ensuite.",
               "expert": "Profil expert → fiche technique, tests labo et chiffres d'abord.",
               "gift": "Profil cadeau → garantie, choix de taille et avis d'abord."},
        "en": {"beginner": "Beginner profile → size and usage first, specs later.",
               "expert": "Expert profile → specs, lab tests and numbers first.",
               "gift": "Gift profile → warranty, size help and reviews first."},
    },
}


def reasons(p: dict, prof: dict, persona: str, lang: str) -> list[str]:
    lang = lang if lang in ("fr", "en") else "en"
    out = [REASONS["tier"][lang][prof["priceTier"]].format(price=_money(prof["price"], prof.get("currency", "EUR")))]
    if prof["technicality"] >= 0.5:
        out.append(REASONS["tech_hi"][lang].format(t=prof["technicality"], n=len(p["functionalities"])))
    else:
        out.append(REASONS["tech_lo"][lang].format(t=prof["technicality"]))
    if prof["reviewCount"] >= 500:
        out.append(REASONS["social"][lang].format(c=f"{prof['reviewCount']:,}".replace(",", " "), v=prof["rating"]))
    if p["sizeChart"]:
        out.append(REASONS["sizechart"][lang])
    if prof["multipack"]:
        out.append(REASONS["multipack"][lang].format(q=p["price"]["itemQuantity"]))
    if p["climate"]:
        out.append(REASONS["eco"][lang].format(kg=round(p["climate"].get("total", 0), 2)))
    if (p["guarantee"]["years"] or 0) >= 2 or "vie" in p["guarantee"]["text"].lower():
        out.append(REASONS["guarantee"][lang])
    if prof["sportsCount"] >= 6:
        out.append(REASONS["sports"][lang].format(n=prof["sportsCount"]))
    if p["models"] and _usable_accent(p["models"][0]["colorHex"]):
        out.append(REASONS["accent"][lang].format(hex=p["models"][0]["colorHex"]))
    if persona in ("beginner", "expert", "gift"):
        out.append(REASONS["persona"][lang][persona])
    return out
