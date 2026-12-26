**December 26 branch update** — [Current checklist, submission text, storage forecast and rollout](RELEASE.md). Earlier results below refer to the deployed baseline. The release branch has been merged into main. See RELEASE.md for current deployment settings.

# How the live match works

A MongoDB server-time deadline selects a writer per tick. Standbys follow the durable delivery log. React reads public match data and signs authenticated writes with a bearer token. MongoDB stores all durable state. The browser connects directly to the backend for REST and native WebSockets. No cricket data provider is involved.

## Delivery path

1. DeliveryClock polls a local wake deadline and claims one MongoDB time slot, 2750 ms by default. Engine.copy isolates the published score from subsequent mutations. Cricket.play draws a weighted outcome and updates a Game.Frame. A wicket is credited to the bowler, deliveries marked Wd or Nb add one extra without consuming a legal ball, and the next legal ball after Nb cannot dismiss the batter. The model omits run-outs, byes, fielders and runs off a no-ball. Five bowlers rotate over 20 overs. A tie ends in a tie.
2. The synchronized Engine inserts a Ball with the next long sequence as its Mongo _id, then publishes the immutable-by-convention snapshot. Hub handles it first. A failed insert prevents that delivery from reaching fans. Saving the matches checkpoint comes last. Store.restore compares it to the newest ball, so an older checkpoint cannot roll the score back. This is crash recovery across two writes, not a multi-document transaction.
3. Hub joins a socket under the same engine monitor used for a tick. It records the current highest sequence and installs a queue before releasing the monitor. A virtual thread pages Mongo in ascending order through that boundary, then drains new events from the queue. Only that writer sends to this connection. The queue holds 512 messages. Overflow closes the connection for cursor-based recovery. Heartbeats run after 6 idle seconds. The most recent 128 emitted deliveries have an encoded replay cache. Commentary updates patch that cache. A miss reads the durable log. Health returns a server timestamp in the X-KB-Time header for measuring fan-out without changing the competition JSON.
4. useLive.js seeds the score and up to 60 recent entries. It separately retains the latest accepted sequence in the open page. A reconnect resumes from this cursor, skipping duplicates and reconnecting on a gap. The feed displays 60 entries in reverse chronological order. A page refresh opens a fresh recent window. Chat and standings refresh independently. Delayed commentary patches change a line by sequence.
5. At innings end the final frame remains visible until the next tick. At match end the next ball increments cycle, resets the players and keeps seq increasing. The public id stays demo.

## Collections and ownership

| Collection | Key and purpose |
|---|---|
| users | Generated id and unique normalized email. BCrypt hash, display name and role. |
| matches | One demo checkpoint with both teams, batter indices, current over, totals, target and pause flag. |
| balls | Numeric _id, cycle, innings, over, event data, commentary source and complete post-ball snapshot. |
| predictions | Unique compound index on cycle, innings, over and user. Pending points are null. |
| chat_messages | Generated id, user, display name, text, epoch milliseconds and moderation source. Time index plus user/time index. |
| innings_summaries | Cycle and innings joined into a unique string id. Three verified lines and source. |

Picks.predict takes the same lock as a delivery and recomputes the open over, including a wide on the very first delivery. The database rejects competing duplicate inserts. Picks.settle only sets null points, so duplicate processing cannot add points twice. On startup pending picks are checked against the latest delivery of their over. The standings aggregate stored points across cycles. A never-started over is void. A dedicated worker awards 10/3/0, checks pending bets at startup and periodically retries.

Chat validation runs before insert. A conditional MongoDB update reserves one of five rolling timestamps per fan in chat_windows. A blocked post returns 422 and an excess post returns 429. Only inserted messages are sent. Chat broadcasts are local to the receiving process. Prediction validation consults the durable head under the local engine lock.

## AI trust boundary

Facts.lines reads persisted score snapshots. Java computes totals, tied top scorers, wickets, boundaries, current rate and chase facts. Groq receives user text as data, with instructions to return fact keys. Unknown keys trigger keyword fallback. A valid selection can still be irrelevant, but the answer text comes entirely from server facts. Commentary accepts a constrained opening followed by the exact deterministic delivery text. Summary generation requests three distinct ranked keys. Chat moderation adds a local abuse filter and accepts SAFE or BLOCK. Network failure falls back to local filtering, which cannot catch every language or evasion. AI labels reflect actual accepted output.

Groq uses four workers, a 12-task queue, 2.8 second HTTP timeout, 3.2 second future deadline, a 256-entry bounded cache and a provider-aware cooldown on HTTP 429. Commentary runs after broadcast. A chat request waits for its moderation verdict and Ask uses an asynchronous response. No Groq work is required for scoring. Prompts and chat text can leave the system when the provider is enabled. Avoid sensitive input.

## Security

Security.java configures stateless bearer JWT verification, exact browser origin, BCrypt cost 11 and SCOPE_ADMIN on simulation writes. Tokens expire after 15 minutes and require a live MongoDB fan_sessions entry. Signup uses a narrow DTO and rejects unknown fields. Admin initialization refuses an existing fan account. Changing bootstrap variables does not update an existing account. Logout removes the server session and clears the client token. The 30-day refresh secret is stored as a hash in MongoDB. Serve over HTTPS, protect against XSS and add ingress limits on signup, login, Ask and socket joins. Public display names are not authenticated identities. The application never renders user HTML.



## Audit changes

Budget.java tracks rolling minute and 24-hour request windows inside the JVM. Background commentary and summaries have a combined sublimit of half the configured allowance, rounded down with a minimum of one if the overall limit allows. The default caps are 10 RPM and 100 RPD. This preserves headroom for fan requests but cannot provide continuous free AI. All provider calls share a cooldown after 429. Retry-After integer seconds are bounded from one second to one day with 60 seconds as the fallback. Provider token limits can stop generation earlier. Counters reset on process restart and do not track other users of the provider account. A queue timeout does not guarantee cancellation of an HTTP request already in flight.

Hub rejects malformed cursors with a bad-data close. An additional balls index supports pending-prediction recovery by cycle, innings and over in descending sequence order. FIRST_TICK_MS controls initial scheduling separately from the recurring interval and defaults to 2500.

Wickets.java supports opt-in, empty-body Web Push. The server derives the public P-256 application key from a private JWK. It signs a short-lived ES256 VAPID token for the exact push-service origin. Browser subscriptions use the [Push API](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe) and [VAPID](https://www.rfc-editor.org/rfc/rfc8292). No chat content or personal metadata goes in the notification. A bounded background worker handles deliveries. HTTPS-only destinations are limited to FCM, Mozilla and Apple endpoints. Redirects are disabled. Each account can register four endpoints. Expired subscriptions returning 404 or 410 are removed. Do not expose the wicket_subscriptions collection, since the endpoint URLs are sensitive. Slow pushes may expire or be dropped. The browser service worker receives a push and displays a generic wicket alert.

Redis was deferred. Adding pub/sub alone would let multiple schedulers contend for one match and bypass per-process locking. Before horizontal deployment implement fenced leadership and distributed atomic admission for predictions and chat, then test failover and replay.

