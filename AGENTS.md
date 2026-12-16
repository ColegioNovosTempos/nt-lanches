# Project architecture rules

- Serialize camera start and stop operations and invalidate stale scan callbacks, because overlapping media operations can leave the reader unavailable.
- Share the camera operation queue across reader mounts and retain the reader element through shutdown, because unit switches can remount before detached media tracks are released.
- Use library-supported facing-mode constraints and device fallbacks, and omit qrbox to decode the full video frame; keep scan callbacks in refs so data updates never restart the camera.
- Confirm video playback before reporting camera readiness and release attached media tracks even after partial startup; use the library lifecycle state for shutdown because decoding may not have started yet.
- Treat withdrawal creation as an explicit created-or-duplicate result, because the UI must never report success for a rejected insert.
- Discard in-flight withdrawal reads from a previous terminal unit and reset pending scanner selections on unit changes, because stale terminal data must not block or misattribute the next scan.
- Build withdrawal PDFs separately from downloading and use pagination-aware tables for summaries, because complete reports must remain verifiable without clipping at page boundaries.
- Validate the shared admin PIN server-side and enforce privileged writes through expiring, hashed bearer sessions in RLS; never expose the PIN or trust browser flags, because public terminal reads and withdrawal creation must remain available without granting administrative access.
- Apply confirmed employee updates immediately in local state, refresh visible readers without restarting the camera, and re-read eligibility before confirmation; enforce can_withdraw in a database insertion trigger because cached selections must never bypass an administrative block.
- Invalidate older employee reads after mutations and remove confirmed deletions locally; only send withdrawal permission from the edit form when explicitly changed, because stale reads and edit drafts must not restore deleted employees or unblock them.
- Retain withdrawal identity snapshots independently of employee records and validate employee existence on new inserts, because permanent employee deletion must preserve historical reports.
- Run facial recognition on the QR reader’s published video, never a second scanner camera; cancel stale recognition across camera and unit changes to prevent misattribution.
- Require consecutive face matches and revalidate withdrawal permissions before saving; facial origin must never also be manual, because reports distinguish each source.
- Keep remote enrollment descriptors in the private schema with expiring invites but permanent terminal proofs; retain explicitly requested local-terminal enrollment separately, because biometric data must not become publicly readable while activated devices remain usable without renewal.
- Obtain the remote terminal proof automatically when the reader opens and never expire or renew it, because link enrollments must always be accepted without a PIN or manual toggle; keep matching rate-limited with strict thresholds because any browser can mint a permanent proof.
- Guide facial capture through stable front/left/right poses and optional vertical poses; compare each descriptor with the frontal sample, because movement must not mix people or corrupt enrollment.
- Open valid remote enrollment invites directly in an expanded automatic camera with the authorization notice above it, and persist the enrollment automatically once every angle is green, because capture must not require an introductory form or an extra confirmation click.
- Keep released employees in a unique queue over the live scanner and confirm only the first entry with freshly read eligibility and same-day withdrawals, because continuous QR/face/manual reads must not replace the camera or save stale or duplicate releases.
