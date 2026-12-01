# Studio Cajue Owner Dashboard: Setup (beginner friendly)
You need: a free Supabase account (supabase.com) and a place to host static files (GitHub Pages, Netlify, Cloudflare Pages...).
**Never** put the `service_role` key, database password or any "secret" key in this project. Only the public **anon/publishable** key goes in `js/config.js`.

## 1. Create the project
Supabase > New project > pick a name, a strong database password (store it in a password manager, you won't need it in the code) and the nearest region (e.g. Mumbai).

## 2. Authentication
Authentication > Providers: keep **Email** enabled. Authentication > Sign In / Providers: **turn OFF "Allow new users to sign up"** so nobody else can register.
Authentication > URL Configuration: set **Site URL** to the address where the dashboard will live (e.g. `https://yourname.github.io/studio-cajue-admin/`) and add the same address (with `index.html`) under Redirect URLs. This makes "Forgot password" work.

## 3. Create the owner account
Authentication > Users > **Add user** > enter the owner's email + a strong password (tick "Auto confirm user").

## 4. Run the database schema
SQL Editor > New query > paste all of `supabase/schema.sql` > Run. It should say "Success". This creates the tables and the security rules (Row Level Security).

## 5. Authorise the owner (important)
Being logged in is NOT enough. Only users listed in the `owners` table are admins. In the SQL Editor run (use the owner's real email):
```sql
insert into public.owners (user_id) select id from auth.users where email = 'OWNER_EMAIL_HERE';
```
Check: `select * from public.owners;` shows exactly one row.

## 6. Image storage
SQL Editor > paste all of `supabase/storage-policies.sql` > Run. This creates the `product-images` bucket (JPG/PNG/WebP, max 5 MB) and lets only the owner upload, replace or delete.

## 7. Connect the dashboard
Project Settings > API: copy **Project URL** and the **anon / publishable** key into `js/config.js` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`). Do not use the service_role key.

## 8. Test locally
Serve the folder (ES modules need http): `python3 -m http.server 8000` and open http://localhost:8000. Then:
1. Log in with the owner. A wrong password should say "Incorrect email or password".
2. Products > Add product > save. Add 2 images; set a cover. Edit, reorder, remove.
3. Publish / Unpublish / Mark sold out / Duplicate / Delete (asks for confirmation).
4. Collections > create, assign a product. Announcements > create, preview, activate. Settings > save.
5. **Public access test:** in the SQL Editor run `set role anon; select name, status from products;` and then `reset role;`. Only `published` rows must appear. Also try `set role anon; insert into products (slug,name,price) values ('x','x',1);` which must fail with a permission/policy error.
6. **Non-owner test:** add a second user in Authentication > Users (do NOT add them to `owners`) and try to log in: access must be denied.

## 9. Deploy and secure
Upload the folder to any static host. The files contain no secrets. Recommendations: use a strong owner password; keep sign-ups disabled; add the deployed URL to Supabase Site URL/Redirect URLs; the dashboard pages are `noindex`. Security is enforced by Supabase (RLS + owners table), not by hiding the URL.

## 10. If something fails
- "Dashboard isn't connected": config.js still empty.
- Login works but "not authorised": step 5 not done, or wrong email.
- Save says "no permission": run step 4 and 5 again; confirm `select public.is_owner();` returns `true` while logged in (use the dashboard, not the SQL editor, which runs as admin).
- Image upload fails: run step 6; check the file is JPG/PNG/WebP.
- Redo from scratch: SQL Editor > `drop schema public cascade; create schema public;` then grants may need resetting; simplest is to create a fresh Supabase project.
