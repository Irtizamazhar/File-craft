# Administrator portal

The portal has its own address, sign-in page and session. It exists only when the server has a valid `EDITGOO_ADMIN_PATH`.

| Address | Purpose |
| --- | --- |
| `https://www.editgoo.com/<EDITGOO_ADMIN_PATH>/login` | Administrator sign-in |
| `https://www.editgoo.com/<EDITGOO_ADMIN_PATH>/dashboard` | Reports |

The old `/admin` page is gone and answers 404. It does not point to the new address.

## Set up on Hostinger

Supply the existing `EDITGOO_ADMIN_PATH` along with `EDITGOO_ADMIN_EMAIL`, `EDITGOO_ADMIN_PASSWORD_HASH`, and `EDITGOO_ADMIN_SESSION_SECRET` in the server environment. The hash format is `scrypt:<32 hex salt characters>:<128 hex hash characters>`. Use a random 32-byte session secret encoded as 64 hex characters.

Sign in with the configured administrator email and password. The separate admin cookie is HttpOnly, Secure in production, SameSite Strict, and scoped to the private path. Sessions expire after 30 minutes of inactivity or eight hours, whichever comes first. The running Node process holds active session IDs for immediate logout and rotation. Restarting it clears its sessions. In a multi-worker deployment, requests for a session must reach the same worker.

Admin sign-in and authorization use the server configuration and signed sessions. Report data continues to come from MySQL. Sign-in and logout require the exact site origin and the custom admin request header.
