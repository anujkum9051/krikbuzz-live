## Approved rollout on main, December 26

Pushed the release branch and merged 272b066. Render served the dual reader and advanced during replay of 10458–10463. Verified a private Windows-encrypted export of eight collections before enabling writes. It is a live BSON export, not a transactional snapshot. Never distribute .private. Dockerfile, Wickets and PushIdentity now enable compact writes and encrypted server-managed VAPID. Local PushIdentityTest passed. Verify final revision, mixed replay, public key and live socket. Emergency rollback to 272b066. No UI change. Physical device receipt and provider capacity remain open. Older entries follow.

## Current handoff • release/compact-history • 26 Dec

Production and origin/main stay at 679af34. Code commits 9fc32f4 storage, 4fed117 quota/clock, 99ec3c3 Redis and encrypted push preparation, c22bc96 winner packing. Final documentation covers README, WALKTHROUGH, RELEASE, architecture, deployment, matrix and test notes. Example settings only. No frontend, production secret or hosting changes. No public branch push because automatic preview deployment is not approved. Never stage Configure-Cloud.ps1 or .private.

Next obtain owner approval before publication/merge/deployment. Follow RELEASE.md. Recheck Atlas consumption, back up privately, deploy dual readers first, retire old instances, then enable KB_COMPACT_WRITES only with write approval. Roll back by disabling compact writes on the same reader. Real Redis, Render VAPID configuration, device receipt, speech, strict live timing, full provider quota and always-on uptime remain open. Do not repeat prior validation unless relevant code changes.

## release/compact-history • final storage measurement

PackedBall encodes repeated winner phrases as team, margin and unit. PackedBallTest#mixedReplayAndLostCheckpoint passed after the change. Mean 192.334 bytes over 500 compact rows with previous results present. tests/capacity.mjs projects 323.06 MB including a 25 MB allowance, 35.39% remaining if enabled immediately. Next preserve a Git bundle and release report, obtain owner approval for rollout.

## release/compact-history • relay and push checkpoint

Hub and RedisFeed use optional Jedis transport. RelayTest rejected raw balls and invalid remote plaintext configuration. An initial TCP emulator run failed because its Windows socket blocked pub/sub. With a nonblocking Windows test socket the loopback test passed. tests/relay.mjs passed with two Spring JVMs, real disposable MongoDB, a Redis protocol emulator and separate sockets. Four identical deliveries and both chat directions were checked. No real Redis server or production rollout claimed. Prepare-Push.ps1 generated and checked a private Windows DPAPI key, ignored by Git. Render secrets still require approval. Next finalize release files and migration/rollback instructions.

## release/compact-history • quota and clock checkpoint

Budget now reserves real calls through one Mongo ai_quota document with revision checks, rolling caps and shared Retry-After. SharedBudgetTest passed with two clients and a restart on disposable Mongo. Engine and DeliveryClock instrument slow stages and retry an early lease check within the owner's grace period. The interval remains 2750 ms. Compiled, no new latency claim. Next add optional Redis and target its relay behavior.

## release/compact-history • storage checkpoint

Game and PackedBall hold a versioned roster and independent binary scores. Store reads both formats in Spring. Engine and Picks use the shared store. PackedBallTest passed 2/2 against disposable Mongo, mean 210.108 BSON bytes for 500 balls, mixed replay, AI update and missing checkpoint. Deployment requires approval. Roll out reader first with KB_COMPACT_WRITES=false, retire old readers, then enable for new inserts only. Roll back by disabling writes on this dual reader. Never restore a legacy-only binary against packed rows. No existing records changed. Next address response caching, simulator jitter and quota handling, then package the branch.

# Branch release/compact-history • base 679af34

Production unchanged. Atlas read-only sample 10,368 balls, mean 3,290 bytes, data 34,152,741 bytes and indexes 831,488 bytes. No deletion or historical rewrite approved. Next implement compact snapshots with a mixed-format reader and opt-in writes. Validate BSON size, round trips, AI patch and restart in isolated Mongo. Preserve production main. Never stage Configure-Cloud.ps1.

## Release review • 25 December 2026

Use [FINAL_REVIEW.md](FINAL_REVIEW.md) for the current matrix, evidence, limitations and hosting decisions. The records below describe earlier revisions. The backend package passed 26 tests with MongoDB. Vite built successfully and the isolated browser, recovery and two-process suite passed. Production Chrome installed, entered standalone mode and relaunched offline. Current source verifies complete Groq sentences, preserves explicit fallback labels and includes a reproducible installation test. Next, check the deployed revision and run the public probes in README. Physical microphone and push testing, provider capacity and continuous hosting remain open.

# Competition hardening release

Completed the authentication, replay, toss, contract, moderation, AI provenance, prediction award and cross-process clock checks. See README, REQUIREMENTS_CHECKLIST and TEST_RESULTS for source paths and commands. Sessions.java, tests/isolated.mjs, tests/sessions.mjs, tests/production.mjs and tests/fanout.mjs are new. Local Maven build passed 23 tests and the Vite build succeeded.

Next task after release is a sustained production soak and review of private Render latency logs. Recheck uptime, browser cookie policies, quota, physical device notifications and microphone permissions. Redis is not configured. All older records below describe earlier versions.

## December 23, 2026 verification

The approved dashboard is unchanged. Groq.java now validates and caches commentary openings by delivery category. OpeningTest.java covers invalid output and reuse. tests/chat-browser.mjs checks two-way delivery in isolated browser sessions. Both browser suites now support the isolated test setup and the smoke test accepts either legitimate Ask source. See TEST_RESULTS.md for measured results, including Atlas recovery, live provider calls and 50 clients.

Next task after deployment authorization is to check the hosted origin, Atlas network access and WebSocket latency on the selected host. Continuous service and hosted performance remain unverified. Keep one simulator writer. No deployment or submission was made.

# Build log
1. Empty workspace. Java 25, Node 24, Git installed. No Maven, Docker or mongod on PATH. Official attachment unavailable. Next build security and persistence.
2. Users, Auth, Security created. Compile requested. Next simulator.
3. Auth compile passed. Game and Ball, Store and simulator created. Next replay. Build queued in work/p3.log.
4. Hub and REST endpoints added. Next fan interactions. Build queued in work/p4.log.
5. Predictions and chat added. Next Groq. Build queued in work/p5.log.
6. Simulator and replay compiled. Groq and facts added. Next React. Build queued in work/p6.log.
7. Backend package passed and local Mongo connected. React dashboard, Auth, Fans, useLive added. Next integration tests.
8. Added EngineTest and tests/live.mjs. Next fix regressions. Build queued in work/p8.log.
8b. Local test 200/200 under 1s, browser smoke passed. Mockito dynamic attach pipe denied, switching to subclass mock maker. Build queued in work/p8b.log.
9. Added Summaries, voice input, service worker and offline score. Next verify package and deployment docs.

10. Local release packaged. Created README, ARCHITECTURE, DEPLOYMENT, WALKTHROUGH, TEST_RESULTS and REQUIREMENTS_CHECKLIST, both Dockerfiles, Compose, environment examples, launchers and host configuration. See git ls-files for the exact source inventory.

## Initial handoff before the second audit

All ten phases reached local verification. Maven package passed 4 tests, Vite production build passed, Chrome responsive and offline checks passed. Release test ran 50 sockets with 200 observations and 92 ms maximum. Restart, auth, prediction race, scoreboard, chat and cycle tests passed. See TEST_RESULTS.md for commands, fixes and limits. Local demo ports 5188, 8088 and 27189. Start-Local.cmd requires the original workspace. Service availability after the session is not guaranteed.

Remaining work includes schema confirmation, real Groq verification, Docker and hosted tests, database capacity planning and deployment. No official attachment or provider credentials available. No Redis or wicket push. No GitHub push or submission. Single writer only. Free tier limits can interrupt service. Known limitations and assumptions are in README and ARCHITECTURE.

Exact next task: obtain the official Round 2 document and compare every payload in README against the judging contract. Then run on isolated Atlas staging with an authorized Groq key, check AI source labels, run hosted latency tests and obtain hosting and publication authorization before releasing.


## Latest handoff · second audit

Continued the existing eae82ee repository after verifying the original 66-file backup. No reinitialization. Backup archive krikbuzz-live-backup-eae82ee.zip and release archive krikbuzz-live-audited.zip are siblings of the project folder.

Completed changes include Configure-Cloud.ps1 and Verify-Cloud.ps1 for Windows account-encrypted staging credentials, extended restart test, Groq request Budget and retry handling, indexed prediction recovery queries, malformed replay cursor handling, optional Wickets Web Push with WicketAlerts and service worker, a GitHub Actions integration workflow, provider and public API tests, and all seven updated guides. Source inventory is available through git ls-files.

Final verification recorded nine passing Java tests, a successful frontend production build, successful browser and public endpoint checks, local MongoDB restart with full score and latest ball equality, chat and auth checks, late and duplicate predictions, cycle change and ordered replay. Last 50-client run saw 200 events at p95 63 ms and maximum 65 ms locally. See TEST_RESULTS.md for scope and previous failures. The preview uses Java on 8088 with Vite preview on 5188 and local MongoDB on 27189. It does not provide public uptime.

Outstanding issues include the missing official attachment, Atlas and Groq account verification, physical microphone and Web Push delivery, GitHub authentication, Docker execution, CI and hosting. GitHub CLI did not have a working login. No push, purchase, submission, remote provisioning or monitoring was performed. Run only one active instance. Redis remains deferred. The free Atlas quota cannot safely be assumed sufficient for continuous full history.

Previous handoff: use the account owner's Atlas credentials with Configure-Cloud.ps1 and run Verify-Cloud.ps1 Atlas, then Verify-Cloud.ps1 Groq with an authorized free-tier key. Record actual results. Compare the organizer contract before any authorized staging release, then run tests/public.mjs and the authenticated tests against staging. Check the January 31 uptime plan before going live.

## Local cloud setup · December 22, 2026

The Windows setup is now Configure-Cloud.cmd → Configure-Cloud.ps1. It presents three masked fields with paste enabled. Use a fresh Atlas driver URI, the actual password in its own field and a fresh Groq key. The application targets krikbuzz with authSource=admin. It does not copy local fan or match history into Atlas. DPAPI protects settings for the current Windows account in ignored .private files. JWT and admin credentials are generated separately from the previous offline profile. No secret goes in a Vite variable.

Watch-CloudSetup.ps1 manages the development preview on 8088 and 5188. It requires the prepared workstation, including local Mongo on 27189. It retains a local preview until Save and Continue writes a readiness marker. It verifies Atlas with two Java processes and Groq against a separate local database with synthetic chat. When both checks pass, it restarts its own services with cloud settings and runs tests/public.mjs. Read .private/preview-status.log for sanitized results. A failed provider check keeps the local preview available. For another attempt correct the settings and save again. Do not run a second simulator on the same database while checking persistence.

Previous checkpoint: the local API and frontend were restarted and the in-app browser showed Connected and LIVE. The cloud credential files have not yet been saved. Next verify the marker, review the two provider results and repeat any failing tests. No deployment or paid resource was requested.

## Cloud verification completed · December 22, 2026

Save and Continue was received at 23:39 IST. The updated existing Windows dialog has the Atlas URI template prefilled and masked, two Paste from Clipboard buttons, Ctrl+V and right-click Paste handlers. Windows DPAPI protects the private settings. Only the provider host, username and placeholder are part of the GUI template.

Atlas recovery passed at 23:39:33 IST and live Groq checks passed at 23:39:51. The supervisor switched the local preview to Atlas database krikbuzz and Groq. The restarted backend and frontend passed smoke checks at 23:40:03. A separate combined check confirmed stored Groq commentary and a matching answer to a run-rate question. The preview is local at http://localhost:5188 with the backend on 8088. This is not a public deployment. No purchases or GitHub publication occurred.

Use Start-Local.cmd for later starts with saved settings. Do not run a second simulation writer on this database. Provider quotas can result in labeled fallback commentary. Next work outside this request includes confirming the organizer schema and testing any future hosted service separately.
