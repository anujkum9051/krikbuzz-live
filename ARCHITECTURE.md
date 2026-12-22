# How the live match works

The Spring application runs one simulation writer in one JVM. React reads public match data and signs authenticated writes with a bearer token. MongoDB stores all durable state. The browser connects directly to the backend for REST and native WebSockets. No cricket data provider is involved.

## Delivery path

1. Engine.tick runs with a 2500 ms fixed delay. Work adds to this interval. Engine.copy isolates the published score from subsequent mutations. Cricket.play draws a weighted outcome and updates a Game.Frame. A wicket is credited to the bowler, deliveries marked Wd or Nb add one extra without consuming a legal ball, and the next legal ball after Nb cannot dismiss the batter. The model omits run-outs, byes, fielders and runs off a no-ball. Five bowlers rotate over 20 overs. A tie ends in a tie.
2. The synchronized Engine inserts a Ball with the next long sequence as its Mongo _id, then publishes the immutable-by-convention snapshot. Hub handles it first. A failed insert prevents that delivery from reaching fans. Saving the matches checkpoint comes last. Store.restore compares it to the newest ball, so an older checkpoint cannot roll the score back. This is crash recovery across two writes, not a multi-document transaction.
3. Hub joins a socket under the same engine monitor used for a tick. It records the current highest sequence and installs a queue before releasing the monitor. A virtual thread pages Mongo in ascending order through that boundary, then drains new events from the queue. Only that writer sends to this connection. The queue holds 512 messages. Overflow closes the connection for cursor-based recovery. Heartbeats run after 20 idle seconds.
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

Picks.predict takes the same lock as a delivery and recomputes the open over, including a wide on the very first delivery. The database rejects competing duplicate inserts. Picks.settle only sets null points, so duplicate processing cannot add points twice. On startup pending picks are checked against the latest delivery of their over. The standings aggregate stored points across cycles. An over which never starts stays unscored. Recovering many obsolete pending bets can slow startup.

Chat validation runs before insert. A synchronized rolling-window count uses stored successful posts in the last 10 seconds. A blocked post returns 422 and an excess post returns 429. Only inserted messages are sent. This lock and prediction timing depend on one instance.

## AI trust boundary

Facts.lines reads persisted score snapshots. Java computes totals, tied top scorers, wickets, boundaries, current rate and chase facts. Groq receives user text as data, with instructions to return fact keys. Unknown keys trigger keyword fallback. A valid selection can still be irrelevant, but the answer text comes entirely from server facts. Commentary accepts a constrained opening followed by the exact deterministic delivery text. Summary generation requests three distinct ranked keys. Chat moderation adds a local abuse filter and accepts SAFE or BLOCK. Network failure falls back to local filtering, which cannot catch every language or evasion. AI labels reflect actual accepted output.

Groq uses four workers, a 12-task queue, 2.8 second HTTP timeout, 3.2 second future deadline, a 256-entry bounded cache and a 60 second cooldown on HTTP 429. Commentary runs after broadcast. A chat request waits for its moderation verdict and Ask uses an asynchronous response. No Groq work is required for scoring. Prompts and chat text can leave the system when the provider is enabled. Avoid sensitive input.

## Security

Security.java configures stateless bearer JWT verification, exact browser origin, BCrypt cost 11 and SCOPE_ADMIN on simulation writes. Tokens expire after 12 hours. Signup uses a narrow DTO and rejects unknown fields. Admin initialization refuses an existing fan account. Changing bootstrap variables does not update an existing account. Logout clears sessionStorage. A stolen token remains valid until expiry or signing key rotation. Serve over HTTPS, protect against XSS and add ingress limits on signup, login, Ask and socket joins. Public display names are not authenticated identities. The application never renders user HTML.

