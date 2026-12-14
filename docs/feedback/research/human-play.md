# How people play: numbers for the bots' human model (stream G)

Research for deliverable 2 of [../streams/g-difficulty.md](../streams/g-difficulty.md). It gives one value per profile for each behaviour the human model needs:

- **newcomer**: new to games; proves `relaxed`.
- **average**: plays sometimes; proves `standard`.
- **practised**: plays action games often; proves `tough`.

How to read it. Each section gives what the sources say, then the value chosen for each profile, with one line of reasoning. **Source** means the number, or the range it was picked from, comes from the cited work. **Estimate** means it is our own judgement, anchored on the nearest source. Many game-specific numbers are estimates, because almost no published work measures them. Calibration from real play (stream H) should replace the estimates first.

Checking. The URLs were found with web search on 2026-12-14. Full texts on `pmc.ncbi.nlm.nih.gov` and some other hosts were not reachable from the build session, so some figures come from abstracts or secondary summaries; the text says so where it matters. A few classic works are cited from their standard reference and marked "(reference only)".

Today's bots, for comparison. They react in 0.12 to 0.45 s, press attack every 0.12 to 0.37 s (2.7 to 8 presses per second) whenever in reach, pick dodges with the simulation as a perfect forward model, never pause to read, and retry a boss up to 6 times. The fastest of those numbers are faster than people can do (see 1 and 2).

---

## 1. Reaction time

**Sources**
- Woods et al. 2015, "Factors influencing the latency of simple reaction time", *Frontiers in Human Neuroscience* 9:131. https://www.frontiersin.org/articles/10.3389/fnhum.2015.00131 . 1,469 adults aged 18 to 65: mean simple visual RT 231 ms, or 213 ms after correcting for hardware lag. It rises 0.55 ms per year of age. Sex and education made no difference.
- Dye, Green & Bavelier 2009, "Increasing speed of processing with action video games", *Current Directions in Psychological Science* 18(6):321-326. https://pubmed.ncbi.nlm.nih.gov/20485453/ . Action-game players are about 10 to 12% faster than non-players across many RT tasks, with no loss of accuracy. A later diffusion-model reanalysis disputes that the gain comes from faster perception (van Ravenzwaaij et al. 2014, https://www.apa.org/pubs/journals/features/xge-a0036923.pdf). Either way, the RT difference itself is real.
- Hick 1952, "On the rate of gain of information", *QJEP* 4:11-26, and Hyman 1953, *JEP* 45:188-196 (reference only). Choice RT grows with log2 of the number of equally likely alternatives. A typical slope is about 150 ms per bit, but it depends on the task and shrinks with practice and with highly compatible stimulus-response pairs. Summary: https://en.wikipedia.org/wiki/Hick%27s_law . Hyman showed that **rare or unexpected** stimuli carry more information and take longer. That is the basis for an "unfamiliar warning" penalty.
- Basner & Dinges 2011, "Maximizing sensitivity of the PVT to sleep loss", *Sleep* 34(5). https://pubmed.ncbi.nlm.nih.gov/21532951/ . Vigilance research counts responses under 100 ms as false starts (anticipations) and responses over 500 ms as lapses.

**Reading for games.** Lab simple RT (about 0.21 to 0.25 s) is a floor. In a game the warning sits in a busy scene, the player may be looking elsewhere, and the response is a movement, not one key press. So in-game reactions are slower. Choice RT with 2 to 4 options (dodge left, dodge right, jump, block) adds 1 to 2 bits, about 0.15 to 0.3 s in lab terms. A bot reaction of 0.12 s is close to the anticipation zone. People react that fast only when they predicted the event, and section 9 models prediction through learning.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| simple reaction, s | 0.32 | 0.27 | 0.23 | Woods 2015 floor 0.21 to 0.23; plus about 0.05 to 0.1 for a game scene (estimate); practised at about 10% faster (Dye 2009) |
| choice reaction (2-4 options), s | 0.55 | 0.45 | 0.36 | simple RT plus 1.5 to 2 bits under Hick-Hyman; practice lowers the slope (estimate within the sourced range) |
| extra for an unfamiliar warning, s | 0.25 | 0.15 | 0.08 | Hyman 1953 direction; size is an estimate. Falls to 0 as the warning is learned (section 9) |
| per-event spread (SD), s | 0.08 | 0.06 | 0.04 | RT distributions are right-skewed; use a log-normal or ex-Gaussian (estimate) |

## 2. Button press rate and attack uptime

**Sources**
- Tapping rate: the maximum single-finger tapping rate for healthy adults is commonly given as about 5 to 7 taps per second, with index and middle fingers fastest. Overview: https://en.wikipedia.org/wiki/Tapping_rate . Normative study with 1,519 adults: Hubel et al. 2013, "Computerized measures of finger tapping: effects of hand dominance, age, and sex", *Perceptual and Motor Skills*, https://pubmed.ncbi.nlm.nih.gov/24175464/ . (Only the abstract was read; the 5 to 7 Hz range is the usual figure, not a value taken from that paper.) A maximal rate can be held for only seconds.
- Thompson, Blair, Chen & Henrey 2013, "Video game telemetry as a critical tool in the study of complex skill learning", *PLOS ONE* 8(9):e75129. https://summit.sfu.ca/item/14271 ; data: https://archive.ics.uci.edu/dataset/272 . 3,360 StarCraft 2 players across seven leagues. Actions per minute rise steadily with league. Lower leagues are commonly reported at tens of APM and professionals at several hundred; we did not confirm the per-league table this session. The authors found the **latency to the first action** after looking at a new screen area predicts skill as well as, or better than, APM.

**Reading.** The bot's fastest gap (0.12 s, about 8 Hz) is above the human maximum. In a melee fight a person also moves, watches the enemy and backs off after a hit, so they press attack only part of the time they are in reach. We found no published measure of "attack uptime" in action games, so those values are estimates.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| attack presses per second while attacking | 2.0 | 3.0 | 4.0 | below the 5 to 7 Hz tapping ceiling; practised players come closer to it (estimate) |
| share of in-reach time spent attacking | 0.40 | 0.55 | 0.70 | estimate; newcomers hesitate and over-retreat, and APM-style measures rise with skill (Thompson 2013 direction) |

## 3. Timing error of a rehearsed press (jumps, dodges)

**Sources**
- Wing & Kristofferson 1973, "Response delays and the timing of discrete motor responses", *Perception & Psychophysics* 14:5-12 (reference only). Splits timing variance into a clock part and a motor part. Self-paced tapping varies by a few per cent of the interval.
- Repp & Su 2013, "Sensorimotor synchronization: a review of recent research (2006-2012)", *Psychonomic Bulletin & Review*. https://link.springer.com/article/10.3758/s13423-012-0371-2 . Interval variability is about 2.5% of an 800 ms interval and nearer 4% at 300 ms. Asynchrony SDs are typically some tens of ms, lower in musicians.
- Industry evidence for **predictable** (rhythmic) timing: rhythm games grade a top hit at about ±16 to 23 ms (DDR "Marvelous" ±16.7 ms; StepMania-style base windows ±22.5 / ±45 / ±90 ms for the top three grades). These come from fan documentation, not official sources (https://remywiki.com/DDR_Glossary , https://scrapbox.io/0b5vr/Timing_Window). Even skilled players earn the outer grades regularly, so the spread of real hits is tens of ms even with music to keep time.
- Industry evidence for **platformer** timing: Celeste allows a jump for 5 frames (about 83 ms at 60 fps) after walking off a ledge ("coyote time"). It also buffers a jump pressed shortly before landing. Thorson 2020, "Celeste & Forgiveness", https://maddymakesgames.com/articles/celeste_and_forgiveness/ ; the frame count is from secondary coverage, https://gamerant.com/celeste-coyote-time-mechanic-platforming-impact-hidden-mechanics/ . A notably hard game adds about 80 ms of slack because designers expect late presses of that size.

**Reading.** A jump at a ledge has no beat to follow, so the error is larger than in a rhythm game. Model the press time as the ideal time plus a normal error with the SD below, plus a small late bias for newcomers, who tend to wait until they are sure.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| jump/dodge timing SD, ms | 70 | 45 | 25 | between rhythm-game spreads (tens of ms) and the 80 ms coyote window, which is meant to absorb typical misses (estimate) |
| mean late bias, ms | +30 | +15 | 0 | estimate |
| multiplier in the first uses of a new ability | x2.0 | x1.6 | x1.3 | falls with practice (section 4); estimate |

## 4. Wrong presses and how fast practice helps

**Sources**
- Newell & Rosenbloom 1981, "Mechanisms of skill acquisition and the law of practice", in Anderson (ed.), *Cognitive Skills and Their Acquisition*, 1-55. https://kilthub.cmu.edu/articles/journal_contribution/Mechanisms_of_skill_acquisition_and_the_law_of_practice/6607196 . Time and errors fall as a power function of the number of trials: T = a·N^(-b) + c. Improvement is fast at first and slow later.
- Heathcote, Brown & Mewhort 2000, "The power law repealed: the case for an exponential law of practice", *Psychonomic Bulletin & Review* 7:185-207 (reference only). For one person on one skill, an exponential fits better. An exponential has a fixed half-life in trials, which suits a simulation.
- Fitts & Posner 1967, *Human Performance* (reference only). Skill moves through three stages: cognitive (slow and error-prone, thinking about each press), associative (fewer errors) and autonomous.

We found no published wrong-button rate for game controls. The figures below are estimates. They are consistent with the steep early fall the practice-law literature describes.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| wrong or missed press, first minute of a game | 10% | 5% | 2% | estimate (cognitive stage) |
| wrong press for the first uses of a new ability | 15% | 8% | 4% | estimate |
| floor after practice | 2% | 1% | 0.5% | estimate (autonomous stage) |
| practice half-life (uses of that control until the extra error halves) | 8 | 5 | 3 | exponential law of practice (Heathcote 2000); size is an estimate |

## 5. Reading an instruction

**Sources**
- Brysbaert 2019, "How many words do we read per minute? A review and meta-analysis of reading rate", *Journal of Memory and Language* 109:104047. https://www.gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf . 190 studies, 18,573 participants: silent reading of English non-fiction at 238 words per minute (about 4.0 words/s) and fiction at 260; reading aloud at 183. Children and second-language readers are slower.
- Subtitle practice: Netflix's language-specific timed-text guides set **17 characters per second for adult programmes and 13 for children's**, for example Dutch (https://backlothelp.netflix.com/hc/en-us/articles/215350158-Dutch-Timed-Text-Style-Guide) and Portuguese (200 / 160 words per minute, https://backlothelp.netflix.com/hc/en-us/articles/216787938-Portuguese-Timed-Text-Style-Guide). At about 5.5 characters per word with spaces, 17 cps is about 3.1 words/s and 13 cps about 2.4 words/s. That is what professionals assume people can read while also watching a picture.
- Halo 3 user research (Microsoft Game Studios): players often "didn't know what they were supposed to be doing" until each new objective flashed on screen. NPR 2007, https://www.npr.org/transcripts/14649338 .

**Reading.** In a game the player first has to notice the text and move their eyes to it (the orienting delay), then read it while the game may still be running. Model the pause as `orient + words / rate`. The orienting delay is an estimate: a saccade takes about 0.2 s, plus the moment of noticing.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| reading rate, words/s | 2.5 | 3.2 | 4.0 | children's subtitle rate / adult subtitle rate / Brysbaert's adult silent rate |
| orienting delay before reading, s | 0.6 | 0.4 | 0.25 | estimate |
| re-read chance for text longer than 12 words | 30% | 15% | 5% | estimate; a re-read costs half the reading time again |

## 6. Finding the way to an unseen place

**Sources**
- Coutrot et al. 2018, "Global determinants of navigation ability", *Current Biology* 28:2861 (Sea Hero Quest, millions of players). https://www.gwern.net/doc/iq/ses/2018-coutrot.pdf . Wayfinding efficiency varies widely between people. It declines almost linearly with age from the early 20s, and the authors had to correct for video-game experience because gamers do better. Coutrot et al. 2022 found that in-game distance travelled correlated with real-street distance in London and Paris. https://discovery.ucl.ac.uk/id/eprint/10148458/1/manuscript_jan2022withFigures.pdf
- Chrastil & Warren, "From cognitive maps to cognitive graphs" (2014). https://faculty.sites.uci.edu/spatialneuro/files/2020/08/ChrastilWarren_CognitiveMapsToCognitiveGraphs-1.pdf . **After** learning an environment, people usually take near-shortest routes. Before learning it they cannot.
- Muryy & Glennerster 2021, *PLoS ONE* 16(4):e0247818. https://centaur.reading.ac.uk/96695/9/journal.pone.0247818.pdf . At a junction, choices follow where a target was found before more than the shortest-distance prediction.

We found no single figure for "detour factor to an unseen place", so the numbers are estimates anchored on these studies. With a waypoint marker or compass line the task becomes steering, and only obstacles and dead ends add distance. Without one, people explore.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| path / shortest path, with a marker | 1.25 | 1.15 | 1.05 | estimate |
| path / shortest path, without a marker (unseen place) | 2.0 | 1.6 | 1.3 | estimate; wide spread in Coutrot 2018 |
| chance the first heading is wrong (no marker) | 30% | 20% | 10% | estimate; with a marker use a fifth of this, for misreading the map |
| time before noticing a wrong heading, s | 8 | 5 | 3 | estimate |

## 7. Starting, stopping and turning

**Sources**
- Pashler 1994, "Dual-task interference in simple tasks: data and theory", *Psychological Bulletin* 116(2):220-244. https://pubmed.ncbi.nlm.nih.gov/7972591/ . When two decisions come close together, the second waits for the first to clear a response-selection bottleneck (the psychological refractory period). The second response is slowed by up to the first decision's selection time, typically a few hundred ms at short gaps. Practice shrinks this but rarely removes it.
- Simple RT (section 1) bounds how fast a start or stop can follow a cue.

**Reading.** A start is a reaction plus the key press. A stop is often anticipated, so it is a little quicker. Reversing direction is two decisions (stop, go the other way), so it pays a PRP cost. Values are estimates built on sections 1 and 7.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| start moving after deciding, s | 0.30 | 0.22 | 0.15 | estimate on simple RT |
| stop on a target, s (overshoot = speed × this) | 0.25 | 0.18 | 0.12 | estimate |
| reverse direction, s | 0.45 | 0.33 | 0.22 | stop + start, minus overlap (estimate) |
| extra when two decisions overlap (PRP), s | 0.30 | 0.20 | 0.10 | Pashler 1994 range of 0.1 to 0.3 s; practice lowers it |

## 8. Stress and lapses

**Sources**
- Yerkes & Dodson 1908 (reference only): performance rises with arousal and then falls (the inverted U), and the fall comes earlier for hard tasks.
- Baumeister 1984, "Choking under pressure: self-consciousness and paradoxical effects of incentives on skillful performance", *JPSP* 46:610-620 (summary: https://roybaumeister.com/tag/1984/). Beilock & Carr 2001, "On the fragility of skilled performance", *JEP: General* 130:701-725 (reference only). Under pressure, people attend to their own movements and well-learned skills get worse. Novices are hurt by the load on attention, experts by over-monitoring.
- Lapses: vigilance research counts an RT over 500 ms as a lapse (Basner & Dinges 2011, above; Lim & Dinges 2008, reference only). Rested adults show only a handful of lapses in a 10-minute vigilance test; Basner & Dinges 2012 rate 5 or fewer lapses and false starts in 10 minutes as "high" performance. Killingsworth & Gilbert 2010, "A wandering mind is an unhappy mind", *Science* 330:932 (reference only): minds wander about 47% of waking time in daily life. Games hold attention far better than daily life, so that rate is an upper bound.

**Reading.** A lapse is a short window in which the model does not react: new threats are not seen and a held input continues. The rate is anchored on vigilance data (rested adults, under 1 per minute) and sits lower for practised players, who keep attention on the threat. Panic applies below a health threshold and multiplies timing SD and wrong-press rate. The sizes are estimates.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| lapses per minute | 1.0 | 0.6 | 0.3 | PVT lapse counts of rested adults (estimate within range) |
| lapse duration, s | 0.6 to 1.5 | 0.5 to 1.0 | 0.4 to 0.8 | PVT lapses start at 0.5 s (estimate) |
| panic below this health share | 30% | 25% | 15% | estimate |
| panic: timing SD and wrong-press multiplier | x1.6 | x1.3 | x1.1 | choking literature direction; size estimate |
| panic: also over-dodges (dodges with nothing incoming) | 20% of chances | 10% | 0% | estimate |

## 9. Learning a boss pattern

**Sources**
- Practice law (section 4). Each exposure to a telegraphed attack is one trial of "see tell, pick response".
- Bandai Namco's published Elden Ring statistics (March 2023): the deadliest boss, Malenia, killed players 329 million times. https://www.gamingbible.com/news/official-elden-ring-stats-reveal-deadliest-boss-876033-20230321 . With about 20 million copies sold by then (Bandai Namco sales announcement, February 2023; not fetched this session), that is on the order of tens of deaths for each player who reached her. This is a rough figure for a game built to be very hard, played by committed players.
- Juul 2009, "Fear of failing? The many meanings of difficulty in video games", in *The Video Game Theory Reader 2*. https://jesperjuul.net/text/fearoffailing/ . Players prefer failures they feel responsible for, that is, failures they can learn from. Players who never failed rated a game lower.

**Reading.** We found no published count of exposures to learn one attack. Model each attack kind with a "known" level that rises with each survived or failed exposure (exponential with the half-life below). Until it is known, the profile uses the unfamiliar-warning penalty (section 1) and guesses its dodge direction. Once known, it reacts at its choice RT and the dodge direction is right. The bots' perfect forward model is replaced by this.

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| exposures until an attack is reliably avoided (about 80% right) | 6 | 4 | 2 | estimate; practice-law shape |
| first-exposure dodge accuracy against a clear tell | 40% | 55% | 70% | estimate |

## 10. Patience

**Sources**
- Roohi et al. 2020, "Predicting game difficulty and churn without players" (Angry Birds Dream Blast, 95,266 players, 168 levels). https://arxiv.org/pdf/2008.12937 . Among players who did not beat a level, harder levels strongly predict quitting the game.
- Ascarza, Netzer & Runge 2023, field experiment with more than 300,000 players of a free-to-play mobile game. https://business.columbia.edu/sites/default/files-efs/citation_file_upload/ascarza_netzer_runge_2023-12-04.pdf . Lowering difficulty raised engagement and retention, mainly for low-activity (casual) players.
- SayGames on balancing puzzle games: a 50% fail rate means about two attempts on average, and some players need 10 to 20 attempts on a hard level. https://www.pocketgamer.biz/how-saygames-uses-player-data-to-balance-difficulty-in-hybrid-puzzle-games/ (practitioner view).
- Completion data: in a Steam achievement study, for nearly half of the 202 games measured, 10% or fewer of players finished the main game. https://link.springer.com/chapter/10.1007/978-3-319-66715-7_65 . For Doom (2016), about 83% finished the first mission and 21 to 26% finished the game. https://www.gamepressure.com/e.asp?ID=918
- Juul, "In search of lost time: on game goals and failure costs" (2010). https://jesperjuul.net/text/losttime/ . **Time lost per failure** matters more than the number of failures.

**Reading.** Casual players leave after a few failures, and committed players will take many tries on a fight they feel they are learning. No source gives a per-attempt quit curve, so the budgets are estimates. They match the sources' direction: casual players are much less patient, and failure costs count in time. The minutes bound covers failures that are not deaths (lost, cannot find the next step).

| | newcomer | average | practised | basis |
|---|---|---|---|---|
| boss attempts before quitting | 4 | 6 | 10 | estimate; SayGames' 2-attempt median at 50% fail rate and the casual/committed gap (Ascarza 2023) |
| minutes stuck on one step before quitting | 3 | 5 | 10 | estimate; time lost per failure (Juul 2010) |

## 11. Difficulty settings and target success rates

**Sources**
- Wilson, Shenhav, Straccia & Cohen 2019, "The Eighty Five Percent Rule for optimal learning", *Nature Communications* 10:4646. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6831579/ . For learners trained by gradient descent on binary tasks, learning is fastest at about 15.9% errors (about 85% correct). The result is for simple, single choices. Read it as a target per decision (one dodge), not per fight.
- Csikszentmihalyi 1990, *Flow* (reference only): enjoyment is highest when challenge matches skill.
- Hunicke 2005, "The case for dynamic difficulty adjustment in games", ACE 2005. https://users.cs.northwestern.edu/~hunicke/pubs/Hamlet.pdf . Adjusts supply and demand (health, ammo, damage) rather than enemy intelligence. Crash Bandicoot slowed obstacles and added checkpoints after repeated deaths. https://en.wikipedia.org/wiki/Dynamic_game_difficulty_balancing
- Celeste's Assist Mode offers game speed (down to 50%), infinite stamina, extra air dashes and invincibility. https://gameaccessibilityguidelines.com/celeste-assist-mode . This shows what shipped games change for easier play: speed, number of hits and resources, not the layout.

**Common practice.** Easier modes change damage taken, enemy health, aggression (how often attacks come and how many attack at once), tell length, checkpoints and resources. They seldom change the geometry. Targets below are estimates that apply the 85% rule per decision. If about 85 to 90% of single dodges succeed and a fight has about 10 to 15 dangerous moments, with some hits allowed, the fight is won in a few tries.

| | relaxed (newcomer) | standard (average) | tough (practised) | basis |
|---|---|---|---|---|
| per-dodge success at the profile's skill after learning | 92% | 87% | 82% | 85% rule, nudged by difficulty (estimate) |
| final-boss win on first try | 50 to 70% | 25 to 45% | 10 to 25% | estimate |
| final boss won within the attempt budget (section 10) | ≥ 95% of seeds | ≥ 90% | ≥ 85% | estimate; "not trivial" floor: first-try win under 90% on every profile (Juul 2009: never failing lowers enjoyment) |

---

## Recommended parameters

| parameter | newcomer | average | practised | source or "estimate" |
|---|---|---|---|---|
| simple reaction, s | 0.32 | 0.27 | 0.23 | Woods 2015 (0.21 floor) + game scene estimate; Dye 2009 for the gap |
| choice reaction (2-4 options), s | 0.55 | 0.45 | 0.36 | Hick 1952 / Hyman 1953 slope; values estimate in range |
| unfamiliar-warning extra, s | 0.25 | 0.15 | 0.08 | Hyman 1953 direction; estimate |
| attack presses per second, sustained | 2.0 | 3.0 | 4.0 | under 5-7 Hz tapping ceiling; estimate |
| attack uptime share (in reach) | 0.40 | 0.55 | 0.70 | estimate (Thompson 2013 direction) |
| jump/dodge timing SD, ms | 70 | 45 | 25 | Repp & Su 2013, rhythm windows, Celeste coyote time; estimate |
| wrong-press rate, first minute | 10% | 5% | 2% | estimate (Fitts & Posner cognitive stage) |
| wrong-press rate after practice | 2% | 1% | 0.5% | estimate |
| practice half-life, uses | 8 | 5 | 3 | Newell & Rosenbloom 1981, Heathcote 2000 form; estimate |
| reading, words per second | 2.5 | 3.2 | 4.0 | Netflix 13 / 17 cps; Brysbaert 2019 238 wpm |
| orienting delay before reading, s | 0.6 | 0.4 | 0.25 | estimate |
| detour factor to an unseen place, no marker | 2.0 | 1.6 | 1.3 | estimate (Coutrot 2018 spread; Chrastil & Warren) |
| detour factor with a marker | 1.25 | 1.15 | 1.05 | estimate |
| wrong first heading chance (no marker) | 30% | 20% | 10% | estimate |
| start / stop / reverse latency, s | 0.30 / 0.25 / 0.45 | 0.22 / 0.18 / 0.33 | 0.15 / 0.12 / 0.22 | estimate on Woods 2015 |
| overlapping-decision extra (PRP), s | 0.30 | 0.20 | 0.10 | Pashler 1994 |
| lapses per minute / duration s | 1.0 / 0.6-1.5 | 0.6 / 0.5-1.0 | 0.3 / 0.4-0.8 | Basner & Dinges 2011-12 lapse definition; rate estimate |
| panic threshold (health share) / error multiplier | 30% / x1.6 | 25% / x1.3 | 15% / x1.1 | Baumeister 1984, Beilock & Carr 2001 direction; estimate |
| exposures to learn an attack pattern | 6 | 4 | 2 | estimate (practice-law shape) |
| boss attempts before quitting | 4 | 6 | 10 | estimate (Roohi 2020, Ascarza 2023, SayGames) |
| minutes before quitting a stuck step | 3 | 5 | 10 | estimate (Juul 2010 on time lost) |
| first-try final-boss win target | 50-70% | 25-45% | 10-25% | estimate (Wilson 2019 per decision) |

All randomness in the model (reaction spread, timing error, wrong presses, lapses, wrong headings) must be drawn from verify's seeded RNG, as the stream requires.
