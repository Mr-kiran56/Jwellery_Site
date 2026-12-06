# SWARNA — Luxury Jewellery Visual Showcase

A mobile-first, responsive Indian jewellery showcase website inspired by leading luxury houses (Tanishq, CaratLane, Kalyan, Malabar) — designed strictly for visual exploration without e-commerce clutter (no prices, carts, or checkout).

## Key Features
- **2-Second Brand Splash Screen**: Clean ivory `#FAF8F3` introduction with animated SVG crest and Playfair Display wordmark.
- **Exact 9 Primary Categories + Dynamic Hierarchy**:
  - `Mangalsutra Dollar`, `Pendants`, `Side Mopu` (Ladies only), `Earrings` (Ladies only), `Necklets`, `Rings`, `Kada`, `Bangles` (Ladies only), `Bracelets`
  - Plus `Unclassified` review queue in Admin for ambiguous uploads.
  - Dynamic Subcategories & Product Types manageable in `/admin`.
- **Flexible Image Display (`FlexImage`)**: Automatically adapts framing for portrait, square, and landscape photographs without stretching or distortion.
- **Hero Carousel**: Auto-cycles every 3 seconds with swipe gestures, arrows, diamond pagination dots, and full Admin management (upload, edit, toggle active, drag-and-drop reorder).
- **Interactive Product Viewer**: Multi-image gallery, zoom (`100%–300%`) + pan, keyboard/arrow navigation, device-only 7-day guest Wishlist (no login, no DB), Recently Viewed strip, and Similar Designs.
- **Role-Based Access & Backend Security**:
  - Public Users see zero admin controls.
  - Admins sign in at `/admin` (default passcode: `goldadmin53`, configurable via `ADMIN_PASSCODE` in `.env.local`) or Supabase Auth. All write routes verify an HMAC-signed HttpOnly session cookie on the server.

## Quick Start (Local Demo Mode)
1. Install dependencies:
   ```bash
   npm install
   ```
2. Seed the demo catalogue from `Jwelery_Images/` (originals remain untouched):
   ```bash
   npm run seed
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` for the showcase, or `http://localhost:3000/admin` (passcode: `goldadmin53`) for administration.

## Connecting Supabase (Production Mode)
1. Run `supabase/schema.sql` in your Supabase SQL Editor.
2. Fill in `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. Add an admin user in Supabase Auth and insert their UUID/email into `public.admin_profiles`.
4. Restart the Next.js server — the app automatically switches to live Supabase PostgreSQL & Storage.

## Customizing Brand Name
Update `BRAND_CONFIG.name` and `BRAND_CONFIG.subtitle` in `src/config/brand.ts`.
