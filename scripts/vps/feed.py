"""Read the monitor inputs and assemble the public VPS feed."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .normalize import EMAIL_RE, SECRET_RE, as_list, clean_text, latest_beijing
from .offers import clean_free_item, clean_lead, clean_official
from .stock import clean_provider, source_notes


FORBIDDEN_NAMES = {
    "signups.json",
    "signup.json",
    "accounts.json",
    "secrets.json",
    "credentials.json",
}

def read_watch_file(src: Path, name: str) -> dict[str, Any]:
    lowered = name.lower()
    if lowered in FORBIDDEN_NAMES or "signup" in lowered or "credential" in lowered or "secret" in lowered:
        raise SystemExit(f"refusing to read {name}")
    path = src / name
    if not path.is_file():
        raise SystemExit(f"missing {name} in {src}")
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as exc:
        raise SystemExit(f"{name} is not valid JSON: {exc}") from exc
    if not isinstance(data, dict):
        raise SystemExit(f"{name} must be a JSON object")
    return data

def build_vps(src: Path) -> dict[str, Any]:
    if not src.is_dir():
        raise SystemExit(f"not a directory: {src}")
    # Intentionally do not listdir-and-read. signups.json must never be opened.
    stock = read_watch_file(src, "stock-state.json")
    black_friday = read_watch_file(src, "bf-seen.json")
    free_seen = read_watch_file(src, "free-vps-seen.json")

    stock_at = clean_text(stock.get("scanned_at_beijing"))
    bf_at = clean_text(black_friday.get("scanned_at_beijing"))
    free_at = clean_text(free_seen.get("scanned_at_beijing"))

    dmit = stock.get("dmit") if isinstance(stock.get("dmit"), dict) else {}
    bandwagon = stock.get("bandwagonhost") if isinstance(stock.get("bandwagonhost"), dict) else {}
    if not bandwagon and isinstance(stock.get("bandwagon"), dict):
        bandwagon = stock.get("bandwagon") or {}
    catalogs = [bandwagon.get("catalog_stock_bwg_la"), bandwagon.get("catalog_vpsrestock")]

    free_items = []
    for item in as_list(free_seen.get("items")):
        cleaned = clean_free_item(item)
        if cleaned:
            free_items.append(cleaned)

    official = []
    for entry in as_list(black_friday.get("official")):
        cleaned = clean_official(entry)
        if cleaned:
            official.append(cleaned)
    leads = []
    for entry in as_list(black_friday.get("leads_third_party_only") or black_friday.get("leads")):
        cleaned = clean_lead(entry)
        if cleaned:
            leads.append(cleaned)

    document = {
        "schema_version": 1,
        "sample": False,
        "updated_at_beijing": latest_beijing([stock_at, bf_at, free_at]),
        "scanned_at_beijing": {
            "stock": stock_at,
            "black_friday": bf_at,
            "free_vps": free_at,
        },
        "free_vps": free_items,
        "stock": {
            "source_notes": source_notes(stock.get("source_issues")),
            "providers": [
                clean_provider("dmit", "DMIT", dmit, [], stock_at),
                clean_provider("bandwagonhost", "搬瓦工", bandwagon, catalogs, stock_at),
            ],
        },
        "black_friday": {
            "date_note": clean_text(black_friday.get("black_friday_2026_date_note") or black_friday.get("date_note")),
            "official": official,
            "leads": leads,
        },
    }
    raw = json.dumps(document, ensure_ascii=False)
    if EMAIL_RE.search(raw) or SECRET_RE.search(raw):
        raise SystemExit("refusing to write VPS JSON: output still contains an email or secret-like string")
    return document

def write_vps(document: dict[str, Any], dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _slug(name: str) -> str:
    import re
    text = re.sub(r"\s+", "-", str(name or "").strip().lower())
    text = re.sub(r"[^a-z0-9\u3400-\u9fff]+", "-", text)
    text = re.sub(r"-+", "-", text).strip("-")
    return text or "item"


def _next_id(prefix: str, name: str, used: set[str]) -> str:
    import re
    base = re.sub(r"^[^A-Za-z0-9]+", "", prefix + _slug(name))
    if not base or not base[0].isalnum():
        base = prefix + "item"
    base = base[:160]
    candidate = base
    number = 2
    pattern = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$")
    while candidate in used or not pattern.match(candidate):
        candidate = (base + "-" + str(number))[:181]
        number += 1
        if number > 40:
            raise SystemExit(f"could not make a VPS id for {name}")
    return candidate


def write_vps_tree(document: dict[str, Any], dest: Path) -> None:
    """Write data/vps detail files, meta.json, and the assembled list.json."""
    used: set[str] = set()
    files: list[dict[str, Any]] = []

    def add(group: str, item_id: str, record: dict[str, Any]) -> str:
        if item_id in used or not item_id:
            raise SystemExit(f"unsafe or duplicate VPS id: {item_id}")
        used.add(item_id)
        files.append({"id": item_id, "group": group, "record": record})
        return item_id

    for record in document.get("free_vps") or []:
        add("free", str(record.get("id") or ""), record)
    for record in (document.get("stock") or {}).get("providers") or []:
        item_id = str(record.get("id") or "") or _next_id("stock-", str(record.get("name") or ""), used)
        add("stock", item_id, record)
    for record in (document.get("black_friday") or {}).get("official") or []:
        add("official", _next_id("bf-", str(record.get("provider") or "sale"), used), record)
    for record in (document.get("black_friday") or {}).get("leads") or []:
        add("lead", _next_id("lead-", str(record.get("source") or record.get("url") or "lead"), used), record)

    order = {
        "free": [item["id"] for item in files if item["group"] == "free"],
        "stock": [item["id"] for item in files if item["group"] == "stock"],
        "official": [item["id"] for item in files if item["group"] == "official"],
        "leads": [item["id"] for item in files if item["group"] == "lead"],
    }
    meta = {
        "schema_version": document.get("schema_version", 1),
        "sample": bool(document.get("sample")),
        "updated_at_beijing": document.get("updated_at_beijing") or "",
        "scanned_at_beijing": document.get("scanned_at_beijing") or {},
        "stock_source_notes": (document.get("stock") or {}).get("source_notes") or [],
        "date_note": (document.get("black_friday") or {}).get("date_note") or "",
        "order": order,
    }
    items = dest / "items"
    items.mkdir(parents=True, exist_ok=True)
    keep = {item["id"] + ".json" for item in files}
    for path in items.glob("*.json"):
        if path.name not in keep:
            path.unlink()
    for item in files:
        (items / f"{item['id']}.json").write_text(
            json.dumps(item, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    (dest / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    assembled = {
        "schema_version": meta["schema_version"],
        "sample": meta["sample"],
        "updated_at_beijing": meta["updated_at_beijing"],
        "scanned_at_beijing": meta["scanned_at_beijing"],
        "free_vps": [item["record"] for item in files if item["group"] == "free"],
        "stock": {
            "source_notes": meta["stock_source_notes"],
            "providers": [item["record"] for item in files if item["group"] == "stock"],
        },
        "black_friday": {
            "date_note": meta["date_note"],
            "official": [item["record"] for item in files if item["group"] == "official"],
            "leads": [item["record"] for item in files if item["group"] == "lead"],
        },
    }
    (dest / "list.json").write_text(json.dumps(assembled, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
