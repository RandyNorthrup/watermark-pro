# PLAN.md — Lumafoil

Living planning document. Decisions, assumptions, open questions, architecture,
milestones, and certification gates. Update it whenever a decision changes.
`CHANGELOG.md` records what happened; this file records what is intended and why.

Last updated: 2026-10-04 (Account correction aligned to merged editor; four-device proof green)

---

## 1. Product summary

### Current Account verification and header policy — 2026-10-04

Account correction is isolated above merged editor main `ff409947`. All four
runtime/config patches apply cleanly; current video, right-side toolboxes,
rounded labeled navigation, generated migrations and native patch stay intact.
Fresh normal installation passes with zero audit findings and verifies/corrects
the seven existing native SDK artifacts. Scoped lint, forced full types, fixture
discovery and all seven cloud-card unit cases pass on this aligned source.

The reassessed real-account E2E passes all four devices: desktop 19.1s, iPhone
28.7s, iPad 20.9s and Android 16.7s, with the original two workers, zero local
retries, sixty-second test and ten-second assertion limits. Every pending
identity/action negative, exact before/after card/following-card geometry and
axe/reflow predicate reaches its assertion. Root views all four actual ready
captures. Phone full-page capture places fixed navigation at the original
viewport boundary; its pixel overlap is retained as a capture limitation,
not represented as a universal visual certificate. Sanitized teardown abort
diagnostics remain; transient process/profile identities were not sampled.

Normal unchanged five-trace desktop Account audit passes 99/100/100, FCP
421.7722ms, LCP 662.8322ms, CLS 0.00000850 and TBT 19ms. Mobile finishes all five
traces but fails performance/LCP/TBT: 89/100/100, FCP 1801.5495ms, LCP 2795.3093ms,
CLS 0.00827389 and TBT 233ms. Both layout medians meet the original 0.02 cap;
mobile startup remains separate unresolved work. Four raw numeric JSON/summary
outputs are preserved privately with verified hashes after duplicate trace blocks
trip jscpd; no rule/ignore changes. Corrected source duplication passes zero.
Full current quality/SAST and protected publication remain required. Older local
eight failures and the first two-device failure are retained rather than
rewritten as successful proof. No production Account correction is deployed.

Latest owner instruction: content scrolling above the application header must
stop displaying. The frontend owner will enforce a real clipped content region
below the retained header across desktop and touch layouts, preserving navigation
and right-side editing controls. Use existing layout/scroll authorities; do not
hide content merely behind translucent chrome. Scrolled four-device hit/pixel/
accessibility proof is required. This supersedes the earlier coarse-pointer
document-flow preference where those requirements conflict. M19 remains open.

### Account action owner-boundary regression — 2026-10-04

Review of the existing action handler finds a concrete owner race: it captures
the current local owner but does not compare that owner with the Account card's
displayed user before requesting connect/disconnect. The existing refresh path
already makes this comparison. An actual component regression renders the old
owner's controls, changes the real offline-owner context before UI cleanup and
clicks both controls. Unchanged source fails: disconnect is called once for
OneDrive despite the displayed owner mismatch. Original seven cases still pass.

One explicit comparison inside the existing action try/catch now refuses that
request before either cloud mutation. Existing owner-generation, mounted and
revision guards stay unchanged; no new authority or wrapper is added. The
matching complete eight-case file now passes with original seven cases and both
stale mutation negatives intact. Final exact-head security/static/hosted gates
remain next. Previous layout/audit proofs precede this security correction; do not
claim they cover the changed handler. Header/startup work remains separate.

### Account layout-shift producer confirmation — 2026-10-04

An isolated candidate starts from merged main `8df277a`. Fresh normal install
and the original build pass. A bounded
existing-gate/real-account probe holds only the actual same-origin cloud-status
response, validates its genuine three-provider DTO, then forwards that exact
response unchanged. No status/configuration/account data is fabricated and no
document or provider action is performed.

On desktop the Cloud Connections card changes from 114px to 636px high and the
following tour card moves from y=600 to y=1122: both deltas are exactly 522px.
On phone the cloud card changes from 134px to 772px and the tour moves from
y=825 to y=1463: both deltas are exactly 638px. Both real pages have zero axe
violations and recorded page errors. This confirms the spinner-to-provider-row
expansion producer; the null lazy-import boundary remains separate. Numeric
evidence and synthetic pending/ready PNGs are private local artifacts. The probe
uses no new Lighthouse sampler, retries, timeout changes or mocked response.
Its browser/account/gate close in finally; transient process identities were
not sampled, a retained observation limit. Original release failures remain.

The corrective source now reserves the actual three known provider rows while
status is pending. Those structural rows are invisible, hidden from accessibility
and have disabled controls; only the loading status is exposed. Real status
retains a row for its connection notice. Public permission-link rendering is
shared between pending and loaded geometry. The Account route imports its cloud
card directly, removing the null lazy boundary without changing public Login
boot. Existing ownership, refresh, configuration, cancellation and error guards
remain. No guessed fixed card height, fabricated DTO or additional cache authority
is introduced.

A unit regression requires pending status to expose neither identities nor
actions, then requires genuine resolved controls. A four-device E2E regression
holds and forwards the unchanged real status response and compares card height
and following-card position before/after, with axe/reflow checks and synthetic
captures. These new checks have not yet completed. Initial scoped lint fails on
a nested conditional; automatic fixing and formatting left one rule conflict,
so a small existing-state notice function removes that expression. Both failures
remain recorded; unit/build stages did not run after those lint failures.
The new E2E caller also initially uses a forbidden void type and then omits
the required undefined resolver argument; both lint/type failures remain, with
no browser stage reached. Corrected scoped lint and seven unit cases pass;
fresh forced types, dead-code, all 1,217 referenced translation keys and the
duplicate-code gate pass. Fresh production build passes every unchanged bundle
limit, including the 138.0 kB app shell against 140.0 kB, and built publication
passes. SAST runs 510 rules on 2,184 files with zero findings and 15 oversized
skips. Initial scanner signal-handler warnings remain; its terminal exit is zero.
The first fresh-source actual geometry probe is negative: desktop reaches its
equality assertions, but phone changes from 876px pending to 772px loaded. This
104px mismatch comes from differently sized status strings making the same
flex-wrapped header select different row arrangements. Original capture/logs
remain; the probe exits one, and no complete two-device or phone axe result is
claimed. Its browser/account/gate close in finally. Full quality is stopped at
source publication using the verified owned process group; static stages pass
but no covered tests or final quality result are inferred (exit 143).

One coherent correction uses the same responsive grid in pending and real row
headers: one column on narrow screens, label plus action columns from small
screens upward. Truncated status text cannot select a different wrap structure.
No guessed height, minimum-height workaround or altered assertion is used.
Corrected source build/unit checks and actual geometry must run again, then
four-device E2E, unchanged normal five-trace Account audits and complete quality
remain required before publication or any release claim.

The responsive-grid unit/build checks pass. Its first private diagnostic probe
preserves another exit-one caller failure: the card is 636px before and after,
but a newly added element screenshot scrolls the viewport by 198px between
position measurements (both cloud and tour y change by exactly 198px). This
does not establish a new product layout shift. Remove that premature scrolling
capture and retain it only after assertions; use the ordinary full-page capture
for pending state. Production source and equality assertions remain unchanged.
Four-device canonical E2E has not yet run, and full quality is still required.

Whole-case reassessment separates the other asynchronous sign-in-methods card
from cloud expansion. In a second grid probe, cloud height is unchanged on
both devices, while the phone's cloud and tour positions both move 20px before
the credential row settles. The private probe now waits for that real credential
label before holding/releasing cloud status. This preserves the exact assertions
and isolates their intended producer; it does not claim the other initial-load
shift is fixed. The settled probe passes: desktop cloud is 636px and tour y=1122
before/after; phone cloud is 876px and tour y=1567 before/after. Both have zero
axe violations and page errors. Two sanitized client-disconnect diagnostics at
closure remain; no fix or broader performance certificate is inferred.

The first canonical E2E invocation discovers no tests because native Node JSON
imports require an explicit attribute. Adding that attribute changes only the
new E2E caller; separate listing now discovers all four device cases. Corrected
caller lint/types and execution are in progress. Current full quality passed
static/publication/audit and remains in covered tests; an unchanged Editor-page
case has failed, with the final stack/results still pending. No passing full
quality or release readiness is claimed. Normal Account audits remain next.

Current full quality now terminates one: 2,957/2,965 covered cases pass across
264 files (four files fail). Coverage floors still pass at 92.46% statements,
85.37% branches, 92.31% functions and 93.42% lines. Actual failures include
unchanged real-auth five-second deadlines and the Editor's missing watermark
position group; their causal relation to concurrent workloads is unproven.
No later workerd/scripts/build stages execute in this command. The separate
corrected four-device E2E run terminates one: desktop and iPhone pass geometry,
privacy and axe; Android fails the existing onboarding heading wait and iPad
exceeds the original sixty-second test deadline with cloud response disposal
during teardown. Its truncated/missing trace limits exact stage attribution.
No assertions, retries or deadlines are changed. Reassess the complete Account
test setup and actual full failures before another attempt; isolate the Account
case using existing real account preparation rather than unnecessary image
onboarding. The production Cloud correction remains unmerged and uncertified.
M19 and all other scope remain open.

### Account verification whole-case correction — 2026-10-04

The new layout case unnecessarily repeated image onboarding before reaching
Account. Android failed in that unrelated prerequisite; iPad exhausted its
original deadline after reaching pending Account. The complete-case correction
reuses existing `createAuditAccount`: real Better Auth signup, mailbox
verification, password authentication and private-workspace preparation against
the guarded loopback gate. Genuine session cookies move only in memory into
the test's own browser context; the API context is disposed. A precise Node
declaration, included explicitly like the existing proxy declaration, lets the
JavaScript fixture serve typed E2E without a wrapper, cast or dependency.
Existing onboarding journeys retain their UI coverage.

The Account case waits for its real credential label before cloud measurement.
Pending identity/action negatives, exact geometry, unchanged real response, two
workers, local zero retries and original sixty/ten-second deadlines remain.
Visual review found the inherited spinner only a tiny border in reserved space;
an existing size utility gives it a visible 24px diameter. No private status is
shown before response. Initial fixture lint reports await-member access and the
declaration missing from the Node project; both are corrected without suppressions.
Fresh static/discovery and four-device execution are next. Full local failures
remain retained and unproven; M19 and release readiness remain open.

### Executed project-completion proof and draft status — 2026-10-04

Intentional actual-source negative87719 exits one at the SAME final bounded Play
predicate after only terminal onPlaying(false) is withheld; the prior native-ended
and error assertions pass. Four unrelated cases are filtered. ProjectPreview
restores byte-exact SHA6e49651d7d67f2244f204d67cc341d52d261f944e6be4b59e9683beddaa0118c
in finally. With that callback restored, the original complete five-case browser
file87536 exits zero in4.78s. All original native/pixel/error/ended assertions and
deadlines remain; only the final control observer uses existing bounded waitFor.
This tests actual project-clock/React publication, not a simulated playback model
or a codec/production timing fix. Full quality84989 remains failed3084/3085 and
its coverage record remains; no SAST or later-stage pass is invented.

The actual returned positive rootPID13249/group closes independently. Short
Chrome descendant/profile identities were missed, so no complete lifecycle
history or unidentified profile-absence claim is made. Browser lane returns to
Root's Account/notification queue. The fully reviewed source above actualmain8df
now prepares a normal-hook DRAFT PR: hosted Linux may verify independently while
complete local quality/SAST and original screenshot/release gates remain pending.
Thirteen original PR15 CI failures persist across restacks, with the declared AAC
frame-span cause/correction, meaningful native/waveform/frame regressions and all
later artifact/UI observer failures recorded. No ready/merge/deploy or M19
completion claim is made. Next is draft publication and remaining final gates.

### Actual project-clock completion observer — 2026-10-04

Quality 84989 exits one: 277 of278 covered files and3,084 of3,085 cases pass.
Coverage passes92.76 statements/85.84 branches/92.51 functions/93.71 lines. The
sole failure is VideoViewer's real native retry test: native currentTime advances,
both error negatives and cleared alert pass, then native video.ended becomes true
while the accessible control is still Pause. Its final synchronous Play lookup
fails. No following codec/workerd/script/build/SAST stage executes.

Whole playback contract review proves that ProjectPreview publishes onPlaying
false when its requestAnimationFrame project clock reaches projectDuration;
HTMLMediaElement.ended is not that authority. VideoViewer renders Play after
that callback commits React state. The caller now awaits the SAME final Play
predicate with existing bounded waitFor, preserving native-ended3000ms and all
original playback/error/pixel assertions. No production timer, threshold, decoder
or callback changes. A test-only real-source counterfactual omits only terminal
onPlaying(false) publication and must fail this predicate; exact production
source is restored before the unchanged complete five-case file. Root releases
that focused browser lane. Draft publication follows coherent proof through
normal hooks, with local complete quality/SAST still pending. No ready/merge/
deployment claim or thirteen-failure reset is made; M19 stays open.

### Matching publication artifact-layout proof — 2026-10-04

Source publication 48834 exits zero under the unchanged scanner: 15,922 candidate/
object checks, 13,582 scanner copies, 571,148,687 raw bytes and 267,140,669 unique
candidate bytes, 331 archive entries. The same 512MiB aggregate cap now passes
with all 372 exact raw certification artifacts retained privately. Five revoked
historical occurrences are masked and one exact historical finding is accepted;
zero configured private values are available, so no live-secret comparison is
claimed. Scanner processes close. This real positive follows actual budget failure
54616 and proves the coherent artifact-layout correction without ignoring or
deleting source/customer data, raising a bound or changing scanner behavior.
Executable/UI/native bytes are unchanged. Next is frozen complete quality, SAST
only on zero, then remaining original screenshot/API/device release gates. M19
and thirteen original CI failures remain open; four-device current navigation
is4/4 with real inspected PNGs, while earlier failed receipts remain failed.

### Private certification artifact layout and retained failure — 2026-10-04

Quality 54616 exits one at source publication after format, ESLint, CSS, workflow,
types, knip, i18n, cycles and duplication pass. Tests, build and SAST never run.
The existing source scanner includes untracked Git candidates and keeps its
512MiB unique-candidate cap. Actual working candidates total 1,086,787,902 bytes;
two owned untracked CLI output directories contribute 930,042,107 bytes across
372 files. They are unpublished local certification/failed-diagnostic evidence,
not reviewed source or customer files. Existing publication policy and Git-ignore
comments reserve local verification output for private storage; no scanner limit,
path rule, deadline or ignore entry changes.

All 372 original files move byte-for-byte into outside-repository private storage
`/private/tmp/lumafoil-video-certification-private-2026-10-04`, with directories
0700 and files0600. Every source/destination size and SHA-256 is verified; nothing
is deleted. Inventory SHA-256 is
`78d1e53cba8bb69bf387cf9188a1c2bc5fd7a742009d73221a54c59618a4399f`.
It preserves both named milestone trees, including the old failed receipt and
its previously retained pre-format bytes. Current UI PNGs remain separate private
Playwright output. This compact receipt keeps provenance in source without
publishing raw local artifacts. No customer or unidentified tracked file moves.
All executable/config/native/test hashes stay exact; the failed gate remains
failed. Next is one matching unchanged publication scan, then full quality only
after that guard passes. Four-device navigation remains4/4; M19 stays open.

### Final union formatting receipt — 2026-10-04

Final joined quality 21276 exits one at its first format check, naming only the
preserved desktop failed-navigation-dark.json screenshot receipt. No tests or
SAST execute. Original JSON bytes are saved privately with their digest before
mechanical Prettier formatting; the parsed diagnostic remains identical. No
production/UI/assertion/deadline change is involved. Current four-device 47983
pass and all older failures remain. Next is complete format check followed by
the corrected full quality gate, then SAST only on zero; M19 remains open.

### Current right-toolbox and rounded-arc device proof — 2026-10-04

Corrected canonical navigation 47983 exits zero: four cases on desktop Chrome,
iPhone, iPad and Android, with original two workers, sixty-second test/ten-second
expect deadlines and zero local retries. Image, Video and Documents RIGHT-side
bounds pass wherever their responsive grids have side columns. Actual six-pill
rounded arrangement, positive/equal gaps, visible icon/label containment and one
themed surface pass alongside axe, focus, routing and reduced-motion guards.
Durations are 15.0, 20.6, 37.6 and 27.0 seconds. Current source hashes do not change
during the run. Four fresh expanded PNGs and desktop Image/Documents captures
are visually inspected: labels are readable, destinations remain separate, the
Inspector/toolbox is RIGHT, and the collapsed half-circle stays outside canvas.
These selected images show an actual sample Image and empty Video/Documents;
they do not independently certify populated exports, dark/RTL or the full matrix.

All fourteen sampled process identities/groups and one sampled profile close;
port5273 is free. Only the verified current gate residue is removed, preserving
two prior baseline directories. Complete later transient child history is not
claimed. Failures 36882, 62804 and 84084 remain unchanged, and historical stacked
captures do not certify the current design. Creation main8df is already joined.
Next is one final complete quality/security gate on this exact source, then
original four-profile screenshots and combined API/UI release proof. M19 and
thirteen original PR15 CI failures stay open; no production launch is claimed.

### Existing Documents selector correction — 2026-10-04

Navigation 84084 is terminal one with four failed cases. Each reaches Documents
after the current RIGHT Image/Video bounds and settled rounded-pill/label checks
pass. The newly added caller used `.media-editor-layout`, which actual restored
MediaEditorLayout never renders: its utility grid directly contains reader and
MediaTools. The actual Documents heading is present in all four failure records.
The complete caller/markup review retains all geometry/arc/axe guards, awaits
real Documents heading/toolbox, and reads the existing toolbox parent grid and
first child. No production layout, timeout or retry changes. Existing screenshots
show current arc/right layout only; the four journeys remain failed. Six sampled
PIDs close, port5273 is free, latest verified owned gate residue is removed, and
two prior baseline directories remain. Later Chrome/profile sampling is incomplete.
Next is one corrected four-device journey, then complete final gates; M19 stays
open with every failed receipt and original thirteen PR15 CI failures retained.

### Preparation and scoped result — 2026-10-04

Scoped formatting, ESLint and CSS finish zero. Creation join reaches main8df
metadata before its final all-file hash verification rejects a concurrently edited
receipt; that sequencing mistake is retained, with the first preserved-source
check already passed. Independent readback confirms all 24 creation leaves exact,
three additive docs and only the bootstrap test argument. No product source was
edited during a runtime gate. Current four-device navigation proof is next; M19
and final complete gates remain open.

### Right toolboxes and final rounded navigation — 2026-10-04

The owner's final explicit layout requires toolboxes on the RIGHT of the Image,
Documents and Video canvas/viewer. The preceding left-side interpretation is
reverted. The menu uses a rounded arc of six separate themed icon-and-visible-
label pills with a uniform 1rem gap; a stacked arrangement is rejected. The
collapsed 24px half-circle remains outside the canvas, including phone Video.
The responsive phone flow and existing edit/export/ownership behavior remain.

Rounded-menu run 36882 passed three devices but failed on iPad because the
caller checked responsive visibility before the actual control was ready.
Run 62804 failed all four at `columns.split`: a string arrow passed to
`Locator.evaluate` returned undefined. These are caller failures, not application
geometry evidence. The corrected existing journey waits for a real responsive
control, evaluates computed grids with browser IIFEs, and asserts RIGHT-side
bounds where columns exist. Existing deadlines, assertions for real labels,
arc/gaps, motion, focus, routing and axe remain. Prior stacked run 60425's four
passes certify its historical design only; none certifies this final arc.

The exact 28-path creation delta from merged main 8df277a is joined before final
combined gates: 24 leaves are exact copies, three documentation histories merge
additively, and package.json gains only the existing creation-migration test
argument while retaining native scripts and unchanged dependencies. Metadata
alignment preserves every other working-tree byte. The initial documentation
preflight detected a changed Last-updated line before any write; no runtime
contract changed. Next are scoped static checks, fresh four-device actual PNGs,
then full quality/security and the remaining original screenshot/release gates.
M19 remains open; thirteen original PR15 CI failures and all later failed receipts
stay recorded. No current UI pass is inferred from older captures.

### Unified gooey navigation pills — 2026-10-04

Latest layout clarification: restore the rounded arc, with separate labelled
pills and a uniform gap. The stacked interpretation is rejected. Horizontal
positions again follow the original arc and mirror in RTL, while the shared
vertical gap prevents neighbouring pills from merging. No joining filter layer
returns. The navigation regression now requires the rounded arrangement as well
as equal positive gaps; new actual captures/gates follow. The earlier stacked
captures are superseded and do not certify this current design.

The owner's latest clarification requires six separate pills with one uniform
gap. The decorative SVG/filter layer that joined neighbouring destinations is
removed, together with its unused constants and CSS. One flex-column layout
owns the 1rem gap, including the short-window scroll layout. Existing soft
staggered motion, RTL direction, labels, theme and collapsed half-circle remain.
The real navigation assertion now waits for motion to settle and requires every
gap to be positive and equal. This supersedes the earlier connected-pill look;
its captures remain historical. New exact-source device/visual/full gates follow.

Historical stacked separation proof: scoped formatting/ESLint/CSS and all three navigation
component cases pass. Canonical navigation `60425` exits zero with four device
cases, unchanged waits and local zero retries. Actual browser assertions wait
for animation completion, require six visible pills and strictly positive equal
gaps, plus shared icon/text containment, theme, axe, routing and focus behavior.
Root views desktop Chrome, iPhone, iPad and Android captures: each destination is
separate and the 1rem gap is uniform. This replaces the connected-pill captures;
full final-source quality/security and full release certification remain open.

The owner explicitly requires every menu destination to show its icon and label
inside one themed pill, rather than a round icon and separate white text chip.
The existing radial links and filtered backgrounds now share one pill width and
rose surface. Labels inherit the link's text color, with no separate background,
border or shadow. Whole-pill hover/current styling preserves the existing theme;
the collapsed half-circle, routing, focus, motion preferences and outside-canvas
placement remain the existing controls. The existing four-device navigation
journey adds actual rendered containment, shared-color/transparent-label and
nontransparent-pill assertions plus a current viewport capture. Old icon/chip
source and diagnostic artifacts are preserved. Scoped checks and actual new
visual verification remain required before claiming this change polished.

The corrected scoped CSS/ESLint/format checks exit zero, retaining the first
duplicate-selector/declaration-spacing failure. Canonical navigation E2E `17061`
then exits zero: four cases across desktop Chrome, iPhone, iPad and Android,
with unchanged waits, local zero retries, real authentication, axe and routing/
focus/motion checks. Its added rendered assertions require visible text and icons
inside a nontransparent pill, transparent label background and matching text
color. Root actually views all four new viewport captures: every destination
uses one rose pill with white text, without separate label chips. Old screenshots
remain historical; fresh complete quality/security and full release audits on
this later source remain pending. M19 is not certified by this selected UI proof.

### Old-design desktop diagnostic and explicit pill requirement — 2026-10-04

The fresh joined-main build `26534` is observed terminal zero and is not restarted
after interruption. Worker is
`4fa1aa226072ebd931a20212ea14df80e6af7822d535fbcb2b8f0d67c039b661`;
client manifest remains `55e7ddcecea360bec81acf76264ad6717d05ea05dd9eefe655a8e64dc83ff2a8`.
The one original desktop diagnostic `20049` uses that artifact and exits 1 after
50 captures. It does not reproduce the prior pending-worker settlement failure.
Instead the existing gallery recent-photo visibility assertion fails in Arabic/
light after a rendered first-party bootstrap dynamic-import failure. The HTTP
status and true producer remain unknown: this outer locator assertion occurs
outside the guard's evidence writer, so no finite failure JSON is emitted.
No asset-500, timing/resource, tracker-defect or product-fix claim is made.

Original failure 25082, desktop113 and independently complete phone208 remain.
The owned diagnostic/gate end; gate termination is 143, known roots/groups and
port 5273 are absent, and one verified exact generated residue is hashed/checked/
removed. Complete transient browser/profile history is limited. No replay occurs.

The owner explicitly clarifies the design: every expanded destination must show
its icon and visible text inside one themed pill, rather than a circle plus a
separate white label chip. Root owns only gooey markup/CSS and existing related
tests for that coherent correction. The current diagnostic remains an old-design
artifact; source/asset hashes are separately preserved before those edits. The
existing visible labels are not sufficient to certify the new pill design.
Phone visual proof stays held until Root's fresh pill build; labels, clipping,
expanded motion, dark/RTL and outside-canvas half-circle boundaries must be
verified with actual persisted images. No accessibility-only labels substitute.
M19, exact new-source gates and thirteen PR #15 failures remain tracked.

### Approved finite screenshot diagnostic source — 2026-10-04

Root reviews and authorizes the existing-helper-only metadata correction. It now
sets current/next fixed surface IDs and phase before settlement, retains capture
ID, and records bounded pending-request category, owning-frame state and numeric
response status in the same pending map/listeners. Written failure evidence omits
URL/query/body/header and browser-message data, retaining finite error classes.
The original thirty-second/500-millisecond predicate and profile order are exact.
No cache, fallback, new observer framework or product timing change is introduced.

Scoped formatting/ESLint and forced full main-1a52 types pass. Two mechanical
lint failures remain recorded: iterator conversion placement and a nested real
URL expression; the first correction missed the latter before the final local
variable extraction. No rule is suppressed. This source prepares evidence only;
no new browser/full-gate/build or producer-fix proof has run. VideoTool/AppShell
and all native bytes remain frozen while the independent notification hook
contract is reviewed.

Next one original desktop-profile diagnostic waits for creation-quality's owned
runtime closure and an explicitly fresh joined build. The old main-4e artifact,
failed 25082 matrix, independently passing phone profile and original thirteen
PR #15 failures remain preserved. M19 and exact joined-main certification stay
open; no automatic replay or threshold change occurs.

### Seat-main source alignment and request-tracker review — 2026-10-04

PR #25's actual protected main `1a52fb2` has the reviewed tree
`e4f27e04542e3327e03f0ce2a18ce6c096ededee`. All 25 published seat afterimages match
the manifest. Twenty-two own preimages match exactly; PLAN/CHANGELOG/public-billing
merge additively. No runtime/video/native/screenshot-helper contract overlaps.
Only those exact main leaves are copied, and the local baseline is adjusted with
all current files preserved. Original 0020/older metadata and the reviewed 0021
extension remain. Existing native/UI/certificate bytes and the failed screenshot
receipt remain untouched; no whole-tree overwrite, dependency or provider change.

This new backend union has no new combined executable gate yet. Prior full
quality/SAST/UI results keep their main-4e scope. Creation-quality currently owns
the runtime lane, so source-only work continues without any browser/full-gate run.

Installed Playwright source associates dedicated worker network sessions with
the owning frame, uses the same Request object through loading-finished/failed,
and dispatches context events with page association. The existing pending-map
object identity is appropriate; the current failure does not prove an ownership
or asset-transport defect. Existing screenshot state records navigation only
after settlement and misses direct-link transitions, so its retained navigation
cannot identify the true next surface. The last capture/source inference still
places the failure before gallery hard navigation with one worker-script request.

Next Root reviews one minimal existing-helper diagnostic proposal: retain fixed
current/next surface and phase before settlement, plus bounded request category,
response status and owning-frame state inside existing listeners. The original
pending predicate, thirty-second guard, quiet window and profile order remain.
No new observer framework, cache, fallback, timer change or unapproved replay is
introduced. The whole-change reassessment and thirteen PR #15 failures persist;
M19 and exact new-main publication certification remain open.

### Original four-profile screenshot failure retained — 2026-10-04

Fresh-union screenshot command `25082` exits 1 under the unchanged original
profiles, two-profile batching, waits, axe/reflow and inventory assertions. Phone
completes 208 captures. Desktop produces 113 before the request-settle guard
fails; the existing runner rejects that batch, so tablet/Android never start and
the full inventory is not certified. The earlier verification-only workspace
setup boundary is passed using the real password fixture; this later failure
is separate. Current empty-video images prove shell layout only, with actual
edit/export/native and loaded-media evidence retained in its independent scope.

Finite existing evidence shows desktop dark, last completed capture
`editor-adjust-applied/en/dark`, one pending same-origin GET worker-script request,
two earlier aborted API requests and zero browser errors. The only next source
call is the gallery hard navigation, so failure is inferred at the preceding
settle guard; the current receipt did not directly retain surface/next-destination
identity, and its navigation field describes the previous successful navigation.
No worker HTTP status, decoder, resource/concurrency or product cause is inferred.

The screenshot process closes. The owned built gate receives SIGTERM and ends
143; its handler uses awaited close but no explicit shutdown-completion marker
exists. Independent known-resource readback finds sampled thirteen identities/
groups, one profile and port 5273 closed. One exact verified generated gate residue
is hashed, checked for open files and removed; storage is zero. Complete transient
process history remains limited. Source remains the exact tested 122-path union.

M19 and thirteen historical PR #15 CI failures remain open. Full quality and
SAST stay green in their exact scope, while this screenshot gate remains failed.
Next Root reviews the whole existing caller/request contract and, only if needed,
one minimal fixed surface/phase/category diagnostic before any new attempt.
No delay, threshold, cache, observer framework or automatic retry is introduced.

### Complete final quality on protected-main video union — 2026-10-04

After the seat-E2E queue closes, canonical `11182` exits zero on the frozen
122-path main-`4e7dce7` union. It passes 3,071 covered cases across 276 files,
coverage 92.75/85.84/92.51/93.69, native 18, actual workerd 78, bootstrap 35,
gate 16, performance 49, publication 25, vendor 34, CI 4+42 and every original
asset/build/source/built-publication/audit/bundle gate. All original floors,
deadlines and assertions remain. The earlier 61622 failure and static-only 143
interruption remain preserved; the intermittent CDP producer remains unresolved.
Independent pinned SAST already passes 510 rules/2,223 targets/zero findings
with fifteen configured large-file skips on identical code.

All fifteen sampled identities/groups, one captured profile and the actual
returned certificate Chrome/profile are absent afterward; port 5273 is free and
owned gate/TLS storage is empty. Full historical process capture remains limited.
Source hashes stay exact. Fresh built Worker is
`7f2b16820da0a3ec50bfc7392fc897b7e3a5c6abdd75533159769f39efd6c803`;
client manifest is
`55e7ddcecea360bec81acf76264ad6717d05ea05dd9eefe655a8e64dc83ff2a8`.

M19 and original thirteen PR #15 failures remain tracked. Next the existing
canonical built gate serves this artifact for the original four-profile screenshot
command, followed by actual inspection and remaining exact-source publication
checks. No complete screenshot/UI/Linux/hosted or public-launch certificate is
claimed by these local quality/security results.

### Independent final-source security result — 2026-10-04

The separately released pinned SAST command `57364` exits zero: Semgrep 1.174.0
runs 510 rules on 2,223 configured tracked-source targets with zero findings;
fifteen files exceed the standard one-megabyte limit and are skipped. This is
not exhaustive coverage of every file. The short scan completes before its
process identity snapshot, so no historical PID inventory is claimed. No new
product code or source instrumentation changes during the scan.

The failed full quality result remains failed. The independently green 49-case
performance observation and SAST do not replace a fresh terminal-zero complete
quality command. Next that canonical command starts only after billing's
covered/native lane closes, then the original four-profile screenshot and final
publication checks. M19 and original thirteen PR #15 failures remain open.

### Certificate observation and canonical performance proof — 2026-10-04

The original final-quality failure remains terminal 1. The scoped certificate
observation `64981` subsequently passes 1/1 in 2.79 seconds with every original
TLS/H2/wrong-key/reload assertion. It was launched prematurely after scoped
ESLint had failed `preserve-caught-error`; that procedural error and lint failure
remain recorded, not relabelled green. Root corrects only the catch to rethrow
the original error after the finite stage/name marker. Formatting/ESLint and diff
checks then pass. Root executes the complete original performance command at
unchanged concurrency two: `2549` exits zero, 49/49 in 28.414 seconds. The prior
WebSocket-open failure is intermittent and unresolved; no product or TLS fix is
claimed. Known scoped browser/root identities and TLS directories close.

M19 and thirteen original PR #15 CI failures remain. Source now includes only
the minimal existing certificate-test diagnostics in addition to the reviewed
union. Next pinned SAST runs independently; final full quality must pass after
coordinating billing's existing covered/native lane, then the original four
screenshot profiles and remaining exact-source publication checks. No extra
instrumentation, changed deadline, sandbox relaxation or rule suppression occurs.

### Final quality failure retained — 2026-10-04

Final canonical quality `61622` exits 1. Covered tests pass 3,071/3,071 with
92.75% statements, 85.84% branches, 92.51% functions and 93.69% lines. Native
codecs pass 18/18, actual workerd passes 78, bootstrap passes 35 and gate passes 16. Performance controls pass 48/49; the unchanged certificate browser test
fails its original 30-second CDP connection before TLS/H2/wrong-key assertions.
Installed source and the failure log establish a WebSocket-open timeout after
HTTP debugger discovery, not a certificate or product failure. Cause remains
unknown. Later publication/assets/vendor/CI/build stages and SAST are not run.
Frozen source is unchanged through failure; sampled identities/groups and current
native/browser markers close, port 5273 is free, TLS and gate storage are empty.
Transient browser/profile history is incomplete and is not claimed otherwise.

M19 remains open. Root authorizes one minimal existing certificate-file stage/
finite-error-name observation with unchanged launcher flags, deadline and TLS
assertions, then reviews its actual result before any whole-performance or full
quality retry. No source feature, timeout, sandbox or rule changes are allowed;
original thirteen PR #15 failures and prior local receipts remain preserved.

### Final main-based video/source union — 2026-10-04

PR #24 merges normally as `4e7dce7` after all seven exact-head checks and the fresh
thirteen-endpoint policy check. Its complete tree is identical to reviewed capacity
commit `23742a56`. The unpublished video branch now uses that actual main baseline;
all 149 inventoried changed-file bytes survive the metadata-only alignment, with
current phone/Admin/native corrections and exact capacity leaves retained.

The last bounded screenshot-fixture correction carries only the reviewed setup
delta into the video-owned helper: bind its existing password and perform real
same-account sign-in after verification, before guidance/reload. No application
credential guard, deadline, validator or account authority is relaxed. Peer scoped
style/types and the existing 48 real recent-auth cases pass; the four original
screenshot failures retain their uncaptured HTTP-cause boundary. The independent fresh SDK counterfactual now passes: verification-only workspace
creation is 403 with the known code and unchanged list; real same-account
password sign-in is 200, then creation is 200 and the list grows by one. Its first
400 invalid-slug control failure remains preserved. Full four-device screenshot
proof stays pending, and the original job statuses are not retroactively inferred. The exact new receipt is retained with the Admin five-trace receipt.

Final union full formatting and fresh forced full types pass; the isolated MJS
fixture delta also passes scoped formatting/ESLint. Generated local hook files are
present. No new combined full-quality/SAST, full screenshot/performance matrix,
new Linux native or hosted video certificate has run yet. Earlier thirteen PR #15
failures and exact-source independent/failed proofs remain preserved. Next Root
reviews the single final union manifest and releases one final quality/SAST on
this source, followed by the remaining exact-source audit/publication gates.
M19 and public payment/launch work remain open; feature expansion stays frozen.

### Executed phone correction and source-only capacity union — 2026-10-04

The one intentional old-CSS iPhone journey fails the direct initial Play hit
assertion with valid real media (`hitSelf=false`, fixed dock top 608). Exact
reviewed CSS is then restored; all five corrective source hashes match before
the current canonical video/navigation run. That unchanged four-device scope
passes 16/16 in 3.5 minutes, retaining actual codec refusal/edit/export/axe
assertions. Current iPhone Play spans y=409..445 with a flow footer at 2226.3125;
the 24-pixel half-circle stays before the 32-pixel viewer edge, and Play/video
centre hits are self. The full viewer precedes the footer. Android guards pass.

Current actual viewport caller `97383` completes with sixteen persisted captures,
settled radial labels, dark/Arabic RTL and zero page-error events under the finite
name/category/operation observer. Root views four current images. Earlier menu
crowding is a transitional capture, so geometry is unchanged. The historical
unclassified iPhone event is not reproduced and remains unexplained; no producer
fix is claimed. English restoration reaches real HTTP 200. Owned known runtime
closes, port 5273 is free and gate storage is empty. Only twelve canonical runner
identities and one viewport root were sampled; complete ephemeral browser/profile
history is not claimed. The old negative and both failed callers remain preserved.

The exact reviewed Admin fixture independently passes its original five-trace
strict final Document/H2/content/privacy/budget audit, scores 100/100/100, CLS
0.00204195 and TBT 0. Its final receipt is copied exactly; this proves that fixture
slice, not this full unpublished union or the complete M19 matrix.

Capacity commit `23742a56` is integrated source-only above current base `3e7991a`.
All 33 committed after-hashes match the published manifest; 28 own preimages are
exact and copied without runtime edits. PLAN/CHANGELOG/SECURITY/public-billing
histories merge additively. Package changes only add the existing capacity
migration case to the bootstrap test command; native installer/codecs/vendor
scripts and the lockfile remain unchanged. Migration 0020, the 0019 chain and all
current five correction/native bytes are preserved. No payment, provider,
public-launch, new UI feature or dependency work is introduced.

Planning assessment: M19 and original thirteen PR #15 CI failures remain open.
UI/native evidence above retains its exact pre-capacity backend scope. Next
scoped full formatting/types and Root's single union review precede one final
combined quality/SAST command. Actual PR #24 squash alignment later must retain
these exact combined bytes; no blind main reset or hosted/release claim is made.

### Minimal video phone layout and canonical Admin corrective batch — 2026-10-04

The actual viewport receipt proves initial iPhone Play occlusion; moving Play alone
would move the picture farther behind the fixed dock. The same bounded source
batch instead makes the existing phone tab bar participate in document flow only
while the video workbench is present, exposes the existing half-circle navigation,
and reserves the existing desktop 2rem leading gutter. The header menu remains;
other mobile routes retain their current fixed tab bar. Playback controls precede
the tall phone preview, with no viewport observer, resize state, guessed global
padding or new navigation framework.

The existing real-supported video E2E now resets initial scroll, records actual
Play/dock/viewer/half-circle coordinates, asserts Play and video centre hits,
verifies the full viewer ends before the flow tab bar, and checks that the collapsed
half-circle stays outside the viewer. The older layout must produce a negative
initial Play hit. All codec, capability-refusal, edit/export, waveform and axe
assertions/deadlines remain. Existing navigation screenshots now use bounded real
Animation play-state polling and a persisted path; geometry is not changed based
on the earlier transitional expanded image.

The exact reviewed `f2ab71b1422ce3f129953fe46dc3ab7cf1b30b6f59933989353ab283e6d178e2`
Admin fixture and its verification receipt are carried from the independent main
candidate. This uses the shared canonical default URL without relaxing the final
Document/H2 validator or changing production auth/UI. Private caller error
observation retains an allowlisted true exception name/category plus fixed
operation; the previous unclassified iPhone error remains preserved, not resolved.

Scoped format, ESLint and CSS checks pass. The first ESLint run failed with 33
errors because Node-only E2E types cannot type direct browser-DOM callbacks;
correction uses the existing typed browser-expression interface, without casts,
suppressions or simulated responses. No new browser/full-quality gate has run on
this corrective source. All other tested native/auth/dependency/scanner bytes are
unchanged; original thirteen PR #15 CI failures remain. Next Root reviews the
five-codepath delta, then releases one actual old-layout negative and restored
current-source proof plus final quality/security/device/visual audits. M19 stays open.

### Executed viewport, radial menu, dark and RTL observation — 2026-10-04

One coherent private-caller correction was reviewed and executed on the same
actual-main production bytes. It waits for and declines the first fresh account's
actual tour invitation before media intake, reuses the canonical six-link,
visible-Videos and bounded CSS assertions, and restores English through the real
LanguageMenu (account save HTTP 200, `lang=en`, `dir=ltr`) before the remaining
contexts. No product code, style, dependency, deadline or fake response changed.

Caller `47206` completed with exit 0 and persisted sixteen viewport PNGs: top,
centred-transport and bottom on desktop/iPhone/iPad/Android, desktop and iPad
expanded menus, and desktop dark/Arabic RTL. Real sample media is visible on all
four contexts. The later iPad navigation record contains six links and a
336-by-0-pixel landmark, directly demonstrating why landmark-box visibility was
the wrong observation assertion. Prior caller failures `50372` and `17600` remain
preserved and are not relabelled green.

The actual iPhone 390-by-664 viewport proves a limited layout issue at scroll 0:
Play occupies y=640.1875..676.1875 while the fixed dock occupies y=608..664;
its centre hits another element. Scrolling the transport into view (scroll 320)
places Play at y=320.1875..356.1875 and its centre hits itself. The video centre
hits itself at both positions. Android top and centred Play/video hits are also
self. The desktop 24-pixel rail remains outside the video canvas; dark and RTL
states retain readable loaded media. The expanded desktop image shows crowded
lower navigation labels, which remains visual polish to review rather than a
certified pristine menu.

One iPhone `pageerror` event was recorded only as a fixed class. Its true
exception name, method and producer were not retained, so it remains unexplained
and this observational exit 0 is not an error-free UI certificate. The earlier
canonical sixteen journeys independently passed real edit/export/capability and
axe assertions; this caller did not repeat those certification assertions.

All existing helper closes were awaited. Independent post-terminal readback
finds no owned/native/browser markers, port 5273 free and zero owned gate
folders. The attached identity snapshot ran after the short caller had already
completed, yielding zero captured identities/profiles; complete historical
PID-group/profile closure is therefore not claimed. Source checks retain all
107 protected product/test/native hashes with zero mismatches.

Planning assessment: M19 remains open; no automatic rerun or UI fix was made.
Next Root reviews the concrete mobile scroll/occlusion and crowded radial-menu
findings, the unexplained iPhone page error, and the separately reviewed minimal
Admin fixture before a coherent corrective source union. Full exact-source
quality/security/device/performance/screenshots and current Linux native proof
remain required for the unpublished video change. Original thirteen PR #15 CI
failures and all failed local receipts remain part of the complete reassessment.

### Partial viewport observation and caller reassessment — 2026-10-04

The unpublished branch now uses merged main `3e7991a`; all tested production,
video and native bytes remain unchanged. The same-code canonical video/navigation
journeys already passed 16/16 across four devices, including four real edited
exports and four deliberate capability refusals. Their full-page mobile images
do not establish viewport occlusion, and body-only expanded-menu/audio-capability
attachments were not persisted by the list reporter.

Two bounded private viewport callers failed and remain preserved (`50372`, then
`17600`). The corrected caller reached the exact `desktop-navigation-visible`
assertion after three actual desktop viewport captures. Canvas and play-button
centres hit their own elements at scroll positions 0, 100 and 191. The collapsed
rail is 24 pixels wide, outside the media rectangle. The newer images also show
an asynchronously arriving first-use tour invitation; the caller's single early
`isVisible()` check did not establish its dismissal.

The failed assertion asks the navigation container itself to be visible. Its
children are absolutely positioned, and installed Playwright requires a positive
container box; the already-passing canonical navigation test instead checks six
links, the visible Videos link and the real `gooey-spread` CSS. This is a
source-backed caller-contract mismatch, not a demonstrated product defect; menu
box dimensions were not retained in the failed run. No UI/style/product change,
new timeout, automatic retry or complete visual pass is claimed.

Both callers await their browser/context/fixture/gate cleanup. Independent
readback finds no owned runtime/native/browser markers and port 5273 free. One
verified stale generated gate directory predating both callers is hashed, checked
for open-file PIDs and removed; the current owned gate-directory count is zero.
Attached process/profile identities were not captured before these short failed
callers exited, so a complete historical identity inventory is not claimed.

Planning assessment: M19 remains open and the original thirteen PR #15 CI
failures remain unchanged. Next review one coherent private-caller correction:
wait for and decline the actual first-use invitation, reuse the canonical link/CSS
assertions, and retain bounded primitive menu dimensions. Phone viewport/hit-test,
expanded, dark and RTL evidence still must be completed before any mobile style
correction. The separate reviewed Admin audit fixture and full release/UI/Linux
certification remain required; no further runtime is launched without Root review.

### Protected-main alignment — 2026-10-04

PR #23 merged normally as `3e7991a` after all seven required checks and the fresh
13-endpoint policy check passed. Its full tree matches the reviewed `0370bd7`
release source. The unpublished video branch now uses that actual main baseline
with every tested production/video/native byte preserved. Final main verification
receipts are retained exactly; video/native and earlier failed histories remain
additive. Combined local quality/SAST and sixteen actual device journeys passed
on the same production code. Viewport/scroll/hit-test, expanded/dark/RTL proof
comes next; no style change or complete M19/UI/release certificate is claimed.

### Workspace creation restack — 2026-10-04

The next billing prerequisite is isolated above merged seat main `1a52fb2`,
whose tree is identical to PR #25's reviewed `cfde1b7`. Metadata-only base
alignment preserves all 28 candidate hashes. Twenty-one original runtime/test/SQL leaves apply cleanly, with all
fourteen existing preimages exact; obsolete AGENTS/dependency/scanner changes
are excluded. Authenticated creation uses live account grants and an atomic D1
INSERT guard; immutable provenance preserves historical/private content and
prevents role transfers from opening additional creation slots. Public paid
creation remains the signed-billing writer's separate next requirement.

Missing 0022 metadata is generated genuinely in scratch. The schema now records
the index/kind check already enforced by authored SQL; metadata adds only two
organization columns, their index, owner SET NULL foreign key and kind check.
Every other table, old property and journal entry remains. Generated rebuild DDL
reads absent new columns and omits backfill/triggers, so only metadata is copied;
original SQL is preserved. The first absolute-output invocation's error/zero
exit is retained and the corrected relative-output generation is verified.
Current focused real-auth/schema tests pass 38 across five files, populated
SQLite passes four and actual D1 passes 49 across six complete files. Forced
full types and corrected scoped lint/format pass. Original template-indent
lint failure and explicit unsupported-SQL formatter invocation remain failed
setup history; no assertion, rule or deadline changes. One unchanged complete
`npm run quality` now passes on the frozen 28 paths: 2,964 covered cases across
264 files, 86 actual workerd cases across 21 files, every original coverage floor,
all static/publication/audit/script/asset gates and the production build. Coverage
is 92.59% statements, 85.50% branches, 92.40% functions and 93.52% lines; audit
findings are zero. Pinned SAST passes 510 rules on 2,183 tracked files with zero
findings; 15 oversized files are skipped. The known quality process group closes;
later native child identities were not all sampled. Executable source hashes
remain exact; only factual documentation is updated after these gates.
Fresh canonical onboarding/private-account E2E passes 16 cases across all four
devices with two workers, original waits, local zero retries and axe/reflow checks.
Real personal preparation, shared creation, limited viewer access, separate private
accounts and bounded invitation/revocation flows reach their assertions. Four
quota PNGs are actually viewed by Root: error/actions/capacity copy are readable
with no observed horizontal overflow. The existing iPhone full-page footer
crosses the invitations heading; that visual limitation remains unresolved.
Onboarding has no explicit success PNG, and no whole-UI certificate is inferred.
All 18 captured IDs/five groups and the captured profile close, port 5273 is free,
and only the verified fresh gate directory is removed; later child sampling limits
remain. Next are Root's final source review, normal publication and new exact-head
hosted gates; no provider action or public launch is included.
M19 remains open; existing private access, public plans and all later additions
remain required without opaque monthly units or a shared customer budget.

### Atomic workspace seats preparation — 2026-10-04

Prepared original PR #17's exact `b616cd0` plus `c8fccc4` seat delta in a new
owned tree above merged capacity main `4e7dce7` (tree identical to verified
`23742a5`). The 28-path original scope becomes 23 paths after excluding four
obsolete publication-scanner files and their unrelated layout receipt. Runtime/
test/migration leaves preserve retained/private rosters, conditional D1 grants/
acceptance, compatibility insert guard, actual membership-based receipts/audit
and meaningful fourth-member/last-seat/expiry/rollback negatives. Only three
documentation conflicts require resolution; current main history is preserved.
Existing role, recent-proof, protected-field, startup/gate and dependency/scanner
controls remain. Original PR17's two failed runs stay attributed to their hashes:
`37081765884` hit historical cutover fixtures, and `37085396339` hit the later
braces audit; neither is replaced by capacity PR24's passing checks.

Migration 0021's original generation drift is corrected with real installed
Drizzle output reviewed by Root. Only the genuine snapshot/journal extension is
copied: one retained-member column/check, all older table definitions and 21
journal entries unchanged, chained to the verified 0020 snapshot. Generated
rebuild SQL selects the absent new column from the old table and omits authored
backfill/trigger behavior; it is not executed or copied. Original SQL remains
exact. Fresh normal owned installation passes with zero audit findings. The
candidate now has 25 paths. Scoped format/lint and fresh full types pass.
Complete real-role/shared-plan/schema proof passes 37 cases, populated actual
SQL passes four and complete D1 access/cutover/upload proof passes 37 (zero
failures/skips). Last-seat direct/bearer races, denied receipts/audits, auth
rollback, paid suspension, retained rosters and both old cutover fixtures reach
their assertions. Known runtime closes; native child identity capture is limited
in the short run. Root then releases one unchanged complete quality command:
2,955 covered cases, 82 workerd cases and all original floors/gates/build pass;
full audit findings are zero. Pinned SAST passes 510 rules on 2,174 tracked targets
with zero findings and 15 oversized skips. Canonical onboarding/recent-proof
E2E passes 12 cases across four devices with original waits, local zero retries,
axe/reflow and four fresh prompt captures actually viewed by Root. Known IDs/
groups and port 5273 close; only verified owned gate storage is removed.
Normal hooks/publication and new exact-head hosted checks remain before merge;
provider/live activation, final Starter/Free policy and M19 remain open.

### Workspace-capacity alignment — 2026-10-04

Reapplied only the reviewed 33-path capacity/metadata delta above protected main
`3e7991a`, after PR #23 merged. A new owned tree and branch preserve the prior
`8354602` preparation, patch and physical modules. Only PLAN/CHANGELOG preimages
differ; additive resolution retains all new-main startup/gate/privacy history.
Runtime/test/migration leaves and the generated 0020 correction remain exact to
their review. New-main source outside that delta, current 0019 metadata,
dependencies and lock remain preserved. Focused real-auth capacity/shared-plan/
upload lifecycle passes all 33 cases, populated actual migration passes three,
and complete real D1 upload bindings pass 26, with zero failures/skips under
the existing configurations and deadlines. One unchanged complete quality run
then passes 2,950 covered cases across 262 files, 78 actual workerd cases across
20 files and every original coverage floor (85.47% branches). All static,
publication, full audit, later script/asset and build gates pass; audit findings
are zero. Pinned SAST passes 510 rules on 2,171 tracked targets with zero findings;
15 oversized files are skipped. Known owned runtime is closed; native child
identities were not captured during the short focused run. Root's final source/
receipt review and new exact-head hosted checks remain before publication/merge.
Fresh canonical gallery/sharing/onboarding E2E also passes all 16 cases across
four devices with the existing waits, local zero retries, axe and reflow checks.
Actual R2 save/download/delete, signed visitor refusal/revocation and limited
viewer membership reach their assertions. Captured processes/groups and port
5273 close; one verified owned gate directory is removed after teardown.
Later browser/profile identities were not all sampled, so that capture limit is
retained. Final Starter/Free launch policy remains required; no payer effect or
public launch is enabled. M19 stays open.

### Verified bounded startup/transport/privacy slice — 2026-10-04

The combined source now passes complete quality (2,927 covered cases, 69 actual
workerd cases, all original floors/static/publication/audit/script/build gates)
and pinned SAST (510 rules/2,158 targets/zero findings/fifteen large-file skips).
Actual Owner Admin content/axe passes with one bootstrap request; its default
query still lacks a matching navigation Document, a separate open fixture issue.
Canonical selected E2E passes 24 cases on four devices. Root views nine actual
captures; existing iPhone invitation heading/dock overlap remains unresolved.
One normal desktop Login audit passes all five H2/content/budget traces and
JSON/summary-only privacy controls: scores 100/100/100, FCP 361.264 ms, LCP
617.264 ms, CLS 0, TBT 36, twenty bounded generated coordinates per trace.
This is selected proof, not the full UI/release matrix or producer attribution.

Owned processes/gates close; verified generated E2E storage residue is removed
with its cleanup assertion/sequence failure retained. No raw report is persisted;
sanitized reports remain privately preserved. Code hashes stay exact after proof.
Next publish this bounded correction normally, then resolve the separately
observed Admin canonical fixture and remaining iPhone/full performance budgets.
Public paid launch, original/additional feature work and M19 remain open; no
production deployment or complete milestone certification is claimed.

### Reviewed video, release-gate and owned-startup source union — 2026-10-04

Combined the independently reviewed release seventeen-path slice with the
verified video/native candidate above exact protected base `8354602`. Eleven
code paths and three receipts use verified preimages; .gitignore changes only
its legacy-report comment. PLAN and CHANGELOG preserve both histories additively.
Video/native/scanner/account bytes remain, except the expressly reviewed gate
and startup corrections. No new feature, dependency, threshold or authority
is introduced. No runtime or certification applies to this new source union yet.

The earlier video source independently passed complete quality/SAST and Mac
Chromium ten/WebKit eighteen. The release/startup source independently passed
complete quality with 2,927 covered/69 workerd cases and SAST with 510 rules,
2,158 targets and zero findings. Its actual Admin content/bootstrap/heading/axe
observation passed with one admission, while a canonical document/query mismatch
remains distinct and open. Independent canonical 24 journeys now pass on all
four devices; Root viewed eight fresh prompt/private captures and Admin. The
iPhone fixed dock still overlaps Your Invitations; Android's full-page dock
fits. This remains visual polish to check in the combined video/shell source,
without a style change or pristine-UI claim. These receipts certify prior sources,
not this new union or M19. Original thirteen video CI failures remain.

Next Root reviews exact union hashes and current interfaces, then aligns the
byte-identical squash base and releases fresh combined gates. Actual native
Linux/device/edit-export/UI/Lighthouse/release proof and protected publication
remain required. No runtime, push or source expansion is authorized during this
preparation. The imported entries below preserve preparation history; current
executed results are stated above and retained in the verification receipts.

### Combined owned startup and release-gate source — 2026-10-04

Combined prerequisite checks now pass scoped format/lint, fresh full types,
zero-duplication scanning and all 53 real client cases. The two failed duplicate
scans remain recorded: four platform setup clones, then one preparation clone.
The single held-device-lock test fixture now shares both real timing/restore
and repeated transport/admission rendezvous. Production code, named cases,
assertions and existing guard/floor/deadline policies remain unchanged. One full
combined canonical quality/SAST run is next, followed by actual repaired Admin
and normal five-trace sanitized-output proof; no complete pass is claimed yet.

The independently reviewed startup correction is now combined above protected
main `8354602`: seventeen paths, comprising eleven existing code paths, five
documentation paths and the unchanged .gitignore rule with its corrected comment.
All three startup preimages match main and final code bytes match the frozen
handoff; the eight gate/privacy code paths and auth/metadata/guard source remain
preserved. The startup receipt is copied exactly, with no whole PLAN/CHANGELOG
transplant. Source-only combination is not complete verification.

Same-client/same-path startup shares only an unfinished admission, using the
existing activation generation and offline fence published at its own reset/
commit before callbacks. It does not adopt an unrelated ambient epoch. Transport,
locks, account switches, stale failures and different-route online-only policy
retain their authority. The loader verifies final owned validity before seeding;
settled successes/failures are not cached. No dependency, third admission
framework, production privilege or timing/coverage waiver is added.

The isolated final three-file client proof passes 53 cases, scoped style, fresh
full types, deadcode and locales. Existing real browser/IndexedDB proof passes
11 cases before a reviewed cleanup-syntax-only correction; it is not rerun or
presented as an exact final-source browser pass. Its short-run profile/PID capture
limit remains explicit. Stock and intermediate 40/41, 44/45, 48/49 boundaries and
authoring lint/type failures stay recorded. Actual prior Admin response ordering
is unknown. Combined full quality/SAST, fresh artifact, actual Admin with original
validation and normal five-trace JSON-only output integration remain unexecuted;
Root must release those gates after the combined source manifest review. M19
stays open; next certify this coherent startup/gate/privacy slice, then resume
the ordered remaining release and public billing/editor requirements.

### Actual release-fixture boundaries and privacy amendment — 2026-10-04

The one reassessed fresh Admin-only probe returns 1 with actual finite `heading`
classification. Owner/session and both bootstrap responses succeed; the known
account-generation error hides the expected heading. Root views its failure PNG.
The later default-section URL no longer matches any Document response, a separate
observed canonicalization boundary. All nine captured identities/group and exact
owned browser profile/gate close; no fourth probe or protection/pathname edit.
The complete route/bootstrap/query/ownership lifecycle is now under read-only
and meaningful-counterfactual review, retaining locks, switches, stale failures
and foreign-actor refusals. New final writer/privacy and UI proof remain open.

The recipient boundary passes actual pending viewer/non-member/404/content/axe
proof on the identified built artifact. Two subsequent Admin observations fail:
first readiness, then duplicate fixture preparation before browser launch. Their
primary safe messages were discarded, so exact causes cannot be reconstructed;
initial document matching does not prove later router behavior. Original failed
results, exact owned closure and full two-attempt protocol reassessment stay
recorded. Repeated preparation can consume eleven password sign-ins against the
existing ten-per-minute path limit; this is a source-backed hypothesis without
observed 429. Next prepare Admin once on a fresh gate with finite all-stage
error/status capture, keeping the already proven unknown-route negative separate.
No third probe, product fix or navigation relaxation precedes Root review.

The normal driver also persists raw HTML/LHR locally despite CI already selecting
only sanitized JSON/summary uploads. The approved smaller correction removes
unused median/report/slug handling and the HTML write; the existing JSON/summary
and every trace/metric/navigation/content budget remain. .gitignore changes only
its explanatory comment. Earlier quality/SAST success precedes this privacy edit;
final gates and normal five-trace sanitized-output integration remain required.
Actual Admin/default-trace evidence and all M19 work remain open.

### Release-gate source above recent authentication — 2026-10-03

Current proof on 2026-10-04: the corrected unchanged complete `npm run quality`
returns 0. All static/source/full-audit gates, 2,909 covered cases across 260
files, 69 actual workerd cases across 20 files, 32 bootstrap/16 gate/49
performance/25 publication/24 asset/4 CI cases and 42 build controls pass.
Coverage is 92.54% statements, 85.42% branches, 92.37% functions and 93.48% lines;
no floor changes. Pinned Semgrep 1.174.0 returns 0: 510 rules, 2,157 targets,
zero findings, fifteen large-file skips. The original duplication failure remains.
All 542 captured quality/SAST process identities and both groups close; owned
gate/fixture storage is empty and port 5273 is free. Browser-profile snapshots
captured no paths, so exhaustive profile cleanup is not asserted.

Protected PR #22 merged as `83546028cc1236aec407f2425e5fbd9ca3dbb619` after
all seven exact-head checks and policy verification passed. Its entire committed
tree equals published `b8defd1`; the unpublished gate branch changes only its
baseline via a soft reset after gates finish. Index and all 75 relevant working
path hashes remain identical, with the old auth ref preserved. No app-source
rerun or remote branch rewrite is needed for that exact tree identity.
Actual built Worker SHA-256 is
`021810ca8445aeff204238d0ef41301302b42a05f2a0cc2003eb0f64ec7a839f`,
with 2,522 native assets and migrations `0000` through `0019`. This is artifact
identification, not deployed migration proof. Actual recipient/Admin preview,
normal default-trace integration, full device/release checks and M19 remain
open; those exact-artifact boundaries are next before publication.

The first auth-based canonical quality attempt returns 1 at the unchanged
zero-duplication gate, after format/lint/CSS/workflows/types/deadcode/i18n/cycles
pass and before publication, full audit, tests, build or SAST. It identifies one
eight-line, 78-token repeated diagnostics-test options/assertion region. All 31
captured processes and the owned group close; no preview runs. Root approves
one small test-only `diagnosticsForTasks` helper to share actual repeated options
while preserving every named case and assertion. Seven other code hashes and
all auth/metadata/guard paths remain unchanged; no rule, threshold or deadline
is adjusted. On 2026-10-04, corrected scoped format/lint and the unchanged zero-clone
scanner pass; all fifteen diagnostics cases pass with zero skips/cancellations
in 221.707 ms. One complete canonical retry follows that executed proof. The failure and correction are
recorded in the amended gate-boundary receipt; prior independent proof stays
historical, not a current complete pass.

PR #22 publishes the recent-authentication source
`b8defd1819f0b341c099115af40b3bc09f88efb8`. Its unchanged local quality and
pinned SAST pass; fresh selected credential/private-policy journeys pass twelve
cases across four devices and Root viewed eight captures. Hosted exact-head
run `37183740478` remains in progress at this source-preparation checkpoint;
protected main is still `10aae802`. This is not a merge, deployment or complete
M19 certification claim.

The existing release-gate candidate is restacked in a new owned worktree on
exact published auth source before expensive combined verification. All eight
code preimages match the earlier main-based candidate exactly. Only the reviewed
SDK dispatch/fixture and existing-trace sanitizer/caller/tests are applied;
both prior verification receipts are carried unchanged. All 55 non-planning
paths in the 57-path auth delta remain byte-identical, including generated
migration metadata, session policy and account guard interfaces. PLAN and
CHANGELOG receive only additive entries; the old candidate and all prior failures
remain preserved. No dependency, app UI, quota, gate floor or browser flag changes.

Prior twelve-case SDK and independent fifteen-case diagnostics proofs remain
limited to their recorded source phases. Fresh installation is authorized for
this new tree, but has not run at initial handoff. Complete quality/SAST, exact
new artifact, actual recipient isolation and finite Admin navigation observation
await Root's new source-manifest review and closure of auth-owned resources.
No producer performance correction, production migration, manual CI retry or
publication occurs during this preparation. M19 remains open; next certify this
combined boundary, then use actual normal-trace evidence for the remaining
Account/mobile/navigation/Android release failures and ordered billing/editor work.

### Video/native restack preparation and scoped checks — 2026-10-04

The complete Resolve-style video/navigation delta is prepared above protected
recent-auth source `b8defd1`, using its true `1811a4a` common ancestor with
`4ca0d8c`. PR #22 merged as `8354602` on 2026-10-04 after all seven required
checks and the 13-endpoint policy check passed; its file tree matches this base.
Current human/private/field/credential guards, migrations, dependency pins and
scanner/gate controls remain. All requested two-video/four-audio-track editing,
cuts, trims, audio mixing, transforms and undo
and flush-edge half-circle navigation outside canvas remain; no feature is added
or reduced. The exact verified two-file native clock patch and MPL source offer
are retained. Original PR #15 has 13 failed canonical runs; the 18-case Linux
native success at exact `4ca0d8c` certifies only that clock boundary, not this
restack. The initial source-only handoff was independently reviewed with zero
hash mismatches across all 124 inventory rows. Local HEAD now names the identical
protected squash reference; all 297 inventoried/protected before-and-after file
hashes match. Fresh normal installation on Node 24.18.0 installs 737 packages
and audits 738 with zero findings. Seven pending dependency-install-script
warnings are retained; no approval or configuration changes were made. Scoped
format, ESLint, CSS, forced full types, knip and locale extraction pass; all 11
actual-artifact vendor controls pass, including unknown-source/provenance and
cache-state negatives. Dependency pins, root lock data and 177 protected file
hashes remain preserved. These checks do not certify native decoding, the full
editor or UI. The subsequent complete Mac WebKit codec command passed all 18
cases in 4.78 seconds on the frozen restack. Canonical quality then failed at
two Chromium page/Worker timestamp-gap assertions: 3,028 of 3,030 covered cases
passed, and all original coverage floors held. Static gates, source publication
and full audit passed; later workerd/script/build phases were not reached.
The exact decoded maximum-gap value was not retained by the boolean assertion;
no codec cause or native-clock regression is assigned. Installed and cached SDK
source remains verified corrected. One approved test-only observation now retains
bounded input/raw-output/mapped-output timing and sample/frame/extent records
before the original assertions; its scoped checks and one existing Chromium
file run come next. No full quality retry, SAST, E2E, push or release proof is
claimed. The one approved Chromium observation subsequently executed all 10
original cases: eight passed and both gap assertions still failed. Each context
retains 174 packet/native inputs with a 1.023219-second discontinuity, but 174
native-derived pre-set samples contain only 178,176 continuous frames and end
near 4.017 seconds instead of the five-second input extent. The loss precedes
the current SDK timestamp setter. Two initial fixture lint failures were corrected
without suppressions before runtime; all actual failed receipts remain failed.
M19 stays open. Root approved source-only reuse of six existing preferred-source
paths for the seven-artifact AAC frame-span mapping and complete source offer.
Those exact paths are prepared, preserving the forward input clock and stock
native lifecycle; no constructor-proxy helper or dependency change is imported.
Temporary diagnostics now describe setter events rather than native outputs,
and tests retain every original assertion while adding actual inserted-gap
silence, post-gap/tail audio and coded-frame extent controls. No install or
runtime has exercised this new source. Next freeze and review its exact source
manifest, then use normal fresh own installation before released scoped and
native proof. No manual module overwrite, stock comparison or full quality
retry is authorized yet. Old Linux proof does not transfer to seven artifacts.
Real edit/export visuals and the existing mobile dock overlap remain open.
See the
[existing video verification receipt](docs/verification/m19/video-editor-2026-10-01.md).

### Declared-frame native proof — 2026-10-04

Fresh normal own installation verifies all seven preferred-source artifacts.
Scoped format/lint, forced full types, knip and locale checks pass, alongside
34 real installer controls. Chromium passes all ten original SDK cases in
2.51 seconds; complete Mac WebKit passes 18 cases in 4.53 seconds. Original
gap, waveform, presentation and lifecycle bounds remain, with actual inserted-gap
silence, post-gap/tail audio and coded-frame extent checks. The earlier quality
1 and observation 8/10 failures remain preserved. These Mac passes do not certify
Linux, the full editor or UI. Next run unchanged complete quality, then pinned
SAST only on quality exit 0; integrate validated release/bootstrap source before
publication and verify actual devices/edit/export/visual/release gates. No push,
stock comparison or broader feature expansion is authorized. M19 remains open.

### Complete local video gates — 2026-10-04

One unchanged complete quality run passes on the seven-artifact source: 3,030
covered cases, 69 actual workerd cases, canonical WebKit 18 and every static,
source/publication/audit/script/build gate. Coverage remains 92.72% statements,
85.79% branches, 92.48% functions and 93.67% lines. Pinned Semgrep 1.174.0 passes
510 rules across 2,205 targets with zero findings; 15 oversized files are skipped.
Owned captured processes/groups/profile and port 5273 are closed. Earlier failed
receipts and original 13 CI failures remain. M19 stays open. Next combine the
independently reviewed release/startup source using exact preimages, then review
that new union before runtime; full Linux/device/edit-export/UI/release proof
and protected publication remain required. No push or UI certification is claimed.

### Workspace-capacity restack preparation — 2026-10-04

The original PR #16 capacity commit `fdd55f2` is replayed without committing on
owned branch `codex/restack-workspace-capacity`, above current main `8354602`.
Its 31-path delta adds only the existing server plan/capacity and conditional
upload-write boundary, migration 0020 and meaningful role/tenant/race tests.
Original parent `77f6a9a` and current main share ancestor `1811a4a`; 26 original
preimages match, and the five differences are documentation/package history.
Only PLAN/CHANGELOG have additive conflicts; both histories are retained.
Current auth, the eight-field administrative guard, generated 0019 metadata,
dependency and publication controls remain intact. The package change only adds
the existing workspace-plan migration test to `test:bootstrap`.

Original exact-head CI `37024827798` passed on `fdd55f2`; it does not certify this
new tree. Fresh normal owned installation passes with zero audit findings.
Actual installed Drizzle generation in isolated scratch adds only the eight-column
workspace plan; all 26 prior tables and other metadata are exact. Root reviewed
the generated SQL, chain and journal before copying only the genuine 0020
snapshot/journal extension. Original SQL/backfill/three triggers and main's
corrected 0019 files are preserved. This corrects the original generation drift
without inventing metadata. The candidate now has 33 paths; no types, tests,
build, browser, push or new CI has run. Align to actual post-video/release main
before executable proof. Then run the complete existing real-role,
conditional D1 upload and actual populated migration cases, followed by unchanged
canonical/security/device gates. Public signup, subscription processing and the
later seat/creation/Starter/media slices remain separate. Confirmed final policy
still requires Starter USD 4, five Free image admissions per UTC day, no Free
Video/Bulk and one-page Free PDFs; the foundation's old catalog does not replace
that requirement or authorize public launch. M19 stays open.

### Revised private-admission verification — 2026-10-03

The original private-membership delta is restacked above protected main
`0b0c9c2`, preserving its new auth and dependency/publication controls. Fresh
scoped real-auth, actual-D1 and SQLite/bootstrap proof passes 165, 13 and 32
cases. Whole-interface review adds the existing protected-account-field guard
at administrative boundaries before publication. Its meaningful stored-state
negative controls and 101 complete corrected real-auth cases pass, alongside
scoped lint and forced full types. Ordinary profile and established management
flows remain supported; no quota or gate changes. The frozen 41-path candidate
now passes one complete unchanged `npm run quality` on Node 24.18.0 with the
existing Python 3.13.7 launcher in command PATH: 2,847 covered tests across
257 files, coverage 92.50% statements / 85.35% branches / 92.33% functions /
93.44% lines, and 68 actual workerd cases across 19 files. Every static, source
publication, full audit, script/asset and production build gate passes; audit
findings are zero. Pinned Semgrep passes 510 rules across 2,143 tracked targets,
with zero findings and 13 oversized files skipped. Owned processes, six browser
profiles, port 5273 and gate storage are closed. Final factual docs and exact-head
publication review come next; the new full four-device/aggregate matrix and fresh
private-policy captures remain required before protected merge. Historical failed
runs and stock mutation negatives stay recorded. No production activation or
complete M19 certification is claimed, and feature expansion remains held.

### Workspace-capacity slice — 2026-10-02 (verification pending)

`codex/plan-entitlements` starts the next M19 billing foundation on certified
credential-proof runtime `77f6a9a`. Shared plan records and migration `0020`
separate Free, private/historical and time-bounded paid workspace capacity.
Authorized members see limits without billing identifiers or private admission
state. Upload admission reads authority inside the D1 write, and commit rechecks
expiry/suspension before metadata, audit and lease completion. Historical data
and grants are retained; no production migration or payment activation occurred.
Source `fdd55f2` passed all seven exact-commit hosted jobs in run `37024827798`:
2,926 covered cases, 78 workerd cases, retained coverage floors, SAST and all
144 device journeys. One Android journey used existing retries. The implementation
receipt and earlier failed attempts are recorded in
`docs/verification/m19/workspace-capacity-2026-10-02.md`.

Working private-sharing assumption, pending the owner's optional clarification:
keep one new shared workspace with three members for a private member. Existing
shared workspaces and grants remain. Public Free/Pro users need Team for new
shared workspaces. Storage-capacity verification comes first; atomic creation and
seat limits, then signed subscription reconciliation and checkout/portal are the
next slices. M19 remains open; no later milestone is started.

### Public billing and human-verification amendment — 2026-10-01

The owner replaces invite-only public marketing with public Free and monthly USD
paid subscriptions, while retaining the private cohort's existing access and
donations. Existing private members receive two new invitations; each new private
invitee receives two. Public accounts receive no private invitation privilege.
Selected launch targets are Free, Pro at $9/month and Team at $24/month for three
members, with explicit storage/member limits and cost assumptions recorded in
`docs/plans/public-billing.md`. No Enterprise tier or simultaneous video-project
editing is claimed. On 2026-10-02 the owner clarified that this requires a new
Lumafoil Stripe account under the existing owner login. The first renewed CLI
authorization selected an unrelated account; no products, prices, payments or
remote secrets were created there. The official Stripe Codex plugin is installed
and enabled, but Lumafoil Dashboard authentication, account creation/verification
and production billing provisioning remain pending. Local CLI profile names are
not provider account authority; pin and verify the actual intended account/mode.

The owner explicitly requires privacy, human checks and account trust. A separate
`codex/public-billing` checkout keeps this implementation isolated from the video
branch's four-device test build. Its temporary dependency links were removed
after verifying that every entry was a symlink. An independent `npm ci` passed
on 2026-10-01 (786 installed packages, zero audit findings). No Stripe dependency
has been added; this checkout now owns its dependencies and complete gates.

Human verification requires real production Turnstile keys and HTTPS. Signup, password sign-in and
OAuth entry bind the admission action; recovery and verification-email resend
bind their own action. All require
the canonical hostname and bounded server token validation before the server Siteverify request. Provider response bytes are bounded and
Zod requires a boolean success plus exact hostname/action. The stock plugin uses
a truthiness check on provider success, so this narrowly scoped Better Auth
plugin validates the complete trust boundary and uses a ten-second timeout,
refuses redirects, and sends no user IDs, email or client IP to Siteverify. Email verification, bans, durable quotas and
workspace roles remain independent. Client controls hold until configuration and
challenge are ready; tokens are discarded after each attempted submission. The
actual recovery endpoint and OAuth entry use the strict limiter. Dummy keys,
wrong-host/action, forged/expired/replayed tokens and provider outages have
negative tests. The first focused run passed 107 tests. A subsequent focused
suite passed 101 tests, including strict provider responses, privacy/cancellation,
responsive widget sizing and existing unverified/banned organization/admin
sessions. A workerd integration test passed against real D1, proving refused
tokens create no account and accepted admission still requires verified email.
Browser lifecycle tests use an explicitly named provider fixture; they do not
prove live Turnstile availability. Two-worker Vitest scheduling and serial native
browser files preserve existing deadlines, assertions and coverage floors on
the Intel Mac. The fourth quality attempt passed all 2,830 covered and 64 workerd
tests, but exposed a performance-harness fixture that imposed a 100 ms bound
instead of exercising production readiness. A focused rerun reproduced the
failure even with already-loaded headings. These content fixtures now use the
existing production deadline and retain wrong-screen/content/view refusals plus
a never-completing image-decode negative. No application deadline or Lighthouse
budget was changed. Runtime source `b908155` passed all seven hosted checks in
run `36976426895`: canonical quality, exact-source SAST and 136 Playwright/axe
journeys across all four devices. Local challenge verification passed eight
cases; all four fixture captures and English/Arabic light/dark auth renders
were viewed. The duplicate local quality run was stopped after hosted quality
passed and is not reported as a local pass. The verification receipt is
`docs/verification/m19/human-verification-2026-10-01.md`.
The expired local Cloudflare OAuth token was replaced through owner-completed
browser authentication on 2026-10-01. Readback confirms the existing managed
Turnstile widget is restricted to `lumafoil.com` and the production Worker already
has `TURNSTILE_SECRET_KEY`. No duplicate widget, key rotation or production
configuration change was needed. This resource readback does not prove a live
challenge against the new implementation; new-code live provider verification remains pending.
No production deployment or M19 certification is claimed.
Public/private admission, two-invite quotas, Stripe checkout/portal/webhooks,
entitlements, paid collaboration and public landing remain the next parts of this
M19 slice. No later milestone is started, and production release audits remain
required before deployment.

### Private membership implementation — 2026-10-02

The next M19 admission slice is isolated on `codex/private-admissions`, stacked
on the verified human-control source and its result documentation. It introduces
a server-owned `membership_cohort`: historical accounts migrate to `private`,
new rows start `pending`, and only server admission activates them. Valid private
admission atomically consumes its invitation and grants its cohort/site role.
An invitation revoked during creation leaves an unadmitted account pending;
even later email verification cannot unlock custom or organization/admin APIs.
Client signup/profile fields cannot select a cohort. Public accounts have no
private invitation/list/referral privileges regardless of workspace role.
The existing console-mailbox/test-only uninvited bypass creates disposable
private fixtures; it does not enable public production registration.

Migration `0018_private-membership.sql` preserves all historical identities,
verification states, content, explicit workspace grants and accepted invitations.
Historical accepted admissions use grant version 0 and do not spend the new
allowance. At cutover, up to two live pending invitations per sender are retained
oldest-first (creation time, then ID) and reserve the two-new-admission allowance;
excess pending promises are revoked and can be reissued after capacity is freed.
Expired/revoked promises are not revived. Reusable links continue to work within
the same allowance. Accepted version-1 admissions remain spent after recipient
deletion, expiry or link rotation. Rotation/revocation releases unused referral
reservations; send/abuse rate budgets remain independent and cannot be reset by
revoking/issuing repeatedly. One conditional D1 insert reserves capacity across
competing email and reusable-link requests. The own-account budget API exposes
used/reserved/available counts; exhausting capacity has a distinct conflict code,
without a misleading retry-after deadline.

Hosted run `36989072536` passed canonical quality for `e83ae04`: 2,841 covered
tests, unchanged coverage floors, 68 workerd tests, script checks and build.
SAST passed 510 rules on 2,141 files with zero findings. All 136 existing browser
journeys ultimately passed; desktop sharing and iPad private isolation required
the existing retry and remain recorded as flaky. The new separate quota journey
passed locally with axe on all four devices; its actual quota-error screenshots
were opened and reviewed. Expanded workflow `36992631513` passed all seven
gates for `08834df`, including all 140 browser/axe cases, canonical quality
(2,841 covered tests, 68 workerd tests, unchanged floors and complete build)
and zero-finding SAST. The iPhone gallery case used the existing retry; private
isolation and quota/refusal/revocation/replacement passed on all four devices.
This admission slice is verified, with the prior failed attempts retained in
its receipt. The initial local expanded batch was 7/8,
with existing iPad isolation timing out at its final denial screen. An isolated
iPad recheck also timed out before the Members dialog; concurrent publication
scanning used about seven CPU cores, but no sole-cause claim is made. Full
Lighthouse/screenshot audits and live-provider proof remain release gates;
no remote migration or deployment is claimed. See the private-membership receipt
for exact source, failed attempts and completed evidence.
Recent-authentication certification, public plan quotas, billing state and public
landing/private-member navigation remain separate unfinished controls. Next
implement session-bound recent credential proof, quotas and Stripe
checkout/webhook ownership before opening public signup. M19 and video/release blockers
stay open; no M20 work begins.

### Recent credential proof implementation — 2026-10-02

The next stacked M19 candidate is `codex/recent-authentication`. Migration
`0019_recent-authentication.sql` adds a nullable session credential timestamp;
historical sessions receive no proof. Only successful password sign-in or a
validated identity sign-in with server-controlled OAuth state establishes proof.
Verification, challenge completion, renewal, profile/session input and payment
cannot advance it. The boundary rejects missing, malformed, future and expired
proof after ten minutes while retaining ordinary permitted reads, local editing,
save operations and personal-workspace bootstrap.

Custom invitation/referral, workspace-access/share, destructive workspace and
admin mutations and the reserved billing subtree require proof. Cloud connection,
token and disconnect requests also require it. Auth-plugin account-security,
organization and administrative mutations enforce the same policy; role/cohort
and identity checks remain independent. Same-account sign-in carries forward a
selected workspace only after checking current membership. Account changes and
revoked membership cannot inherit that selection.

Both client transports offer an account-generation-bound, lazy-loaded credential
prompt in twelve locales. The refused operation stays unapplied; dismissing or
signing in never retries it. The sign-in destination is a bounded internal route.
Named established-user fixtures now explicitly present credentials rather than
turning email verification into authorization. Dedicated negatives retain the
verification-only session. Initial real-auth/server focused proof passed 84 cases;
expanded focused proof passed 175 cases, real workerd/D1 integration passed, and
the complete local quality gate passed 2,903 covered cases plus 69 workerd cases.
All four dedicated credential journeys passed with axe and viewed opaque prompt
captures. The final twelve-locale save/export warning postdates that complete
quality run; it subsequently passed focused prompt/catalogue checks and all four
fresh built credential journeys with axe and viewed final-wording captures.
Final SAST passed 510 rules over 2,152 files with zero findings.
Runtime `77f6a9a` then passed all seven jobs in exact-commit CI `37009328785`:
hosted canonical quality, SAST and the full 144-journey device matrix. Three
unrelated journeys used existing retries; credential/private controls passed
first attempts. Implementation certification is complete for this head. Failed
attempts are recorded in the new receipt. No migration or production release is claimed.

Lumafoil is an MIT-licensed web application for watermarking photos, videos and
PDF documents. The hosted service is invitation-only; each admitted user gets
a private workspace and a unique invitation link. The source is available free
on GitHub for self-hosting. Cloudflare Workers at `lumafoil.com` is the target
production origin; full release certification retains the explicit M19 provider
verification and owner-deferred performance boundaries.

### Repository CI/CD amendment — 2026-10-01

The owner requested proper CI/CD and GitHub repository protection, then explicitly
selected automatic production deployment from `main` after every gate passes and
required pull requests/checks without an independent reviewer. These instructions
supersede the 2026-09-12 manual-only Actions, disabled Dependabot and direct-main
push decisions wherever those appear in historical milestone notes. They do not
waive any M19 certification or performance gate.

Pull requests targeting `main` run canonical quality, pinned Semgrep and every
Playwright/axe device. Main merges run the same reusable CI, the complete UI audit
matrix, then production migration/deployment and a parsed health check. No path
filter can silently omit a required merge check. The fail-closed device aggregate
and quality check are required from the GitHub Actions app; the owner has no
ruleset bypass. Main also requires linear history and resolved review threads,
and rejects deletion/force pushes. Zero required reviewers keeps this solo-owner
repository usable without pretending the owner can approve their own PR.

Production accepts only the `main` branch. Both an early source guard and a final
pre-deploy guard reject tags, feature refs and a commit superseded by a newer main
merge. Deploys serialize without interrupting a migration. The original full
Lighthouse/screenshot audits remain release blockers; the 2026-09-22 failures
remain historical evidence, not a reason to lower thresholds.

Actions are restricted to reviewed full-SHA checkout/setup-node/upload-artifact
pins, default tokens are read-only, checkout does not persist credentials, and
all external fork workflows need maintainer approval. Dependabot opens bounded
weekly npm/Actions PRs and security updates; npm updates retain a seven-day
cooldown and exact dependency declarations. Auto-merge is disabled. CODEOWNERS is
advisory, and version tags retain immutable history. Existing secret scanning,
push protection and private vulnerability reporting remain enabled.

The two Cloudflare deployment credentials now exist only as production
environment secrets. Encrypted transfer run `36905924740` passed; repository
copies, isolated transfer branch/artifact and local private key were removed.
Implementation, live settings readback, test receipts and credential-scope
relocation are tracked in `docs/verification/github-ci-2026-10-01.md`. Reproducible
remote expectations are in `.github/repository-policy.json`; `github:verify` is a
read-only administrator check, kept outside unprivileged PR CI. M19 remains open. The local Mac verification attempt hit browser/UI deadlines
and was stopped; hosted Linux canonical quality passed in run `36909811930`,
whose SAST failure correctly kept the overall PR red. Corrected source
`eec7319` passed full local and hosted Semgrep; exact-head device/aggregate
receipts remain authoritative in PR #8 checks. Local failures remain
explicitly unclosed and are not replaced with a passing local claim.
The next product slice is shared mobile boot/LCP/TBT and Account CLS correction,
plus the three failing desktop surfaces, followed by the unchanged full audits.

### Current M19 amendment — 2026-09-13

The owner resumed work with a coordinated UI revision. These decisions supersede
conflicting names, pinned-header behavior and automatic guidance below. Retain the
shipped private account/workspace boundaries and all existing export behavior.

| ID    | Required outcome                                                                                                                                                                                                                                                                                                      | Canonical implementation and verification                                                                                          |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| UI-01 | Selection has a visible gap outside painted text/shapes, including strokes; its padding never changes artwork/export geometry. Curve reaches a complete circle without overlapping the first/last glyphs.                                                                                                             | MarkOverlay and shared text layout; transformed native-pixel/bounds checks and gesture checks.                                     |
| UI-02 | Images toolbar has Save Image beside New, opening the existing export settings. PDF/video toolbar actions become Export PDF/Export Video and retain their download behavior. Images tool grid is Presets, Watermark, Saved / Adjust, Resize, Crop.                                                                    | Editor, MediaTools/MediaHistory, DocumentsTool and VideoTool; toolbar action and export checks.                                    |
| UI-03 | Presets contains only included designs formerly called templates. Saved contains user-created watermarks. Navigation order is Images, Documents, Videos, Bulk, Saved Watermarks, Watermarked Images. Remove standalone Shares page and navigation; keep public links and manage/revoke links from Watermarked Images. | Existing preset/template components, app shell, gallery and share UI; navigation, persistence and sharing journeys.                |
| UI-04 | One compact sync-status line; character-limit-only text hint; symbol/detail toolbar attached inside the text field; centered link-modal actions and a compact centered zoom/grid bar.                                                                                                                                 | OfflinePanel, WatermarkDesigner, TextSymbolBar, ShareDialog and CanvasViewControls; narrow/wide visual checks.                     |
| UI-05 | Header scrolls with the document on every device; tools and canvas have independent heights; font/icon/symbol licenses move to discreet account settings.                                                                                                                                                             | AppShell, shared media/editor layout and Account Settings; scroll, reflow and retained license access checks.                      |
| UI-06 | New users opt into a guided tour that navigates features; Back/Next/Exit and swipe are available. Declining remains remembered; Account Settings can replay the tour. No automatic contextual tip swarm or real-content mutations.                                                                                    | Existing guidance claims/queue and Account Settings; account isolation, opt-in, replay, exit and navigation tests.                 |
| UI-07 | Shared glass text, button, focus and control colors meet applicable WCAG AA contrast in actual light/dark rendering. Keep rose branding and glass depth.                                                                                                                                                              | Shared theme tokens/primitives; measured composited contrast plus axe and responsive captures, not a blanket claim from axe alone. |

Readiness review: preserve existing APIs/storage identities while changing visible
terminology. Reuse the canonical saved-watermark and included-design components;
move existing share management instead of removing revocation. The tour consumes
an account-bound invitation claim, not individual feature visits, and supports
explicit replay. No dependency addition is planned. Complete the coordinated
implementation before the aggregate verification/release, retaining failed and
passing evidence separately. Prior cloud-account consent and performance work
remain outside this UI batch; prior release evidence is historical for changed UI.

Verification cadence: the owner explicitly requested on 2026-09-13 that the whole
change batch be finished before checking. The in-progress aggregate check was
stopped, and further lane checks were suspended. Complete the remaining source,
copy and fixture changes, then run the consolidated final quality, security and
browser/contrast checks. Any failures belong to a final correction batch, not
repeated verification after each small edit.

Cloud closure follow-up: on 2026-09-13 the owner explicitly instructed the agent
to finish the outstanding live Google Drive, Dropbox and OneDrive checks now.
Complete real connection, permitted-folder browsing, load/save, native sharing
and durable credential reuse/refresh on the authorized Outlook Lumafoil account.
Use disposable verification files and revoke/remove only those artifacts. The
landing-page preview qualification remains provisional until that evidence is
complete; implementation and configured credentials alone are not completion.
This instruction resumes the provider lane alongside final UI verification and
supersedes the earlier decision to leave provider work outside this batch.

Live provider diagnostics use the existing private audit store with finite
callback stage/reason classifications and HTTP status only. The failure is
written only after a session-bound one-use attempt is claimed. Do not enable
platform request logging or persist provider messages, codes, tokens, callback
URLs or identity payloads. This permits OneDrive-specific diagnosis after Google
Drive and Dropbox connect/refresh succeeded on the shared runtime correction.

### Consolidated Completion Backlog — 2026-09-13

The owner requested the total remaining scope, including checks deferred for the
production launch. The list below consolidates current obligations; dated
milestone notes below remain historical and do not reopen features superseded by
the newer inline media editors or current navigation.

Guarded release checkpoint — 2026-09-22: README/status commits and the generated
Worker binding correction are on `origin/main`; verified application source is
`41694af`.
Manual Deploy run `35698316774` passed canonical quality, pinned SAST and all four
Playwright/axe device jobs after a failed-job rerun on a fresh desktop runner.
All four complete screenshot/axe profile jobs also passed. Lighthouse passed 33
of 36 desktop surfaces and 3 of 36 mobile surfaces. The remaining three desktop
and 33 mobile performance failures prevented deployment, so production remains
on source `172128c` and no `v2.0.0` tag or GitHub release was created.

- [ ] Close live Google Drive, Dropbox and OneDrive connect, folder, original-file
      load/save, native share/revoke, reconnect and refresh checks. The shared
      runtime and OneDrive name/upload corrections are deployed. All three core
      live workflows passed, including real refresh grants and OneDrive
      byte-level overwrite protection. The final Google native Picker wiring
      check remains in progress. The owner approved the exact new persistent
      Dropbox account grant on 2026-09-13. Microsoft disconnect is local-only and
      explicitly discloses remaining provider approval.
- [x] Ship the current UI implementation: native tour swipe/replay proof,
      updated product screenshots, final artifact, direct push/deployment and
      hosted readback passed. Source `4c5a2ed` is live; representative contrast
      evidence does not close the full UI-07 conformance boundary below. See
      `docs/verification/m19/deployment-2026-09-13.md`.
- [x] Close all 128 distinct four-device E2E cases across the original run and
      targeted closures. This is cumulative case closure, not a single green run.
- [ ] Complete the English/Arabic, light/dark screenshot/axe inventory and
      whole-app contrast/keyboard review. Run `35698316774` passed the complete
      desktop, tablet, phone and Android screenshot/axe profile jobs. Manual
      whole-app contrast/keyboard closure remains open; passing axe and image
      capture do not establish that separate review.
- [x] Complete current source quality/coverage, deliberate-failure drills, source
      and artifact security/publication scans. The canonical quality command and
      global SAST passed after integrating the cloud and gate-transport repairs.
      Hosted run `35698316774` refreshed canonical quality, generated-source and
      SAST evidence on `41694af`; the mobile-menu regression also has a focused
      green/red/restored-green drill. Previously passing runs retain their source
      boundaries; final certification still depends on the inventories below.
- [ ] Finish deferred desktop/mobile Lighthouse matrices and fix remaining
      route/timing failures against the raised budgets. Run `35698316774` passed
      33/36 desktop surfaces but failed Account, Workspace Invitation and Admin
      Users; it passed 3/36 mobile surfaces and failed the other 33. Representative
      mobile failures show shared boot TBT/LCP pressure; Account also has CLS.
      Thresholds were not lowered. Complete bulk/video benchmarks, including the
      60-second 1080p export target and an actual iPhone encoding check; browser
      emulation is not physical-device proof.
- [ ] Verify offline service-worker upgrade behavior across two deployments,
      including retained pending work, reconnect, conflicts and account isolation.
- [ ] Finish older deferred symbol refinements: full icon-catalog search,
      one-action random-placement Shuffle, and custom character input in Symbols.
- [ ] Finish the remaining localization follow-up: formatting must follow the
      selected application language, and remaining English-only errors/emails
      need their explicitly tracked localization and associated checks.
- [ ] Publish the final release/tag and evidence after backup, deployment and
      hosted identity/content-preservation checks. A production deployment by
      itself does not close M19 certification.

Microsoft publisher verification remains externally constrained by the missing
verified Partner Center/MPN account; work/school tenants may require administrator
consent. The 2026-09-12 manual-only Actions and disabled Dependabot decisions were
superseded by the owner's 2026-10-01 CI/CD request. Local coverage and security
thresholds remain unchanged; the repository CI/CD amendment above is authoritative.

The gate transport investigation reproduced Windows `EADDRINUSE`: SDK dispatch
reset every static-file socket. The integrated fix pools bodyless asset/SPA
requests through the supported native listener and retains the SDK for canonical
Worker paths and streamed uploads, using the existing routing classifier. An
all-native candidate and a body-only Connection:close variant failed the real
early-refused upload check and were rejected. The final split passed 15 gate
tests, 19,344 mixed exact-byte reads with rejected uploads, real auth/cookie
boundaries, and deliberate origin/header failures. See
`docs/verification/m19/gate-server-sdk.md`. This repairs the audit infrastructure;
it does not retroactively pass earlier screenshot attempts.

### Active goal — revised 2026-09-12

Finish and verify the deployed, invitation-only Lumafoil application at
`https://lumafoil.com`. This revision incorporates the owner's latest instructions
and supersedes conflicting wording in earlier goal summaries. Deployment alone
does not certify completion. Keep every remaining requirement below in scope.

1. Finish the cohesive image-editor and mobile tools pass while preserving the
   general canvas layout: uniform rose glass controls, matching 40-pixel heights
   for single-line inputs/selects and text buttons, a prominent
   primary Check A Photo action in Gallery, compact type tabs, at least
   20 geometric shapes, a searchable library of common editable watermark
   templates (Draft, Confidential, Internal Use Only, Do Not Copy, review labels
   and photo credits), real font previews in the dropdown and a plain selected
   font name, recent fonts without count/category clutter, integrated alternate
   symbols and photo-detail insertion, small visible handles with usable touch
   targets, responsive controls and accessible keyboard behavior. Use American
   English for English interface text (Color, Center, Favorite, License, and
   corresponding inflections). Apply title casing to interface headings and
   multiword labels, including buttons, tabs and menus, without changing typed
   content or watermark text. Verify tap, drag/swipe, pinch, pan, rotation,
   continuous gesture history, image bounds and
   grid snapping at the displayed spacing. Keep selection frames hidden until
   click/keyboard focus; hide them on outside click, blur or Escape. Shape bounds
   include the entire stroke at every width/rotation. Separate toolbox groups
   with subtle themed rules rather than additional nested panels. Preserve image aspect ratio and source
   resolution. Keep the original image file intact and use the full-resolution
   source for output, never a downsampled preview. Do not downscale or choose
   lossy export defaults without the user's explicit output choice; distinguish
   metadata privacy choices from pixel quality. Place photo metadata at the bottom beside the instructions,
   aligned right. The entire canvas status bar stays on exactly one line at every
   screen width; truncate long text with its full accessible text retained. New starts a fresh unsaved watermark while retaining the source
   photo; Save asks for its preset name.
2. Put Manage access beneath the active workspace name in the user menu; open a
   compact, responsive sharing modal inspired by Google Drive without navigating
   away from the current tool. Use "workspace" in all user-facing copy, including
   account, administration, switches and creation flows; internal schema/API names
   can remain compatible. A
   workspace owner can grant, change and revoke View/Edit access through workspace
   invitation links, invite emails or silent addition of an existing user.
   Explicit grants apply only to that workspace, including its intentionally
   shared content. Keep unrelated workspace data, private account information,
   credentials and offline queues isolated. Site admission and personal referral
   links remain separate from workspace access grants.
3. Complete persistent Google Drive, Dropbox and OneDrive connections for load,
   save and native sharing, including folder navigation and chosen save
   destinations. Encrypt durable provider credentials server-side and bind them
   to the authenticated account. Add first-party folders for organizing stored
   content. Preserve local photo editing, gallery saves and preset edits offline,
   with correct reconnect synchronization, conflict recovery and account binding.
4. Rename the visible Editor tool to Image while preserving existing links.
   Documents receives inline watermark tools and a real document reader/page
   preview. Video receives inline tools, a scrubbable viewer, timestamp-specific
   watermark placement and fade effects. Bulk accepts photos, PDFs and videos
   through the existing processing architecture with correct per-file outputs,
   errors and cancellation. Do not substitute static previews for these workflows.
5. Preserve accounts and the single anchored site Owner. There are no site Admins
   until the Owner appoints them. Admins have the Owner's management permissions
   except they cannot remove, demote or take over the Owner. Ordinary users remain
   ordinary users; workspace ownership never grants site administration. Verify
   Google/Microsoft account creation and sign-in, invite-only admission, trackable
   personal invitation links, provider file operations, native cloud links and
   Lumafoil gallery links. Support mailbox and branding must remain consistent.
6. Standard users open Image directly, with Image first in the tools navigation.
   There is no standard-user dashboard. Keep recent presets in Library and recent
   photos in Gallery, with thumbnail/list/details choices saved per account.
   Toolboxes hand wheel/touch scrolling to the main page at their top and bottom
   through native scroll chaining; clipping must not trap scrolling.
   Clip every scroll region at its visible boundary, including content beneath
   headers. The desktop header sits outside the independently scrolling content;
   on mobile the header is part of normal page flow and must not stay pinned.
   Keep account/profile, invitations, access and audit organized through the user
   menu and contextual navigation. Preserve the approved landing layout, rose
   `#C86B82` glass theme, original rounded icon, accurate feature descriptions,
   invitation-only notice and free GitHub self-hosting/footer links. Recapture
   landing screenshots after the UI is stable. The owner reconfirmed on
   2026-09-12 that the same release must refresh both screenshots and feature copy.
   Capture real final-build screens, retain the approved modern rose-glass design,
   and reconcile every feature/security/performance statement with shipped,
   verified behavior. Describe the new templates, inline PDF/video editors,
   mixed-file Bulk, folders and sharing accurately. State browser/format limits,
   distinguish offline work from connected cloud operations, and remove claims
   that cannot be substantiated. Retain the legally usable
   551-family font, 400-sticker and multiple saved QR-code capabilities.
   Center a small PayPal donation call to action in the application header:
   "If Lumafoil helps, please consider donating." Use the owner's supplied payment
   destination; never invent a PayPal account or URL. First-use contextual tips
   appear as users explore tools. Keep them brief and small enough for phone
   screens, with multiple pages, swipe and equivalent accessible controls.
   Only one tip may be visible at a time through a shared queue; pause guidance
   while a dialog or conflicting menu is open. Dismissal is permanent per account across devices and reconnects; do not
   resurrect dismissed tips on reload, sign-in or a new release.
7. Push and deploy coherent completed changes, verify live behavior, and continue
   the full quality, coverage, security, publication, offline, browser/device,
   accessibility, screenshot, performance and release audits without weakening
   thresholds or representing partial checks as certification. Keep performance
   work after launch as previously authorized. Protect the public repository and
   artifacts from secrets and sensitive operational/user data. Use protected pull requests, automatic CI and the guarded main deployment
   pipeline authorized on 2026-10-01. The owner
   authorized two subagents on 2026-09-12 to accelerate delivery, superseding the
   earlier stop instruction. Use bounded ownership and root integration. Stop only verified
   project-owned processes and preserve unrelated projects and user edits.

Editor geometry correction (2026-09-12): the owner reported transformed text
outside its selection box and curved text overlapping itself. The old renderer
changed the canvas font during a second measurement, then painted with that
probe font instead of the requested size. Drawing and measurement now share one
probe-space glyph layout, including rotated ink corners, true ink centering,
nonintersecting curved glyph sectors and separated multiline bounds. Letter
Spacing and Curve each reset to zero through the shared reset control. Focused
verification: 29 rendering tests and four designer/segmentation tests passed.
The original renderer failed all five new transformed-pixel containment cases;
restoring the fix passed all eight layout/curve checks. This was local evidence
at implementation; the corrections are now included in the deployment below.

Earlier media integration evidence (2026-09-12): inline document/video tools and eighteen
common templates are implemented locally. Native PDF checks retain searchable
content and place marks correctly on cropped pages at 0/90/180/270 degrees.
A real video-worker export demonstrates timestamp movement and both fade edges.
The mixed-batch check produces image, PDF and video outputs and isolates a malformed
PDF failure. Queue concurrency/restart tests, template filtering and motion tests
pass. Latest shape/text containment and mixed-media run: 48 browser tests; selection
visibility/designer controls: 19 tests. These were focused checks, not full UI or
release certification; the combined source, translation, guidance and E2E evidence
below supersedes this intermediate checkpoint. The new PDF reader adds an exact pdfjs-dist dependency, versioned local
worker/font/decoder assets and narrowly scoped WASM compilation in CSP; it does not
execute PDF actions or XFA. This intermediate checkpoint preceded deployment;
the production receipt below records the completed cutover.

Provider preparation (2026-09-12): all three server callbacks are saved. The
owner-approved Full Dropbox registration has file/sharing scopes and both rose
brand icons. Google Audience independently reports In production. Google and
Microsoft cloud credentials were generated with specific owner approval, and an
independent cloud-token encryption key was generated. Credentials were protected
in local staging before the combined release; all four new production secret
bindings are now accepted. The Microsoft secret expires on 2027-03-11. External work/school consent
may require tenant-admin approval because Microsoft publisher verification is
still incomplete. The owner confirmed no verified Partner Center/MPN account is
available, so publisher verification is deferred; disclose tenant-admin consent
requirements and retain provider-policy refusals. See
docs/verification/m19/cloud-storage.md for the precise
console status and remaining live round trips. An earlier suite passed 2,625
assertions but failed the function (89.42%) and branch (82.46%) coverage gates.
That historical failed gate is retained; the complete canonical run below now
passes all original thresholds without lowering them.

Guidance sequencing correction (2026-09-12): the owner required feature and layout
changes to finish before finalizing the first-use guide. This sequence is now
complete locally: all twelve catalogs describe the finished document, video,
bulk, folder and cloud workflows. The final built-browser guidance proof passed
on desktop, Android and iPhone for one visible tip, conflicting-menu/modal
suppression, permanent cross-device claims and account isolation, with native
Android swipe also verified (`temp/guidance-qa/report.json`). The thirteen topic
identities remain stable. This verified implementation is now included in the
single combined deployment below.

Delivery correction (2026-09-12): the owner requested completing all remaining
work before shipping, to avoid repeated release overhead. Do not deploy or push
intermediate feature bundles. Finish editor/mobile and workspace access;
complete persistent cloud connections and provider/app folders; implement the
document/video/mixed-bulk workflow; finalize first-use guidance against those
finished workflows; refresh screenshots; run the combined final
integration/release checks; then push and deploy together. Preserve useful
completed verification and avoid repeating unchanged checks between small edits.
Maintain accurate implemented, deployed and verified distinctions in M19 and the
changelog. The active goal remains unfinished until the full scope is satisfied.

### Current Release Evidence — 2026-09-13

Source `4c5a2ed65ed4b6425ebe40befa10db855335d54e` is pushed to `origin/main` and
deployed at `https://lumafoil.com`, Worker
`94614672-421b-4ef6-bb85-a577e6f19914`. The protected canonical build/deployment
and 12 hosted public checks passed. D1 needed no migration; one anchored Owner,
no Admins and existing content counts were retained. The final image action is
Save Image. Google Drive and Dropbox authorization and actual refresh exchange
pass; OneDrive and remaining live round trips are in progress. Full screenshot,
performance and certification boundaries remain open. See the
[current receipt](docs/verification/m19/deployment-2026-09-13.md).

### Earlier Release Evidence — 2026-09-12

The combined changes are deployed at `https://lumafoil.com` from source commit
`0d764ecf9c88a002ac41fde24ca0cc02fba7a188`, Worker version
`fbbf320b-9041-4801-8373-f8d7fb022191`. The protected canonical deploy exited 0,
applied migrations 0013–0017, verified the remote database current and uploaded
the artifact only after its build and eight-value publication checks passed.
All four new cloud secret bindings were accepted. Twelve hosted public checks
passed, and a fresh authenticated browser restored the original photo with the
new Image controls and available cloud Connect actions. Read-only post-deployment
checks preserved the sole Owner, no Admins and existing accounts/content.
Microsoft's cloud app now retains only the new Web callback; its separate
account sign-in registration was unchanged. See the
[production receipt](docs/verification/m19/deployment-2026-09-12.md).
This record accompanies publication of the deployed source; remote-HEAD
verification is separate. The owner requested stopping for the night; the
pending Google attempt was cancelled without a grant. Live provider round trips
and performance work remain for the next session.

The canonical `npm run quality` passed with exit 0 in
`temp/quality-staged-release.log`: 2,742 unit/browser tests, 61 real workerd tests,
all auxiliary checks and 42 built-artifact checks. Coverage is 92.43% statements,
85.17% branches, 92.20% functions and 93.33% lines; all original thresholds remain
unchanged. Formatting, lint, types, dead code, all 1,212 translation keys, cycles,
zero duplication, dependency audit, source/built publication and bundle budgets
passed. The application shell is 138.1 KiB gzip against its 140 KiB limit.
Staged-source SAST separately passed 509 rules over 2,098 targets with zero
findings. Exact logs, hashes and scanner scope limits are recorded in
[quality verification](docs/verification/m19/quality.md).
This checkpoint precedes the final screenshot-discovered Account overflow fix
and named Dropbox credential-format correction; follow-up evidence for those
later edits must remain distinct from the completed canonical invocation.
The subsequent publication correction now has 19 passing focused tests and
clean scoped lint/formatting: exactly 15 alphanumeric characters are accepted only
for the named `DROPBOX_APP_SECRET` private input, matching the approved provider
format while retaining the global 16-character minimum for other secrets. Full
encoded-value comparisons remain active. An encoded private fixture reproduced
green → intended red → restored green; malformed, short and unrelated inputs
remain rejected. This is input classification for leak detection, not permission
to publish the value. See the focused log and hash in the quality record.
The Account base grid correction then passed a native iPhone 390/390-pixel
no-overflow diagnostic. A fresh build passed all 42 artifact checks and budgets,
and subsequent SAST again passed 509 rules/2,098 targets with zero findings.
Protected source publication compares eight private values. The standard Account
rebuild compared four; the release owner then freshly reran the protected built
scan against that exact artifact with all eight configured values and passed
2,640 checks/114 archive entries. This closes the final artifact-correspondence
gap without attributing the earlier built scan to a later build.

The four-device E2E case inventory is closed through the initial 88 passes and
the corrected 49-case rerun, with nine repeated setup cases: 128 distinct passing
cases, 32 per device. All 37 initial failures and three unrun serial fallouts
now have successful evidence. This is combined closure, not one clean 128-case
execution or a claim that every case was freshly rerun on the final build.
[Release E2E triage](docs/verification/m19/release-e2e-triage.md) preserves the
failed run and records the complete per-device accounting and corrections.

Product screenshots and their responsive variants now show the current Image
editor, font picker, stickers, QR marks and templates; landing copy and final
guidance are reconciled across all twelve locales. Screenshot/axe evidence now
covers all 752 required surface/profile/locale/theme combinations with 800 PNGs:
desktop 200, iPhone 200, iPad 196 and Android 204. This combines completed profiles
from four invocations; it is not one clean uninterrupted four-profile run.
Independent inventory checks found no missing required capture, detected a
missing-file negative and matched every selected file before/after archiving.
All 1,008 generated terminal evidence files remain hash-verified in ignored local
storage, with completed profiles distinct from failed attempts. The repository
contains the compact [audit receipt](docs/verification/m19/audit-inventory.md) and
[per-file inventory](docs/verification/m19/screenshot-inventory.json), preserving
the publication byte budget. Account overflow and harness navigation corrections
retain their original failed-run evidence. Live provider
connect/load/save/share/revoke/refresh journeys remain unverified; deployment,
migrations and the scoped hosted checks are completed above. Microsoft publisher
verification remains explicitly deferred because no verified Partner Center/MPN
account is available; some work/school tenants require their administrator's
approval. Performance/Lighthouse work remains after launch as already authorized.
The deployment receipt establishes shipped behavior independently of these
earlier local results; it does not close the remaining provider/performance scope.

### Required capabilities (from the product brief)

| #   | Capability                                                                                                                    | Milestone                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| R1  | Watermark photos with text, symbol, or image watermarks                                                                       | M2, M4                               |
| R2  | Bulk watermarking of many photos in one job                                                                                   | M5                                   |
| R3  | Library of saved, reusable watermarks                                                                                         | M3                                   |
| R4  | Smart Apply: analyse each photo and choose the best watermark placement                                                       | M2                                   |
| R5  | Watermark contrast auto-chosen by default, manually adjustable                                                                | M2, M4                               |
| R6  | Watermarked photos stored in the app after processing                                                                         | M6                                   |
| R7  | Share from the app                                                                                                            | M7                                   |
| R8  | Export in multiple image formats                                                                                              | M5                                   |
| R9  | Editor to create custom watermarks and apply library watermarks                                                               | M4                                   |
| R10 | Editor supports crop and resize                                                                                               | M4                                   |
| R11 | Wide variety of fonts and symbols to choose from                                                                              | M3                                   |
| R12 | Fully secure, enterprise grade                                                                                                | every milestone; hardening in M8     |
| R13 | RBAC for users                                                                                                                | M1, M8                               |
| R14 | Modern, beautiful UI and UX                                                                                                   | M1 design system; every UI milestone |
| R15 | Hosted on the owner's Cloudflare account at **lumafoil.com** (updated 2026-09-05; the brief originally said no custom domain) | M0 config, M8 certification          |

---

## 2. Assumptions

Each assumption is a default taken because the choice is cheap to reverse now
and expensive to block on. If any is wrong, say so and the plan will be revised.

| ID  | Assumption                                                                                                                                                                                                                                                       | Why this default                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | Package manager is **npm 11** (lockfile v3).                                                                                                                                                                                                                     | Installed, no pnpm/yarn present.                                                                                                                                                           |
| A2  | The public GitHub repository requires PRs and passing CI, including for the owner. Main merges automatically run full release audits before production deployment; Dependabot PRs/security updates are enabled.                                                  | Owner selected automatic guarded deployment and zero required reviewers on 2026-10-01, superseding the 2026-09-12 cost decision. Local gates and unchanged M19 thresholds remain required. |
| A3  | Frontend is a **single-page application** (no SSR).                                                                                                                                                                                                              | Authenticated tool, not a content site; SPA keeps the Worker stateless and the CSP strict.                                                                                                 |
| A4  | Image rendering runs **in the browser** (Web Worker + OffscreenCanvas), not on Cloudflare Workers.                                                                                                                                                               | Workers CPU limits make bulk raster work impractical and costly; browser rendering is free, private, and parallel. Server stores results only.                                             |
| A5  | Authentication is **email/password plus Google and Microsoft OAuth**, self-hosted through Better Auth on D1. New identities require invitation admission; existing accounts explicitly link providers in authenticated settings.                                 | The owner added Google/Microsoft account OAuth on 2026-09-08, superseding the earlier SSO decision. Cloud-file consent uses separate registrations and scopes.                             |
| A6  | Transactional email goes through **Cloudflare Email Sending** (the `send_email` binding) from `no-reply@lumafoil.com`, behind a provider interface. A `console` provider exists for local development and tests; the app refuses to start with it in production. | Sender subdomain chosen by the owner on 2026-09-06 (Q9) so the apex domain's mail records stay untouched.                                                                                  |
| A7  | Fonts are **self-hosted** open-licensed families (OFL/Apache) bundled from `@fontsource` packages.                                                                                                                                                               | Keeps CSP strict (`font-src 'self'`) and avoids third-party requests from an enterprise app.                                                                                               |
| A8  | Browser support: **evergreen browsers with OffscreenCanvas** (Chrome/Edge 69+, Firefox 105+, Safari 16.4+).                                                                                                                                                      | Required for off-main-thread rendering.                                                                                                                                                    |
| A9  | Photo formats accepted for upload: JPEG, PNG, WebP, AVIF, GIF (first frame), HEIC where the browser can decode it.                                                                                                                                               | Browser `createImageBitmap` coverage.                                                                                                                                                      |
| A10 | Export formats: **PNG, JPEG, WebP** in M5 (native `canvas.convertToBlob`), **AVIF** via WASM encoder as an M5 stretch item.                                                                                                                                      | Native encoders are zero-dependency; AVIF needs `@jsquash/avif`.                                                                                                                           |
| A11 | The single origin is `https://lumafoil.com`; the `workers.dev` subdomain is disabled (`workers_dev: false`).                                                                                                                                                     | Owner supplied the domain on 2026-09-05. One origin keeps cookies, CSP, and share links unambiguous.                                                                                       |
| A12 | The owner has approved installing any tooling the project needs on this machine ("you install whatever is needed", 2026-09-05).                                                                                                                                  | Global installs are still avoided where a local devDependency works; machine-level installs are listed in README → Requirements.                                                           |
| A13 | Cloudflare **Workers Paid** plan ($5/month) for production, upgraded from Free on 2026-09-05.                                                                                                                                                                    | Stated by the owner. Gives 30 s CPU per request by default (raisable to 5 min with `limits.cpu_ms`), D1 and R2 paid quotas, and Email Sending. Rendering still stays in the browser (A4).  |

---

## 3. Resolved decisions

### 3.1 Stack

**Recent-authentication restack preparation, 2026-10-03:** protected PR #21
merged as `10aae802` after all seven exact-head checks and a fresh 13-endpoint
policy check passed. Its four-device private-policy proof passes eight cases
with axe and viewed quota captures; the iPhone fixed-nav/heading overlap remains
an unresolved visual limit. The original single PR #14 commit `77f6a9a` is
prepared as its existing 55-path delta on `codex/restack-recent-authentication`
above this main. Fifty-two preimages match; only CHANGELOG requires an additive
manual union, with PLAN/SECURITY automatically retaining newer main facts.
Private membership/quota, the eight-field account guard, human controls and all
six dependency/scanner files remain intact. Original/later refs are preserved.
Original CI has one successful run, while its failed local fixture/lint/full-
suite/browser attempts remain historical; no failure count is reset. No new
candidate modules or runtime gates are claimed. After complete contract review,
use a fresh normal install, actual role/session/provider and account-bound client
tests, real D1 proof, and then separately authorized canonical/security/full-device
gates and fresh prompt captures. Historical PNGs do not certify this new source.
Generation review found 0019 lacked its journal/snapshot. Actual installed
Drizzle generation in a scratch copy emits only the nullable integer credential
column. Root independently verified the unchanged old journal/snapshot structure
and generated ID chain; the two generated metadata files now synchronize 0019
while its original SQL/policy comments remain intact. The candidate has 57 paths,
with no added runtime behavior or dependency. Fresh normal installation passes
with zero vulnerabilities. Corrected scoped style passes, followed by 284
complete auth/client/role cases and 12 actual migrated D1 cases. One unchanged
canonical quality command passes 2,909 covered cases across 260 files, all
coverage floors (92.55% statements / 85.44% branches / 92.37% functions / 93.48%
lines), 69 workerd cases, every static/source/audit/script/asset gate and build.
Pinned SAST passes 510 rules across 2,155 tracked targets with zero findings;
15 oversized files are skipped. All owned processes, six profiles, port 5273
and gate storage are closed. The initial scoped formatter incorrectly included
four PNGs and SQL; its unsupported-parser failure remains recorded and the
corrected supported-text invocation changes no source or rule. Next final
source/publication review and fresh credential/private-policy four-device axe
journeys and viewed captures, plus new exact-head hosted gates before protected
merge. M19 stays open and feature expansion remains held.

**Private-admission restack preparation, 2026-10-03:** protected PR #20 merged as
`0b0c9c2` after its exact-head required gates passed. Its fresh local four-device
human challenge proof passes eight cases with axe, and all four named-fixture
captures were viewed; live provider and production activation remain unproved.
The original four PR #13 commits are prepared as their existing 39-path delta on
owned branch `codex/restack-private-admissions` above this main. Thirty-six
preimages match the original base; PLAN/CHANGELOG require additive resolution,
while the package's sole test-script extension merges without replacing any
new-main dependencies, engine policy or gate scripts. Original/later references
remain intact. Historical CI includes one failed owner-bootstrap fixture and
three subsequent successful exact-source runs; local timeout/flaky/interrupted
history stays recorded and is not reset by restacking. No new runtime gate pass
is claimed. A source-only formatter call cannot resolve the absent candidate-
local Tailwind plugin; formatting waits for the normal candidate install. Review
the complete delta, then fresh normal installation, real-auth
owner/admin/editor/viewer/non-member/anonymous boundaries, actual-D1 shared-slot
concurrency/lifetime refusals and legacy migration/bootstrap preservation.
Canonical quality, SAST and four-device/aggregate gates still require new exact-
head proof before protected merge. The native lane is currently owned by a
separate diagnostic; no candidate runtime has started. M19 remains open and
feature expansion remains held. See the private-membership receipt.

**Protected main and restack checkpoint, 2026-10-03:** PR #18's exact head
`ad390d5` passed hosted Quality/SAST/all four devices/aggregate E2E and merged as
`7a3b4a5`. Linux covered tests pass 2,789 cases, workerd passes 63, branch coverage
is 85.28% and the unchanged full audit reports zero vulnerabilities. The earlier
local full-quality failures stay historical; no cause is assigned to their 24
failures or 84.8% coverage from this control. Automatic deployment still follows
its own unchanged release gates. The original two PR #12 commits are prepared
on a separate owned branch above `7a3b4a5`; dependency/scanner paths are retained
exactly, only PLAN/CHANGELOG conflicts are resolved, and original later-stack
refs are untouched. Fresh normal installation and 153 focused real-auth/client,
one actual-D1, eight bridge and four native-browser cases pass. The unchanged
local quality command passes 2,830 covered cases, all coverage floors (85.31%
branches), 64 workerd cases, source publication and full audit, then exits 127
because its command-scoped PATH cannot find the existing Python launcher.
No application or test correction is indicated by that launcher failure. With
the existing Python 3.13.7 libexec directory added only to command PATH, the
remaining asset suites (24 tests), CI policy (four tests), production build
(42 artifact controls) and built publication pass separately. SAST passes
510 rules across 2,137 tracked targets with zero findings; 13 oversized files
are skipped. This is not a local full-quality pass. Repeating the 2,830-case
suite would not test the proven missing-launcher boundary; new exact-head
hosted canonical quality, SAST and four-device/aggregate gates remain required.
The new PR may supersede PR #12 only after protected merge. Feature expansion
is held until gate/PR closure, and the main release's failed UI audits continue
to block deployment. M19 remains open. See the human-verification receipt.

**Corrected main quality result, 2026-10-03:** the unchanged complete command
passes canonical source publication and full audit with zero vulnerabilities,
then fails covered tests: 2,765 pass/24 fail (253 files, ten failed) and branch
coverage 84.8% below the unchanged 85% floor. Workerd/later scripts/build are not
reached. Application/test/config source matches exact main; updated CSS/tooling
transitives have unknown influence until matching proof. No tests, deadlines,
coverage floors or source assertions are changed. Preserve both local failed
quality boundaries and use one justified exact-head Linux canonical control
before any merge-ready claim; no third local quality retry. Root's main SAST passes 510 rules/2,127 files with zero findings (13 oversized
files skipped); required exact-head hosted/device checks remain pending. M19 remains open.

**Main verification reassessment, 2026-10-03:** fresh normal main `npm ci`
passes with zero vulnerabilities. The first unchanged full quality command
passes format/lint/CSS/workflows/types/dead-code/locales/cycles/duplication, then
fails publication because its old aggregate charges repeated working/index/
history occurrences before dedup. Actual ordinary accounting is 543,857,309
bytes, including 146,814,818 identical working/index bytes charged again,
against the unchanged 536,870,912-byte cap. Reuse the reviewed `c358434` scanner
correction: strengthen original filename/bytes/actual retired-mask identity,
charge distinct candidates once, keep raw counters and all path/private/LFS/
history/archive/individual/aggregate limits, and preserve changed same-path
versions in separate scanner files. Actual main regression proof is 24 passes;
source publication passes with 552,520,986 raw/260,328,234 distinct bytes.
No rule, historical exception, deadline or cap is weakened. The initial failed
full-quality run remains recorded; full canonical re-execution, SAST/device and
exact-head required CI remain pending. M19 stays open. See the
[publication receipt](docs/verification/m19/publication-main-byte-accounting-2026-10-03.md).

**Stylelint advisory correction, 2026-10-03 (prepared; verification pending on
this main-based tree):** pin the unmodified official Stylelint source archive
at commit `12c034f5db042b474126b36231bd4ffe0ccc6e8d`
([upstream commit](https://github.com/stylelint/stylelint/commit/12c034f5db042b474126b36231bd4ffe0ccc6e8d),
[immutable archive](https://codeload.github.com/stylelint/stylelint/tar.gz/12c034f5db042b474126b36231bd4ffe0ccc6e8d)).
This is unreleased v18 development source whose honest upstream package metadata
still says `17.15.0`, not the published npm 17.15.0 release. Archive SHA-256 is
`f9f4d07dc8a8a8a3df8410c460a5e5994ccd547ef9775cc1eb9d70aadfeab3ea`;
the ordinary lock records
`sha512-kWAVd1mTQkx+vED+V1dbVANwN1CPts+B+LMDr2mpX9dMJFwa6m/CxFpkfzWOtfQv66IvKjWxzsTaJGM8lERjug==`.
The source removes the actual micromatch/braces chain rather than changing
package identity or suppressing its advisory. Retain standard config 40.0.0
(peer `stylelint: ^17.0.0`, verified from exact registry metadata on 2026-10-03)
and all existing settings/Tailwind exceptions; add `value-no-invalid: true`
because upstream moves parse/math validation to that rule. Raise the application
Node floor to `>=24.15.0`; upstream requires
`^22.22.2 || ^24.15.0 || >=26.0.0`, and existing CI selects Node 24. Keep the
strict peer, seven-day package-age, full audit and coverage policies unchanged.
The isolated Root-seeded source passes 38 actual behavior cases, current CSS,
full audit with zero findings and fresh normal `npm ci`; these do not certify
this different main-based package. Its exact install, quality, SAST and required
device checks remain pending. M19 stays open. See the
[main preparation receipt](docs/verification/m19/stylelint-main-audit-remediation-2026-10-03.md).

| Layer           | Choice                                                                                            | Pinned version                                  | Source of verification                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language        | TypeScript                                                                                        | **6.0.3**                                       | `npm info typescript-eslint peerDependencies` → `typescript: '>=4.8.4 <6.1.0'` (checked 2026-09-05). TypeScript 7.0.2 is latest but would silently disable every type-aware lint rule.                                                                                                                                                                                                                      |
| Runtime         | Cloudflare Workers, single Worker serving Static Assets + API                                     | wrangler **4.129.0**                            | `@cloudflare/vite-plugin` peer `wrangler: '^4.129.0'`.                                                                                                                                                                                                                                                                                                                                                      |
| Build           | Vite                                                                                              | **8.3.5**                                       | `@vitejs/plugin-react@6.1.1` peer `vite: '^8.0.0'`; `@cloudflare/vite-plugin@1.54.4` peer `vite: '^6.1.0 \|\| ^7.0.0 \|\| ^8.0.0'`.                                                                                                                                                                                                                                                                         |
| UI              | React                                                                                             | **19.2.8**                                      | `@testing-library/react` peer `^18 \|\| ^19`.                                                                                                                                                                                                                                                                                                                                                               |
| Routing         | TanStack Router (file-based, type-safe)                                                           | **1.170.32**                                    | `@tanstack/router-plugin` peer `@tanstack/react-router: '^1.170.32'`.                                                                                                                                                                                                                                                                                                                                       |
| Data fetching   | TanStack Query                                                                                    | **5.102.8**                                     | —                                                                                                                                                                                                                                                                                                                                                                                                           |
| Styling         | Tailwind CSS 4 via `@tailwindcss/vite`                                                            | **4.3.3**                                       | peer `vite: '^5.2.0 \|\| ^6 \|\| ^7 \|\| ^8'`.                                                                                                                                                                                                                                                                                                                                                              |
| Primitives      | Radix UI (`radix-ui` unified package), lucide-react icons                                         | 1.6.7 / 1.40.0                                  | React 19 satisfies lucide-react's declared peer range; 1.40.0 was reviewed from the publisher's 2026-09-03 release before the final M19 refresh.                                                                                                                                                                                                                                                            |
| API             | Hono                                                                                              | **4.13.16**                                     | exports `./secure-headers`, `./csrf`, `./cors`, `./validator` confirmed.                                                                                                                                                                                                                                                                                                                                    |
| Validation      | Zod 4                                                                                             | **4.6.7**                                       | better-auth depends on `zod ^4.5.4`; single Zod major across the project.                                                                                                                                                                                                                                                                                                                                   |
| Database        | Cloudflare D1 via Drizzle ORM                                                                     | drizzle-orm **0.45.2**, drizzle-kit **0.31.10** | better-auth peer `drizzle-orm: '^0.45.2 \|\| >=1.0.0-rc.1 <2.0.0'`.                                                                                                                                                                                                                                                                                                                                         |
| Object storage  | Cloudflare R2                                                                                     | binding                                         | —                                                                                                                                                                                                                                                                                                                                                                                                           |
| Rate limiting   | Workers Rate Limiting binding                                                                     | binding                                         | —                                                                                                                                                                                                                                                                                                                                                                                                           |
| Auth + RBAC     | Better Auth (organization + admin plugins)                                                        | **1.7.14**                                      | peer ranges above.                                                                                                                                                                                                                                                                                                                                                                                          |
| ZIP export      | fflate                                                                                            | **0.8.3**                                       | MIT, streaming, small.                                                                                                                                                                                                                                                                                                                                                                                      |
| Unit tests      | Vitest                                                                                            | **4.1.12**                                      | `@cloudflare/vitest-pool-workers@0.22.0` peer `vitest: '^4.1.0'`. Vitest 5.0.0 is latest but unsupported by the Workers pool.                                                                                                                                                                                                                                                                               |
| Worker tests    | `@cloudflare/vitest-pool-workers` (real D1/R2 in Miniflare)                                       | **0.22.0**                                      | —                                                                                                                                                                                                                                                                                                                                                                                                           |
| E2E             | Playwright against the production build in workerd, `@axe-core/playwright` on every page          | 1.63.0 / 4.13.0                                 | `npm run test:e2e`                                                                                                                                                                                                                                                                                                                                                                                          |
| UI kit          | Radix UI unified package, lucide-react, class-variance-authority, clsx, tailwind-merge            | 1.6.7 / 1.40.0 / 0.7.1 / 2.1.1 / 3.6.0          | Lucide 1.40.0 adds icons and metadata without removing the named icons used here; the final build and UI matrix verify the exact refreshed pin.                                                                                                                                                                                                                                                             |
| Fonts           | `@fontsource-variable/inter` (self-hosted)                                                        | 5.3.0                                           | OFL licence; no third-party font origin, so `font-src 'self'` holds.                                                                                                                                                                                                                                                                                                                                        |
| Test tooling    | `@testing-library/user-event`, `@better-auth/core` (drift test only), lighthouse, chrome-launcher | 14.6.7 / 1.7.14 / 13.6.0 / 1.2.1                | `@better-auth/core` matches Better Auth. user-event 14.6.7 retains the installed DOM peer and fixes keyboard/focus behavior. chrome-launcher 1.2.1 changes its default RenderDocument flag, so the final owned-page and browser audits are required on this pin.                                                                                                                                            |
| ZIP             | fflate                                                                                            | **0.8.3**                                       | MIT, zero dependencies, streaming `Zip` with stored entries; also used in tests to unpack downloads.                                                                                                                                                                                                                                                                                                        |
| QR codes        | qrcode-generator                                                                                  | **2.0.4**                                       | MIT, zero dependencies, ships its own types, exposes the module matrix (`isDark`) so the engine draws the pixels itself; the M10 plan asked for a dependency-free encoder, which this is.                                                                                                                                                                                                                   |
| EXIF read (M13) | exifr                                                                                             | **7.1.3**                                       | MIT, zero dependencies, browser build. Reads the camera fields for the metadata tokens; the raw Exif/XMP/density bytes come from our own scanner. Its `.d.ts` types `ifd0` as non-boolean and omits `chunked`, and translates Orientation to a string under `translateValues`, so options pass `translateValues: false` and drop those keys; called via its named `parse` export.                           |
| OneDrive (M16)  | `@azure/msal-browser` (bundled, not CDN)                                                          | **5.21.0**                                      | MIT, no peer dependencies. The 2026-09-02 release validates relayed popup requests and adds optional authority-origin pinning. Only OneDrive import loads it for delegated Microsoft Graph file access.                                                                                                                                                                                                     |
| Video (M17)     | `mediabunny`                                                                                      | **1.55.6**                                      | MPL-2.0, no peer dependencies. The patch relaxes an invalidly strict `esds` assertion; real valid/corrupt media tests and the matching deterministic source offer remain required. Loaded only when the Video tool performs its capability/media work.                                                                                                                                                      |
| PDF (M17)       | `pdf-lib`                                                                                         | **1.17.1**                                      | MIT, no peer dependencies. Browser-side PDF load/embed/draw/save for the Documents tool (`src/client/pdf/watermark-pdf.ts`). **Unmaintained** (last release 2021); the maintained fork `@cantoo/pdf-lib` is the drop-in migration target if a fix is ever needed — none is required for the load/embed/drawImage/save path in use. Pinned exact; loaded only on `/app/documents` via the `pdf` chunk group. |
| PDF reader      | `pdfjs-dist`                                                                                      | **6.3.289**                                     | Apache-2.0. Registry metadata and `npm info pdfjs-dist@6.3.289 peerDependencies engines --json` verified on 2026-09-12: no peers, Node `>=22.13.0                                                                                                                                                                                                                                                           |     | >=24`, installed Node 24.20.0 supported; published 2026-08-29. Exact install succeeded with zero audit findings. Use Mozilla's [document/page rendering API](https://mozilla.github.io/pdf.js/examples/) for actual page previews; load on demand and serve worker/CMap/font/WASM resources locally. |
| i18n (M18)      | `i18next`, `react-i18next`                                                                        | **26.4.1 / 17.0.13**                            | MIT. Both patches fix strict selector/key-prefix typing. Peers remain satisfied by React 19 and TypeScript 6. No HTTP backend, browser detector or ICU plugin is added; local catalogues and `Intl.PluralRules` remain canonical. `eslint-plugin-i18next` **6.1.5** keeps the JSX literal gate.                                                                                                             |

Dependency security refresh (2026-09-08): Miniflare 5.20260903.0-alpha and
5.20260815.0-alpha pin `sharp` 0.35.2, which the current npm audit identifies
as affected by GHSA-rgj7-g3m4-5g8c. The root override pins `sharp` **0.35.4**
without replacing Cloudflare's tooling or weakening the audit. Verification:
`npm info sharp@0.35.4 peerDependencies engines version --json` reports no
peers and Node >=20.9.0 (host: 24.20.0); `npm info sharp time --json` reports
publication on 2026-08-26, older than the seven-day release guard. This is a
patch within the same sharp minor. Remove the override when upstream pins a
safe version; full workerd/browser tests must verify this override before
certification.

The same refresh pins the deprecated `@esbuild-kit/core-utils` loader's nested
`esbuild` to **0.25.12**, which drizzle-kit 0.31.10 already uses directly. This
removes the separate vulnerable 0.18.20 copy (GHSA-67mh-4wv8-2f99) without
changing Vite or Wrangler's esbuild 0.28.1 copies. The loader declares `^0.18.20`,
so this is an explicit transitive compatibility override; `npm info
esbuild@0.25.12 peerDependencies engines version --json` reports no peers and
Node >=18. Its use is validated by `npm run db:generate`, the Worker tests and
the full build. Remove this override when drizzle-kit drops its legacy loader.

M19 creative proof and brand tooling (2026-09-08): `sharp` **0.35.4** is also
an exact direct development dependency for reproducible rasterization of the
canonical SVG brand assets and real product screenshots. `jsqr` **1.4.0**
(Apache-2.0) is an exact development-only dependency for independent decoding
of exported QR watermarks, rather than checking the encoder against itself.
`npm info sharp@0.35.4 engines peerDependencies --json` reports Node >=20.9.0
and no peers; `npm info jsqr@1.4.0 license peerDependencies --json` reports
Apache-2.0 and no peers. The installed Node 24.20.0 satisfies these ranges.
No runtime dependency was added for the 500 extra font families or 400 Fluent
stickers: versioned WOFF2/SVG assets, individual notices, hashes and provenance
are checked into the existing static-asset path. Fonttools 4.64.0 is local-only
art tooling under ignored `temp/brand-tools`; no global installation was made.

Public-identifier scanner review (2026-09-08): Gitleaks labels the replacement
Dropbox app key as `dropbox-api-token`, but the Dropbox console and browser
PKCE/Chooser protocol identify it as the public client/app key, not the separate
app secret or an OAuth token. The exception matches only that exact public key.
The existing Google Picker key is restricted to the Picker API and the approved
lumafoil.com/localhost referrers; its exact exception and the retired public
Dropbox key remain for history scanning. No generic pattern or secret-bearing
file is excluded. Server OAuth secrets remain only in ignored local variables
and production secret storage. A separate known-secret scan checks publication
candidates against actual configured confidential values without printing them.

CI/CD tooling and security maintenance (2026-10-01): actionlint **1.7.12** is a
system tool, not an npm dependency. CI installs its Linux AMD64 release only after
matching SHA-256 `8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8`,
verified against downloaded bytes and the official `rhysd/actionlint` release asset
digest. `lint:workflows` is part of canonical quality. Knip's explicit system-binary
entry records why there is no npm dependency; no existing rule is disabled.

The current audit found high-severity Undici and brace-expansion advisories. The
narrow `undici@7.29.0` override pins **7.29.1** for Cloudflare's exact transitive
requests without changing jsdom's Undici 8.10.2. `npm info undici@7.29.1
peerDependencies --json` returned no peers; publication on 2026-09-04 satisfies
the seven-day rule. Locked brace-expansion becomes **5.0.12** (published
2026-09-14), and fast-uri **3.1.8**; both have no peers by their exact-version
`npm info` checks. No direct Cloudflare package was upgraded: the current plugin
upgrade requires a different Wrangler peer, while these compatible transitive
patches remove every current audit finding. Remove the Undici override once the
Cloudflare packages request a patched version. Workerd, browser, coverage and
build gates remain the compatibility evidence boundary.

Security remediation (2026-11-06): the full `npm audit --audit-level=high` gate
on main `7c2ee21` failed with 35 findings (1 critical, 10 high), which is why every
open Dependabot PR failed Quality. The critical and high Better Auth advisories
(GHSA-965c-763c-88jm, GHSA-r4xp-prcw-77qf; fixed in 1.7.7) need the Magic Link or
OAuth Proxy plugin, neither of which this app enables, so they were not reachable;
the upgrade is still required. Changes, each the newest version published at least
seven days earlier (`npm view <pkg> time`):

- `better-auth` and `@better-auth/core` **1.7.14** together: core 1.7.14 peers
  `better-call` **1.4.4** exactly, so the lockfile's better-auth and Vitest
  families were re-resolved as a unit rather than forced.
  Better Auth 1.7.3 reverted the 1.7.0–1.7.2 `account.issuer` schema (release
  notes, PR better-auth#11153) and its Drizzle adapter rejects required columns
  it never writes, so migration `0023_account_provider_key` drops the issuer
  index and column (index first, per the upstream 1.7 upgrade guide's SQLite
  procedure) and keeps `(provider_id, account_id)` unique. Before applying it
  remotely, confirm no duplicate keys:
  `SELECT provider_id, account_id, count(*) FROM account GROUP BY 1, 2 HAVING count(*) > 1;`
  Microsoft accounts already use the `oid` key (1.7.2 behavior), so the guide's
  separate 1.6 `sub`→`oid` step does not apply.
- `zod` **4.6.7** (GHSA-mrhx-c7xc-m3w5, memory exhaustion on oversized constrained
  collections; Zod validates every API input). `@cloudflare/vitest-pool-workers`
  0.22.0 pins `zod` 4.4.3 exactly, even in 0.23.0, so a scoped override
  `"@cloudflare/vitest-pool-workers": { "zod": "$zod" }` keeps one Zod for the
  pool; remove it when the pool widens its range.
- `vite` **8.3.5**; peers: `@vitejs/plugin-react@6.1.1` `^8.0.0`,
  `@cloudflare/vite-plugin@1.54.4` `^6.1.0 || ^7.0.0 || ^8.0.0`, `vitest@4.1.12`
  `^6 || ^7 || ^8`.
- `hono` **4.13.16** (2026-12-01; earlier GHSA-5r4p-p66f-jhc7 at 4.13.14,
  `serveStatic` is not used here). 4.13.16 closes Dependabot alerts 50–59:
  `csrf()` ignoring `text/ping` hyperlink-auditing requests (the Worker uses
  `csrf()`), `mount()` prefix middleware bypass, `validator('form')` skipping
  multipart requests, RegExpRouter skipping wildcard middleware, and `css`
  helper escaping. No peers; engines `node >=16.9.0`.
- `smol-toml` **1.9.1** (2026-12-01, knip's `^1.8.0`; quadratic `parse()`),
  lockfile only.
- `eslint` **10.15.0** (newest past the seven-day age; 10.16.0 is younger),
  `typescript-eslint` **8.74.0** and `eslint-plugin-import-x` **4.18.1**: each
  accepts `minimatch` 11, which closes GHSA-g3hv-75wg-m249 (resolved 11.0.9).
  Peers: import-x and typescript-eslint `eslint ^8.57 || ^9 || ^10`,
  typescript-eslint `typescript >=4.8.4 <6.1.0`. Scoped overrides
  `"dpdm": { "glob": "14.0.6" }` and `"@sentry/bundler-plugins": { "glob": "14.0.6" }`
  move both callers of plain `glob()` past GHSA-qxr8-q827-836c (glob 14 uses
  minimatch 11; both call only `glob(pattern, options)`). Remove each override
  when that package accepts glob 14.
- `cross-spawn` **7.1.2** (eslint's `^7.0.6`, lockfile only) for
  GHSA-ghv9-86vm-4v8m (critical, Windows batch-file argument injection). Every
  fix was published 2026-11-28/29, inside the seven-day `min-release-age`;
  the release was reviewed instead of waited out (see §9) and installed with
  `npm update cross-spawn --min-release-age=0`. `.npmrc` keeps the policy.
- `ws` **8.23.0** as a root override for GHSA-37g9-w4hg-h9qr (high, pong
  memory exhaustion): miniflare pins `ws` 8.21.0 exactly; puppeteer-core asks
  `^8.22.0`. Published 2026-11-12. Remove when miniflare's pin reaches 8.23.0.
- `vitest`, `@vitest/coverage-v8`, `@vitest/browser-playwright` **4.1.12** in
  lockstep (exact peers on each other).
- `sharp` **0.35.5** as both the devDependency and the root override.
- `lighthouse` **13.6.0** (Node `>=22.19`): its puppeteer-core no longer pulls the
  Zod 3 `chromium-bidi` chain.
- The `undici@7.29.0` override now pins **7.30.1** (Cloudflare's miniflare still
  requests 7.29.0 exactly; Dependabot reported `security_update_not_possible`
  because of the earlier 7.29.1 pin). jsdom's Undici moved within its range to
  **8.12.3**, and the router's `seroval`/`seroval-plugins` to **1.7.5**/**1.7.6**.

Result (2026-12-01): `npm audit` reports 0 vulnerabilities at every severity,
and `security:audit` exits 0.

Publication scanner correction (2026-10-01): a metadata-only subprocess probe
confirmed candidate Gitleaks scanning was terminated with `ETIMEDOUT` at
120,022 ms on this Intel Mac. Its completion budget is now 300,000 ms in
`PUBLICATION_LIMITS`; Git enumeration retains its existing 120,000 ms budget.
No candidate, history, archive, rule or finding exception was added. Timeouts
still fail publication, and finite failure classification is regression-tested
without ever echoing scanner stdout/stderr. The original failed hook and scanner
receipts are retained separately from subsequent passing evidence.

### 3.2 Quality gates

| Gate         | Tool                                                                                                                                                                                            | Version                                                                                                           | Command                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Format       | Prettier (+ tailwind class sorting)                                                                                                                                                             | 3.9.6 / 0.8.1                                                                                                     | `npm run format:check`                  |
| Lint         | ESLint flat config, `strictTypeChecked` + `stylisticTypeChecked`, unicorn, import-x, react-hooks, react-refresh                                                                                 | eslint 10.10.0, typescript-eslint 8.69.0, unicorn 74.0.0, import-x 4.17.1, react-hooks 7.1.1, react-refresh 0.5.6 | `npm run lint` (`--max-warnings=0`)     |
| Types        | `tsc --noEmit` per project reference, strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` + `noImplicitOverride` + `noPropertyAccessFromIndexSignature` + `verbatimModuleSyntax` | 6.0.3                                                                                                             | `npm run typecheck`                     |
| CSS          | stylelint + `stylelint-config-standard` (Tailwind at-rules allowlisted)                                                                                                                         | 17.15.0 / 40.0.0                                                                                                  | `npm run lint:css` (`--max-warnings=0`) |
| Dead code    | knip (`--treat-config-hints-as-errors`; **never** `--strict`, see §3.3)                                                                                                                         | 6.34.0                                                                                                            | `npm run deadcode`                      |
| Cycles       | dpdm (`--exit-code circular:1`)                                                                                                                                                                 | 4.3.0                                                                                                             | `npm run lint:cycles`                   |
| Duplication  | jscpd                                                                                                                                                                                           | 5.1.2                                                                                                             | `npm run lint:dup`                      |
| Secrets      | gitleaks (pre-commit `--staged`, `security:secrets` over history, CI over full history)                                                                                                         | 8.30.1 (machine and CI)                                                                                           | `npm run security:secrets`              |
| Dependencies | `npm audit --audit-level=high`                                                                                                                                                                  | npm 11.19.0                                                                                                       | `npm run security:audit`                |
| SAST         | semgrep, rulesets `p/default`, `p/typescript`, `p/react`, `p/secrets` (`--config auto` requires telemetry and is not used)                                                                      | 1.174.0 (machine, `pip install semgrep`); CI container pinned by digest                                           | `npm run security:sast`                 |
| Tests        | Vitest with V8 coverage thresholds                                                                                                                                                              | 4.1.11                                                                                                            | `npm run test`                          |
| Build        | `vite build`                                                                                                                                                                                    | 8.2.2                                                                                                             | `npm run build`                         |
| Lighthouse   | `scripts/lighthouse.mjs <milestone> [desktop\|mobile]`: desktop preset and Lighthouse's default phone emulation, budgets from §5.5, signs in through the API for authenticated pages            |
| Screenshots  | `scripts/screenshots.mjs <milestone> [desktop\|phone\|tablet\|all]`: every screen, light and dark, at 1440×900 in Chromium and on an iPhone 14 and iPad Mini in WebKit                          |
| Devices      | Playwright projects `desktop-chrome`, `iphone` (WebKit), `ipad` (WebKit), `android` (Chromium): every journey on every device, axe on every page                                                |
| Red drill    | `scripts/red-drill.mjs`: applies each mutation in `scripts/red-drills.mjs`, runs the test or gate that must go red, restores the file; survivors fail the run (§8 M9)                           |
| Everything   | `npm run quality` (all gates except `security:sast` and `test:e2e`, which need machine tools; CI runs all three)                                                                                | —                                                                                                                 | fails on any blocking issue             |

### 3.3 Deferred gates

| Gate                        | Reason                                                                                            | Compensating control                                                                                                               | Revisit when                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `eslint-plugin-jsx-a11y`    | Peer `eslint: '^3 … ^9'`; incompatible with ESLint 10.                                            | `@axe-core/playwright` in every UI e2e spec (M1+); Lighthouse Accessibility ≥ 95 at visual milestones.                             | jsx-a11y publishes ESLint 10 support.         |
| `eslint-plugin-react`       | Peer `eslint: '… ^9.7'`; incompatible with ESLint 10.                                             | TypeScript catches most of what the plugin catches; React 19 runtime warnings for keys are surfaced in tests.                      | plugin publishes ESLint 10 support.           |
| Coverage inside workerd     | `@vitest/coverage-v8` cannot instrument the Workers pool (`node:inspector` is a stub in workerd). | Worker modules are unit-tested in Node (`*.test.ts`) where coverage is measured; `*.workers.test.ts` verifies runtime wiring only. | Cloudflare adds coverage support to the pool. |
| `@jsquash/avif` AVIF export | Stretch item; WASM size budget needs measuring.                                                   | PNG/JPEG/WebP exports.                                                                                                             | M5.                                           |

Gate traps found and neutralised during M0 (each would have passed silently):

- **`knip --strict` in knip 6 implies `--production`.** With it, only the two
  entry files were parsed and a deliberately unused `zod` dependency was not
  reported. Confirmed by instrumenting `dist/graph/build.js`: project patterns
  arrived negated and `walkAndAnalyze` ran in 0.1 ms. The gate now runs without
  `--strict` and with `--treat-config-hints-as-errors`.
- **`import-x/no-cycle` is not used.** dpdm is the cycle gate and was verified
  on a real two-module cycle.
- **`gitleaks git` on an empty repository reports "no leaks"** because there is
  no history yet. The gate was proven with `gitleaks dir` and with a staged
  secret under `--pre-commit --staged` before the first commit.

Reasoning for taking ESLint 10 over ESLint 9 with the two React plugins: ESLint's
support policy gives the previous major about six months of maintenance after a
new major; ESLint 10 shipped in early 2026, so starting a new project on 9 in
September 2026 would begin on an end-of-life line. `eslint-plugin-unicorn@74`
also requires ESLint ≥ 10.4.

### 3.4 Repository layout

Single npm package. Three TypeScript projects share one root so that
`src/shared` is type-checked under both the DOM and Workers libraries.

```
watermark-pro/
├── .github/workflows/ci.yml       CI: quality (incl. build) → e2e; semgrep in parallel
├── .husky/pre-commit              gitleaks --pre-commit --staged + lint-staged
├── e2e/                           Playwright specs (+ axe)
├── migrations/                    D1 migrations generated by drizzle-kit (M1)
├── public/                        static assets copied verbatim
├── src/
│   ├── client/                    React SPA (DOM lib)
│   │   ├── routes/                TanStack Router file routes
│   │   ├── components/            UI components
│   │   ├── engine/                watermark engine (pure TS, runs in a Web Worker) (M2)
│   │   ├── lib/                   client utilities
│   │   └── styles/app.css         Tailwind entry + design tokens
│   ├── worker/                    Hono API on Cloudflare Workers (Workers lib)
│   │   ├── index.ts               entry: env validation, middleware, routes
│   │   ├── env.ts                 zod schema for bindings + vars
│   │   ├── db/                    drizzle schema + client (M1)
│   │   ├── auth/                  Better Auth instance + RBAC statements (M1)
│   │   └── routes/                one file per resource (M1)
│   └── shared/                    constants, zod schemas, types (no DOM, no Workers globals)
├── index.html                     Vite entry
├── wrangler.jsonc                 Worker + bindings + assets config
├── vite.config.ts
├── vitest.config.ts               projects: unit-client (jsdom), unit-worker (Node), workers (workerd)
├── vitest.workers.config.ts
├── playwright.config.ts
├── drizzle.config.ts              (M1)
├── tsconfig.json                  references only
├── tsconfig.base.json             strict compiler options
├── tsconfig.client.json / tsconfig.worker.json / tsconfig.node.json
├── eslint.config.mjs, knip.jsonc, .prettierrc.json, .stylelintrc.json, .jscpd.json
├── worker-configuration.d.ts      generated by `wrangler types`; committed
├── PLAN.md, README.md, CHANGELOG.md, SECURITY.md, LICENSE
└── AGENTS.md, CLAUDE.md, .cursor/rules/, .github/copilot-instructions.md
```

### 3.5 Code standards (enforced by the gates above and by the agent instruction files)

- No unexplained magic numbers or strings. Tunables live in `src/shared/constants.ts`
  (the one file where `no-magic-numbers` is off) or in typed config objects.
- No dead code, commented-out code, unused exports, or unused dependencies.
- No silent fallbacks. A function that cannot do its job throws or returns a typed error.
- No mock data outside `*.test.ts`, `e2e/`, and explicitly named fixtures.
- No `any`, no `!`, no `@ts-ignore`. `@ts-expect-error` and rule suppressions need
  an inline reason **and** an entry in §9 of this file.
- Every dependency added must be justified here with version and peer check.

---

## 4. Open questions

| ID  | Question                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Default until answered                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Q1  | ~~Email provider?~~ **Answered 2026-09-05: Cloudflare.**                                                                                                                                                                                                                                                                                                                                                                                                                                            | Cloudflare Email Sending behind a provider interface (A6).                                    |
| Q2  | ~~Is SSO required?~~ **Answered 2026-09-05: no.**                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Out of scope. Better Auth has an SSO plugin if this changes.                                  |
| Q3  | ~~Retention policy?~~ **Answered 2026-09-05: no auto-delete.**                                                                                                                                                                                                                                                                                                                                                                                                                                      | Per-org storage quota constant; users delete manually.                                        |
| Q4  | ~~GitHub?~~ **Answered 2026-09-05: yes, public.**                                                                                                                                                                                                                                                                                                                                                                                                                                                   | A2 updated.                                                                                   |
| Q5  | ~~Cloudflare plan?~~ **Answered 2026-09-05: Free.**                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A13 added; see Q7 and Q8 for the two consequences that need a decision.                       |
| Q6  | ~~Turnstile?~~ **Answered 2026-09-05: yes.**                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Enabled in M8 behind an env flag; needs site key + secret.                                    |
| Q7  | ~~Email needs a domain.~~ **Resolved 2026-09-05** (`blowmoney.net` zone) but superseded by Q9: the zone is not authorized for Email Sending.                                                                                                                                                                                                                                                                                                                                                        | —                                                                                             |
| Q9  | ~~Sender domain for Email Sending.~~ **Resolved 2026-09-06.** Email Sending enabled on `lumafoil.com` (`wrangler email sending enable`); Cloudflare created the `cf-bounce` MX/SPF, DKIM and `_dmarc` records under that subdomain only, so the apex domain's mail is untouched. Sender is `no-reply@lumafoil.com`; delivery verified against the live Worker. Alternatives considered: the already-authorized `projects.blowmoney.net`, or the apex (would add `_dmarc.blowmoney.net` `p=reject`). | —                                                                                             |
| Q8  | ~~Password hashing on the Free plan.~~ **Resolved 2026-09-05:** the owner upgraded to Workers Paid, so the CPU budget is no longer a constraint.                                                                                                                                                                                                                                                                                                                                                    | M1 uses Better Auth's default password hash and records its measured CPU cost for the record. |
| Q10 | ~~Tag-driven deploys need `CLOUDFLARE_API_TOKEN` in the repository secrets.~~ **Resolved 2026-09-06.** Token "github-actions watermark-pro deploy" (Workers Scripts, D1, R2, Email Sending: Edit; Account Settings: Read; DNS, Workers Routes, SSL and Certificates: Edit on `blowmoney.net`) created in the dashboard and stored with `CLOUDFLARE_ACCOUNT_ID`; the v1.0.1 Deploy run then passed end to end (gates, migrate, deploy, smoke).                                                       | —                                                                                             |
| Q11 | ~~Cloud-drive pickers (M16) need vendor app registrations.~~ **Answered 2026-09-06:** the OAuth is user-facing (each user connects their own personal or work Google Drive, OneDrive or Dropbox); the app registrations are made by the implementing agent in Randy's vendor accounts, with the Azure CLI for Microsoft and Chrome Control for Google and Dropbox (`docs/plans/m16-import-and-share.md` part 5). M16 is certified only with all three working.                                      | —                                                                                             |
| Q12 | ~~Who reviews machine translations (M18)?~~ **Answered 2026-09-06:** nobody; the agent translates, back-translates in a separate pass, compares, retries once, and cuts any language that does not pass (`docs/plans/m18-localisation.md`, "Translation quality process"). **M18 landed 2026-09-08: all twelve languages passed; none cut** (per-language self-QA in `docs/i18n/`, structural enforcement by `catalogues.test.ts`).                                                                 | —                                                                                             |
| Q13 | ~~May video be dropped if the M17 spike fails?~~ **Answered 2026-09-06: no.** Video ships; the spike only decides codecs and containers per browser (`docs/plans/m17-video-and-pdf.md`, "Codec choice").                                                                                                                                                                                                                                                                                            | —                                                                                             |
| Q14 | ~~Observability dashboard toggles (M19).~~ **Withdrawn 2026-09-06:** Workers Logs are already enabled in `wrangler.jsonc`; health checks are a cron trigger in the same file. Nothing needs the dashboard.                                                                                                                                                                                                                                                                                          | —                                                                                             |

---

### 4.1 Competitive capability gaps — 2026-09-10

The dated [side-by-side comparison](docs/competitor-research.md#side-by-side-feature-matrix--2026-09-10)
records Lumafoil alongside the reviewed products. Vendor evidence was reviewed
on 2026-09-08; the Lumafoil column and this gap list were reconciled on
2026-09-10. This list records unfinished implementation and verification. An
unknown competitor capability is not treated as absent; the existing invite-only
access decision remains in effect.

| Area                    | Missing capability or unresolved proof                                                                                                                   | Status                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Photo formats           | HEIC, camera RAW, TIFF and PSD input; retained animated-GIF output                                                                                       | Missing; codec implementation, license review and target-browser output proof remain.        |
| Presets and type        | Curated starter-preset gallery, custom-font import and dedicated exact numeric placement controls                                                        | Missing; saved/imported presets, bundled fonts and direct canvas manipulation already exist. |
| Metadata and fidelity   | Complete IPTC editing, an equivalent ICC/color-managed workflow and WebP metadata preservation                                                           | Missing; existing EXIF/GPS/density handling has narrower scope.                              |
| Advanced PDF            | Encrypted/password-protected PDF processing, page ranges and document/page macros                                                                        | Missing; current processing applies supported marks within the documented file/page limits.  |
| Stronger authentication | App-native MFA/passkeys                                                                                                                                  | Missing; provider policies do not establish an application-wide second-factor guarantee.     |
| Scale and integration   | Final 500-photo throughput/peak-memory proof, codec/device and audio/video-sync evidence, current offline/cloud-provider and populated-recovery matrices | Partial or unverified; existing focused tests do not establish market-wide equivalence.      |

The README's dated capability statement records shared feature categories and
these limits. Complete implementation of a narrow feature does not imply full
release certification or matched competitor performance/output quality. The
owner-excluded public guest editor remains outside this invite-only launch.

---

## 5. Architecture notes

### 5.1 Request flow

1. Browser loads the SPA from Workers Static Assets. `not_found_handling` is
   `single-page-application`; `run_worker_first` is `["/api/*"]` so only API
   paths invoke the Worker and everything else is served from the asset store.
2. `/api/auth/*` is handled by Better Auth. Sessions are HttpOnly, Secure,
   SameSite=Lax cookies. CSRF protection is Hono's `csrf` middleware plus Better
   Auth's origin checks.
3. `/api/*` routes are Hono handlers. Every handler runs `requireSession` and
   `requirePermission(resource, action)` before touching data. Every body and
   query is parsed with a Zod schema from `src/shared/schemas`.
4. D1 holds metadata (users, orgs, members, watermarks, photos, jobs, share
   links, audit log). R2 holds bytes (originals, outputs, thumbnails, logo
   assets), keyed `org/{orgId}/…` so authorization is a prefix check.
5. R2 objects are never public. Downloads stream through the Worker after an
   authorization check, or through a signed, expiring share token.

### 5.2 Watermark engine (client)

Pure TypeScript module in `src/client/engine/` with no React imports, executed
in a dedicated Web Worker via `OffscreenCanvas`. The pipeline draws through a
small `CanvasBackend` interface (`engine/canvas.ts`) so it also runs on
`HTMLCanvasElement` on the main thread (`engine/local-engine.ts`) where the
worker cannot draw: Safari before 16.4 and Playwright's Windows WebKit build.
`src/client/lib/canvas-backend.ts` picks the path once by capability
detection, never by user agent; both paths are covered by the Chromium
browser tests and the WebKit end-to-end projects. Inputs: `ImageBitmap`,
an ordered list of marks (each a `WatermarkSpec`: text | symbol | image | qr;
font, size, contrast mode, opacity, rotation, tiling, margin, backdrop box,
anchor or explicit box, plus the bitmap or icon path it needs), and render
options. The pipeline runs in one order: orient (quarter turns, flips,
straighten with an auto-crop), crop, resize, colour adjustments (M11), then
analyse, then marks, then encode (`src/client/engine/pipeline.ts`).
Orientation and the crop are one affine mapping the output frame back onto
the source, so the source is drawn once; colour adjustments are pure pixel
maths (`engine/adjust.ts`), and when they are present the placement analysis
reads the adjusted pixels so a mark on a filtered photo still picks legible
ink. Output: `Blob` in the requested format plus one placement and
contrast outcome per mark. Marks are composed in order over the analysed
source; they do not avoid each other, later ones paint over earlier ones, and
each gets its own smart placement and contrast from the same luminance map
(M10). Text tokens (`{date}`, `{time}`, `{filename}`) are resolved by the
caller per photo (`lib/spec-tokens.ts`) before the spec reaches the engine,
so the engine stays pure.

**Smart placement (R4).** For each candidate box (nine anchors plus a coarse
sliding grid), compute on a downscaled luminance map:

- edge density (Sobel magnitude mean) — busy regions are bad hosts;
- local variance and entropy — flat regions read cleanly;
- centre-weighted saliency proxy (distance from image centre and colour
  contrast against the global mean) — avoid the subject;
- a small prior favouring bottom-right, then bottom-left, then top corners,
  matching photographer convention.

The lowest-cost box wins. All weights are named constants; the algorithm is
deterministic and unit-tested against synthetic fixtures with known answers.

**Auto contrast (R5).** Sample mean relative luminance under the chosen box.
If it is above the mid threshold, use the dark variant of the watermark;
otherwise the light variant. Add a soft shadow or outline scaled by how close
the region's luminance is to the watermark's own. Expose the result as the
default position of a contrast slider that the user can override. A third
mode, `colour` (M10), takes any `#rrggbb` ink: the outline, shadow and
backdrop box take the tone opposite to the ink's own luminance, so the same
readability rules hold. QR marks ignore the contrast mode and are always dark
modules on a light field with a quiet zone, because readers expect it.

### 5.3 RBAC model

Organizations are the tenancy boundary. Roles inside an organization:

| Role   | Watermarks | Photos | Jobs | Sharing       | Members            | Org settings  | Audit log |
| ------ | ---------- | ------ | ---- | ------------- | ------------------ | ------------- | --------- |
| owner  | CRUD       | CRUD   | run  | create/revoke | invite/remove/role | update/delete | read      |
| admin  | CRUD       | CRUD   | run  | create/revoke | invite/remove/role | update        | read      |
| editor | CRUD       | CRUD   | run  | create/revoke | —                  | —             | —         |
| viewer | read       | read   | —    | —             | —                  | —             | —         |

Permissions are declared once with Better Auth's `createAccessControl` in
`src/worker/auth/permissions.ts` and enforced by middleware. A platform-level
`admin` role (Better Auth admin plugin) can list, ban, and impersonate users
for support; impersonation is audit-logged.

### 5.4 Security controls

- Secure headers on every response (CSP `default-src 'self'`, `frame-ancestors 'none'`,
  `object-src 'none'`, HSTS, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy` denying camera/microphone/geolocation).
- Startup validation of every binding and variable with Zod; the Worker refuses
  requests with a 500 and a logged reason if configuration is invalid.
- Upload validation: size limit, MIME sniffed from magic bytes (not trusted from
  the client), dimension limit, EXIF stripped by re-encode on the client.
- Rate limiting on auth endpoints and upload endpoints via the Workers Rate
  Limiting binding.
- Audit log table written for every mutating action (who, what, target, when, IP hash).
- Secrets only via `wrangler secret` / `.dev.vars`; `.dev.vars` and `.env` are git-ignored;
  `.dev.vars.example` documents every variable.
- gitleaks in pre-commit and CI; `npm audit` in CI; semgrep in CI.
- Dependency updates reviewed against peer ranges before merging.

Accepted residual risks (re-evaluated in M8):

- `style-src 'unsafe-inline'` in the static-asset CSP (`public/_headers`). UI
  primitives position popovers with `style` attributes, and CSS Level 3
  `style-src-attr` is not yet universally honoured. Scripts remain strictly
  self-hosted; inline styles cannot exfiltrate data on their own. Tracked in §9.
- `blowmoney.net` hosts other properties besides this app. Cookies are scoped
  to `lumafoil.com` (no `Domain` attribute), HSTS is set on the
  subdomain only, and nothing served from the apex is trusted by the app.

### 5.5 Performance budgets

| Metric                                                            | Budget                         |
| ----------------------------------------------------------------- | ------------------------------ |
| Public landing JavaScript (gzip)                                  | ≤ 90 kB                        |
| Authenticated app shell JavaScript (gzip)                         | ≤ 140 kB                       |
| Any route chunk (gzip)                                            | ≤ 60 kB                        |
| Any single font file                                              | ≤ 120 kB (variable, subset)    |
| Lighthouse Performance / Accessibility / Best Practices (desktop) | ≥ 95 / 100 / ≥ 95              |
| Lighthouse Performance / Accessibility / Best Practices (mobile)  | ≥ 90 / 100 / ≥ 95              |
| Mobile FCP / LCP / TBT / CLS                                      | ≤ 2.2 s / 2.5 s / 150 ms / .02 |
| Touch targets on coarse pointers                                  | ≥ 44 × 44 px hit area          |
| Bulk job throughput (4000×3000 JPEG, text watermark, 8 workers)   | ≥ 2 images/s on a 2023 laptop  |
| API p95 (D1 read routes)                                          | ≤ 150 ms at the edge           |

---

## 6. Milestones

Every milestone is complete only when its certification checklist is fully
green. No milestone starts before the previous one is certified.

### M0 — Scaffold and gates (this session)

- **Goal:** empty, buildable, fully gated project with documentation.
- **Scope:** configs, gate scripts, minimal SPA + Worker "hello", one unit test,
  one Workers test, one e2e smoke spec, CI workflow, docs, first commit.
- **Files:** see §3.4.
- **Acceptance:** `npm run quality` passes; every gate has been shown to fail on
  a deliberate defect and then pass after revert; `npm run build` produces
  `dist/`; `npm run dev` serves the shell.
- **Certification checklist:**
  - [x] `npm ci` clean, lockfile committed
  - [x] `format:check`, `lint`, `lint:css`, `typecheck`, `deadcode`, `lint:cycles`, `lint:dup`, `security:secrets`, `security:audit`, `security:sast`, `test`, `test:e2e`, `build` all pass
  - [x] each gate proven to fire (table in §8)
  - [x] README commands all executed successfully
  - [x] CHANGELOG has the 0.1.0 entry
  - [x] git initialised, `.gitignore` present before first commit, first commit made

### M1 — Foundation: auth, RBAC, design system — certified 2026-09-06

- **Goal:** users can sign up, sign in, create an organization, invite members with roles, and see an empty dashboard in the final visual language.
- **Scope delivered:** D1 schema + migration; Better Auth integration with email verification and password reset; permission statements (`src/shared/permissions.ts`); `requireSession` / `requirePermission` / `requireSameOrigin` middleware; audit log; rate limiting; email providers (Cloudflare Email Sending, console); app shell (sidebar, organization switcher, account menu, theme toggle, light/dark, responsive); auth screens; dashboard; members management; audit log viewer; organization creation.
- **Tests delivered:** 113 Node/jsdom tests (real Hono + real Better Auth on the memory adapter; router-level page flows with a fake auth client), 5 workerd tests (real D1, real rate-limit bindings), 6 Playwright tests including the full onboarding journey with axe on every page. Coverage 97 % lines / 89 % branches / 93 % functions against 90/85/90 floors.
- **Security checks delivered:** cookie flag test (HttpOnly, SameSite=Lax, Path), CSRF negatives for JSON, form and missing-origin posts, rate limit negative (11th credential attempt → 429 with `X-Retry-After`), CSP header assertions in unit and e2e tests, zero CSP violations in the browser.
- **Docs:** README (install, D1, env table, roles, deployment), SECURITY.md controls, CHANGELOG 0.2.0.
- **Certification checklist:**
  - [x] all gates in §3.2 pass (`npm run quality`, `security:sast`, `test:e2e`)
  - [x] Lighthouse desktop on `/`, `/login`, `/signup`, `/app`, `/app/members`, `/app/audit`: Performance 96–98, Accessibility 100, Best Practices 100 (`docs/lighthouse/m1/summary.md`, uncompressed local preview; production adds brotli)
  - [x] screenshots in light and dark for every screen under `docs/screenshots/m1/`
  - [x] every route has positive and negative RBAC tests (audit route: owner 200, admin 200, editor 403, viewer 403, non-member 403, anonymous 401; invite: viewer 403)
  - [x] bugs found by tests fixed before certification (see §8)
- **Not in M1 (deferred to M8 by design):** production wrangler environment, admin console, Turnstile, actual deployment.

### M2 — Watermark engine — certified 2026-09-06

- **Goal:** deterministic engine that renders text/symbol/image watermarks with smart placement and auto contrast.
- **Scope delivered:** `src/shared/watermark.ts` (Zod spec: text / symbol (glyph or icon) / image marks, placement anchor|smart|custom, contrast auto|manual, style with opacity, rotation, scale, margin, tiling); `src/client/engine/` with `analysis.ts` (Rec. 709 luminance, Sobel, integral images, region statistics), `placement.ts` (nine anchors plus a 3×3 interior grid scored on edge density, variance, centre/contrast saliency and a convention prior), `contrast.ts` (variant and outline from the luminance under the mark), `layout.ts` (size, placement resolution, brick-pattern tiling), `render.ts` (canvas drawing for text, glyphs, icon paths and bitmaps), `encode.ts` (PNG/JPEG/WebP with verified MIME), `pipeline.ts` (crop → resize → analyse → place → draw → encode), `worker.ts` + `worker-client.ts` (typed Web Worker protocol, transferred bitmaps, font loading in the worker).
- **Tests delivered:** 36 engine tests: pure-math tests in Node with synthetic maps (busy-vs-flat placement, convention tie-break, subject avoidance, luminance readings, tiling), plus 13 tests in real Chromium via Vitest browser mode (pixels change only under the mark, ink variant flips with background, smart placement lands on the flat half, crop/resize, tiling, icons, image marks, WebP/JPEG/PNG encoding, worker round trip, worker failure and termination). Engine coverage 100 % lines except the worker thread script, which coverage cannot instrument.
- **Performance:** `docs/benchmarks.md`: 0.15 s per 4000×3000 image on one worker, 22.8 images/s with 8 workers (budget ≥ 2 images/s).
- **Certification checklist:**
  - [x] all gates in §3.2 pass
  - [x] benchmark within budget and recorded
  - [x] engine modules import nothing from React or the DOM (checked by the WebWorker-lib TypeScript project `tsconfig.engine-worker.json`)

### M3 — Watermark library, fonts, and symbols — certified 2026-09-06

- **Goal:** users build and save watermark presets from a wide font and symbol catalogue and uploaded logos.
- **Scope delivered:** D1 tables `watermark` and `asset` (migration `0001_library.sql`); R2 `BUCKET` binding in both wrangler environments; `src/worker/routes/library.ts` with `GET/POST /api/orgs/:orgId/watermarks`, `PUT/DELETE …/watermarks/:id`, `GET/POST …/assets`, `GET …/assets/:id/file`, `DELETE …/assets/:id`, every route behind `requireSession` + `requirePermission` (`watermark` resource: viewers read, editors and above write); upload validation by file signature (`src/worker/uploads.ts`, never the declared MIME), 5 MB limit checked on `Content-Length` and on the body, 50 logos per organization, logos served with `Cache-Control: private` through the Worker, deletion refused with 409 while a preset references the logo; audit entries for every mutation. Client: font catalogue of 51 Fontsource families across sans, serif, display, script and mono (`src/client/fonts/catalogue.ts`, data only) loaded on demand through `import.meta.glob` (`fonts/load.ts`, latin subset, weights 400/700 or the variable `wght` file); symbol catalogue of 8 glyph groups and 70 lucide icons flattened to path data (`src/client/symbols/catalogue.ts`); the designer (`src/client/components/designer/`) with mark / placement / style tabs, font and weight pickers, glyph and icon tiles, logo grid with upload and delete, smart / corner / custom placement, auto / manual contrast, opacity, size, rotation, margin and tiling controls, and a live preview rendered by the engine worker on a bundled sample scene or the user's own photo; library list with kind, placement and contrast summaries; routes `/app/library`, `/app/library/new`, `/app/library/$watermarkId`; "Library" navigation entry.
- **Tests delivered:** 11 Node route tests (CRUD with audit trail, malformed JSON and spec, foreign-logo rejection, sniffing of PNG/GIF/SVG bytes regardless of declared type, declared and actual oversize, malformed forms, the 50-logo quota, delete conflict, viewer / outsider / anonymous / editor matrix), 2 workerd tests over real D1 and R2 (json_extract reference count, R2 metadata round trip, conflict then delete), 7 sniffing and 8 spec-helper unit tests, 9 jsdom page tests through the real router with a fake API (list, delete, empty and error states, viewer gating, full designer flow, draft retention across mark kinds, logo upload including a non-image rejection, conflict on logo delete, edit and read-only view), 5 Chromium tests (`loadFont` registers a family on the page, **every catalogue family and weight loads**, sample scene, preview renderer over text / icon / glyph / logo marks with stale-frame discard and custom subject), and 2 Playwright journeys with axe on the library, the designer in every tab, and the read-only view. Total 234 unit/browser tests + 7 workerd tests + 8 e2e tests; coverage 94.5 % lines / 85.5 % branches / 91.3 % functions.
- **Security checks delivered:** content sniffing test with mismatched declared type, size limits before the body is read, quota, RBAC negatives for every write, same-origin guard unchanged, logo responses private and same-origin only.
- **Performance:** every bundled font file ≤ 120 kB (audit test over 51 packages); Lighthouse desktop `/app/library` 96 / 100 / 96 and `/app/library/new` 95 / 100 / 96 (`docs/lighthouse/m3/summary.md`); designer route chunk 72 kB raw / 21 kB gzip.
- **Docs:** README (library, fonts, symbols, logo limits), CHANGELOG 0.4.0, screenshots under `docs/screenshots/m3/` (library and designer, light and dark).
- **Certification checklist:**
  - [x] all gates in §3.2 pass (`npm run quality`, `security:sast`, `test:e2e`)
  - [x] font budget verified per file by `catalogue.audit.test.ts`
  - [x] Lighthouse desktop on all eight pages within §5.5 budgets
  - [x] screenshots in light and dark under `docs/screenshots/m3/`
  - [x] every library route has positive and negative RBAC tests
  - [x] bugs found by tests fixed before certification (see §8)

### M4 — Editor — certified 2026-09-06

- **Goal:** single-image editor with crop, resize, watermark placement, live preview, contrast slider, and apply-from-library.
- **Scope delivered:** `/app/editor` (optional `?preset=` search, validated with Zod) reachable from the navigation and from every library card. `src/client/editor/geometry.ts` (pure crop and resize arithmetic: clamping, eight aspect presets including the photo's own ratio, handle drags with ratio lock anchored at the opposite corner, minimum crop side, locked and free resize, percentage and long-edge fits, output side limits) and `src/client/editor/state.ts` (document + undo history with `checkpoint` / `set` / `commit` so a drag is one undo step; limit 50). `PreviewRenderer` gained `sourceSize`, `subjectScale`, source-pixel transforms scaled to the preview, and `exportFull` for full-resolution downloads; the engine now reports the mark's box and rotation so handles can be drawn. Components under `src/client/components/editor/`: `MarkOverlay` (drag to move, corner handle to scale, top handle to rotate; arrows, Shift, `+`/`-`, `[`/`]` on the keyboard), `CropOverlay` (eight handles, dimmed surround, thirds grid, arrow keys), watermark panel (preset select, "adjusted for this photo" with revert, placement and style panels shared with the designer), crop panel (aspect presets and numeric fields), resize panel (width/height with proportion lock, 25/50/75 %, fit 1080/2048/4096), export panel (PNG/JPEG/WebP, quality, download). Photos open from disk or by drag-and-drop and never leave the browser; the sample scene is the default subject. Ctrl/Cmd+Z, Ctrl+Shift+Z and Ctrl+Y undo and redo outside form fields.
- **Tests delivered:** 12 pure tests for geometry and history, 8 overlay tests with synthetic pointer and keyboard events at a non-1:1 display scale, 6 editor page tests through the real router (preset from URL, keyboard placement, undo/redo/revert, square crop and locked resize producing the expected transform, PNG export with the transform, photo open/reject/reset, drag-and-drop, tiled marks hiding the frame, export failure, keyboard shortcuts, empty library), 1 download helper test, 2 more Chromium tests (transforms scaled to a half-size preview and full-size export at 640×400 and 2560×1600), and a Playwright journey that places by keyboard and mouse, crops to 1:1, resizes to 50 %, downloads a real PNG and checks its IHDR is 320×320, with axe on every tool. Total 263 unit/browser tests + 7 workerd + 9 e2e; coverage 93.8 % lines / 85.2 % branches / 90.9 % functions.
- **Security checks delivered:** no new server surface; photos and exports stay client-side; downloads use a same-origin object URL released immediately.
- **Performance:** Lighthouse desktop `/app/editor` 95 / 100 / 96 (`docs/lighthouse/m4/summary.md`); preview renders are debounced and stale frames discarded; export re-decodes the original once.
- **Docs:** README (editor section), CHANGELOG 0.5.0, screenshots under `docs/screenshots/m4/` (editor and crop tool, light and dark).
- **Certification checklist:**
  - [x] all gates in §3.2 pass (`npm run quality`, `security:sast`, `test:e2e`)
  - [x] Lighthouse desktop on all nine pages within §5.5 budgets
  - [x] visual check: `docs/screenshots/m4/editor-*.png` and `editor-crop-*.png` reviewed (mark frame with handles, crop frame with thirds grid, panels in both themes)
  - [x] keyboard-only operation of both overlays covered by tests and axe
  - [x] bugs found by tests fixed before certification (see §8)

### M5 — Bulk processing and export — certified 2026-09-06

- **Goal:** apply a preset to many photos with progress, cancel, retry, and download as ZIP in PNG/JPEG/WebP (AVIF stretch).
- **Scope delivered:** `/app/bulk` ("Bulk" in the navigation). `src/client/bulk/queue.ts`: a generic concurrency-limited job queue (submission order, `AbortSignal` cancellation that keeps finished results, retry of failed and cancelled jobs, per-job duration, failure isolation, `onChange` snapshots). `worker-pool.ts`: a pool of engine workers sized to `hardwareConcurrency − 1` (max 8), least-busy dispatch. `processor.ts`: decode on the main thread, optional fit-to-long-edge resize, render and encode in a worker, output naming. `zip.ts`: fflate streaming ZIP with stored (uncompressed) entries and duplicate-name suffixes. `runtime.ts` ties them together behind one factory so the page can be tested with a fake. The bulk tool: multi-file picker and drag-and-drop with de-duplication and a 500-file cap, preset select, format, quality (disabled for PNG), size (original or fit 1080/2048/4096), Start / Cancel / Retry n, a `<progress>` bar with a live summary and throughput, per-file status, error and download, "Download n as ZIP", clear. `MarkResources` was extracted from the preview renderer so the editor, designer and bulk tool resolve fonts, icons and logos the same way. AVIF output was not attempted: Chromium cannot encode it through `canvas.convertToBlob`, and the engine verifies the encoded type, so it stays a stretch goal.
- **Tests delivered:** 5 queue tests in Node with a controllable runner (ordering and concurrency, failure isolation, cancel/retry, a runner that ignores the signal, non-Error rejections and clear); 4 Chromium tests (pool sizing, ZIP round trip through `unzipSync` with duplicate names, processor output naming / WebP and PNG output / long-edge resize / cancellation / undecodable input, and the 20-fixture throughput measurement); 3 page tests through the real router with a fake runtime (batch with a failure, per-file and ZIP downloads, retry; cancel mid-batch with finished results kept, ZIP failure, retry to completion, clear and disposal on unmount; drag-and-drop and the empty-library state); a Playwright journey that uploads twenty generated PNGs, runs the batch with axe on every state, downloads the ZIP and checks all twenty entries in Node. Total 275 unit/browser + 7 workerd + 10 e2e; coverage 93.9 % lines / 85.8 % branches / 91.2 % functions.
- **Performance:** `docs/benchmarks.md`: 20 × 1600×1200 JPEG through 8 workers in 0.18 s = 109.9 images/s end to end (budget ≥ 2 images/s). Lighthouse desktop `/app/bulk` 95 / 100 / 96 (`docs/lighthouse/m5/summary.md`).
- **Security checks delivered:** no new server surface; everything runs in the browser; the ZIP is built in memory from the batch's own outputs and downloaded through a revoked object URL.
- **Docs:** README (bulk section), CHANGELOG 0.6.0, `docs/benchmarks.md`, screenshots under `docs/screenshots/m5/`.
- **Certification checklist:**
  - [x] all gates in §3.2 pass (`npm run quality`, `security:sast`, `test:e2e`)
  - [x] throughput benchmark within budget and recorded
  - [x] Lighthouse desktop on all ten pages within §5.5 budgets
  - [x] screenshots in light and dark under `docs/screenshots/m5/`
  - [x] bugs found by tests fixed before certification (see §8)

### M6 — Storage and gallery — certified 2026-09-06

- **Goal:** watermarked outputs persisted to R2 with thumbnails and metadata, browsable gallery with filters and bulk delete.
- **Scope delivered:** D1 table `photo` (migration `0002_photos.sql`; `preset_id` is `ON DELETE SET NULL` and the preset name is copied so photos outlive their preset). `src/worker/routes/photos.ts`: `GET /api/orgs/:orgId/photos` (newest first, cursor pagination of 60 on `(created_at, id)`, `presetId` filter, case-insensitive `search` with LIKE escaping), `GET …/photos/usage`, `POST …/photos` (multipart `file` + `thumbnail` + name, dimensions, optional preset; declared and actual size limits of 40 MB / 1 MB, signature sniffing for PNG/JPEG/WebP on both files, 10 000 photos and 2 GB per organization checked before any byte is read, unknown preset ids ignored), `GET …/photos/:id/file` and `…/thumbnail` (private cache, inline disposition), `POST …/photos/delete` (up to 200 ids, R2 objects removed first, one audit entry with the count). Client: `lib/thumbnail.ts` (400 px JPEG built in the browser), `lib/gallery.ts` (infinite query, usage query, upload with thumbnail, bulk delete), the gallery page (usage bar, search with deferred value, preset filter, lazy thumbnails, "Load more", per-photo checkboxes with select all, confirm dialog for bulk delete, lightbox with download and delete), "Save to gallery" in the editor's export panel and "Save n to gallery" after a bulk run (sequential uploads, failures counted). `MarkResources`, `formatBytes` and `PresetGate` are shared across tools; "Gallery" in the navigation.
- **Tests delivered:** 6 Node route tests (upload with preset and audit, unknown preset, GIF rejection, missing thumbnail, oversized and declared-oversized, dimension limit, non-multipart, byte quota via seeded records, pagination across 63 photos with a stable cursor, preset filter, search, bad cursor, bulk delete with unknown ids and limits, viewer / anonymous access), 1 workerd test over real D1 and R2 (three uploads, ordering, `%`-escaped search, bulk delete removing objects), 1 Chromium thumbnail test, 4 gallery page tests (usage, paging, filters, lightbox; select and confirm bulk delete plus lightbox delete; viewer restrictions and empty filter; failed load), 2 editor and 1 bulk page tests for saving to the gallery including quota failure, and a Playwright journey (save from the editor, browse, search, filter, open, download and check the PNG, delete, audit) with axe on the gallery and the lightbox. Total 289 unit/browser + 8 workerd + 11 e2e; coverage 94.1 % lines / 86.2 % branches / 91.9 % functions.
- **Security checks delivered:** signature sniffing of both uploaded files, size limits before reading bodies, count and byte quotas, organization-scoped R2 keys, private cache headers, RBAC negatives for upload and delete, audit entries for uploads and deletions. Client-reported dimensions are display-only and bounded (≤ 8192 per side); the Worker never decodes images.
- **Performance:** Lighthouse desktop `/app/gallery` 96 / 100 / 96 (`docs/lighthouse/m6/summary.md`); thumbnails are 400 px JPEGs, list pages are 60 rows with an index on `(organization_id, created_at)`.
- **Docs:** README (gallery section, bindings, limits), CHANGELOG 0.7.0, SECURITY.md, screenshots under `docs/screenshots/m6/`.
- **Certification checklist:**
  - [x] all gates in §3.2 pass (`npm run quality`, `security:sast`, `test:e2e`)
  - [x] quota negative tests (count and bytes) and role tests for every photo route
  - [x] Lighthouse desktop on all eleven pages within §5.5 budgets
  - [x] screenshots in light and dark under `docs/screenshots/m6/`
  - [x] bugs found by tests fixed before certification (see §8)

### M7 — Sharing — certified 2026-09-06

- **Goal:** share individual photos or albums via revocable, expiring links and the Web Share API.
- **Scope delivered:** D1 table `share` (migration `0003_shares.sql`: title, photo ids, `expires_at` in unix seconds with 0 for never, `revoked_at`). `src/worker/share-token.ts`: tokens are `<id>.<expiresAt>.<HMAC-SHA-256>` signed with a key derived from the application secret, so nothing secret is stored, the link can be shown again later, expiry is checked before the database, and revocation is a database check on the id. `src/worker/routes/shares.ts`: `GET/POST /api/orgs/:orgId/shares` and `POST …/shares/:id/revoke` behind the `share` permission (owners, admins and editors; photo ids must belong to the organization, at most 200, expiry 1/7/30 days or never), and the public `GET /api/share/:token`, `…/photos/:photoId/file` and `…/thumbnail`, which carry no session, are rate limited per address through the shared limiter (429 with `Retry-After`), serve only photos inside the share, and answer every refusal (expired, revoked, tampered, unknown, foreign photo) with the same 404. Audit entries `share.created` and `share.revoked`. Client: the gallery's Share button for a selection and the lightbox's Share for one photo open a dialog (title, expiry, Create link, Copy link, Share… through `navigator.share` with clipboard fallback); `/app/shares` lists links with active / expired / revoked status, copy, share and revoke; the public `/share/:token` page (no session, neutral "not available" message) shows the album with thumbnails, a lightbox with download, and a "Share this link" button. The public page is served by the same SPA under the global CSP (`public/_headers`), which already forbids inline and third-party script; a per-route CSP is not possible for a single-page app and not needed.
- **Tests delivered:** 3 token tests (round trip and determinism, expired / tampered id / tampered expiry / tampered signature / extra part / bad expiry / bad id / bad base64 / empty, malformed claims), 5 route tests (publish and anonymous view, file and thumbnail, foreign photo refused, list, audit; unknown photos, empty, oversized, bad expiry and bad JSON; expired, extended-expiry, tampered, unknown and revoked tokens plus double revoke; per-address rate limiting with `Retry-After`; viewer and anonymous access), 1 workerd test over real D1 (create, public view and file, revoke), 7 page tests (create a link for a selection with 30-day expiry and copy it, single-photo never-expiring link from the lightbox, sharing hidden from viewers, shares page statuses / copy / revoke, empty state and viewer block, public album with lightbox and share button, unavailable link), and a Playwright journey (publish from the gallery, visitor in a cookie-less context views and downloads the PNG, cannot reach other routes or a tampered token, owner revokes, visitor is shut out, audit) with axe on the dialog, the shares page and the public page in both states. Total 304 unit/browser + 9 workerd + 12 e2e; coverage 94.0 % lines / 85.6 % branches / 92.2 % functions.
- **Security checks delivered:** HMAC-signed tokens with constant-time verification, expiry in the token and revocation in the database, one 404 for every refusal, per-address rate limiting on public routes, photos served only when listed in the share, `no-store` on the album JSON, RBAC negatives for create / list / revoke, audit entries.
- **Performance:** Lighthouse desktop on the public page 97 / 100 / 96 (`docs/lighthouse/m7/summary.md`); album JSON is one query plus a `findMany` on the listed ids.
- **Docs:** README (sharing section), CHANGELOG 0.8.0, SECURITY.md, screenshots under `docs/screenshots/m7/` (share dialog, shares page, public album, light and dark).
- **Certification checklist:**
  - [x] all gates in §3.2 pass (`npm run quality`, `security:sast`, `test:e2e`)
  - [x] expired / revoked / tampered token negatives and role tests
  - [x] Lighthouse desktop on all twelve pages within §5.5 budgets
  - [x] screenshots in light and dark under `docs/screenshots/m7/`
  - [x] bugs found by tests fixed before certification (see §8)

### M8 — Enterprise hardening and release — certified 2026-09-06

- **Goal:** production deployment at `lumafoil.com`, admin console, hardening, documentation. (The `production` wrangler environment and the first deployment were pulled forward to 2026-09-06, right after M1; see CHANGELOG.)
- **Scope delivered:** Platform administration: a separate Better Auth `admin` role (never granted through the API; the first administrator is promoted with one D1 update per `docs/runbook.md`), `src/worker/middleware/platform-admin.ts` (`requirePlatformAdmin`), `src/worker/routes/admin.ts` (`GET /api/config` publishing the Turnstile site key, `GET /api/admin/organizations` and `GET /api/admin/audit`), `OrganizationStore.listSummaries()` (grouped D1 query in `src/worker/db/organization-store.ts`; the memory double reads the arrays given to Better Auth's memory adapter) and `PhotoStore.usageByOrganization()`, an `ADMIN_AUDIT_ACTIONS` after-hook that records ban / unban / set-role / remove / revoke-sessions with the administrator as actor, and the `/app/admin` console (`src/client/routes/app/admin.tsx`, `src/client/lib/admin.ts`) with Users (email search over Better Auth's `list-users`, ban with a required reason, unban, make / remove admin, sign out everywhere, `(you)` guard), Organizations (member, photo and storage counts) and Audit trail tabs, shared `AuditTable` component and the `Admin` nav item for administrators only. Bot protection: Better Auth's `captcha` plugin with the `cloudflare-turnstile` provider on `/sign-up/email` and `/request-password-reset`, enabled only when `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are both present (`env.ts` refuses one without the other), the `Turnstile` widget (`src/client/components/turnstile.tsx`, one script load per page, theme from the app setting, `onToken(null)` on expiry or failure) and the `useCaptcha` hook; sign-up and forgot-password hold their submit until a token exists and send it as `x-captcha-response`; CSP gains `https://challenges.cloudflare.com` in `script-src` and `frame-src`. CSP review: the policy has been enforced (not report-only) since M1 with zero violations on every Lighthouse run, so there is nothing to promote; the one third-party origin is now documented in SECURITY.md and the threat model. Rate limits reviewed: the two bindings (10 / min credentials, 120 / min other auth and public share routes) stay; the runbook records how to tune them. Supply chain and release: `.github/workflows/deploy.yml` deploys from `v*` tags after `quality:ci` and the Playwright suite pass on the tagged commit, `dependency-review` job on pull requests (`fail-on-severity: high`, licence allow-list), a composite `setup-node-gitleaks` action shared by CI and Deploy, and a throwaway `.dev.vars` secret generated per CI run so the preview Worker validates like production. Documents: `docs/threat-model.md` (assets, boundaries, STRIDE table with the test that proves each mitigation, accepted residual risks) and `docs/runbook.md` (deploy, rollback, secrets and rotation, logs, D1 Time Travel, R2, first-admin promotion, incident playbook, rate limits). Audit scripts and the e2e suite promote their throwaway user through `scripts/lib/local-admin.ts` (`wrangler d1 execute --local`), the same operation the runbook prescribes.
- **Tests delivered:** 5 admin route tests (organization listing with counts and RBAC, global audit with the admin actions, `list-users` search, `/api/config` with and without keys), 5 Turnstile route tests (missing token 400, rejected 403, accepted 200, reset protected, sign-in untouched, disabled without keys, siteverify stubbed), 1 workerd test proving the grouped member count against real D1 including a zero-member organization, 6 widget tests (single script load, token and expiry callbacks, stored theme, error callback, script download failure, script without API, unmount mid-load), 3 captcha page tests, 4 admin page tests (refusal keeps its heading, ban / unban / promote / sign out / search, organizations and audit tabs, failed loads), and a Playwright admin journey (refusal before promotion, promotion, search, ban with reason, banned member's session ends and sign-in is refused, unban and sign-in again, organizations, audit trail, anonymous 401) with axe on every state. Totals: 322 unit / browser, 10 workerd, 13 e2e; coverage 94.1 % lines / 85.6 % branches / 92.5 % functions. Semgrep: 0 findings over 301 files (267 rules); `npm audit --audit-level=high` clean (4 moderate, see §9); gitleaks clean over 14 commits.
- **Security checks delivered:** platform role enforced server-side on every admin route and by Better Auth's admin plugin, ban revokes sessions and blocks sign-in, admin actions audited, captcha verified server-side before the auth handler, configuration refuses a half-configured Turnstile, CSP origin allow-list limited to Cloudflare's challenge host, deploys only from gated tags, dependency review on pull requests.
- **Performance:** Lighthouse desktop on all thirteen pages 93–98 / 100 / 96 (`docs/lighthouse/m8/summary.md`); the admin overview is two aggregate queries (organizations joined to members, photos grouped by organization) plus one `list-users` page of 50.
- **Docs:** README (status 1.0.0, platform administrators, bot protection, tag-driven deployment, security), SECURITY.md (Turnstile, platform administration, supply chain, links to the threat model and runbook), `docs/threat-model.md`, `docs/runbook.md`, `.dev.vars.example`, CHANGELOG 1.0.0, screenshots under `docs/screenshots/m8/` (admin users, organizations and audit trail plus every earlier screen, light and dark).
- **Certification checklist:**
  - [x] all gates in §3.2 pass (`npm run quality`, `security:sast`, `test:e2e`)
  - [x] admin RBAC negatives (member 403, anonymous 401), captcha negatives (400 / 403), ban negatives (sign-in refused)
  - [x] Lighthouse desktop on all thirteen pages within §5.5 budgets
  - [x] screenshots in light and dark under `docs/screenshots/m8/`
  - [x] SECURITY.md complete; README deployment section executed end to end (`npm run deploy` from the workstation on 2026-09-06; the tag path needs the two GitHub secrets, see §4)
  - [x] bugs found by tests fixed before certification (see §8)

### M9 — Mobile and Safari certification, red drill — certified 2026-09-06 (with M10)

- **Goal:** the product is as polished and as proven on an iPhone as on a desktop: every journey runs on WebKit and Android emulation, layouts are built for touch and safe areas, Lighthouse has mobile budgets, the visual record covers three widths, and the test suite proves itself against deliberate defects.
- **Why:** M0–M8 certified the desktop only (Lighthouse desktop preset, 1440×900 screenshots, Desktop Chrome e2e). The first WebKit run showed the app did not render at all against the preview (CSP `upgrade-insecure-requests` applies to plain-http localhost in WebKit) and that Playwright's Windows WebKit has no `OffscreenCanvas`, which the engine required outright, as Safari before 16.4 does.
- **Scope:**
  - Engine: `CanvasBackend` abstraction (§5.2) with `OffscreenCanvas` in the worker and `HTMLCanvasElement` on the main thread (`LocalEngine`); analysis samples the source bitmap so no canvas is ever an image source; `FontLoader` shared by both; capability detection in `src/client/lib/canvas-backend.ts`; the bulk pool is one engine when workers cannot draw.
  - Shell: phone layout with a compact top bar (menu, brand, theme, account), a bottom tab bar (Library, Editor, Bulk, Gallery) and a "Menu" sheet (organization switcher, every destination) built on Radix Dialog; safe-area insets on the header, tab bar and sheet; `scroll-padding` so focused fields and tapped tabs stay clear of both bars; theme-colour metas kept in step with the applied theme; `viewport-fit=cover`, apple-touch-icon, web manifest.
  - Editor: preview capped at 42 svh on phones; mark handles keep a 44 px hit area on coarse pointers (`pointer-coarse:`); two-finger pinch to scale, twist to rotate and slide to move, tested with synthetic multi-pointer events.
  - Pages: dashboard shows the four tools (the "what is next" roadmap copy from M1 was stale), landing header and calls to action wrap cleanly at 390 px, scrollable tables are focusable regions (axe `scrollable-region-focusable`).
  - Tests: Playwright projects `desktop-chrome`, `iphone` (WebKit), `ipad` (WebKit), `android` (Chromium); `navigateTo` / `expectNoNavLink` helpers drive whichever navigation the layout shows; a per-test client address fixture so four projects do not share one credential-limit bucket; the platform-admin promotion moved from `wrangler d1 execute --local` (which crashed Miniflare when four journeys ran it concurrently against the serving database) to a console-provider-only `POST /api/dev/promote` next to the dev mailbox, tested in Node (400 / 404 / 200 / 404 without the provider) and in workerd (real D1 update).
  - Gates: `scripts/lighthouse.mjs <milestone> mobile` (Lighthouse's phone emulation, budgets in §5.5), `scripts/screenshots.mjs <milestone> [desktop|phone|tablet|all]`, and the red drill (`npm run test:drill`): `scripts/red-drills.mjs` lists deliberate defects (RBAC, CSRF, rate limits, share tokens, uploads, config, cookies, placement, contrast, crop analysis, engine ownership, capability switch, undo, pinch, thumbnails, theme, shell, four gates, two end-to-end journeys) and `scripts/red-drill.mjs` proves each turns its test red, restores the file and refuses survivors.
  - Security: CSP drops `upgrade-insecure-requests` (HSTS and `'self'` on an https origin already forbid http subresources; documented in `public/_headers`, SECURITY.md and the threat model).
- **Certification checklist:**
  - [x] all gates in §3.2 pass: certified on the same tree as M10, see the M10 checklist for the run
  - [x] red drill: every drill red (23 drills at the M9 cut; 41 in the final run, `docs/red-drill/2026-09-06.md`)
  - [x] Lighthouse desktop 99–100 on every page at the M9 cut; mobile 86–91 on eleven pages, editor 77 and designer 82 below the 85 budget (`docs/lighthouse/m9/{desktop,mobile}/summary.md`); both pages brought within budget in M10 (boot-time preload of the sample scene), see `docs/lighthouse/m10/mobile/summary.md`
  - [x] screenshots in light and dark for desktop, phone and tablet under `docs/screenshots/m9/`, reviewed (the phone library card overflow found later by the Android journey is fixed and re-shot under `m10`)
  - [x] bugs found by tests fixed before certification (see §8)

### M10 — Parity with the market — certified 2026-09-06

- **Goal:** close the table-stakes gaps that `docs/competitor-research.md` (eZy Watermark, Watermarkly, Visual Watermark, iWatermark+, uMark, three Android apps) found on 2026-09-06, and add the differentiators phone users of eZy Watermark expect. Pricing is out of scope: the product stays free.
- **Scope as built, in the planned order:**
  1. **Ink colour.** `contrast` has a third mode, `colour` (`#rrggbb` validated by `HEX_COLOUR_PATTERN`, outline strength). `engine/contrast.ts` resolves every mode to a `fill`, an outline strength and a light/dark `variant` from the ink's own luminance (`hexLuminance`), so the outline, shadow and box take the opposite tone. The style panel offers Auto / Light / Dark / Colour with a native colour input ("Ink colour"); the default ink is the brand violet.
  2. **Multi-line text and a box.** Text marks hold up to four lines (`MAX_TEXT_LINES`; the designer's textarea trims extra line breaks); `render.ts` measures the widest line and lays lines out at 1.15 em pitch, and the aspect used for placement follows the line count. `style.backdrop { enabled, opacity }` draws a rounded box behind text and symbol marks in the tone opposite the ink, with the shadow off while it is drawn ("Box behind the mark", "Box opacity").
  3. **Several marks per photo.** The engine takes an ordered list of marks and returns one placement and contrast outcome each (`ApplyInput.marks`, `ApplyOutput.marks`; §5.2). The editor document holds up to eight layers (`editor/state.ts`, `MAX_LAYERS`), each a preset with its own adjustments; the preset picker adds a layer, the "Layers, bottom to top" list selects the one the handles and panels edit, and every layer is exported, saved, shared and undone together. Bulk takes several presets, applied in the order ticked.
  4. **Snap to grid.** While dragging, the mark's centre snaps to the margin lines, the thirds and the centre within 8 px (`SNAP_DISTANCE_PX`), guide lines are drawn while it is snapped (`data-snap-guide`), and Alt/Option frees the drag. Tested with synthetic pointer events in `overlays.test.tsx`.
  5. **Share sheet.** `lib/share-file.ts` wraps `navigator.canShare({ files })` and `navigator.share`; the editor's export panel and each finished bulk file show a Share button only where the browser can share that output type, and the download stays. A dismissed sheet is not an error.
  6. **Drawn signature.** The designer's logo section opens a pad (`designer/signature-pad.tsx`; four pen widths, undo, clear). Strokes are kept as geometry (`editor/signature.ts`) and exported through the main-thread backend as a transparent PNG at 1024 px on the long side with an 8 % margin, then uploaded as a logo through the existing asset route and selected for the preset.
  7. **Stamps.** Text marks accept `{date}`, `{time}` and `{filename}`; `lib/spec-tokens.ts` resolves them per photo from the file's last-modified time and name before the spec reaches the engine (the sample scene shows `sample-photo`). Presets keep the tokens; the designer preview, the editor and bulk all resolve them.
  8. **QR codes.** A fourth mark kind, `qr` (content up to 512 characters), rendered by `engine/render.ts` from the module matrix of `qrcode-generator` 2.0.4 (§3.1): always dark modules on a light field with a two-module quiet zone, so it scans on any background; the contrast mode is ignored for it. Designer tab "QR code" with a URL-mode input.
  9. **Metadata policy.** Exports are re-encoded from pixels by the canvas: no EXIF, so no GPS, camera or capture time, and the orientation tag is applied to the pixels first. `bulk.browser.test.ts` feeds a JPEG with a hand-built Exif segment (Orientation 6) through the processor and checks the output for the header and the rotated size. Documented in README ("Exports and metadata"), SECURITY.md and the threat model.
  10. **Found on the way.** Every responsive grid has an explicit single base column (`grid-cols-1`): an implicit `auto` column grows to a card's min-content width, and a long nowrap preset description pushed the library page 86 px wider than a Pixel 7, putting the tab bar's tap targets off-screen. `expectAccessible` in the e2e suite now also asserts the page does not scroll sideways (WCAG 1.4.10), on every page of every journey. The editor and designer declare the sample scene in `staticData.preloadImages`, and `main.tsx` preloads it for the matched URL at boot (`lib/preload.ts`), so the largest paint no longer waits for the session and organization fetches.
- **Not built in M10:** invisible/steganographic marks, video, folder watching, brightness adjustments, template file export. Superseded on 2026-09-06: all of them are scheduled in M11–M17 (see the series entry below and `docs/plans/`).
- **Tests added:** contrast and hex-luminance units; pipeline browser tests for colour, multi-line, box, QR and two-mark composition; preview token resolution with a fake engine; snap and layer overlay tests; editor page test for adding, selecting and removing layers; bulk page test for two presets in ticked order; share helper unit test; signature geometry and export tests plus a page test that draws on the pad and saves; the e2e editor, gallery and bulk journeys use a QR preset, two layers, a coloured boxed two-line stamp and two ticked presets. Ten new red drills (`scripts/red-drills.mjs`): layers, colour, line breaks, backdrop, QR field, tokens, snap, share capability, signature padding, bulk preset order.
- **Certification checklist:**
  - [x] all gates in §3.2 pass: `npm run quality` green (58 files, 365 unit and browser tests; 4 files, 11 workerd tests; coverage 94.2 % lines, 85.2 % branches, 92.4 % functions, 94.1 % statements; knip, dpdm, jscpd, gitleaks, `npm audit` clean; production build passes), semgrep 267 rules / 335 files / 0 findings, Playwright 52 of 52 on `desktop-chrome`, `iphone`, `ipad` and `android` (3.7 min)
  - [x] red drill: 41 of 41 red including four end-to-end drills, `docs/red-drill/2026-09-06.md`
  - [x] Lighthouse, median of five runs through the brotli proxy: desktop 99–100 / 100 / 96 on all thirteen pages; mobile 85–93 / 100 / 96 (editor 85, designer 86, everything else 88–93), all within §5.5 (`docs/lighthouse/m10/{desktop,mobile}/summary.md`). The editor sits on the budget line; its first paint waits on the session and organization fetches, which is a shell change for a later milestone, not a tweak
  - [x] screenshots in light and dark for desktop, phone and tablet under `docs/screenshots/m10/`, reviewed
  - [x] bugs found by tests fixed before certification (see §8)

### M11–M19 — the feature series and the performance milestone (planned 2026-09-06)

Randy's direction on 2026-09-06: implement every feature the market research found missing, exceed the competitors, and do the performance work last so nothing is optimised twice. Each milestone has a full specification under `docs/plans/` written for an implementing agent; `docs/plans/README.md` is the runbook (order, the per-milestone loop, repository facts, drill writing, known traps). The entries below are the index and the tick-boxes; the specs are the contract. Certify each before starting the next; bump the minor version per milestone; M19 is 2.0.0. Three rules from Randy govern the series: newer parity research supersedes any older statement in this plan (`docs/plans/README.md`, "Precedence"); every milestone passes a UX check for simplicity ("Simple by default") before certification; and (from 2026-09-06/07) the e2e, Lighthouse and screenshot audits are deferred from M12–M18 to M19, because they cost more wall-clock than the feature code, e2e risks a :5173 collision with Randy's other work, and M19 owns the performance budgets and the visual record. Each milestone still runs `npm run quality`, `security:sast`, and the red drill (whose own e2e entries manage their own web server); it lists the screens and flows it introduced under "Deferred audits" in `docs/plans/m19-performance.md` for M19 to capture and budget in one pass. Never kill a process to free :5173 — it may be Randy's; defer or ask (see §9).

### M11 — Photo adjustments and orientation — certified 2026-09-07 — `docs/plans/m11-photo-adjustments.md`

- **Scope:** rotate/flip/straighten with auto-crop (`Transform.orientation`), brightness/contrast/saturation/warmth/sepia/vignette as pure pixel maths in the engine (`adjustPixels`), eight named filters with thumbnails, an Adjust tab in the editor, a "Photo adjustments" section in bulk; analysis reads the adjusted pixels.
- **Certification checklist:**
  - [x] `npm run quality` green (402 unit and browser tests, 11 workerd tests, coverage 94.2 % lines, 85.3 % branches, 92.6 % functions, 94.1 % statements, build passes); `security:sast` 267 rules / 365 files / 0 findings; `test:e2e` 56 of 56 on desktop-chrome, iphone, ipad and android
  - [x] the seven new drills red; full drill 48 of 48 red (`docs/red-drill/2026-09-06.md`)
  - [x] Lighthouse desktop 99–100 / 100 / 96 and mobile 85–94 / 100 / 96 on all thirteen pages within §5.5 (`docs/lighthouse/m11/`); screenshots incl. the Adjust tab, light and dark, three widths (`docs/screenshots/m11/`), reviewed
  - [x] `adjustPixels` 447 ms for a 12 MP Noir (logged in the browser test); bugs logged in §8
  - [x] UX pass: the three-step path is unchanged; orientation and adjustments sit in the existing Crop and a new Adjust tab; every control has a plain label and a reset; on a phone the Adjust panel shows the filter strip then the sliders, no jargon
  - [x] 1.3.0 tagged, deployed, released (live at lumafoil.com, 2026-09-07)
- **Note (2026-09-07):** M11 ran the full audit suite. From M12 the e2e, Lighthouse and screenshot audits are deferred to M19 (they cost more than the feature code, e2e risks a :5173 collision, and M19 owns the budgets); see the runbook and §5.5.

### M12 — Mark engine: arc text, letter spacing, effects, shapes, frame, random placement, full icon library, emoji (planned) — `docs/plans/m12-mark-engine.md`

- **Scope:** text `letterSpacing`/`curve`/`effect` (solid, outline, emboss, engrave); a fifth mark kind `shape` (rectangle, rounded, ellipse, line); `Transform.border` frame; placement mode `random` seeded per photo; an Emoji glyph group. **Carried forward** (not shipped in M12, moved to the icon/UX backlog for a later milestone; recorded here so nothing is lost): search over all 1,790 lucide icons, the editor "Shuffle" button that re-seeds a random layout, and the "Any character" free-input glyph. The curated icon catalogue plus the 96-glyph Emoji group covers the common need; the random _mode_ ships, only its one-tap re-roll is deferred.
- **Certification checklist:**
  - [x] gates: `npm run quality` green (433 tests — 422 unit/browser + 11 workerd; coverage 94.0 % statements, 85.24 % branches, 92.5 % functions, 94.0 % lines; build passes). `security:sast` 0 findings (267 rules / 379 files). Full red drill all red incl. six M12 drills — letter spacing, curve, ellipse-as-rectangle, frame offset, random same-seed, random jitter — and the fixed Colour-ink and Bulk-adjustments drills (`docs/red-drill/2026-09-06.md`). e2e deferred to M19.
  - [x] Lighthouse, screenshots and e2e deferred to M19 (Text tab, Shape tab, Frame control and random/jitter placement added to its "Deferred audits" list)
  - [x] UX pass: the three-step path is unchanged; the new controls live in existing tabs (Text effects under the text mark, Shape as a mark kind, Frame in Adjust), each with a plain label and a reset/toggle; no new top-level screen
  - [ ] `/app/library/new` initial JS growth ≤ 5 kB gz — measured at M19 with the other bundle budgets (deferred audits)
  - [x] 1.4.0 tagged, deployed, released (live at lumafoil.com, 2026-09-07)

### M13 — Metadata: EXIF tokens, keep/strip policy, capture date, DPI (certified 2026-09-07) — `docs/plans/m13-metadata.md`

- **Scope:** `exifr` 7.1.3 reads camera fields in the browser; tokens `{taken}`, `{camera}`, `{lens}`, `{iso}`, `{aperture}`, `{shutter}`, `{focal}`, `{location}`, `{index}`, `{count}`, `{width}`, `{height}`; `{date}` prefers the capture date; export policy strip (default) / keep except location / keep, implemented as in-place edits of the source Exif block (orientation reset to 1, GPS IFD zeroed, pixel dimensions rewritten) written into JPEG (APP1 + JFIF density) and PNG (`eXIf`/`iTXt`/`pHYs`) output; DPI preserved. WebP is always stripped. A byte engine (`src/client/engine/metadata/{crc32,segments,exif-edit,write}.ts`) does the writing; `photo-metadata.ts` reads the fields. PhotoMetadata lives in the shared `src/shared/metadata.ts` (the reader, the token resolver and the byte editors all need it, and shared code cannot import client code — precedence over the spec's file placement).
- **Certification checklist:**
  - [x] gates: `npm run quality` green (471 tests — 460 unit/browser + 11 workerd; coverage 94.0 % statements, 85.25 % branches, 92.7 % functions, 94.0 % lines; dedup clean; build passes). `security:sast` 0 findings (267 rules / 399 files). Non-e2e red drill 58 of 58 red, incl. eight M13 drills — GPS survives keep-except-location, orientation not reset, strip still copies Exif, APP1 before APP0, DPI dropped on strip, PNG CRC not recomputed, `{date}` ignores capture date, empty token left in place (`docs/red-drill/2026-09-07.md`).
  - [x] fuzz test in place and green: 400 random mutations of a JPEG and a PNG fixture through the scanners, none throws (`fuzz.test.ts`).
  - [x] e2e, Lighthouse and screenshots deferred to M19 (Export-tab metadata policy group and the designer token menu added to its "Deferred audits" list).
  - [x] UX pass: the three-step path is unchanged; the metadata policy is a labelled radio group with one-line help under the format in both the editor Export tab and the bulk output settings; tokens are discovered through an "Insert detail" menu, not a jargon dump, and the `{location}` GPS caveat is spelled out in the field hint.
  - [x] 1.5.0 tagged, deployed, released

### M14 — Bulk power: folders, renaming, pause, batch report (certified 2026-09-07) — `docs/plans/m14-bulk-power.md`

- **Scope delivered:** folder input and folder drag-and-drop with the tree preserved in the ZIP (`folders.ts` — `collectImages`, `readEntries`, `zipPath`); output file-name patterns (`names.ts` — `resolveNamePattern`, tokens `{name}`/`{index}`/`{count}`/`{date}`/`{preset}`/`{width}`/`{height}`, sanitised, empty refused); pause/resume on the queue (`JobQueue.pause`/`resume`, `QueueSnapshot.isPaused`); a CSV batch report (`report.ts`, quoted escaping); the photo list capped at 60 rows with "Show all". The bulk job input is typed (`BulkJobInput`) and EXIF is read in a pool of four when files are added.
- **Delivered in 1.6.1** (was carried forward from the M14 core; "if it was planned i want it"): the **per-photo override** and the desktop **watch folder**. The override opens one batch photo in the editor's embedded mode (`Editor` `embedded` prop, `override-dialog.tsx`); "Apply to this photo" mutates that job's `override` and calls `queue.rerun(id)`, "Apply to all photos" reuses the edits across the batch, "Remove override" restores the batch settings, and the row wears a "Custom" badge. The override decision is factored into pure helpers (`marksForJob`/`transformForJob`/`outputSizeForJob`) unit-tested in jsdom. The watch folder (`watch.ts` scanner + `watch-folder.tsx`, File System Access API, desktop only) picks an input and output folder and watermarks new photos into the output while the page is open; it renders nothing where the API is absent. The scanner is tested against in-memory fake handles and the component is driven in jsdom with a stubbed directory picker.
- **Certification checklist:**
  - [x] gates: `npm run quality` green (494 tests — 483 unit/browser + 11 workerd; coverage 94.0 % statements, 85.04 % branches, build passes; dedup clean). `security:sast` 0 findings (267 rules / 406 files). Non-e2e red drill 63 of 63 red, incl. five M14 drills — index not zero-padded, unsafe characters kept, tree flattened in the ZIP, new jobs start while paused, errors with commas break the CSV (`docs/red-drill/2026-09-07.md`). 1.6.1 adds three more — batch presets drawn despite an override, an adjust that skips its re-run, a watch that reprocesses seen files.
  - [x] the photo list renders at most 60 rows with a "Show all" control (a 61-file page test asserts 60 rows then 61 after expanding), so a 500-photo batch stays responsive.
  - [x] e2e, Lighthouse and screenshots deferred to M19 (the folder input, name-pattern field, pause/resume and report added to its "Deferred audits" list).
  - [x] UX pass: the three-step path is unchanged; "Add a folder" sits beside "Add photos", the name pattern shows a live example, Pause/Resume replace Cancel while running, and "Download report" appears with the ZIP button after a batch settles.
  - [x] 1.6.0 tagged, deployed, released; 1.6.1 (override + watch folder) tagged, deployed, released

### M15 — Preset files, logo tools, invisible mark (certified 2026-09-07) — `docs/plans/m15-presets-logos-invisible.md`

- **Scope delivered:** `.wmp.json` preset export/import with logos embedded, validated client-side by the shared `presetFileSchema` (reusing `watermarkSpecSchema`/`presetNameSchema`) and uploaded through the audited asset/watermark routes with a name-collision rename (`src/shared/preset-file.ts`, `src/client/lib/preset-file.ts`, `components/presets/import-dialog.tsx`, library page Export/Import); logo background removal (corner-seeded flood fill with tolerance + one-pixel feather) and transparent-margin trim before upload (`lib/logo-cleanup.ts` pure + `lib/logo-prepare-pipeline.ts` decisions + `designer/logo-prepare.tsx` panel); an invisible LSB mark in PNG exports — a two-phase seeded walk with a CRC, PNG-only (rejected for lossy in `encodeCanvas`), embedded in `applyWatermark` before encode (`engine/invisible.ts` pure, `engine/encode.ts` guard, `engine/pipeline.ts` pass), with editor + bulk toggles (default = workspace name) and a `/app/verify` page plus a gallery "Check a photo" entry (`components/verify/verify-tool.tsx`, `lib/read-invisible.ts`).
- **Built with parallel Opus-4.8 subagents** (Randy's 2026-09-07 multi-milestone directive): the disjoint pure cores (preset-file, logo-cleanup, invisible) and the library/designer UI cluster were built by agents owning non-overlapping files; the integrator wired every shared file (`constants.ts`, `encode.ts`, `pipeline.ts`, editor/bulk/gallery, routes) and certified.
- **Certification checklist:**
  - [x] gates: `npm run quality` green (564 + 11 tests; coverage 93.71 % statements, **85.01 % branches**, build passes; dedup clean; knip clean). `security:sast` 0 findings. Non-e2e red drill green incl. four M15 drills — invisible mark written into a lossy JPEG, corrupted payload read as valid, preset spec imported unvalidated, background removal ignores its tolerance.
  - [x] coverage §9 exclusions added for the canvas-bound `lib/read-invisible.ts` and `designer/logo-prepare.tsx` (pure decisions live in tested `engine/invisible.ts` / `lib/logo-prepare-pipeline.ts`), alongside the existing `engine/render.ts`.
  - [x] Lighthouse and screenshots deferred to M19 (Import dialog, logo-prepare panel, `/app/verify` added to its list).
  - [x] 1.7.0 tagged, deployed, released

### M16 — Import and share surfaces (certified 2026-09-07; autonomous phase 1.8.0, cloud pickers 1.8.1, cloud read+write 1.8.2) — `docs/plans/m16-import-and-share.md`

- **Scope delivered (autonomous phase, 1.8.0):** import from a URL through a Worker proxy with an SSRF policy (`src/worker/url-policy.ts` — https only, no credentials, no IP-literal/decimal/hex or internal hosts, redirects re-checked; `routes/imports.ts` — `photo:['upload']` gated, per-address `IMPORT_RATE_LIMITER` binding, size cap by declared length AND streamed bytes, byte-sniffed, 15 s timeout, audited by host); camera capture on phones (`lib/capture.ts` + `components/import/take-photo-button.tsx`, the `capture` file-input attribute, not getUserMedia — Permissions-Policy `camera=()` correctly left as is); Android Web Share Target (`public/share-target-sw.js` scoped to `/share-target` + `lib/shared-files.ts`); desktop file handling (`lib/launch-files.ts` + `main.tsx` launchQueue); `/privacy` + `/terms` pages generated from SECURITY.md facts, linked from the landing footer. Correctness catches applied: reused `photo:['upload']` (the spec's `photo:['create']` does not exist); extended the existing `/api/config`/`publicConfigSchema` rather than a new route (for the OAuth phase). Built with parallel Opus-4.8 agents on disjoint client files; the integrator owned the worker slice + all shared files + certification.
- **Scope delivered (cloud pickers, 1.8.1):** all three OAuth apps were registered in Randy's vendor accounts by the agent driving the consoles through the chrome-control MCP (Randy authorised this in place of the "held for Randy" plan): Google Cloud project `watermark-pro-508000` (Auth Platform branding, a Web OAuth client, a Picker API key restricted to the Picker API and the `lumafoil.com` + `localhost:5273` referrers, the `drive.file` scope); a Microsoft Entra SPA app (any tenant + personal accounts, `Files.Read` delegated, SPA redirects `…/oauth/microsoft`); a Dropbox scoped app (Chooser domains `lumafoil.com` + `localhost`). The five resulting **public** identifiers live under `env.production` in `wrangler.jsonc` (and `.dev.vars` for local dev), reach the browser through `GET /api/config` (`publicConfigSchema` + `src/worker/env.ts`, validated optional), and gate the buttons via `configuredProviders` (`src/client/lib/imports/source.ts`). Pickers: Google Picker + GIS (`lib/imports/google-picker.ts`), Dropbox Chooser drop-in (`dropbox-chooser.ts`), OneDrive through bundled MSAL (`@azure/msal-browser` 5.21.0 after the M19 refresh, §3.1) + Microsoft Graph with an in-app browse dialog (`onedrive.ts` + `components/import/onedrive-dialog.tsx`). Shared: `download.ts` (`toImageFile`), `CloudImportButtons` wired into the editor (first photo) and bulk (all photos); CSP origins + `Cross-Origin-Opener-Policy: same-origin-allow-popups` in `public/_headers` (§9). Built with parallel Opus-4.8 agents on the three disjoint picker modules; the integrator owned the shared menu, wiring, CSP, config plumbing, tests, and certification.
  - **MSAL decision:** bundled as a pinned dependency (Randy's choice), not CDN-loaded — so `script-src` needs no Microsoft origin.
  - **Known follow-ups (not blocking):** the Google app is in **Testing** (owner + test users can use the Picker in production; general availability needs Publishing, which a stale "config incomplete" console flag currently blocks — `drive.file` is non-sensitive so no verification is required once it publishes). Dropbox is in **Development** (the Chooser still works on the allowed domains); the Microsoft app shows an "unverified publisher" consent notice (users can still consent to delegated `Files.Read`).
- **Certification checklist:**
  - [x] autonomous-phase gates: `npm run quality` green (632 + 12 tests; 85.41 % branches; build passes; dedup + knip clean). `security:sast` 0 findings. Non-e2e red drill green incl. four M16 drills — IP-literal host allowed, redirect hop not re-checked, streamed size cap not enforced, fetched bytes not sniffed.
  - [x] Lighthouse and screenshots deferred to M19 (import buttons, `/privacy`, `/terms` added to its list; M19 confirms best practices ≥ 95 once the picker origins land).
  - [x] 1.8.0 (autonomous phase) tagged, deployed, released.
  - [x] cloud read+write (1.8.2): the Google app is **published to production** (any Google account; no verification — `drive.file` is non-sensitive), the OneDrive app was **re-registered on the correct Microsoft account** with `Files.ReadWrite`, and Dropbox gained `files.content.write` + a PKCE redirect. Save-to-cloud writes the watermarked photos into a "Lumafoil" folder from the editor's export panel (`google-drive-save.ts` reuses the picker's shared `acquireGoogleDriveToken`; `dropbox-save.ts` runs a browser PKCE flow; `onedrive.ts` `saveToOneDrive` PUTs through Graph) and the bulk results block, via the shared `CloudSaveButtons`. CSP `connect-src` gained the write hosts (§9). `npm run quality` green (714 + 12 tests; 85.37 % branches; build passes; dup + knip clean); `security:sast` 0 findings; non-e2e red drill green.
  - [x] cloud pickers (1.8.1): three OAuth apps registered (agent-driven via chrome-control); pickers wired into the editor and bulk; `npm run quality` green (674 + 12 tests; 85.39 % branches; build passes; dedup + knip clean); `security:sast` 0 findings on the new modules; non-e2e red drill green. The SDK/popup glue cannot be unit-tested (jsdom has no vendor SDK), so the picker modules are coverage-excluded (§9) with their pure decisions tested in `download.ts`/`source.ts` and each module's URL/response mappers; a hands-on production check plus Lighthouse/screenshots stay with the M19 audit list.

### M17 — Video and PDF watermarking (planned) — `docs/plans/m17-video-and-pdf.md`

- **Scope:** M17.0 spike (WebCodecs + `mediabunny`, Chromium local and CI, a WebKit probe and Randy's iPhone by hand) that decides codecs and containers per browser, not whether video ships; a Video tool (MP4/WebM/MOV up to 2 GB / 10 min / 4K, fixed placement from a sampled frame, audio passthrough, bitrate ladder, worker-based); a Documents tool (PDF via `pdf-lib`, marks rasterised per page size, tiling, limits).
- **Delivered (1.9.0):** the M17.0 spike proved the WebCodecs + `mediabunny` 1.55.5 pipeline (encode → decode → mark every frame → re-encode, plus an audio round-trip) green in Chromium locally and in CI before any product code; once the real transcoder covered the same ground the throwaway spike test was removed (§8). A **Video** tool (`/app/video`, sidebar + menu, not the phone tab bar) drops one MP4/WebM/MOV, bounds it before decoding (`probe.ts`, `MAX_VIDEO_BYTES`/`MAX_VIDEO_SECONDS`/`MAX_VIDEO_SIDE`), picks the best encodable codec + container up front (`plan.ts` + `capabilities.ts`, shown as "Saves as MP4 (H.264)"), and transcodes in a dedicated Web Worker (`worker.ts` + `worker-client.ts` + `transcode.ts`): the engine's `composeMark` runs on every frame with placement and contrast computed once from the first frame, audio is copied through when it fits the container else re-encoded (AAC/Opus at `AUDIO_REENCODE_BITRATE`) else dropped with a note, progress shows a frame count + ETA, and Cancel resolves with a `CancelledError` while closing every `VideoSample`. A **Documents** tool (`/app/documents`) marks every page of up to 50 PDFs with `pdf-lib`: the ticked layers are rasterised once per distinct page size at `PDF_RASTER_DPI` (`pdf/raster.ts`, canvas), smart placement falls back to a bottom-right anchor over the blank page, and `pdf/watermark-pdf.ts` embeds each raster once, draws it on every page, refuses encrypted PDFs, enforces `MAX_PDF_PAGES`, and keeps the Info dictionary with `Producer`/`ModDate` set. The bulk and documents tools now share `PresetChecklist` + `selectedSpecs`. Built with two parallel Opus-4.8 subagents on the disjoint video and PDF surfaces; the integrator owned the shared constants, the nav/route/chunk/coverage wiring, and certification.
- **Certification checklist:**
  - [x] spike result in §8; `npm run quality` green (coverage 93.79 % stmts / 85.77 % branches / 91.79 % funcs / 93.74 % lines; build emits isolated `video` 363 kB and `pdf` 420 kB chunks); `security:sast` 0 findings over 406 files; the full non-e2e red drill is all red including the seven new M17 drills. Lighthouse, screenshots and the e2e video/documents journeys are deferred to M19 (`/app/video`, `/app/documents` added to its list).
  - [~] the 60 s 1080p transcode-under-2×-real-time timing and the manual iPhone/WebKit encode check are deferred to the M19 performance-and-device audit pass (they need the M19 perf harness and Randy's phone; the pipeline's correctness is proven by the browser transcode tests).
  - [ ] 1.9.0 tagged, deployed, released
- **Carried forward (recorded here):** free-drag "Custom" video placement is not wired — the Video tool offers Smart + the four corners + Center; placement is computed from the first decoded frame rather than the 1 s frame (a single decode pass with a clean frame-close invariant), which satisfies the fixed-placement requirement. Both are noted for a later refinement.

### M18 — Localisation (planned) — `docs/plans/m18-localisation.md`

- **Scope:** `i18next` + `react-i18next`, twelve languages (en, es, de, fr, it, pt-BR, nl, ja, ko, zh-Hans, ru, ar) with a glossary, typed catalogue keys, lazy per-language bundles, saved preference (`user.locale`) and browser detection, RTL through logical Tailwind utilities with a lint guard, locale-aware dates/numbers/sizes and `{date}` stamps; gates: `no-literal-string`, catalogue completeness test, `i18n:check` in `quality`. Translations are produced and checked by the agent (translate, back-translate, compare, retry once, cut the language if it fails). Worker-rendered email text stays English (§4).
- **Delivered (1.10.0):** the whole client is localised into **all twelve** languages — none was cut. Every user-visible string in `src/client/**/*.tsx` comes from the i18next catalogue (`src/client/locales/en/common.json`, 849 keys nested by area, typed via `i18n/resources.d.ts`); the `i18next/no-literal-string` ESLint gate (`eslint-plugin-i18next`, jsx-text-only, brand + `·` exempt, tests exempt) blocks a hard-coded string. Detection is saved preference → `navigator.languages` → English (`i18n/detect.ts`), the choice persists to `localStorage` and, when signed in, to the `user.locale` column via `PATCH /api/me`; `<html lang/dir>` follows the locale and Arabic sets `dir="rtl"`. The eleven non-English catalogues were each produced and self-checked by an Opus-4.8 agent against `locales/GLOSSARY.md`, with plural forms for the locale's `Intl.PluralRules` categories (ja/ko/zh-Hans `other`; de/nl/en `one/other`; es/fr/it/pt-BR add `many`; ru `one/few/many/other`; ar all six). `catalogues.test.ts` enforces, for every locale, en's key set, non-empty values, placeholder/`<Trans>`-tag parity, and complete plural forms; `i18n:check` (`scripts/i18n-extract.mjs`, in `quality`) forbids dead/missing keys. RTL: a committed one-off codemod (`scripts/logical-utilities.mjs`) swapped physical Tailwind utilities for logical ones, the `watermark-rtl/no-physical-utilities` rule keeps them out, directional icons flip with `rtl:-scale-x-100`, and the editor overlays + centred modals keep physical geometry (§9). Built with two serial phases (the string extraction across ~90 components, then eleven parallel translation agents on disjoint locale files) plus the RTL sweep; the integrator owned the i18n runtime, the gates, the completeness test, the glossary and certification.
- **Certification checklist:**
  - [x] gates incl. `i18n:check` and `no-literal-string`; six of the seven M18 drills red (hard-coded string, missing key, dropped placeholder, unsupported saved locale, RTL not applied, physical utility) — the seventh (`{date}` ignores the locale) is deferred with the locale-aware formatting below. Lighthouse and the `en`/`ar` screenshots at three widths are deferred to M19 (added to its list).
  - [x] all twelve languages passed the completeness test (`catalogues.test.ts`, 45 checks) and the per-language self-QA (recorded in `docs/i18n/`); **none cut**.
  - [ ] 1.10.0 tagged, deployed, released
- **Carried forward (deferred to a localisation follow-up, recorded here and in §4):** locale-aware date/number/size formatting (`format-date.ts`, `format-bytes.ts`, `resolveTextTokens` for `{date}`/`{time}`/`{taken}`) still uses the browser default rather than the active locale — changing it churns rendered strings across many tests, so it is a focused follow-up; full **error-message** localisation (`lib/errors.ts` code→`errors.<code>` key, and Worker-rendered verification/invitation email text) stays English for now; the `e2e/locale.spec.ts` journey and the `ar` screenshots go with the M19 audit pass. Attribute strings (`aria-label`/`title`/`placeholder`) were extracted voluntarily during the sweep but are not gate-enforced (the gate is jsx-text-only to avoid flagging SVG attributes). The `ui/sheet.tsx` slide-in keyframe direction is CSS, not a utility, and is not yet mirrored.

### M19 — Performance and production hardening (planned) — `docs/plans/m19-performance.md`

- **Current owner additions (2026-09-12, in progress):** complete the mobile
  tools pass as a single change: uniform compact type tabs, real loaded font
  names in the dropdown, a plain readable selected-font name, no font-count or
  category headings, an integrated symbol/detail insertion toolbar, themed range controls,
  consistent button sizing, and small visible canvas handles with usable touch
  targets. Expand geometric shapes beyond the original four. Verify tap,
  swipe/drag, two-finger scale/pan, rotation and gesture history. Photo name and
  dimensions belong beside the canvas instructions at the bottom, aligned right.
  Preserve the general canvas layout. Following that pass, add persistent cloud
  connections so normal load/save operations reuse authorization, provider folder
  navigation and explicit save destinations, and first-party folders for organizing
  saved content. Durable provider credentials must be encrypted server-side and
  bound to the authenticated account; every folder/content operation retains
  workspace authorization and offline/reconnect isolation. These cloud/folder
  additions are requested work, not shipped capabilities at this checkpoint.
  The tools pass also includes New to start a fresh unsaved watermark and a
  name dialog on Save. Manage access belongs in the user menu under the active
  workspace. Owners must be able to grant View/Edit through a share invitation
  link, an invite email, or a silent addition of an existing user. These grants
  must never apply to another workspace or expose an account's unrelated content.
- **Unified media workflow request (2026-09-12, implemented and deployed):** rename
  the visible Editor tool to Image; preserve working image editing and existing
  links. Documents needs the same inline watermark controls beside a document
  reader/page preview. Video needs inline watermark editing beside a scrubbable
  timeline, timestamp-specific watermark placement and fade effects. Bulk must
  process photos, PDFs and videos through the same queue with type-appropriate
  controls and outputs. Extend the existing PDF/video engines and bulk queue,
  preserving source resolution, per-file error reporting, offline behavior and
  account/workspace isolation. Do not present static video presets as keyframes
  or a PDF watermark-only raster as a preview of the document itself.
- **Owner clarification (2026-09-08):** offline photos, gallery saves, and preset
  edits must synchronize after reconnection. Account, sharing, and member/admin
  changes remain online. The updated M19 specification owns this requirement;
  shell caching alone does not satisfy it. Current scan and failed baseline gates
  are recorded in `docs/verification/m19/readiness.md`. Project-owned processes
  may be stopped after identity verification; other projects must be untouched.
- **Visual scope (2026-09-08):** Randy also requested a landing-page and app UI/UX
  polish pass, rejected purple, and suggested `#C86B82`. The design uses rose,
  warm neutrals and charcoal, with accessible darker rose for button text. The
  direction and final visual acceptance scope are in
  `docs/verification/m19/design.md`; production readiness and offline sync remain
  required alongside this work.

- **Scope:** paint before JavaScript (static skeleton with an inline hashed theme script; pre-rendered public pages); render signed-in pages from a persisted query cache and a single bootstrap request; JavaScript diet with a bundle-budget gate in `quality`; an offline-capable service worker with an update flow and account-scoped sign-out cleanup (the original global wipe policy was superseded on 2026-09-09); dependency refresh; request ids, client error reporting and a cron health check on the admin console (no dashboard); a11y/security re-audit; competitor re-check with a "Lumafoil" column in the matrix. Budgets in §5.5 rise to mobile ≥ 90 / desktop ≥ 95 with numeric FCP/LCP/CLS/TBT limits.
- **Certification checklist:**
  - [ ] every raised §5.5 budget met on every page (`docs/lighthouse/m19/`); bundle report under `docs/bundle/m19.md`
  - [ ] offline journey green; update flow checked across two deploys (§8)
  - [x] competitor review and documentation reconciled: vendor review dated
        2026-09-08; side-by-side matrix with a Lumafoil column, §4.1 gap list and
        README capability statement dated 2026-09-10. Complete, partial, missing
        and unknown cells retain their evidence limits; no overall parity,
        superiority or release-certification claim is assigned.
  - [ ] full gates, drills, device matrix, screenshots in `en` and `ar`
  - [ ] 2.0.0 tagged, deployed, released
- **Owner launch decision (2026-09-10):** deploy the verified functional and
  security candidate immediately and move the remaining mobile Lighthouse
  timing work after launch. Local quality/SAST, the full 104-device Playwright/
  axe matrix, desktop Lighthouse, public Home/Privacy and production anonymous
  checks pass. The manual production deployment, guarded account split and
  domain cutover completed; unchecked performance, interactive provider,
  screenshot/update-flow and tag/release items remain unchecked.
  This is the historical 2026-09-10 deployment checkpoint; it does not describe
  the pending 2026-09-12 bundle. Its current evidence and remaining release gates
  are recorded in §1 and `docs/verification/m19/quality.md`.
- **Role and UI correction (2026-09-10):** the owner clarified that the global
  model is one immutable Owner, initially zero Admins, and ordinary Users;
  Owner/Admin may manage non-owner roles while Admin can never alter the Owner.
  Migration `0012` and the management UI implement that model without changing
  private-workspace roles. The owner also rejected the subtle deployed glass
  pass and fragmented editor controls. The replacement uses the supplied liquid-
  glass reference visibly, adds a searchable font dropdown, provider marks,
  redesigned import panels, grouped preset actions, and direct mouse/touch/
  keyboard canvas manipulation in the designer and editor.
- **Navigation and account organization (implemented, 2026-09-10):** the workspace
  primary rail contains Library, Editor, Bulk, Video, Documents, Gallery and
  Shares. Standard Users enter the Editor directly and have no dashboard;
  Owners and Admins retain a compact Overview for aggregate account and service
  information. Preset recents live in Library, photo recents live in Gallery,
  and offline synchronization state/actions live at the bottom of the desktop
  rail or phone menu. The account menu opens profile/account, invitations,
  members and audit; site Owners and Admins also receive its Administration
  entry. Account routes switch to a contextual account rail with account
  identity and a return to the workspace. Administration has its own contextual
  desktop sidebar and phone More sheet for Users, Organizations, Audit trail,
  Health and Client errors. Its validated `section` URL parameter selects the
  panel, defaults to Users, and retains the destination through direct links,
  reloads and browser history. The account page groups the user's identity and
  global role separately from connected sign-in methods and provider-linking
  actions.
- **Editor interaction correction (implemented, 2026-09-10):** watermark design
  now lives directly in the Editor side panel, with visible undo/redo and one
  history entry per complete canvas gesture. Preview work is frame-scheduled,
  limits rendering to one in-flight request, keeps only the latest pending
  state and rejects stale subject results; pointer movement is coalesced before
  React updates. The same path covers mouse, touch, pen, pinch, twist, keyboard,
  sliders and form controls. The 551-family picker has account-scoped recents,
  styled family previews and one clipped wheel/touch/keyboard scroll region.
  Export destinations use uniform actions, and constrained photo previews retain
  their intrinsic aspect ratio.
- **Editor sidebar refinement (implemented, 2026-09-12):** the canvas remains the
  stable centre of the workspace. The right inspector takes focused inspiration
  from GrapesJS: compact icon-led watermark type navigation and direct visual
  shape tiles replace the long wrapping type row and Shape dropdown. Photo name,
  dimensions, zoom and grid controls share the canvas status bar.
  Shape tiles use the canonical `ChoiceGroup` primitive, including its Radix
  arrow-key navigation and visible checked state. Labels wrap on narrow tools
  panels. This refinement does not redesign the canvas or add an editor framework.
- **Offline build repair (2026-09-12):** the full browser run exposed a stale
  `v2` string replacement after the service-worker source had moved to `v3`.
  The installed worker therefore reported a literal version while both shells
  expected a content digest, leaving offline readiness permanently false. Build
  generation now replaces exactly one cache declaration regardless of its source
  version and fails closed if that declaration is missing or ambiguous. The new
  built-output check invokes the actual worker message handler and compares its
  response with both emitted shells; it failed on the old artifact and passed on
  the repaired build. Both desktop offline journeys passed after the repair.
- **Progress (2026-09-08):** Randy chose the full prerender + boot-split path
  (not relaxed budgets) for the perf work; landing it in small green increments.
  - **§3 diet, first pass (done).** Dropped the `ui` chunk group (it forced all
    of radix + lucide onto the first paint) and code-split the authenticated
    layout from the entry (removed the `splitBehavior` that pinned `/app` in the
    entry). Initial-load JS shared by every page: **234.8 → 188.6 kB gzip**;
    route chunks unchanged and within budget. Then split `shared/api.ts` →
    `api-watermark.ts` so the boot-path schema imports no longer pull the 26 kB
    watermark spec module (initial JS 188.6 → 186.8 kB; watermark now off the
    public boot module graph).
  - **§5.5 budget conflict found (2026-09-08).** Measuring the floor: even after
    the full diet, `/` cannot approach 90 kB gzip because the entry chunk is
    react-dom (~40) + TanStack Router (~30) + query + main glue ≈ 96 kB gzip on
    its own, plus i18next 13.5 kB and the lucide icon factory 14.5 kB the landing
    uses. Hitting `/` ≤ 90 kB would require de-hydrating the landing to static
    HTML — but the landing is interactive and **translated into all 12 languages
    (M18)**, so a no-JS static landing would lose per-user locale. The literal
    90 kB byte budget therefore conflicts with the shipped multilingual SPA
    landing; the real §5.5 target (Lighthouse mobile ≥ 90 with FCP/LCP/CLS/TBT
    limits) is met by prerender-for-paint + the skeleton while keeping hydration.
    **Raised with Randy** for a decision (accept score-not-bytes with an honest
    `/` byte budget, vs. de-hydrate the landing and drop its localisation).
  - **Resolution (2026-09-08): Randy chose "per-locale static".** Prerender 12
    static landing variants and serve the right one by cookie / `Accept-Language`
    at the edge — keeps M18 localisation AND hits the byte budget. Built in stages,
    flipping the live `/` serving only once the static path is proven.
    - Locale cookie (`watermark-pro-locale`) mirrored on explicit choice, read in
      detection after localStorage; shared `localeFromCookieHeader` parser. Done.
    - `scripts/prerender.mjs` (`npm run prerender`): renders the React landing per
      locale against a preview, strips the app bundle, replaces the theme toggle
      with a no-JS `<details>` `/?lang=` switcher, writes `dist/client/landing/
<locale>.html`. Verified: 12 localized static pages, **largest 4.2 kB gzip,
      zero app JS**, correct `lang`/`dir` (incl. `ar` rtl). Done.
    - The Worker serves `/` from the locale cookie → `Accept-Language` → English
      (`src/worker/routes/landing.ts`, `serveLanding`, wrapped into the default
      export before the Hono app so the locked-down API CSP never touches it),
      honours `?lang=` (302 + cookie), and redirects a session-cookie visitor to
      `/app`; it falls back to the SPA `index.html` when a landing file is absent
      (dev, CI). `wrangler.jsonc` gains the `ASSETS` binding and `/` in
      `run_worker_first` (both environments). Unit-tested (9 route cases) and
      verified against a preview: es → Spanish, ar → rtl, none → English, `?lang`
      cookie, SPA fallback, and `/` never over-captures static assets. Done.
    - Still to do: run the prerender in the deploy before upload (orchestrated at
      the 2.0.0 cut); e2e landing coverage; the bundle-budget gate can then be
      wired into `quality` for the `/` surface.
  - **§4 offline (service worker done; offline-editor journey with §2).** A
    root-scope `public/sw.js` (registered in production from `main.tsx`) caches
    hashed `/assets/` cache-first and navigations network-first with a cached
    fallback; never caches `/api/*`; the M16 share-target worker keeps its narrow
    scope (a static runtime-caching worker rather than a build-time precache
    manifest — simpler and lower-risk, same offline outcome once visited). On
    sign-out the original Worker sent `Clear-Site-Data: "cache", "storage"`.
    **Superseded 2026-09-09:** global clearing can erase a newer account's queue
    when an old logout response arrives late. The Worker now revokes sessions
    with API `no-store` and no global wipe header. Client cleanup is awaited,
    scoped to the captured departing account and serialized with account
    activation; public SW assets contain no private data. Server/header and
    delayed-response/two-account browser checks gate this correction. The full
    offline-**editor** e2e journey needs the §2 persisted
    session (offline `beforeLoad` cannot reach `/api/auth/get-session`), so it
    lands with §2. The existing e2e suite runs against the SW-registered preview,
    so it guards against the worker breaking the app.
  - **§2 persister + non-blocking boot (done 2026-09-08, redesigned).** Landed
    correctly after the first attempt hit a stale-after-mutation wall. Three
    parts: (A) **cache coherence** — `refetchShellQueries` force-refetches the
    session, organization list and active organization (active and inactive) and
    is awaited by every mutation that changes them (create/join organization,
    sign in, switch active) before it navigates, so a cache read at boot is never
    stale after a mutation; (B) **non-blocking boot** — `/app` `beforeLoad` reads
    those queries from the cache (`getQueryData`) when present and revalidates in
    the background (never awaited, paused offline), and `AppLayout` redirects to
    `/login` if the revalidation finds no session; (C) **persister**
    (`lib/query-persister.ts`, dehydrate/hydrate filtered to the shell queries,
    originally 24 h expiry, installed from `main.tsx`) so a return visit and offline boot
    read the last visit's cache. Persister unit-tested; the boot is covered by the
    80 `/app` page tests (incl. the create-organization flow that caught the first
    attempt) and the e2e suite. Together with §4 the installed editor boots
    offline.
  - **2026-09-09 sustained-outage correction:** the original 24-hour display-cache expiry is superseded. Structurally valid snapshots remain quarantined behind live identity validation on connected navigation. When the browser reports Wi-Fi but the Internet is unavailable, only transport failure (TypeError or API status zero) admits the same prepared owner, checked against the captured account generation. Explicit sign-out or HTTP 401/403 clears display admission; HTTP 500 and validation failures never fall back. Future-dated/malformed snapshots still fail. Older-than-24-hour tests independently prove transport-outage success and live-revocation refusal. This implements the user's sustained offline requirement without treating cached display data as server authorization.
  - _(Superseded)_ First §2 attempt (persister + non-blocking boot) hit a
    `localStorage` query persister (dehydrate/hydrate, filtered to the session/org
    queries) and a non-blocking `/app` `beforeLoad` that reads the cache
    (`getQueryData`) and revalidates in the background, with `AppLayout`
    redirecting on a revalidation that finds no session. It hit a real
    cache-coherence problem: `.query()` fetches only when stale, but rendering the
    **organization list** from a stale cache after a mutation (e.g. just after
    creating the first organization) shows the old empty list and mis-redirects —
    the create-organization page test caught it. And offline boot fundamentally
    needs `beforeLoad` to read the cache with no fetch, which conflicts with that
    mutation coherence. This is a genuine design problem (stale-after-mutation vs.
    render-from-cache vs. offline), not a quick fix, so the whole §2 change was
    reverted rather than shipped half-right. A correct version needs mutation
    hooks to update the persisted cache (not just invalidate) and a deliberate
    policy for which redirect decisions may use cache. Deferred to a focused
    follow-up. §4's SW shipped independently; its historical global logout wipe
    was superseded by the account-scoped cleanup correction above on 2026-09-09.
  - **§6 observability (done, no dashboard).** Request-id on every API request
    (echoed as `X-Request-Id`, in error logs). Client error reporting:
    `POST /api/client-errors` (rate-limited via the shared limiter, 2 kB cap,
    Zod-bounded, low-PII — message + top frame + route + request id), a
    `client_error` table + store, the browser reporter (`lib/report-error.ts`,
    installed in production only via `sendBeacon`), and an admin **Client errors**
    tab. Cron health check: a `scheduled` handler (wrangler `triggers.crons`
    `*/5 * * * *`, both envs) does one D1 read, records to a `health_check` table,
    and an admin **Health** tab shows recent checks; rows prune past 7 days on
    insert. Migration `0005`. Tests: client-errors route (4), admin RBAC (both
    endpoints), the D1 store + health check on real D1 (workers), the reporter
    unit (8), the scheduled wrapper (node), and the admin page tabs. New admin
    strings translated into all twelve languages by parallel agents.
  - **§1 first-paint skeleton (done).** `index.html` carries a static,
    theme-correct skeleton inside `#root` (header + brand mark, shimmer content
    blocks, phone tab bar) that paints before JavaScript and is replaced by
    React's first render. An inline theme script mirrors `lib/theme.ts` and sets
    `data-theme` pre-paint so the skeleton never flashes; the
    `inline-script-csp-hash` Vite plugin hashes it into the `_headers`
    `script-src` at build time (verified byte-exact), so the strict CSP keeps no
    `'unsafe-inline'` for scripts. e2e verification (theme-flash drill) lands
    with the §5 gate step (`e2e/performance.spec.ts`).
  - Measurement foundation landed. `vite.config.ts` now emits the client
    manifest (`build.manifest`), and `scripts/lib/bundle-sizes.mjs` computes
    gzip/brotli from the real chunk graph for both `npm run bundle:report`
    (writes `docs/bundle/m19.md`) and `npm run bundle:budget` (enforces the
    §5.5 gzip budgets: `/` ≤ 90 kB, `/app/*` shell ≤ 140 kB, any route chunk
    ≤ 60 kB excluding the media-engine chunks). Verified the gate fires: it
    reports the current over-budget state rather than passing it.
  - **Honest baseline:** initial-load JS shared by every page is **234.8 kB
    gzip / 206.6 kB brotli** (CSS 9.9 kB gzip). Route chunks already pass
    (largest is `app/bulk` at 10.6 kB gzip, well under 60 kB). The `/` budget
    (90 kB) is unreachable by chunk-splitting alone — the boot entry chunk is
    98.7 kB gzip on its own (react-dom + router + query + i18next core) — so it
    needs the §1 prerender / public-entry split, not only the §3 diet. The
    budget gate is therefore **not yet wired into `quality`** (it would fail);
    it is wired once the surfaces are split and under budget.

---

## 7. Definition of done (applies to every milestone)

1. All gates in §3.2 pass locally and in CI.
2. New behaviour has tests that fail without the change.
3. Coverage thresholds hold (lines 90, statements 90, functions 90, branches 85).
4. No new entries in §9 without a linked justification.
5. README, CHANGELOG, and this PLAN are updated in the same change.
6. For UI work: axe passes with zero violations and Lighthouse targets are met.
7. For API work: every route has positive and negative RBAC tests.

---

## 8. Gate verification log

Every gate must be seen to fail on a case it exists to catch.

### M0 (2026-09-05)

| Gate               | Deliberate defect                                                                                                            | Observed failure                                                     | Reverted     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------ |
| `format:check`     | Unformatted `src/shared/ugly.ts`                                                                                             | exit 1                                                               | yes          |
| `lint`             | `any` parameter + un-awaited promise                                                                                         | `no-explicit-any`, `no-floating-promises`; exit 1                    | yes          |
| `lint:css`         | `@nonsense` at-rule                                                                                                          | `at-rule-no-unknown`; exit 2                                         | yes          |
| `typecheck`        | `const n: number = 'x'`                                                                                                      | TS2322; exit 2                                                       | yes          |
| `deadcode`         | Orphan file, unused export, unused `left-pad` dependency                                                                     | all three listed; exit 1                                             | yes          |
| `lint:cycles`      | `cyc-a.ts` ↔ `cyc-b.ts` imported from the Worker entry                                                                       | cycle listed; exit 1                                                 | yes          |
| `lint:dup`         | Copy of `env.ts` under `src/shared`                                                                                          | 1 clone, 3.1 % over 0 % threshold; exit 1                            | yes          |
| `security:secrets` | Fake AWS-shaped access key (`AKIA` plus 16 random characters, deliberately not the allowlisted example key) in a source file | `gitleaks dir` 1 leak, exit 1; staged `--pre-commit --staged` exit 1 | yes          |
| `security:audit`   | Scratch project with `lodash@4.17.20`                                                                                        | GHSA-35jh-r3h4-6jhm high; exit 1                                     | scratch only |
| `security:sast`    | `eval(code)` in a source file                                                                                                | `javascript.browser.security.eval-detected`; exit 2                  | yes          |
| `test` (assertion) | `expect(1).toBe(2)`                                                                                                          | 1 failed; exit 1                                                     | yes          |
| `test` (coverage)  | 12 uncovered lines in `src/shared/uncovered.ts`                                                                              | lines 87.83 % < 90 %, functions 89.47 % < 90 %; exit 1               | yes          |
| `test:e2e` (axe)   | `<img>` without `alt` in the shell                                                                                           | `image-alt` violation; exit 1                                        | yes          |
| `build`            | Import of a missing module in `main.tsx`                                                                                     | "error during build"; exit 1                                         | yes          |
| Husky pre-commit   | Staged fake secret, `git commit`                                                                                             | gitleaks rejects, commit aborted                                     | yes          |

Bugs the gates caught in M0's own code: `onError` turned the CSRF
`HTTPException` (403) into a 500 (caught by the CSRF unit test); an unused
`AppEnvironment` type and `ApiErrorCode` type (caught by knip); the
`--strict` knip trap itself (caught by the fire test, not by the tool).

### M1 (2026-09-06)

Tests that failed first and drove a fix:

| Defect                                                                                                                                                            | Caught by                                                       | Fix                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| JSON posts from a foreign origin were accepted (Better Auth checks origins only on requests with redirect URLs; Hono's `csrf()` only inspects form content types) | flow test "rejects a JSON sign-in posted from a foreign origin" | `requireSameOrigin` middleware on every state-changing request                            |
| drizzle schema lacked `account.issuer`, required by Better Auth 1.7                                                                                               | first workerd sign-up                                           | schema drift test against `getAuthTables` (proven to fail when `issuer` is made nullable) |
| Better Auth CLI 1.4.21 generated a schema without `issuer`                                                                                                        | manual comparison                                               | CLI dropped; the drift test is the source of truth                                        |
| Switching organizations kept stale queries and parent route context                                                                                               | shell test, e2e journey                                         | `invalidateQueries()` + `router.invalidate()` after `setActive`                           |
| Organization creation left the `/app` context without the new organization                                                                                        | e2e journey                                                     | same reload after create and after accepting an invitation                                |
| `eslint --fix` deleted `as` assertions on `Response.json()` (generic in Cloudflare types), silently turning typed values into `unknown`                           | `no-unsafe-*` errors after the fix pass                         | tests parse responses with Zod; no assertions on `json()`                                 |
| Empty `role="alert"` rendered for every field, confusing screen readers and `findByRole('alert')`                                                                 | page tests                                                      | alert element rendered only when a message exists                                         |
| Zod's `new Function` JIT probe reported as a CSP violation on every page                                                                                          | Lighthouse best-practices + a Playwright CSP probe              | `z.config({ jitless: true })` from the first client import                                |
| Preview on port 4173 was rejected by the same-origin guard                                                                                                        | e2e                                                             | preview and e2e pinned to the `APP_URL` port                                              |
| Lighthouse ran the mobile throttling preset against desktop budgets (scores ~58)                                                                                  | reading the report's `configSettings`                           | desktop config passed explicitly; retries on `NO_NAVSTART`                                |

Gate fire checks in M1: knip flagged `AuditEntryDto`, `AssignableRole`, `fetchHealth` as unused (removed); jscpd flagged three real duplicates (extracted `useAuthMutation`, `EmailField`/`PasswordField`, timestamp column helpers, a shared fake-auth module); semgrep flagged mutable action tags, missing `min-release-age`, and hand-rolled HTML escaping (all fixed); `min-release-age` refused `lucide-react@1.41.0` as too new; the schema drift test was shown to fail on a nullability change.

### M3 (2026-09-06)

Tests that failed first and drove a fix:

| Defect                                                                                                                                              | Caught by                      | Fix                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Font catalogue carried 102 per-family loader functions; coverage counted each as an uncovered function and the file dominated the functions floor   | coverage gate (74 % functions) | catalogue reduced to data; loaders come from two `import.meta.glob` patterns in `fonts/load.ts`; a Chromium test loads every family |
| Loading a family's `index.css` pulled every subset and weight (200+ font assets in the build)                                                       | build output listing           | latin-only, weight-specific stylesheets (`latin-400.css` / `latin-700.css` / `wght.css`)                                            |
| Tab and radio controls failed axe colour contrast mid-`transition-colors`                                                                           | Playwright axe on the designer | transitions removed from state-driven controls (tabs, choice groups, tiles)                                                         |
| Style panel headings were `h3` under a page with no `h2` before them                                                                                | Playwright axe (heading order) | section headings promoted to `h2`                                                                                                   |
| Two file inputs with the same `accept` list (preview subject and logo upload) were indistinguishable to assistive technology and to the e2e locator | e2e strict-mode violation      | explicit `aria-label` on both inputs                                                                                                |
| axe ran before the lazily loaded route chunk rendered (no `main`, no `h1`) once the bundle grew                                                     | onboarding e2e                 | e2e helpers wait for the page heading before analysing                                                                              |
| `URL` stub in page tests replaced the constructor and broke `new URL()` inside the fake API                                                         | library page tests             | `createObjectURL` / `revokeObjectURL` assigned onto the real `URL`                                                                  |
| Radix `Switch` and `RadioGroup` need `ResizeObserver`, which jsdom lacks                                                                            | designer page tests            | stub in `test-setup.ts`                                                                                                             |
| knip regex entries are compiled with `new RegExp(value)` directly, so the documented `/…/` form never matched                                       | knip configuration hint        | bare pattern `^@fontsource(-variable)?/` with a comment                                                                             |

Gate fire checks in M3: coverage floors refused the first cut (74 % functions, 83.9 % branches) and were satisfied by restructuring rather than lowering; jscpd flagged four real duplicates (shared `parseSaveRequest`, `deleteScoped`, `seedViewerWorkspace`, `TestClient.createOrganization`); knip flagged `FONT_CATEGORY_LABELS`, `DEFAULT_ICON` and three DTO types before they were used; `no-magic-numbers` pushed file signatures into readable Latin-1 strings; `prefer-iterator-to-array` moved the TypeScript `lib` to ES2025 (Iterator helpers are shipped by every supported runtime); axe caught two real accessibility defects listed above.

### M4 (2026-09-06)

Tests that failed first and drove a fix:

| Defect                                                                                                                                         | Caught by                            | Fix                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `useElementSize` took a ref object, so an image that mounted after the first effect run was never measured; overlays stayed hidden             | editor page tests (no overlay found) | hook takes the element from a callback ref and (re)measures whenever it changes                    |
| jsdom's `ResizeObserver` stub never reported, so the first measurement depended on a synchronous `setState` in an effect (React compiler lint) | React hooks lint + page tests        | stub delivers one entry on `observe`, as the real API does; the hook relies on that first delivery |
| Page test read the last rendered spec before the preset render replaced the photo-only render (opacity 0) and was flaky under load             | full-suite coverage run              | assertion waits for the preset's opacity                                                           |
| Resize labels used CSS `capitalize` on lowercase text, so the accessible name was "width (px)"                                                 | page test query                      | explicit label text                                                                                |
| Playwright `getByRole('link', { name })` matched both the card title and the "Open … in the editor" link                                       | e2e strict-mode violation            | `exact: true` on card title lookups                                                                |

Gate fire checks in M4: coverage refused the first cut at 84.7 % branches and was satisfied with tests for drag, drop, tiled marks and export failure rather than a lower floor; jscpd flagged the duplicated `image-size` mock factory and the crop setup in the editor page test (extracted to `fake-image-size.ts` and a helper); the React compiler lint refused a synchronous `setState` in an effect; unicorn refused an event handler named `useSample` as a hook-like name.

### M5 (2026-09-06)

Tests that failed first and drove a fix:

| Defect                                                                                                                            | Caught by                  | Fix                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------- |
| TypeScript narrowed `signal.aborted` to `false` across an `await`, so the post-render cancellation check was flagged as dead code | `no-unnecessary-condition` | `isAborted(signal)` helper read through a function call                    |
| Throughput was computed from `performance.now()` during render (impure under the React compiler)                                  | `react-hooks/purity`       | start and finish times recorded in state when the batch starts and settles |
| The preset loading / error / empty block was duplicated between the editor's watermark panel and the bulk tool                    | jscpd                      | `PresetGate` render-prop component                                         |
| `Array#sort()` without a comparator in tests                                                                                      | unicorn                    | `toSorted` with `localeCompare`                                            |

Gate fire checks in M5: the page test proved cancellation keeps finished outputs and that the runtime is disposed on unmount; the e2e test proved the ZIP contains twenty decodable PNGs of the expected size; `min-release-age` accepted `fflate@0.8.3` (published 2024).

### M6 (2026-09-06)

Tests that failed first and drove a fix:

| Defect                                                                                                | Caught by                    | Fix                                                                       |
| ----------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------- |
| `LIKE` search escaped wildcards but had no `ESCAPE` clause, so a search for "100%" matched everything | workerd search test          | `LIKE … ESCAPE '\\'` in raw SQL; memory store mirrors substring semantics |
| Usage summary was split across elements, so screen readers and tests saw fragments                    | gallery page test            | one text node with a test id                                              |
| "Preset" label lookup matched "Preset name" in Playwright                                             | gallery e2e strict mode      | `exact: true`                                                             |
| The success alert's "gallery" link collided with the navigation link of the same name                 | gallery e2e strict mode      | link scoped to the status region                                          |
| `errorCode` helper and owner sign-up fixture duplicated across route tests                            | jscpd                        | `errorCodeOf` and `signUpOwner` in `test-support/client.ts`               |
| `formatBytes` duplicated between the bulk tool and the gallery                                        | lint (magic numbers) + jscpd | `lib/format-bytes.ts`                                                     |

Gate fire checks in M6: knip flagged `StorageUsageDto`, `PhotoListResponse` and `PhotoPresetRef` as unused (removed) and a duplicate constant expression; the quota test proved uploads are refused at the byte limit without touching R2; the viewer test proved uploads and deletes are refused while reads succeed.

### M7 (2026-09-06)

Tests that failed first and drove a fix:

| Defect                                                                                                      | Caught by                    | Fix                                                     |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------- |
| The share dialog's title input overrode the `Field` id, so the label pointed at nothing                     | page test (`getByLabelText`) | id comes from `Field`                                   |
| `user-event` installs its own clipboard stub on setup, hiding the test's spy                                | page tests                   | the spy is installed after `userEvent.setup()`          |
| Headless Chromium denies clipboard writes, so "Copy link" reported an error in e2e                          | share e2e                    | clipboard permissions granted in `playwright.config.ts` |
| `getByLabel('Link')` and `getByLabel('Title')` matched "Copy link" and "Preset name"                        | share e2e strict mode        | `exact: true`                                           |
| Download readers, the viewer-join fixture and the newest-first sort were duplicated across specs and stores | jscpd                        | `downloadBytes`, `joinAsMember`, `newestFirst` helpers  |

Post-merge: the first production deploy of M7 left `0003_shares.sql` unapplied because wrangler treated the closed stdin of `npm run deploy` as a declined confirmation and exited 0; the migration was applied by hand and `scripts/deploy.mjs` now runs the apply step with `CI=true` (wrangler skips the prompt) and fails the deploy if `wrangler d1 migrations list --remote` still shows pending migrations, so a Worker can no longer ship ahead of its schema.

Gate fire checks in M7: the token test proved a signature over a different expiry is refused even though it verifies, the route test proved the rate limiter answers 429 with `Retry-After` for a blocked address and 200 for another, and the e2e proved a cookie-less visitor cannot reach organization routes or a tampered token.

### M8 (2026-09-06)

Tests that failed first and drove a fix:

| Defect                                                                                                                                                                                                               | Caught by                                             | Fix                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| The admin overview read organizations and members through Better Auth's adapter, whose drizzle `findMany` defaults to 100 rows, so newer tenants showed zero members                                                 | visual check of `docs/screenshots/m8` (99 tenants)    | `OrganizationStore.listSummaries()` grouped query; workerd test with real D1                                               |
| The "not an administrator" refusal on `/app/admin` had no `h1`                                                                                                                                                       | admin e2e (axe `page-has-heading-one`)                | heading rendered before the refusal; page test asserts it                                                                  |
| `wrangler d1 execute` stderr was discarded when the promotion helper failed                                                                                                                                          | admin e2e                                             | `spawnSync` with piped output surfaced in the thrown error                                                                 |
| The admin journey exceeded Playwright's 30 s budget under parallel load (two sign-ups, a wrangler subprocess, five axe scans)                                                                                        | admin e2e                                             | `test.slow()`                                                                                                              |
| The user-count matcher assumed fewer than a page of users; the local database had 89                                                                                                                                 | admin e2e                                             | matcher accepts the "showing the newest 50" form                                                                           |
| Audit tables, the `requestUrl` fetch helper, the date formatter and the workflow setup steps were duplicated                                                                                                         | jscpd                                                 | `AuditTable`, `request-url.ts`, `format-date.ts`, composite GitHub action                                                  |
| `forgot-password` re-implemented the email field                                                                                                                                                                     | jscpd                                                 | `EmailField`                                                                                                               |
| CI never had a session secret for the preview Worker, so the e2e job would have failed on GitHub                                                                                                                     | review of `deploy.yml`                                | per-run `openssl rand` secret written to `.dev.vars` in both workflows                                                     |
| Coverage: the Turnstile widget was only mocked                                                                                                                                                                       | `test` coverage gate (branches 84.7 % < 85 %)         | `turnstile.test.tsx`; the unmount-mid-load test was proven to fail when the cancel check is removed                        |
| The committed `worker-configuration.d.ts` had been generated with `.dev.vars` present, so it carried `BETTER_AUTH_SECRET`; the first GitHub run (no `.dev.vars`) regenerated without it and the typegen check failed | CI `Verify generated Worker types are current`        | `cf-typegen` passes `--env-file .env.example`, which makes wrangler ignore `.dev.vars`; types are now identical everywhere |
| `src/client/routeTree.gen.ts` was git-ignored, so on a fresh checkout ESLint (`import-x/no-unresolved`) and `tsc` failed before the build could generate it                                                          | CI quality job (second GitHub run)                    | the route tree is committed; CI diffs it after the build, like the Worker types                                            |
| The quality job never installed Playwright's Chromium, which the Vitest `browser` project needs; only the e2e job did                                                                                                | review of `ci.yml` while the second run was in flight | Chromium is installed by the shared composite action, so every job that runs tests is set up identically                   |

Gate fire checks in M8: the Turnstile route tests proved a missing token is refused with 400 and a rejected one with 403 while a good one passes; the admin route test proved an ordinary owner receives 403 from `/api/admin/*`; the widget test was run against a mutant without the `isCancelled` check and failed; the workerd admin test proved a zero-member organization counts as 0 (a bare `count()` over the left join would report 1).

---

### M9 (2026-09-06)

Tests and audits that failed first and drove a fix:

| Defect                                                                                                                                                                                            | Found by                                                                            | Fix                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The app rendered nothing in WebKit against the preview: CSP `upgrade-insecure-requests` upgraded every `http://localhost` asset to https, which WebKit applies to loopback and Chromium exempts   | first iPhone screenshot: a blank page; console `SSL connect error` on every asset   | directive removed (HSTS and https-only source lists cover production); documented in `_headers`, SECURITY.md, threat model                                        |
| The engine required `OffscreenCanvas` outright (`Can't find variable: OffscreenCanvas`), which Safari before 16.4 and Playwright's Windows WebKit lack                                            | designer probe in WebKit                                                            | `CanvasBackend` abstraction, `LocalEngine`, capability detection, deferred module load; browser tests for both paths                                              |
| Nine icon links in the phone header overflowed the viewport, so every page scrolled sideways                                                                                                      | iPhone screenshots                                                                  | bottom tab bar and menu sheet                                                                                                                                     |
| Sticky preview plus fixed tab bar hid the editor's tool tabs on a phone; tapping them landed on the preview                                                                                       | `editor.spec.ts` on `iphone`: "subtree intercepts pointer events"                   | preview no longer sticky; `scroll-padding` for both bars                                                                                                          |
| Scrollable tables were not keyboard-reachable on phones                                                                                                                                           | axe `scrollable-region-focusable` in `onboarding.spec.ts` on `iphone` and `android` | `tabIndex=0`, `role=region`, accessible names on the audit and organization tables                                                                                |
| The lightbox title was squeezed to zero width beside four buttons at 390 px                                                                                                                       | `gallery.spec.ts` on `iphone`: heading "hidden"                                     | actions on their own row                                                                                                                                          |
| The preset title link overflowed its truncated heading, so its centre sat under a neighbouring icon on an iPad                                                                                    | `library.spec.ts` on `ipad`: click intercepted                                      | the link truncates itself                                                                                                                                         |
| Four device projects signing up from one address tripped the 10-per-minute credential limiter                                                                                                     | matrix run: "Check your inbox" never appeared                                       | per-test `cf-connecting-ip` fixture (the limiter itself stays proven by `auth-flow.workers.test.ts`)                                                              |
| Four concurrent `wrangler d1 execute --local` calls against the serving database crashed Miniflare (`fetch failed`), taking every later test with them                                            | matrix run: mass timeouts after the admin journeys                                  | console-provider-only `POST /api/dev/promote`, tested in Node and workerd; the wrangler helper deleted                                                            |
| `getByRole` skips `display: none` elements, so a wait for the hidden sidebar never resolved on phones                                                                                             | matrix run: every WebKit test timed out at 60 s                                     | CSS locator for the attach wait                                                                                                                                   |
| `env.ts` refused a half-configured Turnstile and nothing tested it                                                                                                                                | writing the red drill manifest                                                      | `env.test.ts` case                                                                                                                                                |
| No test failed when viewers could update presets, when a JSON request came from a foreign origin, or when the photo count quota was ignored                                                       | red drill: three survivors on its first run                                         | `library.test.ts`, `index.test.ts`, `photos.test.ts` cases; all three drills red                                                                                  |
| The designer showed the previous mark's frame after switching to a logo mark without a logo                                                                                                       | `library-pages.test.tsx` under the full suite (timing-dependent before)             | the shown result is derived from the current spec                                                                                                                 |
| Lighthouse mobile: 500 kB of uncompressed JS over simulated slow 4G scored 57 to 72; production serves brotli                                                                                     | first mobile audit                                                                  | audits go through `scripts/lib/compressing-proxy.mjs`; the proxy caches immutable assets and compresses off the event loop after its first version skewed timings |
| Lighthouse mobile: thirty 1 kB icon and primitive chunks, a sequential route-chunk request, a serial organization fetch, a 0.16 CLS from the Inter swap on the admin list, a 121 kB manifest icon | mobile audits                                                                       | `ui` chunk group, layout kept in the entry, route chunks preloaded at boot, parallel organization fetch, metric-matched `Inter Fallback`, quantized icons         |
| Lighthouse desktop and mobile results jittered by up to five points with a busy workstation feeding the simulator                                                                                 | repeated audits                                                                     | median of three runs per page (`LIGHTHOUSE_RUNS`)                                                                                                                 |
| Page tests timed out at 5 s under coverage on a busy workstation while every one passed alone                                                                                                     | `npm run quality`                                                                   | 20 s test timeout and a 4 s Testing Library budget for the jsdom project                                                                                          |
| semgrep: the drill runner spawned commands through a shell                                                                                                                                        | `security:sast`                                                                     | Node entry files run with `process.execPath`, no shell                                                                                                            |

---

### M10 (2026-09-06)

Tests and drills that failed first and drove a fix:

| Defect                                                                                                                                                                                                                                                              | Found by                                                           | Fix                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The bulk page test ticked one preset, so a batch that silently dropped every preset but the first passed it                                                                                                                                                         | red drill "Bulk: only the first ticked preset is applied" survived | the test seeds two presets, ticks them in reverse library order and asserts both specs reach the runtime in ticked order; drill red                                                                                                   |
| The signature pad's page test drew strokes at `NaN` because jsdom reports zero-size rectangles, and the pad would have saved an empty logo                                                                                                                          | `library-pages.test.tsx` (signature)                               | the test stubs `getBoundingClientRect`; `exportSignature` refuses an empty drawing ("draw something first")                                                                                                                           |
| Loading the main-thread engine module eagerly for capability detection pulled the whole pipeline into the entry chunk and cost LCP on every engine page                                                                                                             | Lighthouse mobile after the `LocalEngine` change                   | `DeferredLocalEngine` imports `engine/local-engine` on first use; browser tests cover the deferred path                                                                                                                               |
| Multi-line text was placed with a single-line aspect, so a four-line mark overflowed its box                                                                                                                                                                        | pipeline browser test for line breaks (written before the fix)     | `measureAspect` divides the widest line by the line count at the 1.15 em pitch                                                                                                                                                        |
| The bulk fixture in `bulk.spec.ts` had its `\n` mangled into a literal line break by the shell that wrote it, so the two-line stamp was a one-line stamp                                                                                                            | reading the diff                                                   | rewritten through the editor; the drill manifest got the same treatment (`String.raw`)                                                                                                                                                |
| `placement.test.ts` still expected the M9 shape of a resolved contrast (no `fill`), so the first full `npm run quality` failed one test that had passed alone                                                                                                       | `npm run quality`                                                  | expectation updated                                                                                                                                                                                                                   |
| The library page overflowed a Pixel 7 by 86 px with two long preset descriptions (implicit `auto` grid column under a nowrap description), so the Android bulk and editor journeys could not tap the tab bar or the editor link                                     | Playwright `android` project: "`<main>` intercepts pointer events" | `grid-cols-1` on every responsive grid; `expectAccessible` asserts no horizontal scroll; drill "E2E (Android): library cards overflow the phone width"                                                                                |
| The editor journey counted every button in the layer list (select and remove per layer), so the two-layer assertion expected 2 and found 4                                                                                                                          | Playwright, all four projects                                      | counts list items                                                                                                                                                                                                                     |
| Lighthouse mobile: editor 81 and designer 83 against the 85 budget; the sample scene (the largest paint) was only requested after the session, organization and role fetches                                                                                        | `npm run audit:lighthouse m10 mobile`                              | routes declare `staticData.preloadImages`, boot preloads them for the matched URL; editor 85, designer 86; the editor journey asserts the preload link on a cold load; drill "E2E: editor no longer preloads its first paint at boot" |
| The M9 drill "Main-thread engine: bitmaps never released" had gone stale: the engine now releases bitmaps through `closeInputBitmaps`                                                                                                                               | full drill run ("the drill is stale")                              | drill rewritten against the current line; a one-off check confirmed every other fragment is current                                                                                                                                   |
| The tsc gate drill errored instead of going red: tsc coloured its output despite `FORCE_COLOR=0`, and the escape codes split "error" from "TS2322" so the failure pattern missed                                                                                    | full drill run                                                     | the runner strips VT control sequences before matching                                                                                                                                                                                |
| The drill report was stamped with the UTC date, so an evening run landed on tomorrow's file                                                                                                                                                                         | full drill run at 17:45 local                                      | the runner stamps the local date                                                                                                                                                                                                      |
| The first CI run with the WebKit projects timed out on the iPhone bulk journey and needed two retries on the iPhone editor journey: four browsers on GitHub's two-core runner; and the failure artefact was empty because the GitHub reporter writes no HTML report | CI run 34071727792                                                 | two Playwright workers under CI (52 of 52 in 3.4 min, no retries, against 5.9 min with four); the job uploads `test-results/` on failure                                                                                              |

Gate fire checks in M10: every one of the ten new drills was run alone and seen red before the full drill (see `docs/red-drill/`); the metadata test was run against the untagged fixture first to prove the Exif detector reports false on a clean file and true on the tagged one before the processor is involved; the overflow assertion was run by hand against the un-fixed grid and failed with "page must not scroll horizontally, received 86" before it was wired into the drill; the preload drill was run alone and seen red.

---

### M11 (2026-09-07)

Tests and findings that drove a fix:

| Defect                                                                                                                                                                                                                                                                                                                                                                                       | Found by                                                                                     | Fix                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Branch coverage fell to 84.6 % (threshold 85): the new engine files add defensive `?? 0` reads (from `noUncheckedIndexedAccess`) and a browser-only thumbnail path that jsdom cannot instrument                                                                                                                                                                                              | `npm run test` coverage gate                                                                 | pixel reads routed through the existing `analysis.ts` `read()` helper (one shared branch, not many inline ones); `analysePixels` unit test; an `AdjustPanel` test that mocks the thumbnail renderer; back to 85.3 %                                                                                                                                                                                                                                                                                                                  |
| `adjustPixels` timing test flaked at 2093 ms against a 1000 ms guard, then a CI runner logged 6220 ms against the raised 6000 ms guard, both under the full quality gate (all projects plus coverage saturating the machine)                                                                                                                                                                 | `npm run quality`; CI run 34184375214                                                        | the real time is ~250–450 ms for a 12 MP Noir (logged); the guard is 12 000 ms (~48x real) so a genuine ~2x algorithmic regression still clears it even under the worst observed CI saturation, while scheduling noise does not                                                                                                                                                                                                                                                                                                      |
| The M9 drill "Engine: analysis ignores the crop" went stale: the pipeline was rewritten so crop, resize and orientation are one affine (`outputGeometry`)                                                                                                                                                                                                                                    | full drill run ("the drill is stale")                                                        | drill retargeted to make `analyseSource` drop the transform; confirmed red                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| The iPad WebKit end-to-end project received another local project's app ("Project Map") because that project's dev server holds IPv6 `localhost:5173` while the preview binds IPv4                                                                                                                                                                                                           | matrix run: iPad `toHaveText` mismatches                                                     | not a product defect and not this project's server to touch; desktop-chrome, iPhone and Android pass locally, and CI certifies all four devices in a clean container                                                                                                                                                                                                                                                                                                                                                                 |
| `page.goto('/accept-invitation/…')` threw `page.goto: Frame load interrupted` on the iPhone (WebKit) e2e project only: WebKit aborts the document `load` event while TanStack Router resolves the route on the client (session query + invitation loader), and Playwright's default `waitUntil: 'load'` surfaces that abort as an error                                                      | CI run 34184862736 (`library.spec.ts:117`, iPhone), reproduced locally on the iPhone project | the two accept-invitation navigations (`library.spec.ts`, `onboarding.spec.ts`) wait for `waitUntil: 'commit'` instead of `load`; the following button/heading locators auto-wait for the rendered page, so behaviour coverage is unchanged. Verified green on the iPhone project locally                                                                                                                                                                                                                                            |
| The `auth-flow.workers.test.ts` rate-limit test asserted the `(max + 1)`th wrong-password attempt is exactly the one that returns 429; a CI runner returned 401 there instead (`expected 401 to be 429`). Cloudflare's Rate Limiting binding is approximate and may let a small burst past the limit before its counter catches up, so pinning the trip to a single exact attempt is fragile | CI runs 34185951170 and 34203414726 (`workers` project)                                      | the `max + 5` margin still flaked (a slow runner let 15+ through, "rate limiting did not engage within 15 attempts"), so the test now attempts up to a generous cap (`5 × max`) and asserts only the invariants that always hold: no wrong-password attempt ever authenticates (every pre-throttle response is 401), the first attempts are not throttled instantly, and a 429 with a numeric `x-retry-after` does engage. The exact trip point is not asserted, matching the binding's approximate, eventually-consistent behaviour |

Gate fire checks in M11: each of the seven new drills (contrast ignored, analysis reads the unadjusted photo, turns do not swap width and height, straighten leaves empty corners, rotating keeps a stale crop, adjustments not passed to the runtime, Vivid maps to the wrong values) was run alone and seen red before the full drill; the orientation matrix was verified in `orient.test.ts` against hand-derived corner points, not against the implementation.

M17.0 spike (2026-09-07): before any product code, a Chromium browser test encoded a 3-second clip through WebCodecs + `mediabunny` 1.55.5, read it back, drew a text mark on every frame with the engine's `composeMark`, re-encoded, and asserted 90 frames plus a mark region that changed far more than a codec-noise control region (so a no-op mark would have failed), and a separate case proved an audio track survived a mux/demux round-trip; the encodable codec the browser chose was logged. It passed locally and in CI. Once `transcode.browser.test.ts` covered the same pipeline the throwaway spike test was deleted (it was never committed). Gate fire checks in M17: the seven new drills (video — limits checked after decoding, frames never closed, mark drawn on the first frame only, audio dropped; PDF — last page unmarked, page cap ignored, smart placement used on documents) were each seen red before the full drill. The 60-second 1080p transcode-under-2×-real-time timing and the manual iPhone/WebKit encode check are deferred to the M19 performance-and-device audit pass.

## 9. Tracked escape hatches

The Dropbox scanner exception covers only three verified public OAuth app
identifiers, each matched by an anchored exact value in `.gitleaks.toml`.
The new Full Dropbox app identifier was confirmed in its developer console.
A real-scanner negative control still rejects an unrelated identifier with the
same length/format as a Dropbox secret. This does not exempt a file, a whole
credential rule, or any actual cloud client secret. See the 2026-09-12 evidence
in `docs/verification/m19/cloud-storage.md`.

The revoked Picker-key history exception is intentionally narrower than a file
or rule allowlist. `scripts/lib/retired-publication-secrets.mjs` retains only its
SHA-256 digest and exact immutable commit/file/rule/line fingerprint. Historical
scan copies may mask that retired value only after original-byte private-value
and archive checks; working-tree, index and built artifacts get no exception.
The independent publication scanner bypasses generic repository ignore files.
This preserves useful history after revocation without permitting a current
credential or another historical finding. Revisit only if the corresponding
history is deliberately removed. See
[the remediation evidence](docs/verification/m19/picker-key-rotation.md).

Every suppression, `@ts-expect-error`, cast, or config loosening. Empty is the goal.

| Location                                                        | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Remove when                                                                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/lib/pdfjs-assets.ts`                                   | One-line `unicorn/no-this-outside-of-class` suppression on `this.emitFile`                                                                                                                                                                                                                                                                                                                                                                                                                                          | Vite binds the generated-bundle hook to its `PluginContext`. The supported asset-emission API requires this context; directly mutating generated bundle internals would bypass its accounting. All locally served PDF worker/font/decoder assets use this single emission call.                                                                                                                                                                                                                          | Remove if Vite provides an explicit context argument.                                                                             |
| `package-lock.json`                                             | `cross-spawn` 7.1.2 installed inside the seven-day `min-release-age`                                                                                                                                                                                                                                                                                                                                                                                                                                                | Critical advisory GHSA-ghv9-86vm-4v8m with no eligible fix until 2026-12-06. Reviewed 2026-12-01: publisher `satazor` (sole maintainer, also published 7.0.6), dependencies unchanged, no install scripts, diff limited to cmd.exe escaping, tarball `lib/` identical to upstream tag `v7.1.2`.                                                                                                                                                                                                          | Self-expiring on 2026-12-06, when 7.1.2 passes the policy; nothing to undo.                                                       |
| `public/_headers`                                               | `style-src 'unsafe-inline'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | UI primitives set inline `style` attributes; see §5.4.                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Radix/Base UI ship nonce or CSS-only positioning, or `style-src-attr` is universally supported.                                   |
| `eslint.config.mjs`                                             | `unicorn/prevent-abbreviations` and `unicorn/name-replacements` off                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Cloudflare (`env`) and React (`props`) vocabulary is short by API design; the rules generate churn against vendor names.                                                                                                                                                                                                                                                                                                                                                                                 | Never; documented choice.                                                                                                         |
| `eslint.config.mjs`                                             | `unicorn/single-line-block-comment-style` off                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | One-line `/** */` is still JSDoc and feeds editor hover text.                                                                                                                                                                                                                                                                                                                                                                                                                                            | Never; documented choice.                                                                                                         |
| `eslint.config.mjs`                                             | `unicorn/prefer-global-this` off for `src/client/**`                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `globalThis` lacks `Window` members in TypeScript; obeying the rule is a hard type error in browser code.                                                                                                                                                                                                                                                                                                                                                                                                | TypeScript types `globalThis` as `Window` in DOM projects.                                                                        |
| `eslint.config.mjs`                                             | `unicorn/filename-case` and `react-refresh/only-export-components` off for `src/client/routes/**`                                                                                                                                                                                                                                                                                                                                                                                                                   | TanStack Router file naming (`__root.tsx`, `$id.tsx`) and the required `Route` export.                                                                                                                                                                                                                                                                                                                                                                                                                   | Router changes its conventions.                                                                                                   |
| `eslint.config.mjs`                                             | `no-magic-numbers` off for `src/shared/constants.ts`, tests, e2e, and `*.config.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                 | Constants must be assigned literals; assertion values are the meaning; config tables read better inline.                                                                                                                                                                                                                                                                                                                                                                                                 | Never; documented choice.                                                                                                         |
| `eslint.config.mjs`                                             | `@typescript-eslint/no-confusing-void-expression` with `ignoreArrowShorthand`                                                                                                                                                                                                                                                                                                                                                                                                                                       | `onClick={() => setOpen(true)}` is the React handler idiom; the other cases of the rule stay on.                                                                                                                                                                                                                                                                                                                                                                                                         | Never; documented choice.                                                                                                         |
| `eslint.config.mjs`                                             | `@typescript-eslint/only-throw-error` allows `Response`                                                                                                                                                                                                                                                                                                                                                                                                                                                             | TanStack Router signals redirects by throwing `Response` objects.                                                                                                                                                                                                                                                                                                                                                                                                                                        | Router offers a non-throwing redirect API.                                                                                        |
| `eslint.config.mjs`                                             | test files, `test-support/**`, `e2e/**`, `scripts/**` may use magic numbers, non-null assertions, `beforeEach` fixture assignment, devDependencies                                                                                                                                                                                                                                                                                                                                                                  | Test and tooling idioms; production code keeps the strict set.                                                                                                                                                                                                                                                                                                                                                                                                                                           | —                                                                                                                                 |
| `eslint.config.mjs`                                             | `import-x/core-modules: ['cloudflare:workers', 'cloudflare:test']` and knip `ignoreDependencies: ['cloudflare']`                                                                                                                                                                                                                                                                                                                                                                                                    | workerd virtual modules have no package on disk.                                                                                                                                                                                                                                                                                                                                                                                                                                                         | knip/import-x learn the `cloudflare:` scheme.                                                                                     |
| `tsconfig.base.json`                                            | `skipLibCheck: true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Type-checking third-party `.d.ts` is slow and fails on bugs we cannot fix.                                                                                                                                                                                                                                                                                                                                                                                                                               | Never; documented choice.                                                                                                         |
| `vitest.config.ts`                                              | Coverage excludes only test/support files, generated route data, the application/auth/Zod startup seams, dedicated engine/video Worker entries, and workerd-only database/service bindings.                                                                                                                                                                                                                                                                                                                         | M19 counter evidence disproved the old claim that browser coverage cannot instrument canvas, provider, PDF, locale and main-thread video code. Those exclusions were removed on 2026-09-09. Executable coverage includes TypeScript/TSX; raw JSON/CSS remain asset validation and rendered-UI concerns. Existing global 90/90/90/85 floors are unchanged. Remaining startup seams have browser/build proof; dedicated Worker and D1 binding paths have actual browser-message/workerd integration proof. | Retire each remaining exception when its separate execution context becomes instrumentable; never exclude ordinary untested code. |
| `src/worker/test-support/*.ts`                                  | `{} as never` binding placeholders and one `as unknown as` for the migration binding                                                                                                                                                                                                                                                                                                                                                                                                                                | Test-only stand-ins for Cloudflare bindings the memory adapter never touches.                                                                                                                                                                                                                                                                                                                                                                                                                            | —                                                                                                                                 |
| `src/client/lib/zod-config.ts`                                  | Zod `jitless: true`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Avoids the `new Function` probe that strict CSP reports; costs the JIT fast path on a client that parses tiny payloads.                                                                                                                                                                                                                                                                                                                                                                                  | Zod stops probing under CSP.                                                                                                      |
| `src/client/video/worker.ts`, `transcode.browser.test.ts` (M17) | one `self as unknown as VideoWorkerScope` cast; two `@typescript-eslint/unbound-method` disables in the test                                                                                                                                                                                                                                                                                                                                                                                                        | mediabunny's public types reference DOM-only types (`HTMLCanvasElement`), so the video worker is type-checked under the DOM lib, not the WebWorker lib the engine worker uses; the dedicated-worker globals are reached through one asserted scope, as `main.tsx` does for the launch queue. The test disables capture `VideoSampleSink.prototype.samples` and `Output.prototype.cancel` to spy on frame-closing and cancellation, each re-invoked with `.apply(this)`. No `any`/`!`/`@ts-ignore`.       | mediabunny publishes WebWorker-lib-safe types.                                                                                    |
| `wrangler.jsonc`                                                | `compatibility_date` held at 2026-08-22                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Newest date the Workers pool's workerd accepts (pool 0.22.0).                                                                                                                                                                                                                                                                                                                                                                                                                                            | Pool ships a newer workerd; bump both.                                                                                            |
| `eslint.config.mjs`                                             | `no-magic-numbers` off for `src/client/**/catalogue.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Font and symbol catalogues are literal data tables; the numbers (font weights) are the data.                                                                                                                                                                                                                                                                                                                                                                                                             | Never; documented choice.                                                                                                         |
| `eslint.config.mjs`                                             | `no-magic-numbers` off for `src/client/engine/metadata/**`                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Byte-format code (JPEG segments, PNG chunks, TIFF/Exif edits): the marker bytes, chunk-type codes and field offsets are the file format itself; naming every `+2`/`+4` offset would obscure rather than clarify. Same rationale as `catalogue.ts`.                                                                                                                                                                                                                                                       | Never; documented choice.                                                                                                         |
| `segments.ts`, `exif-fixtures.ts`                               | `eslint-disable unicorn/prefer-https` on the XMP APP1 identifier                                                                                                                                                                                                                                                                                                                                                                                                                                                    | The XMP segment identifier is literally `http://ns.adobe.com/xap/1.0/\0`, an XML namespace fixed by the Adobe XMP spec (not a fetched URL); https would not match the bytes cameras write.                                                                                                                                                                                                                                                                                                               | Never; the format defines it.                                                                                                     |
| `src/client/engine/metadata/write.ts`                           | `new Blob([bytes] as BlobPart[])`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `Uint8Array<ArrayBufferLike>` is a valid `BlobPart` at runtime but not under the lib.dom generic in TS 6; the cast bridges it, as in `zip.ts`.                                                                                                                                                                                                                                                                                                                                                           | lib.dom widens `BlobPart` to accept `ArrayBufferLike`-backed views.                                                               |
| `knip.jsonc`                                                    | `ignoreDependencies` pattern for `@fontsource/*` and `@fontsource-variable/*`                                                                                                                                                                                                                                                                                                                                                                                                                                       | Fonts are reached through `import.meta.glob`, which knip cannot follow; `catalogue.audit.test.ts` checks every catalogue entry against the installed package and `preview.browser.test.ts` loads each one, so an unused package still fails a gate.                                                                                                                                                                                                                                                      | knip follows `import.meta.glob`.                                                                                                  |
| `package.json`                                                  | `quality` omits `security:sast`, `test:e2e`, and the audits                                                                                                                                                                                                                                                                                                                                                                                                                                                         | They need machine tools (semgrep, browsers, Chrome); CI runs sast and e2e unconditionally, audits run at UI milestones.                                                                                                                                                                                                                                                                                                                                                                                  | —                                                                                                                                 |
| `public/_headers`                                               | `script-src` and `frame-src` allow `https://challenges.cloudflare.com`                                                                                                                                                                                                                                                                                                                                                                                                                                              | Cloudflare Turnstile loads its widget script and challenge frame from that origin; there is no self-hosted alternative. Only that host, only those two directives.                                                                                                                                                                                                                                                                                                                                       | Turnstile is dropped or Cloudflare serves it from the zone.                                                                       |
| `public/_headers`                                               | `script-src` allows `https://static.cloudflareinsights.com`, `connect-src` allows `https://cloudflareinsights.com`                                                                                                                                                                                                                                                                                                                                                                                                  | The `blowmoney.net` zone has Cloudflare Web Analytics "automatic setup" on, which injects an SRI-pinned, cookie-less beacon into every HTML response; without the allowance it is blocked and logs a CSP error on every page. Turning the injection off is a dashboard setting on the zone.                                                                                                                                                                                                              | Automatic setup is disabled on the zone; then remove both entries.                                                                |
| `public/_headers`                                               | `script-src`/`frame-src`/`connect-src` allow the M16 cloud-import picker origins: Google (`apis.google.com`, `accounts.google.com`, `docs.google.com`, `www.googleapis.com`), Dropbox (`www.dropbox.com`, `*.dropboxusercontent.com`, and for save `api.dropboxapi.com` + `content.dropboxapi.com`), OneDrive (`login.microsoftonline.com`, `graph.microsoft.com`, and the download/upload hosts `*.files.1drv.com`, `*.up.1drv.com`, `my.microsoftpersonalcontent.com`, `*.sharepoint.com`, `*-my.sharepoint.com`) | Each picker loads its vendor SDK and downloads the chosen files from these hosts; there is no self-hosted alternative. A picker is offered only when its keys are configured, but the CSP allowances are static. Origins move with `src/shared/constants.ts` and the per-provider modules.                                                                                                                                                                                                               | A picker is dropped, or Cloudflare serves the SDK from the zone.                                                                  |
| `src/client/lib/imports/dropbox-save.ts`                        | one `eslint-disable-next-line unicorn/prefer-code-point` on the `Dropbox-API-Arg` escaper                                                                                                                                                                                                                                                                                                                                                                                                                           | The header value must be ASCII, and the escaper walks UTF-16 **code units** on purpose so a surrogate pair becomes the two `\uXXXX` escapes JSON understands; `codePointAt` would emit one out-of-range code point and break the escape.                                                                                                                                                                                                                                                                 | Never; the byte-exact escaping is the point.                                                                                      |
| `public/_headers`                                               | `Cross-Origin-Opener-Policy` relaxed from `same-origin` to `same-origin-allow-popups`                                                                                                                                                                                                                                                                                                                                                                                                                               | All three M16 pickers hand their result back through a popup's `window.opener` (Google GIS token, Dropbox Chooser, MSAL sign-in); a bare `same-origin` COOP nulls the opener and the picker hangs. `allow-popups` still blocks a cross-origin openee from referencing this window.                                                                                                                                                                                                                       | The pickers move to a non-popup flow, or are removed.                                                                             |
| `npm audit`                                                     | 4 moderate advisories accepted (esbuild GHSA-67mh-4wv8-2f99 via `drizzle-kit`'s bundled esbuild)                                                                                                                                                                                                                                                                                                                                                                                                                    | Development-only dependency; the advisory concerns esbuild's dev server accepting cross-origin requests, which this project never runs. The gate is `--audit-level=high`; the review action fails pull requests at high.                                                                                                                                                                                                                                                                                 | `drizzle-kit` ships a patched esbuild.                                                                                            |
| `src/client/bulk/folders.ts`, `bulk-tool.tsx`                   | `file as { webkitRelativePath?: string }` and `event.dataTransfer.items as DataTransferItemList \| undefined`                                                                                                                                                                                                                                                                                                                                                                                                       | lib.dom types both as always present, but `webkitRelativePath` is absent in jsdom and `items`/`webkitGetAsEntry` are absent on browsers without folder-drop support; the casts let the runtime-optional value be checked.                                                                                                                                                                                                                                                                                | lib.dom types these File System / drag APIs as optional.                                                                          |
| `eslint.config.mjs` (M18 RTL)                                   | `watermark-rtl/no-physical-utilities` off for the editor overlays (`crop-overlay.tsx`, `mark-overlay.tsx`), for any line carrying a `physical: geometry` comment (the seven centred modals' `left-1/2`), and for `src/client/**/*.test.tsx`                                                                                                                                                                                                                                                                         | The overlays position handles by literal pointer/keyboard pixel geometry, and the centred modals' `left-1/2` pairs with a physical `-translate-x-1/2` — neither pointer coordinates nor `translate` are mirrored by `dir`, so both keep the physical utility and centre correctly in LTR and RTL. Test `.tsx` files assert on the physical class strings a component renders (including the overlays' geometry), so the shipped-component gate does not apply to them.                                   | Never for the geometry cases; the test exemption goes if the rule is taught to skip assertion strings.                            |
| `scripts/vendor-fonts.py` HTTPS download                        | `nosemgrep: python.lang.security.audit.httpsconnection-detected.httpsconnection-detected` on the connection call only                                                                                                                                                                                                                                                                                                                                                                                               | The rule flags every HTTPSConnection call. The helper supplies `ssl.create_default_context()`, enforces exact HTTPS hosts, rejects credentials/ports/redirects, and has positive/negative tests that assert hostname and certificate verification. Primary rule and Python documentation are linked in `docs/verification/m19/creative-library.md`.                                                                                                                                                      | Remove when the rule recognizes an explicit verified TLS context or the canonical downloader changes.                             |
| `scripts/vendor-stickers.py` HTTPS download                     | `nosemgrep: python.lang.security.audit.httpsconnection-detected.httpsconnection-detected` on the connection call only                                                                                                                                                                                                                                                                                                                                                                                               | Same audited TLS boundary as the font downloader; required fixed GitHub hosts only. Default certificate trust remains enforced and redirects are refused. No global scanner configuration is disabled.                                                                                                                                                                                                                                                                                                   | Remove when the rule recognizes an explicit verified TLS context or the canonical downloader changes.                             |
| `scripts/vendor-stickers.py` Git blob identity                  | `nosemgrep: python.lang.security.insecure-hash-algorithms.insecure-hash-algorithm-sha1` on the Git object calculation only                                                                                                                                                                                                                                                                                                                                                                                          | Git's pinned tree supplies SHA-1 object names, so replacing this algorithm would break identity comparison. `usedforsecurity=False` states its purpose; SHA-256 still records downloaded asset integrity. A fixed independent `git hash-object` oracle tests the calculation; no SHA-1 test suppression exists. See the creative-library evidence and linked Git format documentation.                                                                                                                   | Remove if the source repository migrates to SHA-256 object names or this Git identity comparison is retired.                      |
| `eslint.config.mjs` generated task files                        | `temp/**` directory exclusion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Isolated test state, disposable red-drill checkouts and scanner mirrors belong under the ignored temporary directory. Linting repeated repo mirrors exhausted the 4 GiB Node heap. Canonical source remains outside this directory, and the independent publication gate forbids publishing it.                                                                                                                                                                                                          | Retain while tooling uses this generated directory; never place product source there.                                             |
