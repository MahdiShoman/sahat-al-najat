import assert from 'node:assert/strict';
import {
  advanceRound,
  answerCurrent,
  createGame,
  getRegionProgress,
  getSkillSummary,
  isBossUnlocked,
  leaveRound,
  loadGame,
  loadLeaderboard,
  persistGame,
  recordScore,
  clearSavedGame,
  startBoss,
  startRegion,
  startSkillPractice,
  startTraining,
  useTool,
  type GameSave,
} from '../src/game/progress.ts';
import { BOSS_CHALLENGES, REGIONS, TRAINING_CHALLENGES } from '../src/game/curriculum.ts';

const memory = new Map<string, string>();
Object.assign(globalThis, {
  window: {
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
      removeItem: (key: string) => memory.delete(key),
    },
  },
});

function answerUntilDone(game: GameSave, choiceFor: (game: GameSave) => number) {
  let current = game;
  while (current.activeRound) {
    current = answerCurrent(current, choiceFor(current));
    current = advanceRound(current);
  }
  return current;
}

function correctChoice(game: GameSave) {
  const round = game.activeRound!;
  return round.questions[round.index].answer;
}

function wrongChoice(game: GameSave) {
  const round = game.activeRound!;
  const answer = round.questions[round.index].answer;
  return answer === 0 ? 1 : 0;
}

const fresh = createGame('');
assert.equal(fresh.started, false, 'a blank welcome is not a saved run');
assert.equal(createGame('ليان').started, true);

const trained = startTraining(createGame('ليان'));
assert.equal(trained.player.resources.hint, 3);
const hinted = useTool(trained, 'hint');
assert.equal(hinted.player.resources.hint, 2);
const leftTraining = leaveRound(hinted);
assert.equal(leftTraining.player.resources.hint, 3, 'leaving training refunds tools');
assert.equal(leftTraining.player.hearts, 5);
assert.equal(leftTraining.screen, 'map');
assert.equal(leftTraining.activeRound, undefined);

const regionGame = startRegion(createGame('ليان'), REGIONS[0].id);
const spent = useTool(regionGame, 'hint');
const leftRegion = leaveRound(spent);
assert.equal(leftRegion.player.resources.hint, 2, 'leaving a real region keeps spent tools');
assert.equal(leftRegion.player.hearts, 5, 'the map shows a full heart meter for the next run');

let shielded = useTool(regionGame, 'shield');
shielded = answerCurrent(shielded, wrongChoice(shielded));
assert.equal(shielded.activeRound?.hearts, 5, 'a shield absorbs the wrong answer');
assert.equal(shielded.activeRound?.shieldActive, false);

const trainingDone = answerUntilDone(startTraining(createGame('ليان')), correctChoice);
assert.equal(trainingDone.screen, 'results');
assert.equal(trainingDone.lastResult?.kind, 'training');
assert.equal(trainingDone.player.score, 0, 'training does not award points');
assert.equal(trainingDone.player.resources.hint, 3, 'finished training restores tools');
assert.ok(trainingDone.lastResult && trainingDone.lastResult.total > 0);

const hurt = answerCurrent(regionGame, wrongChoice(regionGame));
assert.equal(hurt.player.hearts, 4);
assert.equal(leaveRound(hurt).player.hearts, 5, 'leaving a round refills the map hearts');

const cleared = answerUntilDone(
  startRegion(createGame('ليان'), REGIONS[0].id),
  correctChoice,
);
assert.equal(cleared.lastResult?.endedEarly, false);
assert.equal(cleared.lastResult?.correct, 5);
assert.ok(cleared.player.score > 0);
const seenId = Object.keys(cleared.history)[0];
const seen = REGIONS[0].challenges.find((question) => question.id === seenId);
assert.ok(seen);
const repeated = answerCurrent(
  {
    ...cleared,
    activeRound: {
      kind: 'region',
      regionId: REGIONS[0].id,
      regionTitle: REGIONS[0].title,
      questions: [seen],
      index: 0,
      correct: 0,
      wrong: 0,
      hearts: 5,
      removedOptions: [],
      shieldActive: false,
    },
  },
  seen.answer,
);
assert.equal(repeated.player.score, cleared.player.score, 'a question already answered correctly adds no points');

const locked = startRegion(createGame('ليان'), REGIONS[1].id);
assert.equal(locked.screen, 'welcome', 'a locked region does not open');
assert.equal(isBossUnlocked(createGame('ليان')), false);
assert.equal(
  getRegionProgress(createGame('ليان')).find((region) => region.regionId === 'scratch')?.status,
  'متاحة',
);
const scratchRound = startRegion(createGame('ليان'), 'scratch');
assert.equal(scratchRound.screen, 'challenge');
assert.equal(scratchRound.activeRound?.regionId, 'scratch');

let mastered = createGame('ليان');
for (const region of REGIONS) {
  mastered = answerUntilDone(startRegion(mastered, region.id), correctChoice);
}
assert.equal(isBossUnlocked(mastered), true);
let boss = startBoss(mastered);
for (let step = 0; step < 5; step += 1) {
  boss = answerCurrent(boss, wrongChoice(boss));
  boss = advanceRound(boss);
}
assert.equal(boss.screen, 'results');
assert.equal(boss.lastResult?.endedEarly, true);
assert.equal(boss.lastResult?.bossWon, false);
assert.equal(boss.lastResult?.total, 5);
assert.equal(boss.player.hearts, 5);

const progress = getRegionProgress(cleared);
assert.equal(progress[0].status, 'مكتملة');
assert.equal(progress[1].status, 'متاحة');
assert.equal(progress[2].status, 'مغلقة');

const skillName = REGIONS[0].challenges[0].skill;
const skillRound = startSkillPractice(cleared, skillName);
assert.equal(skillRound.activeRound?.skill, skillName);
const skillDone = answerUntilDone(skillRound, correctChoice);
assert.equal(skillDone.lastResult?.kind, 'skill');
assert.equal(skillDone.lastResult?.skill, skillName);

const withBossMistake = {
  ...createGame('ليان'),
  history: {
    [BOSS_CHALLENGES[0].id]: { attempts: 1, bestCorrect: false },
  },
};
const summary = getSkillSummary(withBossMistake);
assert.ok(summary.needsReview.includes(BOSS_CHALLENGES[0].skill));

const bossBlocked = startBoss(createGame('ليان'));
assert.equal(bossBlocked.activeRound, undefined);

memory.clear();
persistGame(cleared);
const loaded = loadGame();
assert.equal(loaded.game?.player.name, 'ليان');
assert.equal(loaded.game?.player.score, cleared.player.score);
assert.equal(loaded.error, undefined);

memory.set(
  'tech-arena-grade6-progress-v1',
  JSON.stringify({ version: 1, screen: 'challenge', player: { name: 'سالم' }, history: {} }),
);
const repaired = loadGame();
assert.equal(repaired.game?.screen, 'map', 'a challenge save without questions opens the map');
assert.equal(repaired.game?.player.resources.hint, 3);
assert.equal(typeof repaired.game?.player.score, 'number');

memory.set('tech-arena-grade6-progress-v1', '{not json');
const broken = loadGame();
assert.equal(broken.game, undefined);
assert.match(broken.error ?? '', /تعذر/);

memory.clear();
const trainedOnly = answerUntilDone(startTraining(createGame('ليان')), correctChoice);
assert.equal(trainedOnly.lastResult?.kind, 'training');
assert.equal(loadLeaderboard().length, 0, 'training does not create a rank');

const scored = answerUntilDone(startRegion(createGame('ليان'), REGIONS[0].id), correctChoice);
const board = loadLeaderboard();
assert.equal(board.length, 1);
assert.equal(board[0].name, 'ليان');
assert.equal(board[0].score, scored.player.score);
assert.ok(board[0].score > 0);
assert.equal(Number.isNaN(Date.parse(board[0].date)), false);
assert.equal(board[0].regions.length, REGIONS.length);
assert.equal(board[0].regions[0].status, 'مكتملة');

const beforeTraining = JSON.stringify(loadLeaderboard());
answerUntilDone(startTraining(scored), correctChoice);
assert.equal(JSON.stringify(loadLeaderboard()), beforeTraining, 'training does not change rank');

clearSavedGame();
assert.equal(loadLeaderboard()[0]?.name, 'ليان', 'resetting the journey keeps the board');
const freshStart = createGame('مها');
assert.equal(loadLeaderboard().some((entry) => entry.name === 'ليان'), true);

const rival = recordScore({
  ...freshStart,
  player: { ...freshStart.player, score: scored.player.score + 40 },
  lastResult: {
    kind: 'region',
    regionId: REGIONS[0].id,
    regionTitle: REGIONS[0].title,
    correct: 5,
    total: 5,
    bossWon: false,
  },
});
assert.equal(rival[0].name, 'مها');
assert.equal(rival.some((entry) => entry.name === 'ليان'), true, 'a new name does not wipe the board');

const kept = recordScore({
  ...scored,
  player: { ...scored.player, score: 1 },
  lastResult: scored.lastResult,
});
assert.equal(kept.find((entry) => entry.name === 'ليان')?.score, scored.player.score);

const wheelsRegion = REGIONS.find((region) => region.id === 'wheels');
assert.ok(wheelsRegion);
assert.equal(
  wheelsRegion.challenges[0].prompt,
  'أي وصف يفسر فائدة العجلة في نقل صندوق على الأرض؟',
);
assert.equal(wheelsRegion.challenges[0].id, 'wheels-01');
assert.deepEqual(
  REGIONS.map((region) => region.challenges.length),
  [21, 23, 23, 23, 25, 42],
);
assert.equal(TRAINING_CHALLENGES.length, 3);
assert.equal(BOSS_CHALLENGES.length, 10);
assert.ok(TRAINING_CHALLENGES.every((question) => question.zoneId === 'training'));
assert.ok(BOSS_CHALLENGES.every((question) => question.zoneId === 'boss'));

const regionQuestions = REGIONS.flatMap((region) => region.challenges);
assert.equal(regionQuestions.filter((question) => question.mode === 'صح/خطأ').length, 18);
assert.equal(regionQuestions.filter((question) => question.mode === 'أكمل').length, 17);
const byteBlank = regionQuestions.find((question) => question.id === 'binary-20');
assert.equal(byteBlank?.options[byteBlank.answer], '8');
assert.notEqual(byteBlank?.answer, 0);

const mixedRound = startRegion(createGame('ليان'), 'wheels');
for (const question of mixedRound.activeRound?.questions ?? []) {
  const source = wheelsRegion.challenges.find((item) => item.id === question.id);
  assert.ok(source);
  assert.equal(question.options[question.answer], source.options[source.answer]);
  assert.equal(question.options.length, source.options.length);
}

const trueFalse = regionQuestions.find((question) => question.id === 'wheels-16');
assert.equal(trueFalse?.mode, 'صح/خطأ');
assert.equal(trueFalse?.options.length, 2);
assert.equal(trueFalse && trueFalse.options[trueFalse.answer], 'صح');
const trueFalseGame = {
  ...createGame('ليان'),
  screen: 'challenge' as const,
  activeRound: {
    kind: 'region' as const,
    regionId: 'wheels',
    regionTitle: 'عالم من عجلات',
    questions: [trueFalse!],
    index: 0,
    correct: 0,
    wrong: 0,
    hearts: 5,
    removedOptions: [],
    shieldActive: false,
  },
};
const removalBlocked = useTool(trueFalseGame, 'remove');
assert.equal(removalBlocked.player.resources.remove, 2);
assert.match(removalBlocked.activeRound?.toolMessage ?? '', /صح أو خطأ/);
assert.equal(removalBlocked.activeRound?.removedOptions.length, 0);
const hintedTrueFalse = useTool(trueFalseGame, 'hint');
assert.equal(hintedTrueFalse.player.resources.hint, 2);
assert.equal(hintedTrueFalse.activeRound?.hintText, trueFalse?.hint);
const correctTrueFalse = answerCurrent(trueFalseGame, trueFalse!.answer);
assert.equal(correctTrueFalse.activeRound?.hearts, 5);
assert.equal(correctTrueFalse.player.score, 100);
assert.equal(correctTrueFalse.player.xp, 50);
const wrongTrueFalse = answerCurrent(trueFalseGame, trueFalse!.answer === 0 ? 1 : 0);
assert.equal(wrongTrueFalse.activeRound?.hearts, 4);
assert.equal(wrongTrueFalse.player.score, 0);

const fillBlank = regionQuestions.find((question) => question.id === 'wheels-17');
assert.equal(fillBlank?.mode, 'أكمل');
assert.equal(fillBlank?.options.length, 4);
assert.equal(fillBlank && fillBlank.options[fillBlank.answer], 'المهمة');
const fillGame = {
  ...trueFalseGame,
  activeRound: { ...trueFalseGame.activeRound, questions: [fillBlank!] },
};
assert.equal(answerCurrent(fillGame, fillBlank!.answer).activeRound?.feedback?.correct, true);
assert.equal(
  answerCurrent(fillGame, fillBlank!.answer === 0 ? 1 : 0).activeRound?.feedback?.correct,
  false,
);
assert.equal(useTool(fillGame, 'remove').player.resources.remove, 1);

console.log('progress checks passed');
