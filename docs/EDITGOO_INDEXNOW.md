# Editgoo IndexNow deployment runbook

## Trigger

Hostinger's [Node.js deployment workflow](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) redeploys a GitHub-connected app after a push. A repository push or the build finishing does not establish that the expected production release is serving traffic. A usable post-success trigger for this site has not been verified.

After approval, run the command from a trusted workstation or runner after Hostinger marks the deployment successful. Use the full commit SHA shown by Hostinger. An authenticated success event can invoke the same command later, once the event is verified to identify this site, its production environment and the deployed SHA. The runner must serialize executions and keep the same state file on persistent private storage outside the checkout and public web root. Ephemeral runner artifacts alone are insufficient for concurrent jobs. Be aware that Hostinger's managed Node.js plans may restrict npm commands over SSH. The runner only needs Node.js 20 or later and network access to the two HTTPS hosts.

## Verify the release and initialize state

The build uses the Git checkout SHA. If the Hostinger build has no Git metadata, supply EDITGOO_RELEASE_SHA as the exact deployed commit SHA in that build's environment. Do not reuse a stale value across releases. An indexed build for the canonical host exposes a read-only /indexnow-release.json manifest and an editgoo-release meta tag on canonical pages. The manifest contains the complete sitemap inventory with revision timestamps. The command checks the live manifest against the expected SHA and sitemap, verifies the homepage and the existing key, and verifies changed pages by HTTP status, canonical, indexability and release marker. Deleted pages must return HTTP 404 or 410. A redirect is not treated as a verified deletion.

On the first approved live release containing this feature, initialize state without posting. Set EDITGOO_DEPLOYED_SHA to the full SHA from the successful Hostinger deployment, and EDITGOO_INDEXNOW_STATE to an absolute path in an existing private directory. Use the same state path for subsequent runs.

~~~powershell
node scripts/indexnow.mjs --release $env:EDITGOO_DEPLOYED_SHA --state $env:EDITGOO_INDEXNOW_STATE --deployment-confirmed --baseline
~~~

Baseline mode does not backfill historical URLs or overwrite an existing state. Keep a backup of the state file. If it is lost, restore the backup or explicitly establish a new baseline with the current verified deployment.

## Preview and submit

~~~powershell
node scripts/indexnow.mjs --release $env:EDITGOO_DEPLOYED_SHA --state $env:EDITGOO_INDEXNOW_STATE --dry-run
node scripts/indexnow.mjs --release $env:EDITGOO_DEPLOYED_SHA --state $env:EDITGOO_INDEXNOW_STATE --deployment-confirmed --submit
~~~

Dry-run performs production GET checks, prints the delta and leaves state untouched. Submit mode is the manual fallback following release approval. Ordinary builds, requests and test runs perform no IndexNow POSTs. Only added, revised or verified deleted canonical URLs are submitted to https://api.indexnow.org/indexnow. The command logs outcomes, sends up to 100 URLs per request, and paces requests and retries. HTTP 200 and 202 checkpoint an accepted batch. A 202 means key validation is still pending. HTTP 400, 403 and 422 require correction. Timeouts, HTTP 429 and 5xx are retried within a bounded budget. Longer Retry-After values become a persisted cooldown.

Rerun the same command after correcting a failure. Acknowledged batches are checkpointed so successful URLs are skipped. If a process dies after remote acceptance but before the checkpoint is saved, or a network timeout hides the response, a retry may repeat that batch. IndexNow does not offer an exactly-once acknowledgement. If a crash leaves the .lock directory, verify that no runner is active before removing the empty lock directory. Acknowledge that an acceptance is a notification receipt, not an indexing guarantee.

## Maintaining lastmod and content versions

Edit lib/content-revisions.ts when a public path has a meaningful content change. Record the verified UTC revision timestamp, for example the approved content commit time. The sitemap and release manifest automatically share that value, and the command treats it as the URL's new content version. For guides, the registry's updated date supplies lastmod by default. Use a per-path timestamp for a second meaningful edit on the same calendar day. Registry additions and removals flow through the sitemap without maintaining a separate IndexNow URL list. Review the listing's own revision if it changed.

Markup-only deployment identifiers, caching, tracking and unrelated changes should leave content dates alone. Semantic relevance is an editorial decision. The build never substitutes the current date for missing revision entries or infers that a deployment changed every page.

