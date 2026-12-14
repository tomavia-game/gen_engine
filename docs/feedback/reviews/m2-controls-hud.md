# Review: controls stream HUD work, 05015cb1 -> e9978898 (a2f225ff #126, 4b211b81 #141, b92c4662 #140)

This was a read-only review. I read the three commits in full with `git show`, read the files they touch at e9978898 (styles.ts, PlayHud.tsx, layout.ts, notices.ts, NoticeViews.tsx, Widgets.tsx, open/styles.ts, open/flesh/{index.tsx,fleshStyle.ts,ClarityHud.tsx}, OpenHud.tsx, status.ts, TitleIntro.tsx, index.tsx), the two check scripts, the dev-ui mock changes and the stream's account. For context I also read the 2D and diorama cameras and the sim's call timing (`packages/sim/src/open/story/calls.ts`, `STORY` in tuning.ts). I ran nothing. Pixel numbers below are worked out by hand from the CSS: font size `clamp(12px,2.25cqmin,21px)`, or `clamp(11px,2.9cqmin,18px)` when the container is at most 520 px tall. The game owns the whole viewport (`apps/web/app/globals.css` play-lock), so the CSS container is the browser window.

## A. Regressions outside the tested cases

**A1. MAJOR: the top-centre column collapses in tall or narrow desktop windows, and the side-view boss bar goes with it.** The cause is `styles.ts:459` `.gx-tc{width:min(30em,44cqw,112cqw - 51em)}`, added in a2f225ff. It applies to every game and every state, not only boss fights. The `max-height:520px` block overrides it, so phones are unaffected. In a 960x1080 window (half of a 1080p screen) the font is 21 px and 112cqw - 51em = 1075 - 1071, about 4 px. Before the change the column was 422 px wide. In that window:
- The hint chip and the wave and timer chips are squeezed to min-content (one word per line).
- In side view the boss bar (`.gx-tc.has-boss .gx-boss{width:100%}`) is about 4 px wide, and its name is cut to nothing by `.gx-boss-name` nowrap plus ellipsis.

Other sizes: a 1080x1920 portrait monitor gives 139 px, 800x600 gives about 208 px and 1024x768 about 265 px. The stream's own note says "no change at 1280 x 720 or on a phone", which is true but checks only those two sizes. Fix: give the column a floor, for example `max(18em, ...)`, and accept a small overlap with the tracker; or drop the third term below some width. Confirm by running `boss-hud-check.mjs` with `SIZES.desktop = {width:960,height:1080}`.

**A2. MINOR: on touch in an open world, the boss bar and toasts share one band.** `bossSlot(_, _, true)` returns `"bottom"`, and on touch `styles.ts:503` lifts `.gx-bc` to `top: et+3.2em`, 48cqw wide and centred. At 844x390 that box covers about 219..624 by 46..~120 px. b92c4662 now puts the touch toasts in `.gx-fl-top` (`open/flesh/index.tsx:103`, 23cqw..69cqw from et+.4em), which is the same band. The call card was already there; the toasts are new. Both open fixtures have bosses (`open_saltmarrow.ts:92`, `open_sundered_vale.ts:80`), so in an open-world boss fight on a phone a pickup toast overlaps the boss bar and bark. This contradicts the stream's statement in layout.ts that "touch puts them at the top in every view", and the claim that no two boxes intersect. Neither check covers an open-world boss. This is unverified; confirm with an `ow_*` dev scenario that sets `state.boss`, run through `hud-layout.mjs --only open --sizes phone`.

**A3. MINOR: on touch, toasts can push the status column (hunger, collectible, sneak badge) out of view.** `fleshStyle.ts:15`: the touch status column's top is `max(--gx-fl-cardsend, ...)`, and its bottom is `eb + 9em` with `overflow:hidden`. `--gx-fl-cardsend` is measured below `.gx-fl-top`, which now holds call, street event and up to three toasts. At 844x390, a call (about 70 px) plus three toasts (about 66 px) gives a column top of about 160 px against a usable bottom of about 293 px. Adding a street-event card leaves a column of roughly 60 px, so the lower chips are clipped. Survival gathering produces exactly this burst of pickup toasts. `ow_busy` is city-only and has no needs meters or life card, so it cannot catch this.

**A4. MINOR: on desktop, toasts now sit inside a clipped column.** `.gx-fl-col` has `top: et+6.6em`, `bottom: eb+18em` and `overflow:hidden`. Toasts at its head (desktop and pad) take height from the chips beneath. Usable height is about 292 px at 1280x720, about 217 px at 960x540 and about 92 px at 844x390 with keys (for example a small laptop window). Long toasts ("Night is coming. Get to light or shelter, or sleep in a bed.") wrap to two or three lines in a 14em column, so two or three toasts clip the chips under them at the smaller sizes. Before, toasts lived in `.gx-tl`, which does not clip.

**A5. MINOR: the open-world centre cap is very narrow in near-square desktop windows.** `open/styles.ts:24` defines `--gx-ow-centrecap = 2*(56cqw - er - 3.8em - min(21em,40cqw))`. At 900x900 that is about 94 px, at 1024x768 about 254 px and at 600x900 about 62 px. The briefing, objective card and banners (`.gx-center>*`) become very tall and narrow, and a display-font banner title overflows sideways. In the `max-height:520px` block `.gx-center{right:16cqw}` moves the centre line to 42cqw, so the formula's 44cqw no longer holds there either.

**A6. MINOR: in side view without a boss, the bark is in the column and the hint can reach the banners.** The bark now heads `.gx-tc` whenever `bossSlot` says top, with or without a boss (`PlayHud.tsx:68`). After a defeat, `has-boss` is gone and banners return to 22cqh (desktop) or 30cqh (touch). On touch the hint keeps `margin-top:3.6em` (styles.ts:506), even though `.gx-bc` is now empty in regional games. At 844x390, a two-line defeat bark, a wave chip, the hint's 3.6em margin and a two-line hint end at about 130 px, against a banner top of 117 px. The "Defeated" banner and the defeat bark are pushed together (`notices.ts:399-400`). This is rare, since it needs a hint up as well. The 3.6em margin is dead weight for regional touch games now and could be dropped there.

**A7. NOTE: the 12em banner offset assumes a column of at most 12em.** `styles.ts:463` `.gx-tc.has-boss~.gx-center{top:calc(et+12em)}`. By my count, boss bar, one-line bark, wave chip and a two-line hint come to about 11.7em. A two-line bark (more than about 45 characters at 1280x720) or a three-line hint (likely once A1 narrows the column) overlaps a banner. Neither check tests banner against player, because `player-clear` publishes only the bark, not the boss-intro banner. My estimate is that the intro banner stays clear of a side-view player at both tested sizes, about 60% down on the phone, but this is not measured.

**A8. NOTE: the reasoning for keeping top view at the bottom is not established, though nothing regressed there.** Top view with keys or a pad keeps the bottom slot, which is unchanged. But both cameras clamp to locked-room bounds: 2D `render2d/camera.ts:108,121`, and the diorama `render3d/camera.ts` clamp with `mS = min(hdS*0.9, h/2)`. A player on the southmost floor row is therefore about one tile above the bottom edge. The bottom stack is about 1.8 tiles tall at 1280x720 (about 95 px against 53 px per tile). `boss-hud-check` samples top-view spots only at 0.8, 0.65 and 0.5 of the room height (lines 157-160), never the lowest walkable row, and it ran the 2D renderer only. The 3D diorama, which places the player off-centre and lower, was not checked. Confirm by adding `b.y + b.h - 1.5` to `ys`.

**Unaffected by these commits:** pause menu, help and controls panels, death and win screens, level-up and shop. They are modals, and no changed selector reaches them. The content and telemetry notices live in apps/web with their own CSS (not read in depth). The title screen changes only `.gx-title-syn`, which is unclamped on desktop and still hidden on screens at most 520 px tall. The permadeath note shares that class and is therefore also hidden on phones, but that predates this range. My estimate is that a 400-character synopsis plus a two-line title still fits at 1280x720 (about 590 of 720 px). Nothing caps it in windows just over 520 px tall; not measured.

### `bossSlot(view, kind, open)` in every combination (layout.ts:33)

`view` is `spec.meta.view`, which is `"side"` or `"top"`. The diorama is a renderer for top view and gets `"top"`; the function cannot tell it apart. `kind` is one of keyboard, gamepad, touch.

| view | kind | open | returns | rendered |
|---|---|---|---|---|
| side | keyboard / gamepad | false | top | first in `.gx-tc` |
| side | touch | false | top | first in `.gx-tc`; `.gx-bc` is empty |
| top (2D or diorama) | keyboard / gamepad | false | bottom | `.gx-bc` at the bottom, as before |
| top (2D or diorama) | touch | false | top | first in `.gx-tc` |
| any | any | true | bottom | `.gx-bc`: bottom on desktop; on touch CSS lifts it to the top beside the column (A2) |

PlayHud is the only caller (`PlayHud.tsx:42`) and it uses the result for both the bar and the bark. No caller ignores it.

## B. Cards held behind a call (#140)

- **Simulation state is untouched.** Sound. `cardsWait` only reads `mode` and `open.call` through the store, and the call is timed by the sim (`calls.ts:68-72`). Nothing in the HUD writes back.
- **The delay is bounded but can be long.** A call lasts `3.5 + 0.045*len` seconds (`tuning.ts:942-945`), and up to 6 calls queue with 1.2 s gaps. In each gap the lane is released, so a held card shows for 1.2 s, is hidden again by the next call, and comes back afterwards. A six-call chain gives about 50 s of flicker and delay. This matters in real fixtures. Saltmarrow puts a call in the begin actions of timed or pressured stages: `open_saltmarrow.ts:400` (add_wanted 2 plus a call), `:485` (a timed stage plus a call). The "New objective" card for those stages is hidden for the call's 6 to 7 s while the timer runs. The mission panel still shows the instruction, so nothing is unreadable. Mission rewards that start a call (`:414`, `:433`) hide the "Mission passed +money" card a frame after it appears. **MINOR**, a design trade-off the stream documents.
- **MINOR: a card can be lost.** The major queue is capped at 4 and overflow drops the oldest queued card silently (`notices.ts:247`, `queue.shift()`). Before this change the lane was held only while the sim was paused behind a panel. Now it is held during live play, so a call chain after a mission (passed, objective done, act banner, a new district's region banner, busted) can exceed one visible plus four queued, and the oldest queued card is dropped. That is usually the "Mission passed" card with the reward. Likely rare, but unbounded by design. Suggested test: during a held call, push five distinct major cards and assert all five show after release.
- **NOTE: Enter can dismiss a briefing the player never saw.** Enter dismisses the briefing if it is in `visible("major")` (`index.tsx:160-162`), and `openHelp` does the same (`:259`). Neither checks `notices.held`, so a briefing hidden by a call can be dismissed unseen. This needs a call to start while the briefing is up (after loading a save with a call mid-flight), so it is rare.
- **NOTE: pause time is counted twice for a held card.** Pausing during a call adds the pause to a visible held card twice (`setPaused` and again on hold release), so the card stays up longer. Harmless.
- **No card is shown twice.** Notices are keyed and `replace` merges into the queue, so I see no double show.
- **Death or win during a call.** The call does not tick outside "playing", so the hold lasts through the death screen and resumes after respawn. If the game ends during a call, the lane stays held, but the end screen covers it.
- **NOTE: the opening lesson flickers.** `teachingBusy` ignores held cards (`notices.ts:221`), so the opening lesson can show during a call and then vanish when the queued card is released.

## C. Text wrapping (#141)

- **The wrap is pure CSS** (`overflow-wrap:anywhere` on `.gx-quest-title span` and `.gx-ow-place`; the clamp removed from `.gx-cl-after`). The only code is `placeLabel`, a character-count switch to the two-line pill style, which measures nothing.
- **Long words, CJK and RTL.** A long word or a title with no spaces breaks anywhere, and CJK breaks normally, so nothing is cut. RTL text has no `dir` and lays out left to right, which is ugly but not cut.
- **`.gx-cl-after` has no cap at all (MINOR).** The "Then" line in the mission panel grows downward. On touch at 844x390, `.gx-ow-right` (vehicle gauge, weapons) sits at `top:30cqh` (117 px) under the panel. A running mission card, a How line and a three-line Then line could reach it. `hud-layout` tests only the no-mission NEXT panel (`ow_busy`, `ow_inside`), not a running mission.
- **`.gx-ow-place` grows upward over the minimap.** It is bottom-anchored with max-width 15em, so a 45-character name takes three lines. It does not hit other boxes.
- **The tracker step checks only clipping inside `.gx-quests`.** A taller tracker is never measured against `.gx-tc`, the waypoint or the touch buttons. My estimate is that a two-line title adds about 10 px at 844x390, so the risk is low.

## D. The two check scripts

Both measure real DOM rectangles with a tolerance of about 1 px. I agree with the stream that they would fail on the old code. Specific gaps:

**boss-hud-check.mjs**
- **The phone run does not assert the touch layout.** The phone layout depends on one tap (line 120). The measured `kind` is printed (line 122) but never asserted. If the tap fails to switch layouts, the "phone" run tests the keyboard layout at 844x390 and still passes.
- **The caption is not checked in player-clear.** The header says player-clear runs "with the bark caption up the whole time", but nothing checks that `.gx-bark` is present in that step. If it is absent, the step passes more easily.
- **Touch buttons (`.gx-tbtn`) are in neither COVER nor MEET.** No overlap with them can fail; this is documented.
- **Top-view spots never include the lowest row** (A8), and only the 2D renderer is tested.
- **Not vacuous:** the no-collisions step does assert that bar, bark, wave, hint and banner were all shown (`missing`), and player-clear requires at least 3 spots.

**hud-layout.mjs**
- **`__clipped` only sees text cut by an ancestor that clips.** Text spilling out of a box that does not clip (a long word in an `overflow:visible` chip) leaves the box rectangle unchanged, so `__overlaps` misses it.
- **The tracker step cannot detect the tracker colliding with other HUD boxes.** It does not test overlaps at all.
- **The title step cannot fail on the phone,** because the synopsis is hidden there. This is documented.
- **The open step's selectors are adequate.** The hang-up tap's `.catch(()=>null)` is safe because the mock call never times out (`openMocks.ts:300,341`), so a broken dismiss makes "never showed" fail. `present()` guards the key boxes.
- **No open-world boss, survival needs, life card or running mission panel** is covered (A2, A3, C).

## E. Tests

- **`layout.test.ts` (new).** The `bossSlot` table and both render assertions (`gx-tc has-boss` contains `gx-boss`; top view has it in `gx-bc`) would fail on the old PlayHud. There is no touch or open render case.
- **`wrap.test.ts` (new).** Each of the three rule checks fails on the old CSS (nowrap, line clamp, nowrap and ellipsis). It checks only blocks whose selector is exactly the target, so a cutting rule under a more specific selector would slip through. Acceptable for now.
- **`notices.test.ts`.** The diff is purely additive. The new hold test fails without `cardsWait` in `observe`: the card would show and expire during the 10.4 s advance.
- **Loosened expectations.** None. In this range, `git diff 05015cb1 e9978898` on runtime tests shows no deleted or loosened expectation.

## F. Files outside packages/runtime

Only `docs/feedback/streams/d-controls-hud.md` and 18 `.webp` before/after shots under `docs/feedback/streams/d-controls-hud/`. Both belong to this work. The study fixtures are inside the package, at `packages/runtime/scripts/fixtures/study/`. `@gen/spec`, the sim, the renderers and apps/web are untouched.

## Summary

- **No BLOCKER.**
- **One MAJOR (A1):** the new third term in the `.gx-tc` width collapses the top-centre column to a few pixels in tall or narrow desktop windows. At 960x1080 it is about 4 px, and since the side-view boss bar now lives there, it disappears; hints become one-word-per-line towers. Only 1280x720, 1280x800 and 844x390 were tested.
- **The rest is MINOR or NOTE:**
  - Touch toasts now share a band with the open-world boss bar, and can push the touch status column out of view.
  - Desktop toasts sit in a clipped column.
  - The card queue silently drops its oldest card if more than five pile up during a call chain.
  - Delays behind calls are bounded but up to tens of seconds, with flicker in the gaps between calls.
  - The checks never assert the touch layout in `boss-hud-check`, never sample the lowest top-view row, and do not cover an open-world boss, survival meters or a running mission's "Then" line.
- **Sound:** `cardsWait` leaves the sim alone. The wrap is CSS-only and handles long words. The tests would fail without their changes, and no expectation was loosened. All touched files outside the package are docs.
