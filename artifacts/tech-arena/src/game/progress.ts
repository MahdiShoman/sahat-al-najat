import { BOSS_CHALLENGES, REGIONS, TRAINING_CHALLENGES } from './curriculum';
import type {
  Challenge,
  ChallengeFeedback,
  PlayerState,
  RegionProgress,
  ToolId,
} from './ui-contract';

const STORAGE_KEY = 'tech-arena-grade6-progress-v1';
const LEADERBOARD_KEY = 'tech-arena-grade6-leaderboard-v1';
const HEARTS_PER_RUN = 5;
const QUESTIONS_PER_RUN = 5;
const BOSS_QUESTIONS_PER_RUN = 8;
const MASTERY_GATE = 70;
const QUESTIONS_GATE = 5;

export type RoundKind = 'training' | 'region' | 'boss' | 'review' | 'skill';
export type ScreenName =
  | 'welcome'
  | 'map'
  | 'challenge'
  | 'results'
  | 'instructions'
  | 'settings';

export interface QuestionHistory {
  attempts: number;
  bestCorrect: boolean;
}

export interface ActiveRound {
  kind: RoundKind;
  regionId: string;
  regionTitle: string;
  questions: Challenge[];
  index: number;
  correct: number;
  wrong: number;
  hearts: number;
  selected?: number;
  feedback?: ChallengeFeedback;
  removedOptions: number[];
  hintText?: string;
  toolMessage?: string;
  shieldActive: boolean;
  trainingResources?: Record<ToolId, number>;
  skill?: string;
}

export interface LastResult {
  kind: RoundKind;
  regionId: string;
  regionTitle: string;
  correct: number;
  total: number;
  bossWon: boolean;
  skill?: string;
  endedEarly?: boolean;
}

export interface GameSave {
  version: 1;
  started: boolean;
  screen: ScreenName;
  player: PlayerState;
  soundOn: boolean;
  history: Record<string, QuestionHistory>;
  recentByRegion: Record<string, string[]>;
  activeRound?: ActiveRound;
  lastResult?: LastResult;
}

export interface LoadResult {
  game?: GameSave;
  error?: string;
}

const LEVEL_TITLES = [
  'متدرب رقمي',
  'مستكشف الأنظمة',
  'مهندس الأجهزة',
  'حارس البيانات',
  'قائد البرمجة',
  'أسطورة الساحة',
];

const XP_BY_DIFFICULTY: Record<Challenge['difficulty'], number> = {
  سهل: 35,
  متوسط: 50,
  صعب: 70,
  متقدم: 90,
};

const POINTS_BY_DIFFICULTY: Record<Challenge['difficulty'], number> = {
  سهل: 70,
  متوسط: 100,
  صعب: 140,
  متقدم: 180,
};

function defaultPlayer(name: string): PlayerState {
  return {
    name,
    score: 0,
    xp: 0,
    level: 1,
    levelTitle: LEVEL_TITLES[0],
    hearts: HEARTS_PER_RUN,
    resources: { hint: 3, shield: 1, heart: 1, remove: 2 },
  };
}

export function createGame(name: string): GameSave {
  return {
    version: 1,
    started: name.trim().length > 0,
    screen: 'welcome',
    player: defaultPlayer(name.trim()),
    soundOn: true,
    history: {},
    recentByRegion: {},
  };
}

const SCREEN_NAMES: ScreenName[] = [
  'welcome',
  'map',
  'challenge',
  'results',
  'instructions',
  'settings',
];

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function sanitizeHistory(history: unknown): Record<string, QuestionHistory> {
  if (!history || typeof history !== 'object') return {};
  const result: Record<string, QuestionHistory> = {};
  for (const [id, record] of Object.entries(history)) {
    if (!record || typeof record !== 'object') continue;
    const attempts = finiteNumber(
      (record as QuestionHistory).attempts,
      Number.NaN,
    );
    if (!Number.isFinite(attempts) || attempts < 0) continue;
    result[id] = {
      attempts,
      bestCorrect: Boolean((record as QuestionHistory).bestCorrect),
    };
  }
  return result;
}

function isPlayableQuestion(value: unknown): value is Challenge {
  if (!value || typeof value !== 'object') return false;
  const question = value as Challenge;
  return (
    typeof question.id === 'string' &&
    typeof question.prompt === 'string' &&
    Array.isArray(question.options) &&
    question.options.length >= 2 &&
    question.options.every((option) => typeof option === 'string') &&
    typeof question.answer === 'number' &&
    question.answer >= 0 &&
    question.answer < question.options.length
  );
}

function sanitizeGame(parsed: GameSave): GameSave {
  const player = parsed.player;
  const resourcesIn = player?.resources;
  const level = Math.min(
    LEVEL_TITLES.length,
    Math.max(1, Math.round(finiteNumber(player?.level, 1))),
  );
  const questions = Array.isArray(parsed.activeRound?.questions)
    ? parsed.activeRound.questions.filter(isPlayableQuestion)
    : [];
  const activeRound =
    parsed.activeRound && questions.length > 0
      ? {
          ...parsed.activeRound,
          questions,
          index: Math.max(
            0,
            Math.min(questions.length - 1, Math.round(finiteNumber(parsed.activeRound.index, 0))),
          ),
          removedOptions: Array.isArray(parsed.activeRound.removedOptions)
            ? parsed.activeRound.removedOptions.filter(
                (index) => typeof index === 'number',
              )
            : [],
          shieldActive: Boolean(parsed.activeRound.shieldActive),
        }
      : undefined;
  let screen: ScreenName = SCREEN_NAMES.includes(parsed.screen)
    ? parsed.screen
    : 'map';
  if (screen === 'challenge' && !activeRound) screen = 'map';
  if (screen === 'results' && !parsed.lastResult) screen = 'map';
  const name = typeof player?.name === 'string' ? player.name.trim().slice(0, 24) : '';

  return {
    version: 1,
    started: Boolean(parsed.started && name),
    screen,
    soundOn: parsed.soundOn !== false,
    history: sanitizeHistory(parsed.history),
    recentByRegion:
      parsed.recentByRegion && typeof parsed.recentByRegion === 'object'
        ? parsed.recentByRegion
        : {},
    player: {
      name,
      score: Math.max(0, finiteNumber(player?.score, 0)),
      xp: Math.max(0, finiteNumber(player?.xp, 0)),
      level,
      levelTitle:
        typeof player?.levelTitle === 'string' && player.levelTitle
          ? player.levelTitle
          : levelTitle(level),
      hearts: Math.max(0, Math.round(finiteNumber(player?.hearts, HEARTS_PER_RUN))),
      resources: {
        hint: Math.max(0, Math.round(finiteNumber(resourcesIn?.hint, 3))),
        shield: Math.max(0, Math.round(finiteNumber(resourcesIn?.shield, 1))),
        heart: Math.max(0, Math.round(finiteNumber(resourcesIn?.heart, 1))),
        remove: Math.max(0, Math.round(finiteNumber(resourcesIn?.remove, 2))),
      },
    },
    activeRound,
    lastResult: parsed.lastResult,
  };
}

export function loadGame(): LoadResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !('version' in parsed) ||
      parsed.version !== 1 ||
      !('player' in parsed) ||
      !parsed.player ||
      typeof parsed.player !== 'object' ||
      !('history' in parsed) ||
      !parsed.history ||
      typeof parsed.history !== 'object' ||
      !('screen' in parsed)
    ) {
      return {
        error:
          'تعذر قراءة ملف التقدم المحفوظ. يمكنك بدء مغامرة جديدة؛ لن يُحذف الملف القديم إلا إذا أكدت إعادة الضبط.',
      };
    }

    return { game: sanitizeGame(parsed as GameSave) };
  } catch {
    return {
      error:
        'تعذر الوصول إلى الحفظ المحلي في هذا المتصفح. يمكنك اللعب الآن، لكن قد لا يُحفظ تقدمك.',
    };
  }
}

export function persistGame(game: GameSave): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedGame(): boolean {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.max(0, Math.min(LEVEL_TITLES.length - 1, level - 1))];
}

function updatedLevel(xp: number, masteredRegions: number): number {
  const byXp = 1 + Math.floor(xp / 240);
  const byProgress = 1 + Math.floor(masteredRegions / 2);
  return Math.min(LEVEL_TITLES.length, Math.max(byXp, byProgress));
}

function masteryForRegion(
  game: GameSave,
  regionId: string,
): { attempted: number; correct: number; mastery: number } {
  const region = REGIONS.find((candidate) => candidate.id === regionId);
  if (!region) return { attempted: 0, correct: 0, mastery: 0 };
  const records = region.challenges
    .map((question) => game.history[question.id])
    .filter((record): record is QuestionHistory => Boolean(record));
  const correct = records.filter((record) => record.bestCorrect).length;
  const attempted = records.length;
  return {
    attempted,
    correct,
    mastery: attempted === 0 ? 0 : Math.round((correct / attempted) * 100),
  };
}

function regionIsMastered(game: GameSave, regionId: string): boolean {
  const result = masteryForRegion(game, regionId);
  return result.attempted >= QUESTIONS_GATE && result.mastery >= MASTERY_GATE;
}

export function getRegionProgress(game: GameSave): RegionProgress[] {
  return REGIONS.map((region, index) => {
    const stats = masteryForRegion(game, region.id);
    const unlocked =
      index === 0 ||
      region.id === 'scratch' ||
      regionIsMastered(game, REGIONS[index - 1].id);
    let status: RegionProgress['status'] = 'مغلقة';
    if (unlocked) {
      if (stats.attempted >= QUESTIONS_GATE && stats.mastery >= MASTERY_GATE) {
        status = 'مكتملة';
      } else if (stats.attempted >= QUESTIONS_GATE) {
        status = 'تحتاج مراجعة';
      } else {
        status = 'متاحة';
      }
    }

    return {
      regionId: region.id,
      title: region.title,
      shortTitle: region.shortTitle,
      subtitle: region.subtitle,
      icon: region.icon,
      color: region.color,
      challengeCount: region.challenges.length,
      mastery: stats.mastery,
      attempted: stats.attempted,
      correct: stats.correct,
      status,
    };
  });
}

export function canEnterRegion(game: GameSave, regionId: string): boolean {
  const progress = getRegionProgress(game);
  return progress.some(
    (region) => region.regionId === regionId && region.status !== 'مغلقة',
  );
}

export function isBossUnlocked(game: GameSave): boolean {
  return REGIONS.every((region) => regionIsMastered(game, region.id));
}

export function getLevelTitleForGame(game: GameSave): string {
  return levelTitle(game.player.level);
}

function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function mixOptions(question: Challenge): Challenge {
  const correctText = question.options[question.answer];
  const options = shuffled(question.options);
  return { ...question, options, answer: options.indexOf(correctText) };
}

function pickBalanced(
  candidates: Challenge[],
  count: number,
  difficultyOrder: Challenge['difficulty'][] = [
    'سهل',
    'سهل',
    'متوسط',
    'متوسط',
    'صعب',
  ],
): Challenge[] {
  const remaining = shuffled(candidates);
  const selected: Challenge[] = [];
  for (const difficulty of difficultyOrder.slice(0, count)) {
    const matchIndex = remaining.findIndex(
      (question) => question.difficulty === difficulty,
    );
    if (matchIndex >= 0) selected.push(remaining.splice(matchIndex, 1)[0]);
  }
  while (selected.length < count && remaining.length > 0) {
    selected.push(remaining.shift()!);
  }
  return shuffled(selected).map(mixOptions);
}

function beginRound(
  game: GameSave,
  kind: RoundKind,
  regionId: string,
  regionTitle: string,
  questions: Challenge[],
): GameSave {
  return {
    ...game,
    screen: 'challenge',
    player: { ...game.player, hearts: HEARTS_PER_RUN },
    recentByRegion:
      kind === 'region'
        ? {
            ...game.recentByRegion,
            [regionId]: questions.map((question) => question.id),
          }
        : game.recentByRegion,
    activeRound: {
      kind,
      regionId,
      regionTitle,
      questions,
      index: 0,
      correct: 0,
      wrong: 0,
      hearts: HEARTS_PER_RUN,
      removedOptions: [],
      shieldActive: false,
    },
    lastResult: undefined,
  };
}

export function startTraining(game: GameSave): GameSave {
  const started = beginRound(
    game,
    'training',
    'training',
    'التدريب السريع',
    shuffled(TRAINING_CHALLENGES).map(mixOptions),
  );
  return {
    ...started,
    activeRound: {
      ...started.activeRound!,
      trainingResources: { ...game.player.resources },
    },
  };
}

export function startRegion(game: GameSave, regionId: string): GameSave {
  const region = REGIONS.find((candidate) => candidate.id === regionId);
  if (!region || !canEnterRegion(game, regionId)) return game;

  const recent = new Set(game.recentByRegion[regionId] ?? []);
  const notRecent = region.challenges.filter(
    (question) => !recent.has(question.id),
  );
  const unseen = notRecent.filter((question) => !game.history[question.id]);
  const fresh = unseen.length >= QUESTIONS_PER_RUN ? unseen : notRecent;
  const candidates = fresh.length > 0 ? fresh : region.challenges;
  return beginRound(
    game,
    'region',
    regionId,
    region.title,
    pickBalanced(candidates, QUESTIONS_PER_RUN),
  );
}

export function startBoss(game: GameSave): GameSave {
  if (!isBossUnlocked(game)) return game;
  const seenBossQuestionIds = new Set(
    BOSS_CHALLENGES.filter((question) => game.history[question.id]).map(
      (question) => question.id,
    ),
  );
  const unseen = BOSS_CHALLENGES.filter(
    (question) => !seenBossQuestionIds.has(question.id),
  );
  const candidates = unseen.length >= BOSS_QUESTIONS_PER_RUN ? unseen : BOSS_CHALLENGES;
  const questions = pickBalanced(candidates, BOSS_QUESTIONS_PER_RUN, [
    'متقدم',
    'متقدم',
    'متقدم',
    'صعب',
    'صعب',
    'صعب',
    'متقدم',
    'صعب',
  ]);
  return beginRound(game, 'boss', 'boss', 'الزعيم الرقمي', questions);
}

export function answerCurrent(game: GameSave, choice: number): GameSave {
  const round = game.activeRound;
  const question = round?.questions[round.index];
  if (!round || !question || round.feedback || choice < 0 || choice >= question.options.length) {
    return game;
  }

  const correct = choice === question.answer;
  const previouslySeen = Boolean(game.history[question.id]);
  const firstCorrect = correct && !previouslySeen && round.kind !== 'training';
  const points = firstCorrect ? POINTS_BY_DIFFICULTY[question.difficulty] : 0;
  const xp = firstCorrect ? XP_BY_DIFFICULTY[question.difficulty] : 0;
  const protectedByShield = !correct && round.shieldActive;
  const hearts = correct || protectedByShield ? round.hearts : Math.max(0, round.hearts - 1);
  const nextCorrect = round.correct + (correct ? 1 : 0);
  const nextWrong = round.wrong + (correct ? 0 : 1);

  let resources = { ...game.player.resources };
  if (firstCorrect && nextCorrect > 0 && nextCorrect % 3 === 0) {
    resources.hint = Math.min(5, resources.hint + 1);
  }

  const history =
    round.kind === 'training'
      ? game.history
      : {
          ...game.history,
          [question.id]: {
            attempts: (game.history[question.id]?.attempts ?? 0) + 1,
            bestCorrect: Boolean(game.history[question.id]?.bestCorrect || correct),
          },
        };
  const masteredCount = REGIONS.filter((region) =>
    regionIsMastered({ ...game, history }, region.id),
  ).length;
  const newXp = game.player.xp + xp;
  const newLevel = updatedLevel(newXp, masteredCount);
  const feedback: ChallengeFeedback = {
    correct,
    explanation: question.explanation,
    correctAnswer: question.options[question.answer],
    points,
    xp,
  };

  return {
    ...game,
    history,
    player: {
      ...game.player,
      score: game.player.score + points,
      xp: newXp,
      level: newLevel,
      levelTitle: levelTitle(newLevel),
      hearts,
      resources,
    },
    activeRound: {
      ...round,
      correct: nextCorrect,
      wrong: nextWrong,
      hearts,
      selected: choice,
      feedback,
      shieldActive: correct ? round.shieldActive : false,
      toolMessage: protectedByShield
        ? 'استهلك الدرع أثر الإجابة الخاطئة.'
        : undefined,
    },
  };
}

export function useTool(game: GameSave, tool: ToolId): GameSave {
  const round = game.activeRound;
  const question = round?.questions[round.index];
  if (!round || !question || round.feedback) return game;
  const resources = { ...game.player.resources };

  if (tool === 'hint') {
    if (round.hintText) {
      return {
        ...game,
        activeRound: { ...round, toolMessage: 'استخدمت التلميح لهذا السؤال بالفعل.' },
      };
    }
    if (resources.hint < 1) {
      return {
        ...game,
        activeRound: { ...round, toolMessage: 'لا توجد تلميحات متبقية الآن.' },
      };
    }
    resources.hint -= 1;
    return {
      ...game,
      player: { ...game.player, resources },
      activeRound: {
        ...round,
        hintText: question.hint ?? `فكّر في الفكرة المرتبطة بـ «${question.skill}».`,
        toolMessage: 'استخدم تلميحك، ثم اختر إجابتك.',
      },
    };
  }

  if (tool === 'remove') {
    if (question.mode === 'صح/خطأ' || question.options.length < 3) {
      return {
        ...game,
        activeRound: {
          ...round,
          toolMessage: 'حذف الخيار غير متاح في سؤال صح أو خطأ حتى لا تنكشف الإجابة.',
        },
      };
    }
    if (resources.remove < 1) {
      return {
        ...game,
        activeRound: { ...round, toolMessage: 'لا توجد أداة حذف متبقية.' },
      };
    }
    const incorrectOptions = question.options
      .map((_, index) => index)
      .filter(
        (index) =>
          index !== question.answer && !round.removedOptions.includes(index),
      );
    if (incorrectOptions.length === 0) {
      return {
        ...game,
        activeRound: { ...round, toolMessage: 'لا يوجد خيار خاطئ آخر لحذفه.' },
      };
    }
    resources.remove -= 1;
    const removed = incorrectOptions[Math.floor(Math.random() * incorrectOptions.length)];
    return {
      ...game,
      player: { ...game.player, resources },
      activeRound: {
        ...round,
        removedOptions: [...round.removedOptions, removed],
        toolMessage: 'حُذف خيار خاطئ واحد.',
      },
    };
  }

  if (tool === 'heart') {
    if (round.hearts >= HEARTS_PER_RUN) {
      return {
        ...game,
        activeRound: { ...round, toolMessage: 'لديك العدد الكامل من القلوب.' },
      };
    }
    if (resources.heart < 1) {
      return {
        ...game,
        activeRound: { ...round, toolMessage: 'لا يوجد قلب إضافي متبقي.' },
      };
    }
    resources.heart -= 1;
    const hearts = round.hearts + 1;
    return {
      ...game,
      player: { ...game.player, resources, hearts },
      activeRound: {
        ...round,
        hearts,
        toolMessage: 'استعدت قلبًا واحدًا.',
      },
    };
  }

  if (tool === 'shield') {
    if (round.shieldActive) {
      return {
        ...game,
        activeRound: { ...round, toolMessage: 'الدرع مفعّل بالفعل.' },
      };
    }
    if (resources.shield < 1) {
      return {
        ...game,
        activeRound: { ...round, toolMessage: 'لا يوجد درع متبقٍ.' },
      };
    }
    resources.shield -= 1;
    return {
      ...game,
      player: { ...game.player, resources },
      activeRound: {
        ...round,
        shieldActive: true,
        toolMessage: 'درعك سيحميك من خسارة القلب التالية.',
      },
    };
  }

  return game;
}

export function returnToMap(game: GameSave): GameSave {
  const round = game.activeRound;
  return {
    ...game,
    screen: 'map',
    activeRound: undefined,
    player: {
      ...game.player,
      hearts: HEARTS_PER_RUN,
      resources: round?.trainingResources ?? game.player.resources,
    },
  };
}

export function leaveRound(game: GameSave): GameSave {
  return returnToMap(game);
}

export function startMissedPractice(game: GameSave): GameSave {
  const allQuestions = [
    ...REGIONS.flatMap((region) => region.challenges),
    ...BOSS_CHALLENGES,
  ];
  const missed = allQuestions.filter(
    (question) =>
      game.history[question.id]?.attempts &&
      !game.history[question.id]?.bestCorrect,
  );
  if (missed.length === 0) return game;
  return beginRound(
    game,
    'review',
    'review',
    'مراجعة التحديات',
    shuffled(missed).slice(0, QUESTIONS_PER_RUN).map(mixOptions),
  );
}

export function startSkillPractice(game: GameSave, skill: string): GameSave {
  const allQuestions = [
    ...REGIONS.flatMap((region) => region.challenges),
    ...BOSS_CHALLENGES,
  ];
  const matching = allQuestions.filter((question) => question.skill === skill);
  if (matching.length === 0) return game;
  const zoneId = matching[0].zoneId;
  const started = beginRound(
    game,
    'skill',
    zoneId,
    `تدريب: ${skill}`,
    shuffled(matching).slice(0, QUESTIONS_PER_RUN).map(mixOptions),
  );
  return {
    ...started,
    activeRound: { ...started.activeRound!, skill },
  };
}

export function advanceRound(game: GameSave): GameSave {
  const round = game.activeRound;
  if (!round?.feedback) return game;

  const isLastQuestion = round.index >= round.questions.length - 1;
  const outOfHearts = round.hearts <= 0;
  if (!isLastQuestion && !outOfHearts) {
    return {
      ...game,
      activeRound: {
        ...round,
        index: round.index + 1,
        selected: undefined,
        feedback: undefined,
        removedOptions: [],
        hintText: undefined,
        toolMessage: undefined,
      },
    };
  }

  const total = round.correct + round.wrong;
  const endedEarly =
    round.hearts <= 0 && round.index < round.questions.length - 1;
  const bossWon =
    round.kind === 'boss' &&
    total === round.questions.length &&
    round.correct / round.questions.length >= 0.75;

  const finished: GameSave = {
    ...game,
    screen: 'results',
    player: {
      ...game.player,
      hearts: HEARTS_PER_RUN,
      resources: round.trainingResources ?? game.player.resources,
    },
    activeRound: undefined,
    lastResult: {
      kind: round.kind,
      regionId: round.regionId,
      regionTitle: round.regionTitle,
      correct: round.correct,
      total,
      bossWon,
      skill: round.skill,
      endedEarly,
    },
  };
  if (round.kind !== 'training') recordScore(finished);
  return finished;
}

export function getSkillSummary(
  game: GameSave,
  regionId?: string,
): { strongest: string[]; needsReview: string[] } {
  const byId = new Map<string, Challenge>();
  for (const region of REGIONS) {
    for (const question of region.challenges) byId.set(question.id, question);
  }
  for (const question of BOSS_CHALLENGES) byId.set(question.id, question);

  const totals = new Map<string, { attempted: number; correct: number }>();
  for (const [id, record] of Object.entries(game.history)) {
    if (!record?.attempts) continue;
    const question = byId.get(id);
    if (!question || (regionId && question.zoneId !== regionId)) continue;
    const current = totals.get(question.skill) ?? { attempted: 0, correct: 0 };
    current.attempted += 1;
    if (record.bestCorrect) current.correct += 1;
    totals.set(question.skill, current);
  }

  const ranked = [...totals.entries()].sort(
    (left, right) =>
      right[1].correct / right[1].attempted -
      left[1].correct / left[1].attempted,
  );
  return {
    strongest: ranked
      .filter(([, result]) => result.correct / result.attempted >= 0.7)
      .slice(0, 3)
      .map(([skill]) => skill),
    needsReview: ranked
      .filter(([, result]) => result.correct / result.attempted < 0.7)
      .slice(-3)
      .reverse()
      .map(([skill]) => skill),
  };
}

export function getMistakes(
  game: GameSave,
): {
  id: string;
  prompt: string;
  correctAnswer: string;
  explanation: string;
  skill: string;
}[] {
  const questions = [
    ...REGIONS.flatMap((region) => region.challenges),
    ...BOSS_CHALLENGES,
  ];
  return questions
    .filter(
      (question) =>
        game.history[question.id]?.attempts &&
        !game.history[question.id].bestCorrect,
    )
    .map((question) => ({
      id: question.id,
      prompt: question.prompt,
      correctAnswer: question.options[question.answer],
      explanation: question.explanation,
      skill: question.skill,
    }));
}

export interface LeaderRegion {
  regionId: string;
  title: string;
  mastery: number;
  status: RegionProgress['status'];
}

export interface LeaderEntry {
  name: string;
  score: number;
  date: string;
  regions: LeaderRegion[];
}

function rankEntries(entries: LeaderEntry[]): LeaderEntry[] {
  return [...entries].sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score;
    const leftTime = Date.parse(left.date);
    const rightTime = Date.parse(right.date);
    if (leftTime !== rightTime) return leftTime - rightTime;
    return left.name.localeCompare(right.name, 'ar');
  });
}

function readLeaderboard(): LeaderEntry[] {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is LeaderEntry => {
      if (!entry || typeof entry !== 'object') return false;
      const candidate = entry as LeaderEntry;
      return (
        typeof candidate.name === 'string' &&
        candidate.name.trim().length > 0 &&
        typeof candidate.score === 'number' &&
        Number.isFinite(candidate.score) &&
        typeof candidate.date === 'string' &&
        Array.isArray(candidate.regions)
      );
    });
  } catch {
    return [];
  }
}

export function loadLeaderboard(): LeaderEntry[] {
  return rankEntries(readLeaderboard());
}

export function recordScore(game: GameSave, now = new Date()): LeaderEntry[] {
  if (!game.lastResult || game.lastResult.kind === 'training') return loadLeaderboard();
  const name = game.player.name.trim().slice(0, 24);
  if (!name) return loadLeaderboard();

  const regions: LeaderRegion[] = getRegionProgress(game).map((region) => ({
    regionId: region.regionId,
    title: region.title,
    mastery: region.mastery,
    status: region.status,
  }));
  const score = Math.max(0, Math.round(game.player.score));
  const entries = readLeaderboard();
  const index = entries.findIndex((entry) => entry.name === name);
  if (index === -1) {
    entries.push({ name, score, date: now.toISOString(), regions });
  } else if (score > entries[index].score) {
    entries[index] = { name, score, date: now.toISOString(), regions };
  } else if (score === entries[index].score) {
    entries[index] = { ...entries[index], regions };
  }

  try {
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(entries));
  } catch {
    return rankEntries(entries);
  }
  return rankEntries(entries);
}
