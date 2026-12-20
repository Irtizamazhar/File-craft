# Administrator portal

The portal has its own address, sign-in page and session. It exists only when the server has a valid `EDITGOO_ADMIN_PATH`.

| Address | Purpose |
| --- | --- |
| `https://www.editgoo.com/<EDITGOO_ADMIN_PATH>/login` | Administrator sign-in |
| `https://www.editgoo.com/<EDITGOO_ADMIN_PATH>/dashboard` | Reports |

The old `/admin` page is gone and answers 404. It does not point to the new address.

## Set up on Hostinger

1. On your own computer run `node scripts/admin-setup.mjs path` and keep the value in a password manager.
2. In hPanel open the Node.js app, then **Environment variables**, and add `EDITGOO_ADMIN_PATH` with that value (32 letters and digits, no slash).
3. Redeploy or restart the app, then open the sign-in address above.
4. Sign in with the email and password of an existing account whose `role` is `admin`. Accounts and passwords are unchanged.

An administrator who has only used "Continue with Google" has no known password. Run `node scripts/admin-setup.mjs password` and run the one `UPDATE` it prints in phpMyAdmin.

## Two-step sign-in (optional, recommended)

Do this after the normal sign-in works.

1. Run `node scripts/admin-setup.mjs totp` and add the key to an authenticator app.
2. Add `EDITGOO_ADMIN_TOTP_SECRET` in Hostinger and restart the app. The sign-in page then asks for the six-digit code.

If the phone is lost, remove the variable and restart. One key is shared by all administrators.

## How it is protected

- The private address is only an extra barrier. Every page and report also needs a live admin session and an active account that still has the admin role, checked in the database on each request.
- Admin sessions use the existing `sessions` table with a separate token hash, so no database change is needed. A customer session never opens the portal, and an admin session is not a customer session.
- The `editgoo_admin` cookie is Secure, HttpOnly and SameSite=Strict, and is sent only to the private path. It ends after 30 minutes without activity and always after 8 hours. The token changes at sign-in and each time the dashboard is opened. Changing the account password ends all sessions.
- Sign-in and sign-out need the exact site origin and a custom header (CSRF protection). Sign-in is limited to 8 attempts per address and per account in 15 minutes, per server process.
- Answers are `no-store` and `noindex`, with a strict content security policy and no public scripts, ads or analytics.

## Change the address

Set a new `EDITGOO_ADMIN_PATH` and restart. The old address stops working at once and administrators sign in again.
