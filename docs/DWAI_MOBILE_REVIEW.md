# DWAI mobile review · Draft #327

## Offline acceptance · application revision 210589c5988dc9fd0fc0f8a3652bbdeb564537c9

**Hold the phone trial.** The live attempt is closed. Voice quality, natural turn taking, the production Ask DW model, microphone behavior, physical camera coaching and native device behavior remain open.

### Live attempt closed on January 1, 2027

DW confirmed **189 tokens and $0.00033** in the filtered project and key usage report for the one direct, fictional Realtime text request. The run stopped before opening voice. No audio was sent or received and no request was retried. DW verified revocation of the temporary restricted key at 7:27 Pacific. The original keys were untouched. The one-use authorization is consumed. The reply text and exact cause of the validation failure remain unknown.

### What changed in the compiled app

The first pass on `adac7053` passed TypeScript, build, Vitest, Node, the authenticated HTTP walkthrough and the main browser journey. The separate media test caught an extra blocked request. A welcome, one spoken turn and two finished replies reached the four-message naming threshold. A second diagnostic run confirmed the request was for `title-gen` and included the synthetic voice turn. The browser intercepted it before transmission. Dictation was not the source.

On `210589c5`, the app skips automatic title requests once a voice transcript joins the conversation. The local preview, search, existing title and explicit account save remain available. New typed conversations retain their original naming behavior. The browser test checks for zero smart-chat submissions both before dictation and after interruption.

### Isolated regression

The temporary Mac workspace used Node 22.22.0, TypeScript 5.6.3, Vitest 1.6.1, cached project packages and a separate PostgreSQL 17.8 instance bound to loopback. 1,018 application, configuration, migration and test files matched the tested Git blobs. The database used a fresh schema and migrations 0039 and 0049 through 0058 were applied twice before creating separate test databases. Only fictional accounts signed in. External provider traffic was blocked. All camera and microphone inputs were simulated.

| Check | Result on the revised source |
| --- | --- |
| Static checks and production build | TypeScript passed. Vite and esbuild produced web and server assets. Large client chunks and outdated Browserslist data remain warnings. |
| Vitest | 1,298 passed across 138 files. Only the opt-in private Life OS input was skipped. Includes 26 Read Aloud tests and 7 Realtime contract tests. |
| Standalone Node | 21 passed across both `scripts/test-*.cjs` suites. |
| Authenticated HTTP | 17 scenario groups passed. They covered CSRF, owner isolation, concurrent decisions, duplicate prevention, revocation, protected data and account deletion on the disposable server. |
| Compiled browser | 16 groups passed. Covered the lake and both rail views, meal and grocery actions, owned chat search from a separate profile, guest return, manual recovery, workout retries and history. Checked layout and focus at 320, 360, 375, 390, 414, 430 and 768 px with simulated insets and short keyboard viewport. |
| Media | 5 groups passed. Chromium negotiated SDP. Simulated events produced two completed replies exactly once, excluded the canceled preview and triggered no extra smart-chat request. Tested microphone denial, mute, retry, synthetic dictation and draft preservation. Generated camera frames exercised lens switching, one-lens fallback, unavailable model and disconnect without an image upload. |
| Handoff and privacy | 7 groups passed. Included recognition interruption, local budget corrections, five Calendar views, disabled billing, invitation ownership, 19 export sections and deletion of only the selected synthetic account. |
| Day and learning | 2 journeys passed. Moved a workout, resumed the same step and confirmed one completion across Today, analytics and Weekly Review. Quiet mode persisted. Learning preserved pace and private notes across missed days and resumed with one explicit completion. |
| Weekly planning | 3 groups passed. A goal carried through plan, task and review after reload. Chart consent could be changed independently. Invalid invitations retried without sharing. |
| Offline return | The real service worker excluded API responses and private links from cache and recovered on reconnect. A separate simulated offline profile checked both rail views and return from all eight dimensions. |
| Guest and tools | 4 guest groups and 4 tool groups passed. One selected event imported once. Sign-out and account changes retained separate local records. Exercises included meal planning, grocery check-off after reload, recovery, one Becoming Me outcome and the return from a Master Life Plan chat draft. |
| Finance and Discovery | 7 groups passed. The app distinguished missing data from a recorded zero. Overview and Goals agreed on $960 after reload. Food spending showed $48 of $325. Editing and deleting manual records, replacing dismissed content and returning to saved projects all worked. |
| Other workflows | 10 action sequences passed. They covered a shared dimension task, keyboard retry and project changes, an edited contact, a manual finance entry, a private prayer entry, Cosmic navigation, community return, a shared learning task, an environmental task and goal persistence. |
| Additional layout checks | Registration at seven widths, 13 tool routes at three widths, and 17 wellness and planning routes at four widths passed the scripted checks. These included toolbar fit, goal button contrast and the expected empty chart response for a new account. These checks cover selected controls and paths. |

### Reproduction and limits

Use the isolated setup under **Repeating a check privately** below with provider traffic blocked and no provider credentials. Run TypeScript, the production build, Vitest and `node --test scripts/test-*.cjs`. The production browser runs used the scripts in `scripts/verify-dwai-*.mjs` with the `http`, `browser`, `media`, `handoff`, `day`, `worker`, `week` and `support` suffixes. Use `DWAI_REVIEW_PATH` values `guest`, `tools` and `layout` for `entry` and `deeper` and `wellness` for `workspaces`. The browser runner already includes `lake`, `continuity` and the `activity` workspace. The separate `owner-ui` fixture uses `node --import tsx` and mocked account data. These walkthroughs overlap, so their scenario counts are reported separately.

SHA-256 of the local production outputs used for these checks

* `dist/index.cjs` — `30058870f944f2f6768e54749d0f6c86a2a40fdcc8056be88092e6b92e793bac`
* `dist/public/index.html` — `60dbce69c9406aed24e616a4da6baff9e18fbf9813916f19d70c8fbc0d8560cb`

The cached dependencies included MediaPipe WASM. The pinned 5,777,746-byte Pose Landmarker Lite model was absent from this isolated workspace. No download was made. The optional `pose` and `coach` runs with that model remain historical evidence. No native, real camera, microphone, bank, provider or deployment tests ran in this pass. No paid request, credential access or changes to the consumed authorization occurred during regression.

## Earlier Realtime response check at adac7053

**Hold the phone trial. The one permitted direct test has ended.** The private Realtime client accepted the session settings, submitted one fictional text message and requested one reply. It received a completed response with a single output, then stopped at the final `message` check. The local receipt retained neither the answer nor token totals. Provider usage was confirmed separately as recorded above. No audio connection, upload or second generation occurred. The test authorization is consumed. Do not retry it, reset its reservation or use its key in the app.

### What the failure establishes

The [OpenAI Realtime server events reference](https://developers.openai.com/api/reference/resources/realtime/server-events) uses different labels at two stages.

| Location | Text | Audio |
| --- | --- | --- |
| Streaming `response.content_part.done` → `part.type` | `text` | `audio` |
| Completed `response.done` → `response.output[0].content[0].type` | `output_text` | `output_audio` |

The V2 probe compared the final label to the short streaming name. Its original offline fixtures used the same short name at both stages. An offline replay of the original reader reproduced the live error by changing only the final label to the documented form. A mismatched item ID, different role, different item type or second content part produced the same code. The receipt cannot identify which check failed in the live turn. The receipt alone cannot establish answer quality or billing.

### Reproduction and scope

* The private ZIP stayed unchanged. Its SHA-256 is `3a97038fb411c219495a6c8ee6b13cd2bf18bcf518dd9af39baf895b4a0c704b`. The Python replay used only its response reader and pure validators in memory, with networking blocked. For each modality it compared the original shape, the documented shape and the four mismatches above. All 12 predictions matched. No credentials, sessions or reservation operations were involved.
* The app has a separate Read Aloud path. On the previous source, a completed audio message with `output_audio` failed while the older `audio` fixture passed. The new reader accepts both only for matching completed assistant audio. Read Aloud still requires the requested wording, matching response and item IDs, a single part, valid PCM framing and end of stream. The app never receives the private test key.
* In voice chat a transcript-done event can precede cancellation. The previous callback saved that preview and lost a finished turn if no preview arrived. Only the completed response now enters the chat. An interrupted caption clears. Repeated completion events do not add a second message.
* Focused offline checks passed on the revised source using Node 24 with TypeScript syntax stripped. The checks exercised the Read Aloud handler with a mock WebSocket (28 cases including generated PCM), the voice event handler with memory callbacks (17 cases), and the media script's fictional event sequence (one user turn, two distinct assistant replies, no cancelled reply). This replay did not render React or run WebRTC.
* Regression fixtures live in `server/__tests__/read-aloud.test.ts` and `scripts/verify-dwai-media.mjs`. Run the former with the project Vitest suite and the latter with the existing isolated browser setup below. The subsequent full offline run is recorded above. Live text quality, actual voice quality, playback timing, microphone, camera and device behavior remain unverified.

## Supported model migration at 3bdff3e9

**The phone trial is still on hold.** This revision changes provider contracts. Earlier simulator, camera and browser evidence below belongs to earlier revisions.

| Path | Current behavior | Remaining live check |
| --- | --- | --- |
| Ask DW and supporting tools | The default OpenAI model is `gpt-6-luna`. Chat Completions requests use `reasoning_effort=none` for tools and `max_completion_tokens` for configured limits. Existing explicit provider choices remain in effect. | Check real answer quality, cost, streaming, consent and tool calls on a separately approved app run. Inspect any deployment-specific model overrides for retirements before connecting. |
| Conversation | `gpt-realtime-2.1-mini` with low reasoning and the existing Shimmer voice. Committed turns use `gpt-transcribe`, preserving server VAD. Recorded files use auto-detection and JSON. The separate audio chat integration uses `gpt-audio-1.5`. | Confirm voice activity detection, transcription, timing, interruption, cancellation and WebRTC media routing. |
| Read aloud | One bounded WebSocket reading using Realtime, with no microphone or saved conversation. New recordings use mono 24 kHz WAV. Existing meditation MP3s remain readable. The app controls playback speed. Unsupported legacy voice selections map to similar supported voices. | A gateway must support WSS. An incomplete response or changed transcript stops playback of that generated reading. The browser can offer built-in speech. A matching transcript alone cannot prove pronunciation or accuracy. |

### Verification at 3bdff3e9

The full local run passed TypeScript, the production web and server build, 1,286 Vitest checks in 138 files and 21 Node checks. The optional private Life OS fixture stayed disabled. A fresh disposable PostgreSQL 17 database, synthetic identities and the compiled loopback HTTP walkthrough passed with external sockets blocked. The local test launcher set the host to 127.0.0.1 and injected the outbound guard. There was no new browser, simulator, device, pose model, live AI or live voice acceptance run for this revision.

The focused checks include the real OpenAI SDK against a local HTTP fixture for normal and streaming chat, tools, JSON requests, image message structure and provider overrides. Voice tests use controlled events for session minting, changed model rejection, playback, transcription, reading validation, timeouts, cancellation, replay prevention and legacy recording compatibility. No speech quality or visual understanding claim follows from these fixtures.

### Live cost and privacy boundary

The single private test client is separate from the app. It was designed to check one text-only response followed by one generated-audio response on separate `gpt-realtime-2.1-mini` connections. It stopped on the first response. It never invokes normal DWAI fallbacks, automatic greetings, input transcription or microphone access. Its local tests cover protocol and reservation behavior. They cannot establish a paid result, invoice amount or device performance. Never reuse an earlier cost estimate, repeat the attempt or provide the test credential to the application.

Luna’s full-context long cache-write scenario can exceed the entire private test limit, so Luna traffic is excluded from that test. The app is not a budget-limited test client. Keep provider connections disabled for local acceptance. Any future connected app trial requires separate scope and cost controls.

[Deprecations](https://developers.openai.com/api/docs/deprecations) · [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) · [Realtime mini](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini) · [Reading aloud](https://developers.openai.com/api/docs/guides/text-to-speech) · [Transcription](https://developers.openai.com/api/docs/guides/speech-to-text)

## Previous local candidate following ed95c712

**Keep the phone trial on hold.** The results in this section apply to the earlier browser changes. Earlier sections describe older builds. The latest iOS simulator evidence is from ed95c712. No live AI, voice, image analysis, bank connection, payment, outgoing invitation or physical device was used for this pass.

| Area | Evidence | Remaining boundary |
| --- | --- | --- |
| Local checks | Production compilation and TypeScript passed. The full suite passed 1,267 tests in 136 files. The only skip was the optional private Life OS fixture. | These are local regression checks. They do not cover every end-to-end path. |
| Ask DW | 20 budget cases and a real local-only conversation from the Home field. The $1,200 payday opener asked for available funds. A disputed $12 fare did not reduce the balance. Confirming $8 left $1,192. The earlier $40 with $12 for transport yielded $28. Changing the fare to $6 left $34. No financial writes. | Narrow English and USD discussion rules. Quoted, hypothetical or ambiguous expenses can fall through to limited local support. This supplies no live model evidence. |
| Voice | The separate voice link stayed silent despite an auto-start parameter. Local typing used the budget rule and returned to Today. In a separate browser speech fixture, five starts ended with five releases. Interruption, a late result, keyboard switch, denied access, a final “stop listening” command and exit sent no transcript. | Speech recognition events were synthetic. The browser service can process speech online when enabled. The live voice, latency, microphone, audio route, interruptions, speech accuracy and accessibility checks remain open. |
| Account and consent | A direct signed-out link reached sign-in. Wrong-recipient invite details stayed hidden. Deferring preserved a pending invitation. Decline, accept and replay worked with synthetic rows. Used tokens stayed out of partner results and request logs. A download included all 19 supported sections, including the correct owner's mood entry. Cancelling and offline confirmation made zero delete requests. One confirmed deletion removed the test recipient and link, leaving the other account and entry. | Export scope is the supported sections. This does not certify every optional record type, backup or third-party copy. Invitations were seeded locally without mail. |
| Navigation and payment | Calendar remained on the same date in all five views after opening an older Month bookmark. Search found Week. CSV cancellation returned to Calendar. Unknown plan links, unconfigured billing, offline checkout, reconnect, monthly preview, Back and a free exit generated zero billing writes. | Provider availability, price display against real subscriptions, restoration, receipt validation and connected accounts need independent review. |
| Movement | The verified local MediaPipe asset and real WebAssembly ran in a compiled workout on a generated camera stream. A complete squat counted once. A movement interrupted by an empty frame added nothing. Switching streams cleared the estimate. Two shifted repetitions counted twice. Entering one manually recorded one in the session and reset the estimate. The count stayed between the header and conversation field at 390 × 844 and 320 × 568. No automatic set completion or image upload. | Generated input only. Coaching is limited to supported movements. Camera position, machine setup, real users, occlusion, motion speed, physical lens switching and form safety still need supervised validation. |
| Fallback | With no model bundled, camera retry, mirror, flip, single lens, disconnect and manual entry were exercised. A simulated discomfort command paused with no extra set. Browser WebRTC negotiation used local peers, test transcript events and generated audio. | No service returned those transcripts. The missing-model and bundled-model builds are separate. |

### Reproduction and limits

Use a fresh, disposable loopback PostgreSQL database and local server, with synthetic identities and outbound services disabled. Set `DWAI_DISPOSABLE_DB=YES`, `DWAI_HTTP_ORIGIN`, `DATABASE_URL` and server `DWAI_CHAT_LOCAL_ONLY=1`. No real credentials or production data. The browser harness refuses a non-loopback origin or database. Use the existing schema and unique indexes. Optional `DWAI_LAKE_SCREEN_DIR` saves original captures separately for each script.

- Run `node --import tsx script/build.ts` without a pose path for `node scripts/verify-dwai-handoff.mjs` and `node scripts/verify-dwai-media.mjs`. The first uses real local APIs except for an explicitly isolated speech-control fixture. The second includes simulated media providers.
- Build with `DWAI_POSE_MODEL_PATH` set to the pinned Lite file documented below and restart the isolated server for `node scripts/verify-dwai-coach.mjs`. The harness checks the same-origin model response hash, streamed pixels, visible cues, set correction and track release. It uses Chromium software rendering. The model stays outside git. The shared figure generator also passed the 11 held-out direct inference cases. Those are a subset of the previous 31 cases.
- Review [route coverage](product/DWAI-route-review.md) for all 127 paths, including 20 redirects. This is a map of actions, recovery, data, permissions and return expectations. Unmarked actions, conditional routes, external links, longer development journeys and full assistive-technology testing remain open. The [source inventory](product/DWAI-surface-inventory.md) lists API declarations separately. It cannot determine which overlapping server handler wins at runtime.

### Next decisions

1. **Live text and voice.** The supported model and cost boundaries at the top supersede the earlier proposal.
2. **Hosting and devices.** Keep guest mode as the default. Use one isolated, reviewed same-origin HTTPS test host for a connected candidate only after approval. Verify direct HTML and JSON, certificates, account boundaries and recovery before a separate device approval. No hosting change, signing, installation or release is authorized by a provider test.

## Earlier simulator acceptance · continuation of 07019b2f

The simulator uncovered three issues. At startup WebKit reports an empty source frame even for the native root load. The app now allows only the initial GET of the reviewed root in the main frame and re-arms that exception on explicit retry. Closing the editor now restores the actual Add or Edit button for touch users. WebKit also issued a request to a redirected location before the navigation delegate could cancel display. Before a hosted page opens, the app checks the response headers using an ephemeral HEAD request with no credentials, cookies, cache or automatic redirect. Keep the navigation delegate and API redirect guards. The header check adds a network round trip for each full page load.

**Hosting requirement.** The approved origin must return direct 200 HTML for both anonymous HEAD and normal GET on every app route, with no redirects. These checks cannot guarantee that a server will give identical HEAD and GET responses. A changing or method-dependent response could still generate a network request before WebKit stops the redirect. Confirm the actual hosting configuration independently. No production host, trust exception or production secret was added.

| Test | Observed evidence | Still open |
| --- | --- | --- |
| iOS WebKit | Two unsigned builds, a fresh iPhone 16 simulator on iOS 18.3, a temporary simulator-only CA and fictional accounts. 154 web assets matched between server and bundled build. Only the test page instrumented UI input and screenshots. | No physical installation or signed release test. |
| Connected use | 15 automated checks covered registration, session cookie, guest separation, missing CSRF, a real socket interruption, two cold launches, sign-out, login and denial of access by another account. No request reached the redirect target, iframe or pop-up routes in the final run. | Test another trusted staging origin separately if approved. |
| Calendar | The edit heading received focus. The controls had labels. The native keyboard reduced the visible height from 810 to 472 CSS pixels. Cancelling the title edit restored Edit event and left the record unchanged. Moving 6 pm to 6:15 kept the same ID. The paused activity resumed at step two and appeared once in Review and analytics. | Input events used a page driver. Spoken VoiceOver, physical typing and hardware access remain open. |
| Local fallback | An untrusted certificate offered retry and device-only tools. With the server shut down, guest Home opened. HTTP, an unknown hostname and a different port all entered separate device mode. | Guest storage is visible to anyone with access to that copy. |
| Browser | The preceding web revision passed 1,247 tests in 135 files with one private fixture skipped, production compilation, type checking, and the HTTP, media and day journeys. The subsequent focus and native fixes passed TypeScript and were exercised on the simulator. | Live models, natural voice and physical camera accuracy require separate tests. |

## Connected builds and camera calibration · follows 559f8cdc

**Keep the phone trial on hold.** No server is selected by default. A connected build requires both `DWAI_TRUSTED_ORIGIN` (independently reviewed) and `DWAI_CONNECTED_ORIGIN` (requested) in the Xcode build settings. These are public build values. Supply the same lowercase HTTPS origin with a DNS name, no path, trailing slash, explicit default port, credentials, wildcard or query. The only numeric host allowed is 127.0.0.1 in a Debug simulator. A missing or mismatched pair starts with separate device-only tools. The Capacitor server URL cannot override the policy. Run `bash scripts/verify-dwai-origin.sh` on a Mac to exercise the production resolver without contacting any site.

The exact host serves both the current compiled assets and the account APIs. Protect that whole origin as privileged app code. Keep standard WebKit TLS trust and use secure cookies and a fresh CSRF token. Main navigation stays on this origin. New windows and subframes cannot become the app. A user-activated external HTTPS resource needs an additional confirmation to open separately. The API fetch path refuses redirects. A connection failure offers a retry or separate guest mode. No redirect-based third-party sign-in or wearable integration has been validated for this mode. Verify the actual host and the privacy and security of its served assets before any device build.

### Local inference

With the pinned model documented below, run `node --import tsx scripts/verify-dwai-pose.mjs` four times, first without a selector and then with one of `DWAI_POSE_SHIFTED=1`, `DWAI_POSE_VARIANTS=1` and `DWAI_POSE_HELD=1`. Set `DWAI_POSE_MODEL_PATH` to the verified file and `DWAI_CHROMIUM_PATH` to an isolated local Chromium. The app and test use the same tracker.

A stable upright start now requires agreement between the visible leg in the frame and a plausible depth estimate. An interrupted movement loses its baseline. One user-entered set clears the estimate. A successful count cannot commit a set or record a video. The original shifted sequence missed two squats before calibration. The four runs now matched 28 intended reps in 31 sequences (898 frames) with no extra reps. Eleven of these were added after choosing the calibration. Cases include different sizes, tempo, reflection, crop, missing joints, two figures, partial bends and camera drift. They share an artificial figure generator. This gives no estimate of accuracy for real people, lenses or rooms. The temporary test model is not a bundled release asset. Preserve manual entry and a clear unavailable state.

## Historical evidence · 559f8cdc

**Hold the phone trial.** This pass starts at 84113647. The isolated HTTPS route worked in native WebKit. The shipping configuration still serves local device tools. There is no live backend URL or test certificate in this change. No physical installation, provider request, personal input, release or purchase was made.

### Prior evidence

| Area | Observation | Remaining check |
| --- | --- | --- |
| iOS simulator | Passed 11 connected checks on a clean repeat, including two cold app restarts. A separate rebuilt offline guest started on lake Home. | Review an authorized connected target before any signed device trial. |
| Server and browser | Production build and TypeScript passed. 1,245 tests passed in 135 files, one private fixture skipped. Real local HTTP, media fallback and fictional day journeys passed across this change set. | Native coverage is limited to the steps below. Recheck the final web changes on iOS. |
| Camera | Local MediaPipe inference on original generated figures counted 8 of 8 centered and 6 of 8 shifted reps. No extra count across eight full-frame interruptions. | One shifted squat sequence missed both reps. The framing check remains red. No real lens, body, form judgment, or camera coaching quality claim. |
| Voice and AI | The isolated server refused provider access. Browser tests exercised generated tracks, local WebRTC negotiation, microphone denial, interruption and cleanup with simulated transcript events. | Live answer quality, audio routing, natural speech, latency and real interruptions have no live result. |
| Becoming Me | All 90 standard lessons now have distinct worked examples at the most guided level. Examples stay out of reflection and do not attach to an unrelated lesson with the same day number. Tests check the default content map and unchanged progress. | The browser exercise covers practice, four missed days, return and explicit completion once. No 90-day behavior or learning outcome is inferred. |

## Native method and limits

Xcode 26.3, iOS 26.2 SDK, x86_64 Debug, no signing, iPhone 16 simulator on iOS 18.3.1. Built the verified source from its archive using private copies of matching local dependencies. The native product identifier differs from the Capacitor config ID, so launch used the identifier from the compiled Info.plist.

A disposable copy changed only its Capacitor server URL to `https://127.0.0.1:24720`. It served the compiled client and API together with PostgreSQL 17.8 on a separate local port. The test used a one-day local CA trusted inside that simulator only, a server certificate for loopback, restrictive CSP, blocked external connections and a same-origin diagnostic script. No TLS validation bypass, Mac trust or production transport changes. The server, cluster, simulator, keys, CA and build copies were stopped or removed after verification.

The initial missing-CSRF check sometimes reached WebKit as a connection or JSON error. Express was rethrowing after issuing its response. The corrected middleware returns the JSON error once, redacts internal errors and defers to Express only for started responses. A clean run exercised the real compiled web controls with scripted DOM actions and read-back assertions. The exercise did not rely on camera, speech, simulator typing speed or OS gestures.

1. Entered through terms and guest setup. Created an unsent guest draft, registered through the form and verified authenticated JSON with a Secure, HttpOnly session cookie.
2. Confirmed the account chat and server conversations excluded the guest draft. A raw POST missing CSRF returned a readable 403. An authorized request created a fictional workout.
3. Opened the workout through Calendar, started it, completed step one and paused. Moved it from 18:00 to 18:15 in the editor. Its identifier and step index remained unchanged.
4. Dropped the socket for an identified Calendar read, including WebKit retries, then recovered on the next read. This tested a transport interruption. OS airplane mode was outside the test.
5. Terminated and relaunched. Home showed the moved time and resumed step two. Reporting completion once resulted in one calendar outcome, one workout record, analytics total one and one visible row in Master Life Plan review.
6. Signed out in the menu, recovered the guest draft, cold-launched again and confirmed 401 before signing back in through the form. A second fictional account received 404 on reading, editing and deleting the first account’s event. The first account retained the original title and one workout. Both accounts were signed out.
7. A fresh device-only run uncovered a redirect through unavailable online onboarding. Skip led to chat. The rebuilt guest path now reaches Home after disclosure and consent without marking connected onboarding complete. The scripted guest walkthrough used no prefilled setup markers.

**Evidence boundaries.** The private gallery contains 17 original simulator PNGs with per-file hashes. Its SHA-256 is `d7de24ff36fb17715a7ff17b2cef4f2f67e48edb1c5c4679016355029bf1d4c3`. Frames 1–12 use the 84113647 client and the corrected server. Frames 13–15 show the old offline detour. Frames 16–17 show the fixed bundled guest start. The later Calendar sheet, registration feedback, practice content and estimator updates received separate cloud checks. The Calendar browser check verified focus starts on the dialog heading and Tab goes to the title without autofocus on the input. Actual soft keyboard overlap still requires a device check. Unsigned debug success does not establish production connectivity. The native capture delegate restricts permission prompts to the bundled local top frame. The temporary HTTPS page could not test native capture. Preserve restrictive origins when designing an authorized connected setup.

## Real model check

[Google’s Pose Landmarker documentation](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker) links the [Lite model card](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite) specifying Apache 2.0, 5,777,746 bytes and SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`. The single [Google-hosted float16 v1 file](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) matched both before loading. It was used only in isolated cloud scratch. No model binary is included in this revision.

With that verified file set as `DWAI_POSE_MODEL_PATH` and Chromium as `DWAI_CHROMIUM_PATH`, run `node --import tsx scripts/verify-dwai-pose.mjs`. Repeat with `DWAI_POSE_SHIFTED=1` for a separate framing check. The script uses Tasks Vision 0.10.32 CPU/WASM with all browser resources fulfilled locally. It runs the actual detector, limb selection and rep logic separately from camera hardware and app capture. Each generated sequence has 56 frames, two labeled full cycles, a bend, four blank frames, then a return. Mirroring is a pixel transform and cannot establish lens or orientation correctness.

| Framing | Curl | Reflected curl | Mini squat | Reflected mini squat |
| --- | --- | --- | --- | --- |
| First centered run | 0/2 | 0/2 | 0/2 | 0/2 |
| Centered after calibration | 2/2 | 2/2 | 2/2 | 2/2 |
| Separate run at 88% scale, translated 36 px right and 46 px down | 2/2 | 2/2 | **0/2** | 2/2 |

The estimated extension sometimes remained just below 155 degrees. A stable three-frame hold at 150–155 degrees can establish a starting position, while retaining the required angular excursion. Lost joints and side changes reset partial cycles. On the missed sequence the angle stayed around 148 degrees. The coach now explains when it is waiting for a usable starting position and offers manual entry. An unconfirmed zero is hidden. Do not extrapolate percentages to real people. Next compare independent annotated clips, partial occlusion, two people, clothing, different mobility ranges, real lenses and orientations. Check both false positives and misses before relying on counts.


---

## Historical evidence · 84113647

This checkpoint follows f66083b2. **Phone trial remains on hold.** The browser checks use fictional accounts, disposable PostgreSQL and loopback networking. A temporary iOS simulator ran an unsigned debug build with network restrictions and test instrumentation. No physical device, live provider, production data, public deployment or paid call was involved.

## Native findings and corrections

- The stock bundle served HTML with status 200 for an account request at `capacitor://localhost/api/auth/me`. That origin contains static files with no account server. The new fetch guard responds with JSON, status 503 and no-store caching. Only the bundled origin gets the local guest entry. The hosted web app still verifies identity. The local guest chooses whether to continue each launch.
- Matched the iOS project to the existing Capacitor dependencies and restored the App and Local Notifications plugins. The WebKit delegate restricts capture permission prompts to a visible, active local top frame. Backgrounding and audio interruptions stop capture and notify the web controls. WebKit manages the audio session.
- Xcode 26.3, iOS 26.2 SDK, generic Simulator Debug build, x86_64, signing disabled. A disposable simulated iPhone 16 on iOS 18.3.1 ran the revised native shell. A sandboxed test copy confirmed the 503, guest entry, lake Home and eye, Discover, dimensions, Physical, Workouts and the supported mini squat demo with angle, speed and timer controls. Both plugins were present. WebKit OfflineAudioContext rendered a synthetic 400 Hz signal at 48 kHz and a silent tail. The capture and speech interfaces existed. This checked neither microphone input nor speech quality. The simulator was removed. The original simulator PNGs did not survive transfer.
- Later device-mode labels, download consent and limb tracking changes received web build and automated checks. Repeat the native build with those assets before device review.
- MediaPipe Tasks Vision 0.10.32 and its WASM runtime were available. The pose_landmarker_lite.task model was absent on both machines. No model was downloaded. A reviewed local file can be supplied via `DWAI_POSE_MODEL_PATH` at build time for `/assets/dwai-pose-0.10.32/pose.task`. The web camera offers a separate download choice when needed. The bundled guest stays local. Generated joints exercise angle and rep logic only. Real frame inference remains open.

## Additional checks on this pass

| Check | Observed result |
| --- | --- |
| Camera and voice | Generated frames mirrored only on the front preview. Changing to a landscape viewport retained the rear stream. Page exit and an injected interruption event released tracks. Preview and retry made no Google model request or photo post. Opposite arms could not complete a single rep. The named voice dialog focused Close, then Tab reached optional context and Start. Context was off and no microphone opened on entry. This is browser accessibility evidence only. |
| Finance | A new goal had zero saved before a linked deposit. After reload Goals and Overview both showed $960 toward $6,500. Food spending was $48 of $325. Deleting the entries cleared the recorded amounts. The earlier two images were captured at different steps. |
| Privacy | Two test owners independently exercised community opt-in and removal with role sharing off. Stale-owner reads of conversations and two private export sections were refused. Local document upload and analysis returned 503 before parsing or analysis. Full export completeness and provider ingestion still need separate checks. |
| Notifications | A simulated plugin and clock covered 21:59, 22:00, 07:59 and 08:00 over two dates. Private details stayed out of alerts, quiet hours suppressed two out of four and rescheduling canceled previous entries. OS delivery remains open. |

## What passed locally

| Area | Evidence and limits |
| --- | --- |
| Build and regression | TypeScript, production build and the earlier regression suite passed. One optional private-data check was skipped. The client build warns about large chunks. Provider unit tests use doubles. |
| Conversations and AI | `verify-dwai-http.mjs` checked all nine private support choices, quiet and resume, a guided contextual question that retains the step, and recovery with a stale revision. Unit tests check chat routing, voice authorization, consent and the provider request format. These checks cannot assess generated answers. |
| Speech and dictation | `verify-dwai-media.mjs` checked real refusals from the local-only server, typing fallback, mic denial, retry, mute, duplicate transcript handling, disconnect and cleanup. Chromium exchanged local SDP offers and answers. Channel events, transcript text, recognition and tokens were simulated. MediaRecorder used synthetic audio. Dictation kept the draft, sent no chat and canceled on exit. |
| Camera and movement | The media journey used generated video frames for front/rear switching, single-lens fallback, retry, disconnect and page exit. The model was unavailable and the preview said so. No photo upload. An addressed discomfort command stopped the timer, mic commands and camera, with no extra set. Component tests use synthetic joint positions to check rep estimates, interrupted tracking, a second person, frozen video, restart and release. The local estimator supports curls and mini squats only. |
| Finances, Projects and Discovery | `verify-dwai-support.mjs` distinguished a missing balance from a recorded zero. It created, edited, reloaded and deleted manual income, expense, budget and savings goal records. A question stayed in an editable draft and a chosen savings action persisted in Master Life Plan. A project note survived changing tabs and reloading. Dismissing a suggestion replaced it. The replacement remained in Saved after reload. The original 20 resource destinations retain their order. Links were checked for HTTPS syntax only. |
| Planning and privacy | `verify-dwai-week.mjs` checked cancel, goal to weekly task, completion and one linked item on reload in review. A fictional Cosmic date was saved with guidance off. Turning guidance on and revoking it kept the chart. An invalid invitation offered retry and a way home. HTTP checks refused cross-account finance links, chart updates, stale export and deletion. Deleting a disposable owner ended its two sessions without deleting the other profile. |
| Development and recovery | `verify-dwai-day.mjs` followed registration, five Calendar views, adjustments, chat, resume, one workout, reflection and quiet the next morning. Becoming Me kept a chosen level and device-only notes after four missed days. Repeating the explicit completion advanced once. Examples are tailored to the first six lessons. The check does not cover the full 90 days. |
| Navigation and layout | `verify-dwai-browser.mjs` ran the lake, continuity and workout journeys. Home and Calendar were checked at 320, 360, 375, 390, 414, 430 and 768 CSS pixels with simulated insets, a short keyboard viewport, focus and Back. Entry checks exercised guest recovery, selective import, setup, tools, search, shopping and workout history. Workspace checks included contact edits, a private journal entry, opening a community board and cross-dimension steps. No post or external message was sent. |
| Real service worker | `verify-dwai-worker.mjs` ran with the compiled worker enabled. Only public shell assets and the lake were cached. API responses, an invitation path and a query URL were excluded. The offline deep link stayed on the requested route without revealing profile data. Reconnecting returned to the setup or login flow. |

The checks ran across successive local builds of this change set. The previous checkpoint below has the scenario details. Production acceptance is still open.

## Repeating a check privately

Use the repository dependencies and an empty disposable PostgreSQL database on loopback. The checks require database user `dwai_test`, a database named `dwai_…`, `DATABASE_URL`, and `DWAI_DISPOSABLE_DB=YES`. Apply the current schema with `npm run db:push` and the unique indexes from migration 0039 in that empty database. Build with `node --import tsx script/build.ts`. Run the compiled server on `DWAI_BIND_HOST=127.0.0.1` with a temporary session secret, `DWAI_CHAT_LOCAL_ONLY=1`, no provider credentials, audio prewarming off, and external traffic blocked. Set `DWAI_HTTP_ORIGIN` to the loopback server URL. Use a fresh database per journey. The day script also requires the disposable test clock, as in `scripts/verify-dwai-day.sh`.

Run each named check with Node from `scripts/`. Use the entry and workspace selectors described below. The Vitest suite uses mocked provider contracts with the chat router enabled and provider addresses pointed at an unused loopback port. Keep all private fixture options unset.

## Required live acceptance order

1. Approve an isolated HTTPS test backend and a native integration with verified session cookies, CSRF, logout and reconnect. Prove a real JSON response and owner separation first. Keep the local bundle isolated until then.
2. With separate provider authorization, test credentials and a spending limit, run fictional scripted conversations. Check each support mode, continuity after interruption, correction, consent and safe responses. Compare the text and spoken answer. Confirm stop and quiet prevent further output.
3. After separate device approval, use a test phone and consenting tester. Check permissions denied, revoked and granted, speaker and headset routing, interruption, background, lock, retry and capture indicators. Check screen reader navigation and dynamic text.
4. With the reviewed model, compare counted reps to a manual reference. Include both lenses, rotation, curls, supported mini squats, occlusion, a second person and discomfort. Check that uncertain input pauses counting, and only a confirmed set reaches history. Only test image reading with separately approved sample uploads. Record failures before deciding whether to invite a phone trial.

## What still prevents a phone trial

| Gate | Required evidence |
| --- | --- |
| AI and speech | Authorized live conversations across all support modes, answer quality, context boundaries and safety, natural speech, interruptions, accents, latency and recovery. No live provider or paid calls were made. |
| Device camera and audio | Confirm signed app permissions, lens selection, backgrounding, real microphone and playback, model availability and continuous coaching with consenting people. Check accuracy under varied lighting, angles, mobility and clothing. Visual ingredient and machine identification require separate review. |
| Accessibility and fit | Inspect remaining older routes and dialogs, text scaling, actual keyboards and insets, VoiceOver and TalkBack. Browser checks are selective. |
| Connected and long-term behavior | Connected financial, calendar and wearable sync, recovery mail, notifications, external resources, community sharing, media imports and sustained personalization need separate testing. No live bank, personal workbook, private recording or real messages were used. |
| Release decision | Independent comparison of the captures against the approved experience and a separate decision for live testing and device installation. The private sample is a restricted, read-only client with fictional data. |

---

## Earlier checkpoint · fbe9221a


Draft PR #327, following 05bbde2a. The browser checks run against a production build served on loopback with fresh fictional profiles. This review is a development checkpoint. It carries no release or device sign-off.

## What each check covers

| Check | Evidence and boundaries |
| --- | --- |
| `scripts/verify-dwai-workspaces.mjs` · activity | Preview the six steps in Morning Energy Boost. Record 25 seconds, close, resume through Physical, record 12 reps and finish. Lose the committed response and replay the same request. Verify one session through Physical, analytics, weekly review and the selected History record. Check recovery steps, cancel, edit and reload. Interrupt a manual tracker start, retry it and finish one further session. |
| `scripts/verify-dwai-workspaces.mjs` · deeper | Connect a Social task to Physical and complete it from the Master Life Plan. Use one learning task in Intellectual and Occupational, then add an Environmental step. Three tasks remain. Check failed Projects load, keyboard retry, creation and parking. Edit a contact, add a manual account, save a private reflection, open Cosmic readings, visit a board and reopen a learning goal. |
| `scripts/verify-dwai-workspaces.mjs` · wellness | Open 17 routes and check header widths at 320, 390, 430 and 768 CSS pixels. Check People tabs and New Goal contrast. Fail on unexpected API errors. A missing birth chart is expected for a new Cosmic profile. These are layout checks, not proof of every action. |
| `scripts/verify-dwai-entry.mjs` · guest | Start as a guest, recover a failed chat and unsent draft, edit a routine, check the resulting task, create two calendar events and write a journal note. Register, explicitly copy one event, verify the account task and guest originals, search tools and settings, restore a failed setup draft, switch accounts and return. |
| `scripts/verify-dwai-entry.mjs` · layout | Compare the entry and tool routes with the prior build. Check registration at 320, 360, 375, 390, 414, 430 and 768 CSS pixels. Check tool headers at 320, 430 and 768. Request and complete the shopping tour. |
| `scripts/verify-dwai-entry.mjs` · tools | Handle an expired reset link, persist two different shopping lists, save a workout, return from analytics, reopen a recovery routine, advance a practice plan once, open its task, visit all four Master Life Plan views and return from the transformation draft. |
| `scripts/verify-dwai-day.mjs` | Register, skip setup, create a calendar workout, block an offline save, complete a task, adjust for a missed activity and low energy. All five calendar tabs stay on Calendar and support keyboard focus. Filtered Events restores the query and scroll. Follow the activity to chat, pause, move, resume at step two, check one calendar outcome and one completed workout in analytics, draft a weekly reflection, return, and check quiet mode the next morning. |
| `scripts/verify-dwai-lake.mjs` | Switch the one rail between For you and Discover, replace a dismissed suggestion and open each dimension. Combine kitchen inventory under vegan and allergy constraints, cook, log, reload a timer, compare labels and inspect ingredient frequency. Exercise manual machine setup, sets, history, the budget calculator and explicit chat saving in a second browser. Drop the first successful meal and workout replies after commit, then reload and retry. |
| `scripts/verify-dwai-continuity.mjs` | Use guest setup and select a local kitchen copy during registration. Verify draft isolation on sign-out, Back from kitchen and machine questions, manual recovery after camera denial, help and tour navigation, and zero automatic chat, media or outcome posts during this scenario. Exercise 320, 360, 375, 390, 414, 430 and 768 CSS pixels with simulated insets and reduced height. |
| `scripts/verify-dwai-http.mjs` | Use two distinct authenticated accounts and a second session to verify project isolation, exclusion of unfinished sets from personal records, a rejected task save after an account change, repeated requests, group decisions, guided state, chat and calendar isolation, private approvals, quiet settings and nine support choices. |
| `tests/e2e/lake.pw.ts` | Simulated API responses for the positive media consent path and UI regression. The real local server intentionally disables image analysis. |

Run the browser scripts with a fresh isolated database per script. The guards require `DWAI_DISPOSABLE_DB=YES`, a local `DATABASE_URL` with the `dwai_test` role and a `dwai_` database, and `DWAI_HTTP_ORIGIN` on loopback. Use a compiled server with synthetic credentials only, chat local mode, provider endpoints blocked, email and prewarming disabled. The day check additionally shares `DWAI_DAY_CLOCK_FILE` with the server started via `node --require ./scripts/day-test-clock.cjs dist/index.cjs`. Set `DWAI_DAY_SCREEN_DIR` or `DWAI_LAKE_SCREEN_DIR` to a fresh output directory per run. Keep captures outside Git. The database and synthetic credentials are disposable.

## What stays on this device

The guest profile belongs to this browser. Anyone using the same browser can return to guest mode. Use a separate browser profile on a shared computer. Guest routines, tasks, journal entries and chat stay separate from signed-in records. Sign out on the same browser to recover them. Setup drafts and optional kitchen or workout copies rely on the current tab. Clearing site data can remove local records. Earlier device data without a verified owner stays in guest mode.

The guest calendar remains available through Calendar. The import dialog starts with no events selected, identifies the destination account and leaves the originals in guest mode. After the server confirms a copy the browser no longer offers that event. Grocery Builder uses a profile-specific device list. Account shopping lists are separate server records. The same distinction applies to the local budget draft and an explicitly saved account conversation.

Finance and spiritual preferences on this device use separate keys per account. Known recovery routines without instructions get the matching default steps. Saving edits preserves the edited version. The app does not infer a recovery need from the absence of a check-in.

## Which record changes

| User action | Record and limits |
| --- | --- |
| Save a step in a dimension | The signed-in task belongs to its owner. The second dimension and Life areas link to the same task. A calendar event is never created by saving a step. |
| Finish a guided workout | The explicit report writes the workout and logged sets in the same database transaction. Calendar reports use the occurrence identity. Library reports use a session identity. Repeating a confirmed report does not add a second entry. |
| Correct a calendar report | The database test checks that changing completed to partial removes it from finished totals and returning to completed uses the same workout ID. |
| Read workout time | Guided time counts the seconds explicitly logged. Untimed reps, pauses and the advertised duration have no inferred time. Other trackers can supply their recorded duration. A missing demonstration leaves manual instructions. |
| Save a guest item | Device-local routines, shopping and guest activity remain separate from account items. Copying a calendar event requires a selection. |

## Checkpoint evidence

TypeScript, production build, the two-account HTTP walkthrough and the nine compiled Chromium journeys above passed in this review. See the current results above for regression totals. Test runs used fictional accounts and disposable databases. Provider-dependent unit tests used mocks. The compiled client used a local server with provider calls disabled. The build still warns about large client chunks.

For the entry checks, set `DWAI_REVIEW_PATH` to `guest`, `layout` or `tools` and run `node scripts/verify-dwai-entry.mjs`. For the workspace checks set it to `activity`, `deeper` or `wellness` and run `node scripts/verify-dwai-workspaces.mjs`. Run the scenarios separately with the local guards above. The layout and action paths were exercised over successive builds. The activity and calendar journeys were rerun after the final time-display change.

`verify-dwai-browser.mjs` runs the lake, continuity and activity scripts for the current shell. `node --import tsx scripts/verify-dwai-owner-ui.mjs` checks the local compiled assets with a simulated offline account, reconnect, both rail views and return from eight dimensions. The original five-tab scenarios are preserved behind `DWAI_LEGACY_NAV_FIXTURE=1` for the matching old bundle. Historical private input and pose fixtures are not silently used by the new browser path.

## Earlier checkpoint gaps at that time

1. **Native and accessibility review.** Physical devices, VoiceOver, other assistive technologies, keyboard and inset behavior, larger type, notifications after days away and background interruption recovery need device testing. Browser checks cover selected focus, sizing and contrast cases.
2. **Connected features.** Password delivery, long-form voice onboarding, natural audio, camera coaching, external search, connected finance, calendar and wearable providers need authorized service tests. No real camera frames, private workbook, banking data or production services were used. Curated suggestions and manual labels cannot certify allergen safety.
3. **Long-term behavior.** Continue through a full development cycle, plan revisions, repeated workouts over longer periods, recipe generation and media imports. The tests cover an actual practice transition and task plus a drafted long-term conversation. They cannot establish multi-month progress or learning quality.
4. **Route coverage.** Follow deeper community and project workflows, financial transactions and reconnect cases, chart setup, feed personalization, check-ins, older dialogs, archived import and service-worker cases. The project retry and unavailable provider states are examples. The layout survey does not cover every legacy route or every failure mode.
5. **Independent review.** Check the compiled captures and remaining journeys before inviting a phone trial. No physical installation or release is included.
