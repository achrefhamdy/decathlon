"""PageSpec = the plan the frontend renders: theme, hero copy, ordered sections, CTA, reasons.

Two engines:
  * rules  — deterministic, instant, always available (also the fallback);
  * AI     — an LLM rewrites copy & re-orders sections, constrained to the registry
             and grounded in the product's own facts. Invalid output → rules fallback.
"""
from __future__ import annotations

import json
import re
import uuid
from typing import Any

from pydantic import BaseModel, Field, ValidationError

from . import llm, profiler

PERSONAS = ("auto", "beginner", "expert", "gift")

# Section registry: when a section is available, and what it does (shown to the LLM).
REGISTRY: dict[str, tuple[Any, str]] = {
    "story":       (lambda p: p["designedFor"] or p["description"], "who it is for and the product story"),
    "viewer3d":    (lambda p: len({u for m in p["models"] for u in m["images"]}) >= 3, "interactive 3D studio to orbit the product photos"),
    "specs":       (lambda p: len(p["functionalities"]) >= 2, "interactive explorer of technical feature blocks"),
    "sizeAdvisor": (lambda p: p["sizeChart"] or len({s["label"] for m in p["models"] for s in m["sizes"]}) >= 2, "helps pick the right size"),
    "benefits":    (lambda p: p["benefits"], "key benefits grid"),
    "reviews":     (lambda p: p["rating"] and p["rating"]["count"] > 0, "rating and number of reviews (social proof)"),
    "lookbook":    (lambda p: len(p["models"]) >= 2, "all colour variants side by side"),
    "guarantee":   (lambda p: p["guarantee"]["years"] or p["guarantee"]["text"], "warranty timeline"),
    "labTests":    (lambda p: p["labTests"], "lab and field tests performed"),
    "care":        (lambda p: p["care"]["symbols"] or p["care"]["maintenance"], "care, washing and storage"),
    "eco":         (lambda p: p["climate"], "carbon footprint breakdown"),
    "sports":      (lambda p: p["sports"] or p["activities"], "sports and activities it suits"),
    "composition": (lambda p: any(m["composition"] for m in p["models"]), "materials breakdown"),
    "usage":       (lambda p: p["usageRestriction"], "usage limits / safety"),
    "manual":      (lambda p: p["notice"], "link to the user manual"),
}

ORDER = {
    "expedition": ["story", "viewer3d", "specs", "sizeAdvisor", "benefits", "guarantee", "labTests", "reviews", "usage", "care", "manual", "composition", "lookbook", "sports", "eco"],
    "sprint":     ["benefits", "viewer3d", "reviews", "sports", "lookbook", "sizeAdvisor", "eco", "composition", "care", "labTests", "story", "guarantee", "specs", "usage", "manual"],
    "balanced":   ["benefits", "viewer3d", "story", "sizeAdvisor", "reviews", "specs", "lookbook", "guarantee", "care", "eco", "sports", "composition", "labTests", "usage", "manual"],
}
PERSONA_FIRST = {
    "beginner": ["story", "sizeAdvisor", "benefits", "care"],
    "expert": ["specs", "benefits", "labTests", "composition"],
    "gift": ["guarantee", "sizeAdvisor", "reviews", "lookbook"],
}
# The national theme: a museum of 2006 → 2046. Every page is exhibited in one design era.
ERAS = ["2006", "2016", "2026", "2036", "2046"]
SEED_ERA = {"seed-velo": "2036", "seed-chaussettes": "2006"}


def era_for(p: dict) -> str:
    if p.get("era") in ERAS:
        return p["era"]
    if p["id"] in SEED_ERA:
        return SEED_ERA[p["id"]]
    return ERAS[sum(map(ord, p["id"])) % len(ERAS)]


TONE = {"expedition": "expert", "sprint": "punchy", "balanced": "friendly"}
PERSONA_TONE = {"beginner": "friendly", "expert": "expert", "gift": "warm"}


def available_sections(p: dict) -> list[str]:
    return [k for k, (check, _) in REGISTRY.items() if check(p)]


def _short_title(p: dict) -> str:
    title = p["title"]
    if p["models"]:
        title = re.sub(r"\b" + re.escape(p["models"][0]["colorLabel"]) + r"\w*\b", "", title, flags=re.I)
    return re.sub(r"\s{2,}", " ", title).strip(" ,-")


def rules_spec(p: dict, prof: dict, persona: str, lang: str) -> dict:
    arch = prof["archetype"]
    avail = set(available_sections(p))
    order = [s for s in ORDER[arch] if s in avail]
    if persona in PERSONA_FIRST:
        first = [s for s in PERSONA_FIRST[persona] if s in avail]
        order = first + [s for s in order if s not in first]

    catch_first = re.split(r"(?<=[?.!])\s|\n", p["catchline"])[0] if p["catchline"] else ""
    if arch == "expedition" and catch_first and len(catch_first) <= 80:
        headline, subline = catch_first, p["catchline"][len(catch_first):].strip() or p["designedFor"]
    else:
        headline, subline = _short_title(p), p["designedFor"] or p["catchline"]

    theme = dict(prof["theme"])
    if persona == "expert":
        theme["density"] = "compact"
    return {
        "archetype": arch,
        "era": era_for(p),
        "persona": persona,
        "lang": lang,
        "tone": PERSONA_TONE.get(persona, TONE[arch]),
        "theme": theme,
        "hero": {
            "variant": theme["hero"],
            "eyebrow": f"{p['brand']} · {p['nature'] or p['group2']}".strip(" ·"),
            "headline": headline,
            "subline": subline[:260],
        },
        "sections": [{"type": s, "title": "", "intro": ""} for s in order],
        "cta": {"label": "", "sticky": arch != "sprint", "multipack": prof["multipack"]},
        "reasons": profiler.reasons(p, prof, persona, lang),
        "engine": "rules",
    }


# ------------------------------------------------------------------ AI layer

class _Hero(BaseModel):
    eyebrow: str = ""
    headline: str = ""
    subline: str = ""


class _Section(BaseModel):
    type: str
    title: str = ""
    intro: str = ""


class _AIOut(BaseModel):
    tone: str = ""
    era: str = ""
    hero: _Hero = Field(default_factory=_Hero)
    sections: list[_Section] = Field(default_factory=list)
    cta: str = ""
    reasons: list[str] = Field(default_factory=list)


AI_SCHEMA = {
    "type": "object",
    "properties": {
        "tone": {"type": "string"},
        "era": {"type": "string"},
        "hero": {"type": "object", "properties": {"eyebrow": {"type": "string"}, "headline": {"type": "string"}, "subline": {"type": "string"}}, "required": ["headline", "subline"]},
        "sections": {"type": "array", "items": {"type": "object", "properties": {"type": {"type": "string"}, "title": {"type": "string"}, "intro": {"type": "string"}}, "required": ["type", "title", "intro"]}},
        "cta": {"type": "string"},
        "reasons": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["tone", "hero", "sections", "cta", "reasons"],
}

LANG_NAME = {"fr": "French", "en": "English"}
PERSONA_DESC = {
    "auto": "a typical shopper",
    "beginner": "a beginner who needs reassurance and simple words",
    "expert": "an expert who wants precise technical facts and numbers",
    "gift": "someone buying this as a gift for another person",
}


def _facts(p: dict, prof: dict) -> dict:
    return {
        "title": p["title"], "brand": p["brand"], "nature": p["nature"],
        "price_eur": prof["price"], "previous_price_eur": p["price"]["previous"], "pack_quantity": p["price"]["itemQuantity"],
        "price_tier": prof["priceTier"], "technicality_0_to_1": prof["technicality"],
        "rating": p["rating"], "catchline": p["catchline"], "designed_for": p["designedFor"],
        "benefits": [f"{b['label']}: {b['value']}" for b in p["benefits"]][:6],
        "feature_blocks": [f["title"] for f in p["functionalities"]][:14],
        "guarantee": f"{p['guarantee']['years'] or ''} {p['guarantee']['text']}".strip(),
        "sports": (p["sports"] + p["activities"])[:10],
        "colors": [m["colorLabel"] for m in p["models"]],
        "carbon_kg_co2e": (p["climate"] or {}).get("total"),
        "usage_limit": p["usageRestriction"],
    }


async def ai_spec(p: dict, prof: dict, persona: str, lang: str, cfg: llm.AIConfig) -> dict:
    base = rules_spec(p, prof, persona, lang)
    avail = available_sections(p)
    system = (
        "You are the creative director of an adaptive product page engine for a sports retailer. "
        "Each product gets a page whose structure, tone and wording fit the product and the shopper. "
        "Rules: use ONLY the facts given (never invent numbers, awards, reviews or features); "
        f"write every string in {LANG_NAME.get(lang, 'English')}; headline ≤ 70 characters; "
        "subline ≤ 200 characters; section intro ≤ 160 characters; reasons explain your layout choices in ≤ 120 characters each. "
        "Answer with a single JSON object, no prose."
    )
    user = json.dumps({
        "task": "Design the product page.",
        "shopper": PERSONA_DESC.get(persona, PERSONA_DESC["auto"]),
        "archetype": prof["archetype"],
        "suggested_tone": base["tone"],
        "facts": _facts(p, prof),
        "available_sections": {k: REGISTRY[k][1] for k in avail},
        "default_order": [s["type"] for s in base["sections"]],
        "output_format": {
            "tone": "one of expert | punchy | friendly | warm",
            "era": "the museum room this product is exhibited in: 2006 (glossy Web 2.0) | 2016 (flat Material, Instagram) | 2026 (3D, glass, AI) | 2036 (spatial computing, digital product passport, repair & rental) | 2046 (calm regenerative future, light, memories) — pick the decade that tells this product's story best",
            "hero": {"eyebrow": "short kicker", "headline": "...", "subline": "..."},
            "sections": [{"type": "one of available_sections keys, ordered by importance for this shopper", "title": "...", "intro": "..."}],
            "cta": "buy button label, ≤ 24 characters",
            "reasons": ["3 to 5 short explanations of your choices"],
        },
    }, ensure_ascii=False)

    raw, meta = await llm.chat_json(cfg, system, user, AI_SCHEMA)
    try:
        out = _AIOut.model_validate(raw)
    except ValidationError as e:
        raise llm.LLMError(f"AI output failed validation: {e.errors()[0]['msg']}") from e

    seen: list[str] = []
    sections = []
    for s in out.sections:
        t = s.type.strip()
        if t in avail and t not in seen:
            seen.append(t)
            sections.append({"type": t, "title": s.title.strip()[:80], "intro": s.intro.strip()[:220]})
    if len(sections) < 3:
        raise llm.LLMError("AI returned too few valid sections")
    # never lose data: sections the model skipped go to the end
    sections += [s for s in base["sections"] if s["type"] not in seen]

    spec = dict(base)
    if out.era.strip() in ERAS:
        spec["era"] = out.era.strip()
    spec["tone"] = out.tone if out.tone in ("expert", "punchy", "friendly", "warm") else base["tone"]
    spec["hero"] = {
        **base["hero"],
        "eyebrow": (out.hero.eyebrow or base["hero"]["eyebrow"])[:60],
        "headline": (out.hero.headline or base["hero"]["headline"])[:90],
        "subline": (out.hero.subline or base["hero"]["subline"])[:260],
    }
    spec["sections"] = sections
    spec["cta"] = {**base["cta"], "label": out.cta.strip()[:28]}
    spec["aiReasons"] = [r.strip()[:160] for r in out.reasons if r.strip()][:5]
    spec["engine"] = llm.engine_id(llm.resolve(cfg))
    spec["ai"] = meta
    return spec


# ------------------------------------------------------------------ product generation

class _Color(BaseModel):
    label: str
    hex: str = "#888888"


class _KV(BaseModel):
    label: str = ""
    value: str = ""


class _Feature(BaseModel):
    title: str = ""
    value: str = ""


class _SizeRow(BaseModel):
    size: str
    min: int
    max: int


class Draft(BaseModel):
    title: str
    brand: str = "DECATHLON"
    nature: str = ""
    category: str = "gear"
    group: str = ""
    price: float
    sizes: list[str] = Field(default_factory=lambda: ["U"])
    colors: list[_Color] = Field(default_factory=list)
    catchline: str = ""
    designedFor: str = ""
    description: str = ""
    benefits: list[_KV] = Field(default_factory=list)
    features: list[_Feature] = Field(default_factory=list)
    composition: str = ""
    guaranteeYears: int = 2
    maintenance: str = ""
    labTests: str = ""
    usageRestriction: str = ""
    sports: list[str] = Field(default_factory=list)
    weightKg: float | None = None
    sizeChart: list[_SizeRow] = Field(default_factory=list)


async def generate_product(prompt: str, lang: str, cfg: llm.AIConfig) -> tuple[dict, dict]:
    system = (
        "You create realistic demo sports-product sheets for a retailer catalogue. "
        f"Write all text in {LANG_NAME.get(lang, 'English')}. Prices in EUR, realistic for the product. "
        "Colours as CSS hex. Do NOT include ratings or reviews. Answer with one JSON object only."
    )
    user = json.dumps({
        "request": prompt[:600],
        "fields": {
            "title": "commercial name", "brand": "brand name", "nature": "product type, e.g. 'tente de camping'",
            "category": "apparel | gear", "group": "family, e.g. 'Camping'", "price": "number",
            "sizes": ["size labels; ['U'] if one size"], "colors": [{"label": "colour name", "hex": "#RRGGBB"}],
            "catchline": "1-2 sentences", "designedFor": "who it is for", "description": "2-3 sentences",
            "benefits": [{"label": "benefit name", "value": "concrete detail"}],
            "features": [{"title": "technical block title", "value": "detailed paragraph"}],
            "composition": "e.g. 'Main fabric: 100% Polyester'", "guaranteeYears": "integer",
            "maintenance": "care advice", "labTests": "tests performed", "usageRestriction": "limits or ''",
            "sports": ["sports"], "weightKg": "number", "sizeChart": [{"size": "M", "min": 173, "max": 180}],
        },
        "guidance": "3-6 benefits; as many features as a real technical sheet would have (simple product: 1-2, technical: 6-10); sizeChart only for bikes/garments sized by body height (cm), else [].",
    }, ensure_ascii=False)
    raw, meta = await llm.chat_json(cfg, system, user)
    try:
        d = Draft.model_validate(raw)
    except ValidationError as e:
        raise llm.LLMError(f"Generated product failed validation: {e.errors()[0]['loc']} {e.errors()[0]['msg']}") from e
    return draft_to_raw(d), meta


def draft_to_raw(d: Draft) -> dict:
    colors = d.colors or [_Color(label="—", hex="#7A8BA8")]
    features = [{"functionalityTitle": f.title, "functionalityValue": f.value} for f in d.features if f.title]
    if d.sizeChart:
        features.append({
            "functionalityTitle": "Choisir la taille",
            "functionalityValue": "\n".join(f"{r.size} : {r.min} - {r.max} cm" for r in d.sizeChart),
        })
    sid = f"gen-{uuid.uuid4().hex[:6]}"
    return {
        "_generated": True,
        "supermodelId": sid,
        "brandLabel": d.brand,
        "natureLabel": d.nature,
        "parentProductNatureLabel": "HABILLEMENT" if d.category == "apparel" else "MATERIEL",
        "productNatureGroupLevel1": {"label": "Textile" if d.category == "apparel" else d.group},
        "productNatureGroupLevel2": {"label": d.group},
        "catchline": d.catchline,
        "designedFor": d.designedFor,
        "description": f"<p>{d.description}</p>" if d.description else "",
        "productBenefits": [{"productBenefitLabel": b.label, "productBenefitValue": b.value} for b in d.benefits],
        "functionalities": features,
        "guarantee": f"{d.guaranteeYears}",
        "maintenanceAdv": d.maintenance,
        "labTests": d.labTests,
        "usageRestriction": d.usageRestriction,
        "sports": [{"sportLabel": s} for s in d.sports],
        "communicationWeight": f"{d.weightKg} kg" if d.weightKg else "",
        "models": [
            {
                "modelId": f"{sid}-{i}",
                "webLabel": f"{d.title} {c.label}".strip(),
                "colors": [{"colorLabel": c.label, "colorHexa": c.hex}],
                "composition": d.composition,
                "medias": {"images": {"product": []}},
                "availableOnline": True,
                "skus": [
                    {"size": s, "sizeValueLabel": s, "sizeValueSortOrder": j, "price": round(d.price, 2),
                     "currency": "EUR", "availableOnline": True}
                    for j, s in enumerate(d.sizes or ["U"])
                ],
            }
            for i, c in enumerate(colors[:4])
        ],
    }


# ------------------------------------------------------------------ clipped product pages
# The user's browser reads a real Decathlon product page (JSON-LD + meta) and sends the facts here.

class Clip(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str = ""
    price: float | None = None
    currency: str = "EUR"
    brand: str = ""
    color: str = ""
    rating: float | None = None
    ratingCount: int | None = None
    sku: str = ""
    page: str | None = None
    sizes: list[str] = Field(default_factory=list)


def _plain(html: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html or "")).strip()


async def clip_product(c: Clip, lang: str, cfg: llm.AIConfig) -> tuple[dict, dict]:
    """Real facts from the page always win; an LLM (if configured) only fills the rich sections around them."""
    desc = _plain(c.description)[:1500]
    raw, meta = None, {"model": "page", "ms": 0}
    if cfg.provider != "none":
        prompt = (f"Real product page — keep these facts exactly. Name: {c.title}. Brand: {c.brand or 'Decathlon'}. "
                  f"Price: {c.price} {c.currency}. Colour: {c.color}. Description: {desc}")
        try:
            raw, meta = await generate_product(prompt[:600], lang, cfg)
        except llm.LLMError:
            raw = None
    if raw is None:
        first = re.split(r"(?<=[.!?])\s", desc, maxsplit=1)[0] if desc else ""
        raw = draft_to_raw(Draft(title=c.title, brand=c.brand or "DECATHLON", price=c.price or 0,
                                 description=desc[:700], designedFor=first[:220], sizes=c.sizes or ["U"]))
        # a description sentence is not a slogan: keep the real product name as the headline
    model = (raw.get("models") or [{}])[0]
    model["webLabel"] = c.title
    if c.color:
        model["colors"] = [{"colorLabel": c.color, "colorHexa": (model.get("colors") or [{}])[0].get("colorHexa", "#7A8BA8")}]
    for sku in model.get("skus", []):
        if c.price:
            sku["price"] = round(c.price, 2)
        sku["currency"] = (c.currency or "EUR").upper()[:3]
    raw["models"] = [model]          # a product page is one colour / model
    if c.brand:
        raw["brandLabel"] = c.brand
    if c.rating:
        raw["reviews"] = {"notation": round(c.rating, 2), "count": c.ratingCount or 0}
    raw["_generated"] = False
    raw["_clip"] = {"page": c.page, "sku": c.sku, "enrichedBy": meta["model"] if meta["model"] != "page" else None}
    return raw, meta
