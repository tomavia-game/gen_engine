export { staticCheck, createStaticCheck, runStatic, FIX_PASSES, CHECK_PASSES, type Pass } from "./static";
export {
  verify, createVerify, defaultStages, staticStage, checklistStage, hasErrors,
  type VerifyStage, type StageContext, type CreateVerifyOptions,
} from "./pipeline";
export { DYNAMIC_STAGES, registerDynamicStage } from "./dynamic";
export { outrankSolver, claimTarget, SOLVER_CLAIMS, type Replay } from "./outrank";
export { replaySoftlock, softlockPath, type SoftlockReplay } from "./dynamic/solver-replay";
export { calibrate, fromTelemetry, hasPlayData, calibrationShift, paceFactor, type PlayStats, type CalibrationBlocks, type PlayCalibrationFile } from "./dynamic/human/calibrate";
export { CODES, type IssueCode } from "./codes";
export { runPromiseSentences, draftPromiseSentences, draftTruth, upgradeNoun, offersAfterBoss, offersAfterRoom } from "./loop-promises";
export { itemRead, unspentCurrency, unusedItems } from "./uses";
export { unguarded, waveGifts } from "./waves";
export { placePhrases, unknownPlaces, sentencesNamingUnknownPlaces } from "./places";
export { stageChoices, idleChoices, spoilingLabels, winningQuests, LABEL_SPOILER, type StageChoice, type ChoiceOptionInfo } from "./choices";
export { choiceKind, finalChoices, sharedChoiceFlag, type ChoiceKind, type FinalChoice, type OptionEnd } from "./choice-ends";
export { Ctx, type StaticOptions, type TextFinder, type TextHit } from "./context";
export {
  checkText, collectText, plainTextIssues, keptTextIssues, targetOf, itemPlace, recipientOf, stepsGivenBy, winNames, mentions, startsWithVerb, stageLineFits, stageTargetNames, isFiller,
  TIC, collectRegions, OBJECTIVE_VERBS, canJump, saysJump, xpPromiseSentences, XP_PROMISE, accusingSentences, holdsAccusation, maskNames, DODGE_CONTEXT, CROSSING, bannerSentences, signRepeatsBanner, doubleToasts, selfNamedSentences, foeDirections, isFoe, PLAIN_LIMITS, namedEntities, goneNames, namesPhrase, readableText, staleNameIssues, type NamedEntity, type TextString, type Target, type QuestStep, type PlainIssue, type PlainCode,
} from "./text";
export {
  textKinds, gameNames, questTitles, nameCounter, recitedTitle, tellsFor, signsFor, writtenLimits, longestTurn, styleIssues, callsByName, dropName, dropPlayerName, namedAgain, sameOpenings, type KindedText, type NameCounter,
} from "./text-style";
export { FACT_CHECK, FACT_RULE, factLines, factRegion, isFactRule, promisesFacts, regionsWithoutFact } from "./facts";
export { evaluateChecklist, evaluateItem, itemKindCount, objectiveCount, obtainableAbilities, wavesOf, type ChecklistResult } from "./checklist";
export { itemOpensOrCounts } from "./gatewords";
export { afterWin, startAfterWin, type AfterWin } from "./afterwin";
export { reach, choiceNodes, type Reach } from "./opened";
export { storyFoes, type StoryFoe } from "./open/cast";
export { flagUses, type FlagUse } from "./dialogue";
export { READ_CHECK, READ_MIN, givenByHand, isReadRule, namesReadable, promisesReading, readItem, readRuleId, readableCopies, readableItems, readings, singularWord } from "./reading";
export { ANIMAL_CHECK, absentAnimals, animalRef, animalsIn, animalsOfRef, creatureIs, isAnimal, promisedAnimals, type NamedAnimal } from "./animals";
export { MAKE_CHECK, madeItems, promisesMaking, type MadeItem } from "./making";
export { staticSupply, scatteredItems, type Supply } from "./supply";
export { fightsIn, promisesPeace, playerWeaponIds, HARMLESS_WEAPONS, FIGHT_BEATS, FIGHTING_ROLES, type Fight } from "./peace";
export {
  checkPromises, unkeptNames, unkeptAbilities, unsourcedItems, unkeptPromiseHits, unkeptConditions, keepsCondition, strayItems, repeatedCrafts, storyOrder, nameForms,
  itemsNamed, stageRefs, questRefs, oneOff, consumed, hasSource, quotedCountHits, quotedPriceHits, askedCounts, askedTotal, copiesAsked, abilityPhrase, sets as setsCondition, CONDITIONS,
  type Condition, type ConditionHit, type CountHit, type StrayHit, type RepeatedCraft,
} from "./promises";
export { livingSpec } from "./living";
export { forEachActionList } from "./view";
export { directionHits, directionMessage, hasDirections, playedSeeds, type DirectionHit } from "./directions";
export { doubledGifts, paidBy, payPlace, repeatedHandouts, type Gift, type Handout } from "./gifts";
export { finaleEarly, finaleUse, type FinaleUse } from "./finale";
export { mechanicPromiseHits, mechanicMessage, sourcesOf, sourceLine, givenBy, presentEnemyKinds, placedEnemyKinds, type MechanicHit, type MechanicKind, type Source } from "./mechanics";
export { isStealthGame, guardedWay, type GuardedWay } from "./stealth";
export { refSites, type RefSite, type RefKind } from "./refs";
export { buildModel, type Model } from "./solver/model";
export { search, trace, type SearchResult, type Union } from "./solver/search";
export type { ProgressNotes } from "./progress";
export { smoothDifficulty, sparseAreas, type DifficultyChange, type SparseArea } from "./ramp";
export {
  checkOpen, checkOpenProgress, checkContentLimits, contentLimitHits, supplyEstimate, missionPlan, missionPlanFrom, planFor, storyMoney,
  newPlacesAt, shutPlaces, PlaceReach, type NewPlaces,
  runsDry, lastingBlocks, sealedTeleports, type SealedTeleport, boughtVehicles, earlyVehicleGifts, missionsAfter, findRacesNotRaced, saysRace, consistencyFindings, fixFor, applyFix, splitToolMaterial, moneyHandOvers, activateTwins,
  openingDistricts, sealedDistricts, dropUnkeptOpenings, unkeptOpenings, type UnkeptOpening,
  finaleSeal, finaleRegion, idleKeys, type FinaleSeal, winDisagrees,
  earlyKeys, type EarlyKey, strayPlaces, type PlaceHit,
  forcedEndings, unreachableEndings, metChoiceNodes, choiceSetters, type EndingReach, type ForcedEnding, type ChoiceSite,
  skippedTiers, type SkippedTier, givenAt, reachAt, questsBefore, sourceLoops, MAX_HANDED, unmineableStages, stageBlocks, byHand, type UnmineableStage, type HeldSpec, type StoryPoint, type SourceLoop,
  type MissionPlan, type MissionStart, type SupplyRow, type LimitHit, type OpenNotes, type ConsistencyFinding, type SpecFix,
} from "./open";
export { reachableStates, type VisualNeed } from "./visuals/reach";
export { visualStateIssues, visualIssuePath } from "./visuals/check";
export { checkBossFight, type BossCheck } from "./dynamic/human/check";
export { humanFight, humanAttempt, type HumanFight, type HumanAttempt } from "./dynamic/human/fight";
export { judgeBoss, triesToMeasure, humanLine } from "./dynamic/human/stage";
export { Human } from "./dynamic/human/human";
export {
  SIGNS, SIGN_MEANS, RHYTHM, signsIn, signsMessage, signsHint, overusedName, overusedTitle, restatesName, rhythmOf, beyondRhythm, repeatedPhrases, tooEven, retoldLines,
  type Sign, type SignHit, type SignOptions, type Rhythm,
} from "./signs";
export { HABIT, reasonTails, joinedThoughts, splitThoughts, paperTalk, opensWithMyself, teachesFight, sharedFrames, repeatsSelf, type SaidBy } from "./habits";
export { hiddenCount, untrueLines, type Untrue } from "./untrue";
export { ENEMY_ANSWERS, foeIn, mayWarn, plainTip, wrongAdvice } from "./advice";
export { sameSentence } from "./slips";
export { shieldHolder, callsToStep, looksPlural, several, tipShares, vaguePhaseBanners, wrongCounts, playerNames, overnamed, hasPlayerName, type WrongCount } from "./slips";
export { cannotSpeak, foeKind, goalHurtsInnocent, GOAL_VERB, type FoeKind } from "./foes";
export { builtVocab, namedVocab, type ReadyVocab } from "./ready";
