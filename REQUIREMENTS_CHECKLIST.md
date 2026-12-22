# Requirements traceability

Status describes local evidence only. Marks remain for the judges to determine.

| Area | Implementation | Verification and open items |
|---|---|---|
| Authentication · 10 | Auth, Users, Security. Fan-only registration, normalized unique email, signed roles, protected admin commands. | Passed local API checks including attempted role assignment. |
| Simulator · 12 | Engine, Cricket, Store, Ball, Game. T20, extras, stats, cycles and checkpoints. | Unit, restart and match cycle checks passed. Simplifications in ARCHITECTURE.md. |
| WebSockets · 20 | Hub, useLive. Per-session queue, cursor, ordered replay, gap recovery. | 50 local sockets passed twice. Internet latency, prolonged overload and multiple replicas unverified. |
| Predictions · 15 | Picks. Server-selected period, unique key, conditional point writes and aggregate standings. | Race, late bet and correct winner passed. Confirm official partial-over policy. |
| Chat · 10 | Chat, Groq. Persistent recent history, names, rolling limit, moderation before publication. | Rejection and limit passed locally. Provider path unverified. |
| AI · 18 | Groq, Facts, Summaries. Constrained commentary, fact selection, moderation, cache, cooldown and fallback. | Verified local facts and fallback only. Provider quality, response format and competition acceptance of constrained generation remain open. |
| Engineering · 15 | React dashboard doubles as landing page. Live totals, over, scorecards, account dialog, predictions, chat, rankings, Ask, admin, loading and connection states. | Production build, Chrome signup, Ask, scorecard, 375px width and offline reload passed. No formal accessibility audit. |
| Bonus | Three-line innings highlights, browser dictation, PWA offline scorecard. | Two fallback summaries and offline reload passed. Microphone and Groq ranking untested. No push or Redis. |
| Deployment | Dockerfiles, Compose, Railway and Vercel settings, environment templates and local Git. | Docker unavailable. No remote publication, Atlas connection, live uptime guarantee or submission. |

