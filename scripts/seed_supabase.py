"""
Syncs the 10 real Uploads products + 4 Hero Banners into Supabase PostgreSQL via HTTPS REST.
Run after applying supabase/schema.sql in Supabase SQL Editor.
"""
import json
from pathlib import Path
import requests


def load_env(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
    return env


def main():
    root = Path(__file__).resolve().parent.parent
    env = load_env(root / ".env.local")
    supa_url = env.get("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
    supa_key = env.get("SUPABASE_SERVICE_ROLE_KEY", "")
    r2_pub = env.get("R2_PUBLIC_URL", "").rstrip("/")

    if not supa_url or not supa_key:
        raise SystemExit("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local")

    headers = {
        "apikey": supa_key,
        "Authorization": f"Bearer {supa_key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }

    db = json.loads((root / "data" / "db.json").read_text(encoding="utf-8"))

    # Resolve live Earrings category UUID from Supabase
    cats = requests.get(f"{supa_url}/rest/v1/categories?select=id,slug", headers=headers, timeout=15)
    cats.raise_for_status()
    cat_map = {c["slug"]: c["id"] for c in cats.json()}
    earrings_id = cat_map.get("earrings")
    if not earrings_id:
        raise SystemExit("Run supabase/schema.sql first in Supabase SQL Editor.")

    def pub_url(storage_path: str, current_url: str) -> str:
        if r2_pub and storage_path:
            return f"{r2_pub}/{storage_path.lstrip('/')}"
        return current_url

    # Seed Banners
    banners_payload = [
        {
            "id": b["id"],
            "title": b["title"],
            "subtitle": b["subtitle"],
            "cta_label": b["cta_label"],
            "link_url": b["link_url"],
            "image_url": pub_url(b["storage_path"], b["image_url"]),
            "storage_path": b["storage_path"],
            "width": b["width"],
            "height": b["height"],
            "aspect_ratio": b["aspect_ratio"],
            "orientation": b["orientation"],
            "focal_point": b["focal_point"],
            "sort_order": b["sort_order"],
            "is_active": b["is_active"],
        }
        for b in db["hero_banners"]
    ]
    r = requests.post(f"{supa_url}/rest/v1/hero_banners", headers=headers, json=banners_payload, timeout=15)
    r.raise_for_status()
    print(f"Synced {len(banners_payload)} hero_banners.")

    # Update Earrings category cover
    if db["products"]:
        first_thumb = db["products"][0]["images"][0]["thumbnail_url"]
        thumb_path = first_thumb.replace("/api/media/", "")
        cover_url = pub_url(thumb_path, first_thumb)
        requests.patch(
            f"{supa_url}/rest/v1/categories?id=eq.{earrings_id}",
            headers=headers,
            json={"cover_image": cover_url},
            timeout=15,
        ).raise_for_status()

    # Seed Products & Product Images
    prod_rows = []
    img_rows = []
    for p in db["products"]:
        prod_rows.append({
            "id": p["id"],
            "name": p["name"],
            "category_id": earrings_id,
            "subcategory_id": None,
            "product_type_id": None,
            "gender": p["gender"],
            "description": p["description"],
            "design_code": p["design_code"],
            "weight_grams": p["weight_grams"],
            "metal_color": p["metal_color"],
            "purity": p["purity"],
            "sort_order": p["sort_order"],
            "is_featured": p["is_featured"],
            "is_active": p["is_active"],
            "is_unclassified": p["is_unclassified"],
        })
        for img in p["images"]:
            thumb_key = img["thumbnail_url"].replace("/api/media/", "")
            poster_key = img.get("poster_url", "").replace("/api/media/", "")
            img_rows.append({
                "id": img["id"],
                "product_id": p["id"],
                "image_url": pub_url(img["storage_path"], img["image_url"]),
                "storage_path": img["storage_path"],
                "thumbnail_url": pub_url(thumb_key, img["thumbnail_url"]),
                "media_type": img["media_type"],
                "poster_url": pub_url(poster_key, img.get("poster_url", "")) if img.get("poster_url") else "",
                "width": img["width"],
                "height": img["height"],
                "aspect_ratio": img["aspect_ratio"],
                "orientation": img["orientation"],
                "sort_order": img["sort_order"],
                "is_primary": img["is_primary"],
            })

    requests.post(f"{supa_url}/rest/v1/products", headers=headers, json=prod_rows, timeout=15).raise_for_status()
    requests.post(f"{supa_url}/rest/v1/product_images", headers=headers, json=img_rows, timeout=15).raise_for_status()
    print(f"Synced {len(prod_rows)} products and {len(img_rows)} media rows.")


if __name__ == "__main__":
    main()
