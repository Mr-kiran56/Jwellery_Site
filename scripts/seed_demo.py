import json
import os
import shutil
import uuid
from datetime import datetime, timezone
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_IMAGES = os.path.join(ROOT, "Jwelery_Images")
SRC_JSET = os.path.join(ROOT, "J-Set")
DEST_DEMO = os.path.join(ROOT, "public", "demo-images")
DATA_DIR = os.path.join(ROOT, "data")
DB_PATH = os.path.join(DATA_DIR, "db.json")

NOW = datetime.now(timezone.utc).isoformat()


def stable_uuid(seed_str: str) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, f"swarna-jewellery-{seed_str}"))


def get_orientation(w: int, h: int) -> str:
    if h == 0:
        return "square"
    ratio = w / h
    if ratio > 1.12:
        return "landscape"
    if ratio < 0.88:
        return "portrait"
    return "square"


def copy_image(rel_src: str, dest_subpath: str):
    src_path = os.path.join(SRC_IMAGES, rel_src)
    dest_path = os.path.join(DEST_DEMO, dest_subpath)
    os.makedirs(os.path.dirname(dest_path), exist_ok=True)
    shutil.copy2(src_path, dest_path)
    with Image.open(dest_path) as im:
        w, h = im.size
    url = "/demo-images/" + dest_subpath.replace("\\", "/")
    return {
        "url": url,
        "width": w,
        "height": h,
        "aspect_ratio": round(w / h, 3) if h else 1.0,
        "orientation": get_orientation(w, h),
    }


def main():
    os.makedirs(DEST_DEMO, exist_ok=True)
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(os.path.join(ROOT, "public", "uploads"), exist_ok=True)

    # 1. Exact 9 Primary Categories
    cat_specs = [
        ("mangalsutra-dollar", "Mangalsutra Dollar", ["Ladies", "Gents", "Both"], None,
         "Sacred mangalsutra dollars and auspicious gold lockets.", ""),
        ("pendants", "Pendants", ["Ladies", "Gents", "Both"], None,
         "Delicate and statement pendants crafted for everyday grace.", "/demo-images/necklace/necklace_9.jpg"),
        ("side-mopu", "Side Mopu", ["Ladies"], "Ladies",
         "Traditional side mopu ornaments crafted exclusively for women.", ""),
        ("earrings", "Earrings", ["Ladies"], "Ladies",
         "Jhumkas, studs, drops and festive gold earrings for ladies.", ""),
        ("necklets", "Necklets", ["Ladies", "Gents", "Both"], None,
         "Refined necklets, chokers and collars from heritage to modern.", "/demo-images/necklace/necklace_45.jpg"),
        ("rings", "Rings", ["Ladies", "Gents", "Both"], None,
         "Solitaire, floral, band and traditional rings for ladies and gents.", "/demo-images/ring/ring_130.jpg"),
        ("kada", "Kada", ["Ladies", "Gents", "Both"], None,
         "Sculpted traditional and contemporary gold kadas.", ""),
        ("bangles", "Bangles", ["Ladies"], "Ladies",
         "Handcrafted kundan, meenakari, antique and daily-wear bangles.", "/demo-images/bangles/MG_6114.webp"),
        ("bracelets", "Bracelets", ["Ladies", "Gents", "Both"], None,
         "Fluid chain bracelets and cuff silhouettes for every wrist.", ""),
    ]

    categories = []
    cat_id_by_slug = {}
    for idx, (slug, name, allowed, fixed, desc, cover) in enumerate(cat_specs, start=1):
        cid = stable_uuid(f"cat-{slug}")
        cat_id_by_slug[slug] = cid
        categories.append({
            "id": cid,
            "slug": slug,
            "name": name,
            "allowed_genders": allowed,
            "fixed_gender": fixed,
            "description": desc,
            "cover_image": cover,
            "sort_order": idx,
            "is_active": True,
            "created_at": NOW,
            "updated_at": NOW,
        })

    # 2. Subcategories
    sub_specs = [
        ("mangalsutra-dollar", "traditional-dollar", "Traditional Gold Dollar"),
        ("mangalsutra-dollar", "diamond-dollar", "Diamond Mangalsutra Dollar"),
        ("pendants", "floral-camellia", "Floral & Camellia"),
        ("pendants", "heart-gemstone", "Heart & Gemstone"),
        ("pendants", "daily-minimal", "Daily Minimal"),
        ("side-mopu", "heritage-mopu", "Heritage Side Mopu"),
        ("earrings", "jhumkas", "Temple Jhumkas"),
        ("earrings", "diamond-studs", "Diamond Studs"),
        ("necklets", "collar-choker", "Collar & Choker"),
        ("necklets", "evil-eye-charms", "Evil Eye & Charms"),
        ("necklets", "daily-delicate", "Daily Delicate"),
        ("rings", "solitaire-promise", "Solitaire & Promise"),
        ("rings", "gents-bands", "Gents Bands & Signets"),
        ("rings", "floral-cocktail", "Floral & Cocktail"),
        ("rings", "navratna-heritage", "Navratna & Heritage"),
        ("kada", "heritage-kada", "Heritage Kada"),
        ("kada", "gents-kada", "Gents Gold Kada"),
        ("bangles", "meenakari-kundan", "Meenakari & Kundan"),
        ("bangles", "diamond-bangles", "Diamond & Stone"),
        ("bangles", "antique-filigree", "Antique & Temple"),
        ("bangles", "daily-bangles", "Daily Wear Bangles"),
        ("bracelets", "chain-bracelets", "Chain Bracelets"),
        ("bracelets", "cuff-bracelets", "Cuff Bracelets"),
    ]

    subcategories = []
    sub_id_by_key = {}
    for idx, (cslug, sslug, sname) in enumerate(sub_specs, start=1):
        sid = stable_uuid(f"sub-{cslug}-{sslug}")
        sub_id_by_key[f"{cslug}:{sslug}"] = sid
        subcategories.append({
            "id": sid,
            "category_id": cat_id_by_slug[cslug],
            "slug": sslug,
            "name": sname,
            "description": f"{sname} designs",
            "sort_order": idx,
            "is_active": True,
            "created_at": NOW,
            "updated_at": NOW,
        })

    # 3. Product Types
    type_specs = [
        ("bangles", "meenakari-kundan", "bridal-pair", "Bridal Pair"),
        ("bangles", "diamond-bangles", "pave-stack", "Pavé Stack"),
        ("bangles", "antique-filigree", "handcrafted-set", "Handcrafted Set"),
        ("bangles", "daily-bangles", "lightweight-gold", "Lightweight Gold"),
        ("necklets", "collar-choker", "structured-collar", "Structured Collar"),
        ("necklets", "evil-eye-charms", "talisman-chain", "Talisman Chain"),
        ("necklets", "daily-delicate", "station-necklet", "Station Necklet"),
        ("pendants", "floral-camellia", "enamel-blossom", "Enamel Blossom"),
        ("pendants", "heart-gemstone", "gemstone-drop", "Gemstone Drop"),
        ("rings", "solitaire-promise", "classic-prong", "Classic Prong"),
        ("rings", "gents-bands", "comfort-fit-band", "Comfort-Fit Band"),
        ("rings", "floral-cocktail", "cluster-motif", "Cluster Motif"),
        ("rings", "navratna-heritage", "auspicious-gem", "Auspicious Gem"),
    ]

    product_types = []
    type_id_by_slug = {}
    for idx, (cslug, sslug, tslug, tname) in enumerate(type_specs, start=1):
        tid = stable_uuid(f"type-{cslug}-{tslug}")
        type_id_by_slug[f"{cslug}:{tslug}"] = tid
        product_types.append({
            "id": tid,
            "category_id": cat_id_by_slug[cslug],
            "subcategory_id": sub_id_by_key.get(f"{cslug}:{sslug}"),
            "slug": tslug,
            "name": tname,
            "sort_order": idx,
            "is_active": True,
            "created_at": NOW,
        })

    # 4. Hero Banners from HomeSliderImages
    banner_specs = [
        ("HomeSliderImages/download.webp", "banners/banner-1.webp",
         "Bridal Kundan Bangles", "Heirloom gold artistry crafted for auspicious celebrations.",
         "Explore Bangles", "/category/bangles", "center"),
        ("HomeSliderImages/OIP (4).webp", "banners/banner-2.webp",
         "Temple Lakshmi Heritage", "Sacred mango-mala motifs paired with antique gold jhumkas.",
         "View Necklets", "/category/necklets", "center"),
        ("HomeSliderImages/OIP (3).webp", "banners/banner-3.webp",
         "Royal Bridal Signatures", "Statement emerald-kissed chokers and matched bridal sets.",
         "Explore Ladies", "/catalogue?gender=Ladies", "top"),
        ("HomeSliderImages/OIP (2).webp", "banners/banner-4.webp",
         "Meenakari & Kundan Treasures", "Hand-painted enamel detailing meets 22KT inspired warmth.",
         "Browse Catalogue", "/catalogue", "center"),
    ]

    hero_banners = []
    for idx, (src, dest, title, sub, cta, link, focal) in enumerate(banner_specs, start=1):
        meta = copy_image(src, dest)
        hero_banners.append({
            "id": stable_uuid(f"banner-{idx}"),
            "title": title,
            "subtitle": sub,
            "cta_label": cta,
            "link_url": link,
            "image_url": meta["url"],
            "storage_path": dest,
            "width": meta["width"],
            "height": meta["height"],
            "aspect_ratio": meta["aspect_ratio"],
            "orientation": meta["orientation"],
            "focal_point": focal,
            "sort_order": idx,
            "is_active": True,
            "created_at": NOW,
            "updated_at": NOW,
        })

    products = []
    order_counter = 1

    def add_product(
        key: str,
        name: str,
        cat_slug: str | None,
        sub_key: str | None,
        type_key: str | None,
        gender: str,
        desc: str,
        rel_src: str,
        dest_subpath: str,
        featured: bool = False,
        unclassified: bool = False,
        weight_grams: str = "",
        metal_color: str = "",
        purity: str = "",
    ):
        nonlocal order_counter
        pid = stable_uuid(f"prod-{key}")
        meta = copy_image(rel_src, dest_subpath)
        img_id = stable_uuid(f"img-{key}-1")
        code = f"SW-{order_counter:03d}"
        products.append({
            "id": pid,
            "name": name,
            "category_id": cat_id_by_slug[cat_slug] if cat_slug else None,
            "subcategory_id": sub_id_by_key[sub_key] if sub_key else None,
            "product_type_id": type_id_by_slug[type_key] if type_key else None,
            "gender": gender,
            "description": desc,
            "design_code": code,
            "weight_grams": weight_grams,
            "metal_color": metal_color,
            "purity": purity,
            "sort_order": order_counter,
            "is_featured": featured,
            "is_active": True,
            "is_unclassified": unclassified,
            "created_at": NOW,
            "updated_at": NOW,
            "images": [
                {
                    "id": img_id,
                    "product_id": pid,
                    "image_url": meta["url"],
                    "storage_path": dest_subpath,
                    "thumbnail_url": meta["url"],
                    "media_type": "image",
                    "poster_url": "",
                    "width": meta["width"],
                    "height": meta["height"],
                    "aspect_ratio": meta["aspect_ratio"],
                    "orientation": meta["orientation"],
                    "sort_order": 1,
                    "is_primary": True,
                    "created_at": NOW,
                }
            ],
        })
        order_counter += 1

    # 4b. Featured Multi-Angle + Video Bangle Set from J-Set
    if os.path.isdir(SRC_JSET):
        jset_dest_dir = os.path.join(DEST_DEMO, "j-set")
        os.makedirs(jset_dest_dir, exist_ok=True)
        jset_pid = stable_uuid("prod-jset-bangle-1")
        jset_media = []
        jset_imgs = [
            "BINI0425B18_YAA18DIG6XXXXXXXX_ABCD00-PICS-00000-1024-26228.webp",
            "BINI0425B18_YAA18DIG6XXXXXXXX_ABCD00-BP-PICS-00000-1024-26228.webp",
            "BINI0425B18_YAA18DIG6XXXXXXXX_ABCD00-PICS-00001-1024-26228.webp",
            "BINI0425B18_YAA18DIG6XXXXXXXX_ABCD00-PICS-00002-1024-26228.webp",
        ]
        for idx, fname in enumerate(jset_imgs, start=1):
            src_fp = os.path.join(SRC_JSET, fname)
            dst_fp = os.path.join(jset_dest_dir, fname)
            if os.path.isfile(src_fp):
                shutil.copy2(src_fp, dst_fp)
                with Image.open(dst_fp) as im:
                    w, h = im.size
                url = f"/demo-images/j-set/{fname}"
                jset_media.append({
                    "id": stable_uuid(f"img-jset-{idx}"),
                    "product_id": jset_pid,
                    "image_url": url,
                    "storage_path": f"j-set/{fname}",
                    "thumbnail_url": url,
                    "media_type": "image",
                    "poster_url": "",
                    "width": w,
                    "height": h,
                    "aspect_ratio": round(w / h, 3) if h else 1.0,
                    "orientation": get_orientation(w, h),
                    "sort_order": idx,
                    "is_primary": idx == 1,
                    "created_at": NOW,
                })

        # Copy video & video-thumb.webp
        vid_name = "BINI0425B18-VIDEO-26283.mp4"
        thumb_name = "video-thumb.webp"
        if os.path.isfile(os.path.join(SRC_JSET, vid_name)):
            shutil.copy2(os.path.join(SRC_JSET, vid_name), os.path.join(jset_dest_dir, vid_name))
            poster_url = ""
            if os.path.isfile(os.path.join(SRC_JSET, thumb_name)):
                shutil.copy2(os.path.join(SRC_JSET, thumb_name), os.path.join(jset_dest_dir, thumb_name))
                poster_url = f"/demo-images/j-set/{thumb_name}"
            jset_media.append({
                "id": stable_uuid("img-jset-video"),
                "product_id": jset_pid,
                "image_url": f"/demo-images/j-set/{vid_name}",
                "storage_path": f"j-set/{vid_name}",
                "thumbnail_url": poster_url or f"/demo-images/j-set/{jset_imgs[0]}",
                "media_type": "video",
                "poster_url": poster_url or f"/demo-images/j-set/{jset_imgs[1]}",
                "width": 1024,
                "height": 1024,
                "aspect_ratio": 1.0,
                "orientation": "square",
                "sort_order": len(jset_media) + 1,
                "is_primary": False,
                "created_at": NOW,
            })

        if jset_media:
            products.append({
                "id": jset_pid,
                "name": "Arch Solitaire Clasp 18KT Gold Bangle",
                "category_id": cat_id_by_slug["bangles"],
                "subcategory_id": sub_id_by_key["bangles:daily-bangles"],
                "product_type_id": type_id_by_slug["bangles:lightweight-gold"],
                "gender": "Ladies",
                "description": "Sleek architectural arch-clasp oval bangle accented with a delicate round solitaire highlight for effortless daily wear.",
                "design_code": "BINI-0425",
                "weight_grams": "11.80 g",
                "metal_color": "Yellow Gold",
                "purity": "18KT (750)",
                "sort_order": order_counter,
                "is_featured": True,
                "is_active": True,
                "is_unclassified": False,
                "created_at": NOW,
                "updated_at": NOW,
                "images": jset_media,
            })
            order_counter += 1

    # 5. Bangles (12 verified bangle images -> Ladies only)
    bangles_data = [
        ("3-row-diamond-18k-yellow-gold-bangle-ax-custom-bracelet-cuff-16470213820475.jpg",
         "Triple-Row Diamond Pavé Bangle", "bangles:diamond-bangles", "bangles:pave-stack",
         "Beaded yellow gold edges cradling three luminous rows of micro-pavé stones.", True),
        ("MG_6114.webp",
         "Two-Tone Filigree Paisley Bangles", "bangles:daily-bangles", "bangles:lightweight-gold",
         "Dual-finish gold and rhodium diamond-cut paisley motif bangles.", True),
        ("a23b7fa0ea06be0c7f4357e1c262e801.jpg",
         "Royal Meenakari Heritage Bangle Pair", "bangles:meenakari-kundan", "bangles:bridal-pair",
         "Traditional enamel-painted jaali bangles accented with ruby and emerald cabochons.", True),
        ("antique-mini-ad-leaf-net-bangles-for-women_1_6cb22436-0d4b-4322-bb7b-3be0a5c483d1.webp",
         "Antique Enamel Jaali Kada Bangles", "bangles:meenakari-kundan", "bangles:bridal-pair",
         "Intricate openwork filigree bangles set with pastel enamel and gem highlights.", False),
        ("OIP (1).jpg",
         "Ruby & Sapphire Kundan Bangle Duo", "bangles:meenakari-kundan", "bangles:bridal-pair",
         "Twin artisan bangles featuring cabochon rubies and rich royal blue enamel.", False),
        ("OIP (2).jpg",
         "Polki Kundan Bridal Bangle Set", "bangles:meenakari-kundan", "bangles:bridal-pair",
         "Set of four ceremonial kundan bangles studded with uncut white and pink stones.", True),
        ("OIP (3).jpg",
         "Scalloped Lattice Stone Bangles", "bangles:diamond-bangles", "bangles:pave-stack",
         "Delicate wave-patterned gold bangles lined with sparkling white stones.", False),
        ("OIP (4).jpg",
         "Dual-Tone Clasp Floral Bangles", "bangles:daily-bangles", "bangles:lightweight-gold",
         "Sculpted clasp bangles with alternating gold and white-stone ribbed bands.", False),
        ("OIP (5).jpg",
         "Four-Piece Champagne Stack Bangles", "bangles:diamond-bangles", "bangles:pave-stack",
         "Slim eternity stackable bangles crafted for effortless festive layering.", False),
        ("OIP (6).jpg",
         "Temple Carved Sunburst Bangles", "bangles:antique-filigree", "bangles:handcrafted-set",
         "Classic South Indian carved floral motif gold bangles for bridal trousseaus.", True),
        ("OIP.jpg",
         "Grand Bridal Stack Heritage Bangles", "bangles:antique-filigree", "bangles:handcrafted-set",
         "Curated bridal stack combining matte gold, stone-lined and carved kada silhouettes.", False),
        ("pngtree-beautiful-bangles-image_15728977.jpg",
         "Maharani Kundan & Filigree Collection", "bangles:meenakari-kundan", "bangles:bridal-pair",
         "Ornate royal kundan bangles with ruby teardrops and floral carved frames.", False),
    ]
    for idx, (fname, title, sub_k, type_k, desc, feat) in enumerate(bangles_data, start=1):
        b_purity = "18KT (750)" if "18k" in fname.lower() or "diamond" in title.lower() else "22KT (916)"
        b_color = "Two-Tone Gold" if "Two-Tone" in title or "Dual-Tone" in title else "Yellow Gold"
        b_weight = "51.14 g" if "Meenakari" in title else ("24.50 g" if "Bridal" in title or "Polki" in title or "Maharani" in title else "16.40 g")
        add_product(
            f"bangle-{idx}", title, "bangles", sub_k, type_k, "Ladies", desc,
            f"Bangles/{fname}", f"bangles/{fname}", featured=feat,
            weight_grams=b_weight, metal_color=b_color, purity=b_purity
        )

    # 6. Necklace folder -> Analyzed carefully into Necklets, Pendants, and Unclassified
    necklet_items = [
        ("necklace_4.jpg", "Onyx & Citrine Five-Orb Necklet", "necklets:daily-delicate", "necklets:station-necklet",
         "Minimalist gold chain necklet alternating warm yellow and deep onyx cabochons.", True),
        ("necklace_40.jpg", "Serpentine Twisted Collar Necklet", "necklets:collar-choker", "necklets:structured-collar",
         "Slim sculpted collar necklet with delicate stone-studded wave links.", False),
        ("necklace_41.jpg", "Marquise Vine Gold Collar", "necklets:collar-choker", "necklets:structured-collar",
         "Articulated marquise vine collar necklet finishing in a graceful drop.", False),
        ("necklace_42.jpg", "Aurelia Floral Drop Necklet", "necklets:collar-choker", "necklets:structured-collar",
         "Interlaced floral gold links culminating in an openwork medallion drop.", True),
        ("necklace_43.jpg", "Braided Heritage Coin Collar", "necklets:collar-choker", "necklets:structured-collar",
         "Woven gold collar necklet accented with a petite circular charm.", False),
        ("necklace_44.jpg", "Dainty Leaf Vine Necklet", "necklets:daily-delicate", "necklets:station-necklet",
         "Contemporary curved vine collar with subtle white stone accents.", False),
        ("necklace_45.jpg", "Pavé Floral Scallop Choker", "necklets:collar-choker", "necklets:structured-collar",
         "Sparkling floral cluster collar necklet designed for evening receptions.", True),
        ("necklace_46.jpg", "Alternating Halo Link Necklet", "necklets:collar-choker", "necklets:structured-collar",
         "Symmetrical oval-link gold necklet with delicate pavé shimmer.", False),
        ("necklace_48.jpg", "Lotus Arc Minimal Collar", "necklets:collar-choker", "necklets:structured-collar",
         "Architectural rigid gold collar centered with an artistic lotus motif.", False),
        ("necklace_49.jpg", "Six-Station Solitaire Necklet", "necklets:daily-delicate", "necklets:station-necklet",
         "Fine gold wire necklet spaced with six bezel-set solitaire sparkles.", False),
        ("necklace_50.jpg", "Crown Trio Minimalist Necklet", "necklets:daily-delicate", "necklets:station-necklet",
         "Featherlight gold chain anchored by a dainty three-petal crown motif.", False),
        ("necklace_52.jpg", "Nazar Evil-Eye Protective Necklet", "necklets:evil-eye-charms", "necklets:talisman-chain",
         "Classic round gold evil-eye charm suspended on a fine everyday chain.", True),
        ("necklace_53.jpg", "Dual-Strand Evil-Eye Layered Necklet", "necklets:evil-eye-charms", "necklets:talisman-chain",
         "Two-tier layered gold necklet featuring twin protective evil-eye talismans.", False),
        ("necklace_54.jpg", "Sunburst Nazar Talisman Necklet", "necklets:evil-eye-charms", "necklets:talisman-chain",
         "Rayed sunburst evil-eye motif suspended delicately along a slim chain.", False),
    ]
    for idx, (fname, title, sub_k, type_k, desc, feat) in enumerate(necklet_items, start=1):
        add_product(
            f"necklet-{idx}", title, "necklets", sub_k, type_k, "Ladies", desc,
            f"necklace/{fname}", f"necklace/{fname}", featured=feat
        )

    pendant_items = [
        ("necklace_6.jpg", "Lavender Heart Quartz Pendant", "pendants:heart-gemstone", "pendants:gemstone-drop",
         "Faceted lavender heart gemstone bezel-set on a fine yellow gold chain.", True),
        ("necklace_7.jpg", "Sky Blue Topaz Heart Pendant", "pendants:heart-gemstone", "pendants:gemstone-drop",
         "Luminous ice-blue heart crystal framed in warm gold.", False),
        ("necklace_9.jpg", "Four-Leaf Clover Amethyst Pendant", "pendants:heart-gemstone", "pendants:gemstone-drop",
         "Open-heart four-leaf clover gold pendant accented with a lavender stone petal.", True),
        ("necklace_55.jpg", "Ivory Camellia Butterfly Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Sculpted ivory blossom pendant with a delicate butterfly accent on the chain.", False),
        ("necklace_56.jpg", "Blush Rose Camellia Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Soft pastel pink floral pendant with pavé ring detailing.", False),
        ("necklace_57.jpg", "Noir Onyx Camellia Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Jet-black enamel flower pendant contrasted with sparkling white-stone trim.", False),
        ("necklace_58.jpg", "Rose-Gold Loop Ivory Flower Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Ribbon-twist bail suspending a delicate ivory floral medallion.", False),
        ("necklace_59.jpg", "Rose-Gold Loop Blush Flower Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Pastel pink blossom tucked inside an infinity-loop diamond bail.", False),
        ("necklace_60.jpg", "Infinity Bail Onyx Flower Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Contemporary infinity ribbon loop framing a glossy black camellia.", False),
        ("necklace_61.jpg", "Silver Filigree Pearl Blossom Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Swirled white-gold tone camellia pendant with delicate halo border.", False),
        ("necklace_62.jpg", "Pastel Pink Swirl Halo Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Soft rose-pink carved flower framed in a silver-tone halo.", False),
        ("necklace_63.jpg", "Midnight Carved Swirl Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Monochrome carved noir blossom paired with a butterfly station chain.", False),
        ("necklace_64.jpg", "Aqua Mint Swirl Gold Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Mint-aqua floral pendant set on a warm gold butterfly-accent chain.", False),
        ("necklace_65.jpg", "Seafoam Halo Gold Drop Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Translucent seafoam flower suspended inside a gold circular bail.", False),
        ("necklace_66.jpg", "Mint Blossom Classic Gold Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Dreamy pastel mint floral pendant crafted for daytime elegance.", False),
        ("necklace_67.jpg", "Emerald-Tint Camellia Gold Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Warm yellow gold chain carrying a luminous mint camellia bloom.", False),
        ("necklace_68.jpg", "Ruby-Heart Onyx Camellia Pendant", "pendants:floral-camellia", "pendants:enamel-blossom",
         "Deep noir flower accented with crimson stone sparks at the bail.", True),
    ]
    for idx, (fname, title, sub_k, type_k, desc, feat) in enumerate(pendant_items, start=1):
        add_product(
            f"pendant-{idx}", title, "pendants", sub_k, type_k, "Ladies", desc,
            f"necklace/{fname}", f"necklace/{fname}", featured=feat
        )

    # Unclassified uncertain items (Section 11: ambiguous / review queue)
    unclassified_items = [
        ("necklace/necklace_47.jpg", "necklace/necklace_47.jpg", "Lotus Y-Lariat Long Drop Design",
         "Lariat silhouette spanning necklet and pendant styling — awaiting admin classification."),
        ("necklace/necklace_51.jpg", "necklace/necklace_51.jpg", "Twin-Ring Clover Layered Gold Chain",
         "Layered circular chain style — awaiting admin classification between Necklets and Pendants."),
    ]
    for idx, (src, dest, title, desc) in enumerate(unclassified_items, start=1):
        add_product(
            f"unclassified-{idx}", title, None, None, None, "Ladies", desc,
            src, dest, featured=False, unclassified=True
        )

    # 7. Rings (45 images -> Ladies, Gents, and Both)
    ring_metadata = {
        "ring_124.jpg": ("Trefoil Diamond Whisper Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Three marquise-inspired stone buds on a sleek white-tone band.", False),
        "ring_125.jpg": ("Crimson Pear Ruby & Gold Heart Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Rich pear-cut crimson ruby paired with a polished yellow gold heart.", True),
        "ring_126.jpg": ("Ribbon Twist Solitaire Gold Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Graceful crossover gold shank holding a centered solitaire diamond.", False),
        "ring_127.jpg": ("Brushed Platinum-Tone Gents Band", "rings:gents-bands", "rings:comfort-fit-band", "Gents", "Satin-brushed bevelled comfort-fit band tailored for men.", True),
        "ring_128.jpg": ("Teardrop Wrap Minimalist Gold Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Modern open-wrap gold band crowned with a sculptural teardrop.", False),
        "ring_129.jpg": ("Infinity Pavé Crossover Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Intertwined yellow gold infinity loop kissed with fine pavé stones.", False),
        "ring_130.jpg": ("Royal Rope-Weave Cushion Gold Ring", "rings:navratna-heritage", "rings:auspicious-gem", "Both", "Braided antique rope halo surrounding a cushion diamond center.", True),
        "ring_131.jpg": ("Imperial Amethyst Filigree Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Pear-shaped violet amethyst framed in delicate gold gallery scrolls.", False),
        "ring_132.jpg": ("Channel-Set Classic Gold Band", "rings:gents-bands", "rings:comfort-fit-band", "Both", "Streamlined yellow gold band featuring a diagonal channel of stones.", False),
        "ring_133.jpg": ("Pink Sapphire Heart Halo Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Pavé diamond heart set atop a rosy pink-stone shoulder band.", False),
        "ring_134.jpg": ("Sleek Bezel Solitaire Gents Band", "rings:gents-bands", "rings:comfort-fit-band", "Gents", "Minimalist silver-tone gents band with a flush tension-style solitaire.", True),
        "ring_135.jpg": ("Swallowtail Ribbon Floral Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Playful sculpted bow-and-petal motif in radiant yellow gold.", False),
        "ring_136.jpg": ("Architectural Lattice Diamond Band", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Open-grid geometric band sparkling with marquise and round accents.", False),
        "ring_137.jpg": ("Dahlia Blossom Cluster Gold Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Multi-petal floral burst diamond cluster on a classic gold shank.", True),
        "ring_138.jpg": ("Twin Heart Interlock Gold Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Two intertwined gold hearts lined with delicate shimmer.", False),
        "ring_139.jpg": ("Dual Butterfly Bypass Gold Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Open bypass band finished with twin dainty butterfly motifs.", False),
        "ring_140.jpg": ("Timeless Four-Prong Solitaire Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Iconic cathedral solitaire engagement ring in warm yellow gold.", True),
        "ring_141.jpg": ("Rose-Gold Diagonal Spark Gents Ring", "rings:gents-bands", "rings:comfort-fit-band", "Gents", "Wide satin rose-gold men's band accented with a crisp stone diagonal.", True),
        "ring_142.jpg": ("Double-Groove Rose Gold Band", "rings:gents-bands", "rings:comfort-fit-band", "Gents", "Dual-track rose-gold comfort band with a slanted diamond bar.", False),
        "ring_143.jpg": ("Signet Heart Pavé Gold Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Softly rounded gold band framing a sparkling pavé heart crest.", False),
        "ring_144.jpg": ("Starlight Trio Bypass Gold Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Three ascending floral clusters sweeping gracefully across the finger.", False),
        "ring_145.jpg": ("Wave Cascade White-Gold Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Fluid multi-ribbon band lined with fine white stones.", False),
        "ring_146.jpg": ("Square Kite-Frame Diamond Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Architectural diamond-set square frame on a split gold band.", False),
        "ring_147.jpg": ("Illusion Halo Petite Gold Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Slender everyday ring centered with an illusion-set circular cluster.", False),
        "ring_148.jpg": ("Crescent Vine Five-Stone Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Sweeping asymmetrical gold ribbon dotted with five graduated stones.", False),
        "ring_149.jpg": ("Marquise Eye Halo Gold Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Open-twist shank cradling a circular pavé medallion.", False),
        "ring_150.jpg": ("Rose-Gold Twin Cloud Wave Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Sculptural double-wave rose-gold ring with delicate inner shimmer.", False),
        "ring_151.jpg": ("Chain-Shoulder Amethyst Drop Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Pear amethyst halo ring suspended on dainty gold chain shoulders.", False),
        "ring_152.jpg": ("Swirling Pinwheel Diamond Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Spinning rosette motif encrusted with luminous stones.", False),
        "ring_153.jpg": ("Eight-Petal Jasmine Gold Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Symmetric jasmine blossom diamond cluster on polished gold.", False),
        "ring_154.jpg": ("Navratna Nine-Gem Auspicious Ring", "rings:navratna-heritage", "rings:auspicious-gem", "Both", "Sacred nine-gemstone square cluster crafted for timeless blessings.", True),
        "ring_155.jpg": ("Personalised Initial Medallion Ring", "rings:navratna-heritage", "rings:auspicious-gem", "Both", "Classic coin-crest gold signet ring featuring an engraved monogram.", False),
        "ring_156.jpg": ("Grand Mandala Pavé Cocktail Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Concentric triple-halo diamond mandala statement ring.", True),
        "ring_157.jpg": ("Two-Tone Rose Heart Infinity Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Rose-gold heart nestled inside a silver-tone infinity ribbon.", False),
        "ring_158.jpg": ("Royal Crown Two-Tone Solitaire", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Gold crown prongs elevating a solitaire stone on a white-tone band.", False),
        "ring_159.jpg": ("Hammered Gold Dome Floral Ring", "rings:navratna-heritage", "rings:auspicious-gem", "Both", "Textured matte gold dome centered with a seven-stone floral rosette.", False),
        "ring_160.jpg": ("Matte Centerline Platinum-Tone Band", "rings:gents-bands", "rings:comfort-fit-band", "Gents", "Clean architectural gents ring with a single pinpoint diamond.", True),
        "ring_161.jpg": ("Lovebird Ruby Enamel Twin Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Artistic twin songbirds crafted in crimson stone and gold.", False),
        "ring_162.jpg": ("Five-Blossom Eternity Band", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Row of five sculpted diamond flowerettes across a yellow gold band.", False),
        "ring_163.jpg": ("Onyx Geometric Envelope Signet", "rings:gents-bands", "rings:comfort-fit-band", "Gents", "Bold black-onyx rectangular signet ring with sharp gold geometry.", True),
        "ring_164.jpg": ("Heritage Milgrain Gold Band", "rings:gents-bands", "rings:comfort-fit-band", "Both", "Classic beaded-edge 22KT inspired gold wedding band for him & her.", False),
        "ring_165.jpg": ("Leaf-Tip Open Twist Silver Band", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Minimalist bypass band ending in sculpted twin leaves.", False),
        "ring_166.jpg": ("Tri-Cluster Bridal Bouquet Ring", "rings:floral-cocktail", "rings:cluster-motif", "Ladies", "Sparkling floral cluster bouquet with baguette accents.", False),
        "ring_167.jpg": ("Double-Loop Heart Halo Ring", "rings:solitaire-promise", "rings:classic-prong", "Ladies", "Interlocking gold loops sparkling with fine pave borders.", False),
        "ring_168.jpg": ("Panna Emerald Royal Halo Ring", "rings:navratna-heritage", "rings:auspicious-gem", "Ladies", "Deep green oval emerald surrounded by a sunburst of emerald & white stones.", True),
    }

    for fname in sorted(os.listdir(os.path.join(SRC_IMAGES, "ring"))):
        if not fname.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
            continue
        title, sub_k, type_k, gender, desc, feat = ring_metadata.get(
            fname,
            (f"Signature Gold Ring {fname}", "rings:solitaire-promise", "rings:classic-prong", "Both",
             "Fine handcrafted ring design.", False)
        )
        r_color = "Rose Gold" if "Rose" in title else ("White Gold" if "White" in title or "Platinum" in title or "Silver" in title else ("Two-Tone Gold" if "Two-Tone" in title else "Yellow Gold"))
        r_purity = "18KT (750)" if "Diamond" in title or "Solitaire" in title or "Rose" in title or "Platinum" in title else "22KT (916)"
        r_weight = "6.80 g" if gender == "Gents" else ("4.90 g" if "Navratna" in title or "Mandala" in title or "Emerald" in title else "3.40 g")
        add_product(
            f"ring-{fname}", title, "rings", sub_k, type_k, gender, desc,
            f"ring/{fname}", f"ring/{fname}", featured=feat,
            weight_grams=r_weight, metal_color=r_color, purity=r_purity
        )

    db = {
        "categories": categories,
        "subcategories": subcategories,
        "product_types": product_types,
        "products": products,
        "hero_banners": hero_banners,
    }

    with open(DB_PATH, "w", encoding="utf-8") as f:
        json.dump(db, f, indent=2, ensure_ascii=False)

    print(f"Seeded {len(categories)} categories, {len(subcategories)} subcategories, "
          f"{len(product_types)} product_types, {len(products)} products, "
          f"{len(hero_banners)} hero_banners -> {DB_PATH}")


if __name__ == "__main__":
    main()
