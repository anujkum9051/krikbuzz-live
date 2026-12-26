**December 26 branch update** — [Current checklist, submission text, storage forecast and rollout](RELEASE.md). Earlier results below refer to the deployed baseline. The release branch has been merged into main. See RELEASE.md for current deployment settings.

# Deployment runbook

## Current deployment

Production uses Render for backend and Vercel for frontend. Keep both existing project roots, environment values, database and main branch integration unchanged. URLs are https://krikbuzz-live-saka.onrender.com and https://krikbuzz-live-sable.vercel.app. Verify the deployed revision on both providers after pushing. The backend should serve exactly {"status":"ok"} at /api/health. The new client requests sync=1 at WebSocket join. Test with node tests/production.mjs and TEST_URL set to the backend for node tests/fanout.mjs. Never run admin stepping, test registrations or chat scripts on production.

The refresh cookie requires HTTPS and a browser that accepts partitioned cookies. Allow the exact Vercel origin with credentials. Keep secrets off Vercel. Deployment invalidates legacy access tokens without session IDs. Users sign in once again. No database reset is required. On rollback retain the additive session, quota and prediction fields. Keep a single public backend until side events have shared transport. Render Free stops after idle periods. An always-on instance requires a hosting decision before judging.

## Earlier hosting instructions

No remote repository, paid resource, deployment or competition submission was created. Use a separate staging database for tests. The live test scripts intentionally change the match.

## Release sequence

1. Review git status and git ls-files. Keep .env files, the local work directory, credentials and builds out of Git. Once authorized, create a private GitHub repository, add it as origin and push main. No extra workflow token is needed in the app.
2. In MongoDB Atlas create a project and cluster near the backend. Create a database user restricted to readWrite on krikbuzz. Allow the backend's outbound addresses via Atlas network access. Verify the selected hosting plan supports stable outbound addresses or an appropriate private network. Avoid opening the cluster to arbitrary addresses. Use the Atlas driver SRV URI with the database name krikbuzz, percent-encoded credentials, retryWrites=true and w=majority. Store it as MONGODB_URI in Railway.
3. Create a Railway service from the repo with root backend. Select its Dockerfile and set the config file path to /backend/railway.json if needed. Use one replica with no overlapping active simulators during redeploy. Expose HTTPS and route to PORT. Generate a cryptographically random persistent JWT_SECRET of at least 32 bytes, for example with openssl rand -base64 48. Set FRONTEND_URL to the intended HTTPS Vercel origin. For initial admin creation use a new ADMIN_EMAIL and a random ADMIN_PASSWORD of 14–72 ASCII characters. Never use the demo account. Remove both bootstrap variables after verifying login. Protect the first deployment against account pre-registration. Rotating JWT_SECRET invalidates all sessions.
4. Set GROQ_API_KEY only on Railway and choose GROQ_MODEL available in that account. Default openai/gpt-oss-20b. Without a key the app continues using labeled fallbacks. Verify successful non-fallback moderation, commentary, summary and Ask calls on staging. Check provider limits and billing before leaving the simulation running. Prompt data includes match facts and submitted text.
5. Import the same repo in Vercel with root frontend, framework Vite, Node 24, npm run build and output dist. Set VITE_API_URL to the HTTPS backend base without a trailing slash. Redeploy after variable changes. Update Railway FRONTEND_URL to exactly match the final frontend origin. WSS follows the API scheme. Do not place private values in VITE variables.
6. Check /api/health twice at least five seconds apart. Verify increasing seq, real browser sockets, signup, chat, prediction, leaderboard, admin permissions, offline reload and reconnect. Test a controlled restart and confirm continuity. Keep staging load tests isolated. Roll back to a known good commit with the same database and signing key if necessary.

## Cost, capacity and availability through January 31, 2027

At 2.5 seconds per ball the upper estimate is 24 commentary requests per minute and 34,560 per day before other features. The [Groq published example limits](https://console.groq.com/docs/rate-limits) for openai/gpt-oss-20b at review were 10 RPM, 100 RPD, 8,000 TPM and 200,000 TPD. Check organization limits and [model availability](https://console.groq.com/docs/models). Free quota cannot cover uninterrupted AI at this cadence. Cache hits skip requests. HTTP 429 starts a shared cooldown using Retry-After with a one-minute fallback. Set hard spending limits before enabling any billable provider.

[Railway pricing](https://railway.com/pricing) lists a trial with $5 credits for 30 days and Hobby with $5 minimum monthly usage. Actual metered resources can cost more. Sleeping services stop the simulation. [Vercel Hobby](https://vercel.com/docs/plans/hobby) is free subject to eligibility and quotas. [Atlas free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) list 0.5 GB. At 4 KB per snapshot as an illustration, 34,560 balls per day approach 138 MB/day before indexes and chat. A month would exceed 4 GB at that size. Measure actual database growth. Full replay has no automatic deletion. Choose adequate storage or obtain organizer approval for an archive and retention policy before launch.

Do not promise uninterrupted free hosting. Monitor sequence age externally every minute, check disk and credit usage daily, enable alerts and backups, disable sleep where available, test restore, and ensure funding lasts past January 31. Alerts should distinguish a deliberate pause from a stalled feed. Public availability and end-to-end subsecond performance must be tested from the judging region. Check organizer deadlines independently. No uptime monitoring or renewal has been activated.



## Click-by-click setup for a beginner

Start with a test database. Do not share account passwords, provider keys or screenshots of secret settings in chat. Use a password manager and enable two-factor authentication. In this project Windows PowerShell commands run from the krikbuzz-live folder. The helper scripts use Windows account encryption. They never require a credential on the command line. Use personal, trusted hardware.

### 1. MongoDB Atlas

1. Open [Atlas](https://cloud.mongodb.com/). Register or sign in and verify the account. Use the project picker → New Project, name it Krikbuzz, then Create Project. If the onboarding wizard already created a project, use that project.
2. Open Database → Clusters → Create. Choose M0 Free, choose an available provider and a region close to the backend, name it krikbuzz and select Create. Skip sample data and any paid upgrade. Check that the estimate shows zero. [Atlas free setup](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/)
3. Use a dedicated Atlas database user with readWrite on krikbuzz only. The private setup form expects krikbuzz_user. Rotate any previously shared secrets. [Database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/)
4. Under Network Access → IP Access List → Add IP Address select Add Current IP Address and confirm. Use a temporary entry for testing. Avoid 0.0.0.0/0. If the wizard already added your address, check it is still current. Finish and close.
5. Select Clusters → Connect → Drivers → Java. Open Configure-Cloud.cmd, check the prefilled masked SRV field, enter the unencoded password separately and add the Groq key. Choose Save and Continue. Windows encrypts both settings for your account. The URI is rebuilt for krikbuzz with admin authentication. [Driver guide](https://www.mongodb.com/docs/atlas/driver-connection/)
6. With all other writers to krikbuzz stopped, run .\Verify-Cloud.ps1 Atlas. This test writes a real delivery to krikbuzz. It uses two Java processes on loopback port 18084 to compare the saved snapshot and most recent ball. Check for Restart restored complete snapshot Atlas. Do not run it during a live deployment.
7. For deployment create another user limited to krikbuzz. Store the production driver URI as MONGODB_URI directly in Railway. Keep the Java driver options, insert /krikbuzz before the query string, encode credentials and use authSource=admin. Authorize the backend network separately. [Railway static outbound addresses](https://docs.railway.com/networking/static-outbound-ips) require Pro. A generated public website domain cannot be used as an Atlas source IP. If no stable secure egress is available, pause deployment or select a host with stable egress. Do not broaden Atlas access to compensate.

### 2. Groq

1. Sign in at [Groq Console](https://console.groq.com/keys), verify the account, choose a free-tier project and open API Keys → Create API Key. Give it a descriptive test name and a short lifetime if offered. Save it once in your password manager.
2. Enter the API key in the third masked field of Configure-Cloud.cmd. The launcher reads the encrypted .private files on a fresh backend start. Windows keeps them local to the account. Never commit these files.
3. Start local Mongo and run **.\Verify-Cloud.ps1 Groq**. The test uses a new local database and synthetic input, and makes real provider calls. It requires actual Groq labels for a ball, rate question and allowed chat, and a 422 for an abusive message outside the built-in word list. If it fails, check [usage limits](https://console.groq.com/settings/limits), key project, model availability and response latency. Never substitute a fallback result for a provider pass. [Quickstart](https://console.groq.com/docs/quickstart)
4. In Railway Variables add GROQ_API_KEY and GROQ_MODEL. Match GROQ_RPM and GROQ_RPD to the organization's actual allocation. These counters are per running process. Provider token quotas still apply. Revoke test keys after use. Recreate the encrypted file after rotation.

### 3. GitHub

1. On [GitHub](https://github.com/signup) register, verify email and configure two-factor authentication. Run **gh auth login** and select GitHub.com → HTTPS → browser login. Enter the temporary code only on GitHub.
2. Inspect **git status** and **git ls-files**. Check that .private, .env and build artifacts are absent. When you authorize publication, use **gh repo create krikbuzz-live --private --source=. --remote=origin --push** once. Use **git push origin main** for updates. [GitHub local project guide](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
3. In Actions → Verify Krikbuzz review the integration run. It uses an isolated MongoDB service without real application credentials. Check remaining included runner usage before enabling private-repository runs. No cloud CI result is claimed here.

### 4. Railway and Vercel

1. Sign in to [Railway](https://railway.com/) using GitHub. From New Project select Deploy from GitHub repo. Grant access only to this private repository. Select it, configure the service root /backend under Settings → Source and use Dockerfile. Configure variables listed above before relying on the service. Keep one replica. Check deployment logs for health. Settings → Networking → Generate Domain gives the HTTPS URL. [Railway monorepo setup](https://docs.railway.com/deployments/monorepo)
2. Sign in to [Vercel](https://vercel.com/) with GitHub. Add New → Project → Import the repository. Edit Root Directory to frontend and select Vite. Under Environment Variables add VITE_API_URL with the Railway HTTPS origin for Production. Choose Deploy only when the selected plan is eligible and free. Copy the production domain. [Vercel monorepos](https://vercel.com/docs/monorepos)
3. Return to Railway → Variables. Set FRONTEND_URL to the copied HTTPS origin including scheme and no trailing slash. Apply and redeploy. If either URL changes, update its counterpart and rebuild. Only use the exact authorized origin. A preview URL is a different origin.
4. Set TEST_URL in PowerShell to the deployed HTTPS backend origin and run **node tests/public.mjs**. This reads the public APIs, checks refusal of anonymous writes and expects three consecutive socket events. Then use tests/live.mjs with separate staging credentials on a disposable service. Verify browser CORS, WSS and the UI from the Vercel URL. Never run cycle.mjs against the judged match. An authenticated full deployment check is still pending.
5. Schedule an independent sequence monitor and set usage alerts before announcing availability. A 30-day trial started December 22 would expire before January 31. Review spend and service status weekly. No plan was purchased.

### 5. Optional wicket push

Run **node tests/create-push-key.mjs** once from the repo root. It refuses to overwrite existing material. Put the entire private JSON file in VAPID_JWK on the backend only and use a monitored mailto: address for VAPID_CONTACT. Keep that signing key stable. Use the production frontend on HTTPS or localhost. Sign in and select Enable wicket alerts, then grant permission only on a device you control. Test a wicket with the tab closed and disable alerts afterwards if desired. Missing configuration hides the opt-in. The notification is generic and contains no fan data. Browser subscriptions are device-specific and survive sign-out until disabled or revoked. Browser and OS delivery, especially on mobile, requires a separate physical test.

