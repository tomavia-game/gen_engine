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
export { unguarded } from "./waves";
export { placePhrases, unknownPlaces, sentencesNamingUnknownPlaces } from "./places";
export { stageChoices, idleChoices, spoilingLabels, winningQuests, LABEL_SPOILER, type StageChoice, type ChoiceOptionInfo } from "./choices";
export { Ctx, type StaticOptions, type TextFinder, type TextHit } from "./context";
export {
  checkText, collectText, plainTextIssues, keptTextIssues, targetOf, itemPlace, recipientOf, stepsGivenBy, winNames, mentions, startsWithVerb, stageLineFits, stageTargetNames, isFiller,
  TIC, OBJECTIVE_VERBS, canJump, saysJump, xpPromiseSentences, XP_PROMISE, accusingSentences, holdsAccusation, maskNames, DODGE_CONTEXT, CROSSING, bannerSentences, signRepeatsBanner, doubleToasts, selfNamedSentences, foeDirections, isFoe, PLAIN_LIMITS, namedEntities, goneNames, namesPhrase, readableText, staleNameIssues, type NamedEntity, type TextString, type Target, type QuestStep, type PlainIssue, type PlainCode,
} from "./text";
export {
  textKinds, gameNames, questTitles, nameCounter, recitedTitle, tellsFor, signsFor, writtenLimits, longestTurn, styleIssues, callsByName, dropName, dropPlayerName, namedAgain, sameOpenings, type KindedText, type NameCounter,
} from "./text-style";
export { evaluateChecklist, evaluateItem, obtainableAbilities, type ChecklistResult } from "./checklist";
export { staticSupply, scatteredItems, type Supply } from "./supply";
export { fightsIn, promisesPeace, playerWeaponIds, HARMLESS_WEAPONS, FIGHT_BEATS, FIGHTING_ROLES, type Fight } from "./peace";
export { askedCounts,
  checkPromises, unkeptNames, unkeptAbilities, unsourcedItems, unkeptPromiseHits, unkeptConditions, keepsCondition, strayItems, repeatedCrafts, storyOrder, nameForms,
  itemsNamed, stageRefs, questRefs, oneOff, consumed, hasSource, abilityPhrase, sets as setsCondition, CONDITIONS,
  type Condition, type ConditionHit, type StrayHit, type RepeatedCraft,
} from "./promises";
export { mechanicPromiseHits, mechanicMessage, sourcesOf, sourceLine, givenBy, presentEnemyKinds, placedEnemyKinds, type MechanicHit, type MechanicKind, type Source } from "./mechanics";
export { refSites, type RefSite, type RefKind } from "./refs";
export { buildModel, type Model } from "./solver/model";
export { search, trace, type SearchResult, type Union } from "./solver/search";
export type { ProgressNotes } from "./progress";
export { smoothDifficulty, sparseAreas, type DifficultyChange, type SparseArea } from "./ramp";
export {
  checkOpen, checkOpenProgress, checkContentLimits, contentLimitHits, supplyEstimate, missionPlan, missionPlanFrom, planFor, storyMoney,
  runsDry, lastingBlocks, sealedTeleports, type SealedTeleport, boughtVehicles, earlyVehicleGifts, missionsAfter, findRacesNotRaced, saysRace, consistencyFindings, fixFor, applyFix, splitToolMaterial, moneyHandOvers, activateTwins,
  openingDistricts, sealedDistricts, dropUnkeptOpenings, unkeptOpenings, type UnkeptOpening,
  finaleSeal, finaleRegion, idleKeys, type FinaleSeal, winDisagrees,
  earlyKeys, type EarlyKey, strayPlaces, type PlaceHit,
  unreachableEndings, metChoiceNodes, choiceSetters, type EndingReach, type ChoiceSite,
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
export { forEachActionList } from "./view";
export { HABIT, reasonTails, joinedThoughts, splitThoughts, paperTalk, opensWithMyself, teachesFight, sharedFrames, repeatsSelf, type SaidBy } from "./habits";
export { hiddenCount, untrueLines, type Untrue } from "./facts";
export { ENEMY_ANSWERS, foeIn, mayWarn, plainTip, wrongAdvice } from "./advice";
export { sameSentence } from "./slips";
export { shieldHolder, callsToStep, looksPlural, several, tipShares, vaguePhaseBanners, wrongCounts, playerNames, overnamed, hasPlayerName, type WrongCount } from "./slips";
export { cannotSpeak, foeKind, goalHurtsInnocent, GOAL_VERB, type FoeKind } from "./foes";
