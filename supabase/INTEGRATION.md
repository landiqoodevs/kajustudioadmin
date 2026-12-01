# Storefront integration contract (the public site is NOT modified by this project)
Flow: Owner > Dashboard > Supabase (Auth + Postgres + Storage) > Public storefront > visitors.
The storefront uses only the **anon** key; RLS guarantees it can read published content and nothing else.

## Tables (public read rules are enforced by RLS)
| Table | Public can read | Key fields |
|---|---|---|
| `products` | `status = 'published'` | id uuid, slug, name, short_description, description, price numeric, sale_price numeric\|null, availability `available\|sold_out`, collection_id, is_featured, sort_order, updated_at |
| `product_images` | images of published products | product_id, path, alt_text, sort_order, is_cover |
| `collections` | `is_published` | id, name, slug, description, image_path, sort_order |
| `announcements` | `is_active` and within start/end dates | title, message, type `sale\|launch\|general`, link_url, link_label |
| `store_settings` | one row, `id = 1` | store_name, instagram_url, whatsapp_number (digits, country code), contact_email, currency |

## Image URLs
`{SUPABASE_URL}/storage/v1/object/public/product-images/{path}` (or `supabase.storage.from('product-images').getPublicUrl(path)`). Paths look like `products/<productId>/<uuid>.webp`. Images are resized to max 1600 px WebP. Show the image with `is_cover = true` first, then by `sort_order`. Note: the bucket is public-by-URL; images of unpublished products are only hidden by their random URLs, so don't upload anything secret.

## Queries (supabase-js v2)
```js
// published products with images + collection
sb.from('products').select('*, product_images(path,alt_text,sort_order,is_cover), collections(name,slug)').order('sort_order');
// one product page
sb.from('products').select('*, product_images(*)').eq('slug', slug).maybeSingle();
// published collections / active announcements / settings
sb.from('collections').select('*').order('sort_order');
sb.from('announcements').select('*').order('created_at', { ascending: false });  // RLS already filters to active + in-date
sb.from('store_settings').select('*').eq('id', 1).maybeSingle();
```
Prices: show `price` struck through and `sale_price` when `sale_price` is not null. Show "Sold out" when `availability = 'sold_out'` and disable Add to bag.

## Fallback if the backend fails
Keep the current hard-coded `js/products.js` as the fallback: try Supabase (timeout ~4 s); on error or empty result, render the hard-coded catalogue; optionally cache the last good response in localStorage. Never show an error page for catalogue failures.

## Migrating the current demo data
Create the 5 bags in the dashboard (names/slugs `cherry-kiss`, `midnight-kiss`... match the storefront's slugs), upload their photos, set price 2999 / compare-at price handling (the storefront's ₹4,499 "was" price has no field here; add a `compare_price` column or treat `price` as 4499 and `sale_price` as 2999), then switch the storefront to read from Supabase. Fields the storefront has that this schema doesn't: spec table, feature list, `model3D`; keep these in the storefront until columns are added.
