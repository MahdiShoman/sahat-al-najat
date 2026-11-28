import { useState } from 'react';
import {
  ChallengeScreen,
  InstructionsScreen,
  MapScreen,
  ResultsScreen,
  SettingsScreen,
  WelcomeScreen,
} from '@/components/game/ArenaScreens';
import {
  advanceRound,
  answerCurrent,
  canEnterRegion,
  clearSavedGame,
  createGame,
  getMistakes,
  getRegionProgress,
  getSkillSummary,
  isBossUnlocked,
  leaveRound,
  loadGame,
  persistGame,
  returnToMap,
  startBoss,
  startMissedPractice,
  startRegion,
  startSkillPractice,
  startTraining,
  useTool,
  type GameSave,
  type ScreenName,
} from '@/game/progress';
import { REGIONS } from '@/game/curriculum';
import type { ToolId } from '@/game/ui-contract';

let sharedAudio: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextType =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextType) return null;
  try {
    if (!sharedAudio || sharedAudio.state === 'closed') {
      sharedAudio = new AudioContextType();
    }
    if (sharedAudio.state === 'suspended') void sharedAudio.resume();
    return sharedAudio;
  } catch {
    return null;
  }
}

function playNote(
  context: AudioContext,
  frequency: number,
  startIn: number,
  duration: number,
  type: OscillatorType,
  peak: number,
) {
  const oscillator = context.createOscillator();
  const volume = context.createGain();
  const start = context.currentTime + startIn;
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(peak, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(volume);
  volume.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function playTone(soundOn: boolean, correct: boolean) {
  if (!soundOn) return;
  const context = audioContext();
  if (!context) return;
  try {
    if (correct) {
      playNote(context, 523.25, 0, 0.16, 'sine', 0.04);
      playNote(context, 659.25, 0.08, 0.18, 'sine', 0.035);
      playNote(context, 783.99, 0.16, 0.22, 'triangle', 0.03);
      return;
    }
    playNote(context, 196, 0, 0.2, 'triangle', 0.03);
  } catch {
    // Audio is an optional enhancement; gameplay continues if the browser blocks it.
  }
}

function playFanfare(soundOn: boolean) {
  if (!soundOn) return;
  const context = audioContext();
  if (!context) return;
  try {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      playNote(context, frequency, index * 0.12, 0.24, 'sine', 0.04);
    });
  } catch {
    // Audio is an optional enhancement; gameplay continues if the browser blocks it.
  }
}

function App() {
  const [initialLoad] = useState(() => loadGame());
  const [game, setGame] = useState<GameSave>(
    () => initialLoad.game ?? createGame(''),
  );
  const [playerName, setPlayerName] = useState(
    () => initialLoad.game?.player?.name ?? '',
  );
  const [hasSavedProgress, setHasSavedProgress] = useState(
    () => Boolean(initialLoad.game?.started && initialLoad.game.player?.name),
  );
  const [storageMessage, setStorageMessage] = useState(initialLoad.error);
  const [reviewing, setReviewing] = useState(false);
  const [returnScreen, setReturnScreen] = useState<ScreenName>(
    () => (initialLoad.game?.screen === 'map' ? 'map' : 'welcome'),
  );

  function commit(next: GameSave) {
    setGame(next);
    if (next.started) {
      if (persistGame(next)) {
        setHasSavedProgress(true);
        setStorageMessage(undefined);
      } else {
        setStorageMessage(
          'تعذر حفظ التقدم في هذا المتصفح. يمكنك متابعة اللعب، لكن التقدم قد لا يبقى بعد إغلاق الصفحة.',
        );
      }
    }
  }

  function beginNewGame() {
    const trimmedName = playerName.trim().slice(0, 24);
    if (!trimmedName) return;
    setPlayerName(trimmedName);
    setReviewing(false);
    commit(startTraining(createGame(trimmedName)));
  }

  function continueGame() {
    if (game.activeRound) {
      commit({ ...game, screen: 'challenge' });
    } else {
      commit({ ...game, screen: 'map' });
    }
  }

  function enterRegion(regionId: string) {
    if (!canEnterRegion(game, regionId)) return;
    setReviewing(false);
    commit(startRegion(game, regionId));
  }

  function continueExploration() {
    const progress = getRegionProgress(game);
    const lastRegionId = game.lastResult?.regionId;
    const preferred = progress.find(
      (region) =>
        region.regionId === lastRegionId &&
        (region.status === 'متاحة' || region.status === 'تحتاج مراجعة'),
    );
    const nextAvailable =
      preferred ??
      progress.find(
        (region) =>
          region.status === 'متاحة' || region.status === 'تحتاج مراجعة',
      );
    if (nextAvailable) enterRegion(nextAvailable.regionId);
  }

  function answer(choice: number) {
    const current = game.activeRound;
    const question = current?.questions[current.index];
    if (!question || current.feedback) return;
    const correct = choice === question.answer;
    const next = answerCurrent(game, choice);
    if (next !== game) {
      playTone(game.soundOn, correct);
      commit(next);
    }
  }

  function nextChallenge() {
    const previouslyOpen = new Set(
      getRegionProgress(game)
        .filter((region) => region.status !== 'مغلقة')
        .map((region) => region.regionId),
    );
    const next = advanceRound(game);
    const openedRegion = getRegionProgress(next).some(
      (region) =>
        region.status !== 'مغلقة' && !previouslyOpen.has(region.regionId),
    );
    if (openedRegion || next.lastResult?.bossWon) {
      playFanfare(game.soundOn);
    }
    if (next.screen === 'results' || next.screen === 'map') {
      setReviewing(false);
    }
    commit(next);
  }

  function toggleSound() {
    const soundOn = !game.soundOn;
    commit({ ...game, soundOn });
    if (soundOn) playTone(true, true);
  }

  function openInstructions() {
    setReturnScreen(game.screen === 'map' ? 'map' : 'welcome');
    commit({ ...game, screen: 'instructions' });
  }

  function openSettings() {
    setReturnScreen('map');
    commit({ ...game, screen: 'settings' });
  }

  function resetProgress() {
    const cleared = clearSavedGame();
    setGame(createGame(''));
    setPlayerName('');
    setHasSavedProgress(false);
    setReviewing(false);
    setReturnScreen('welcome');
    setStorageMessage(
      cleared
        ? undefined
        : 'تعذر حذف ملف التقدم من هذا المتصفح. لم يتغير شيء خارج هذا الجهاز.',
    );
  }

  const progress = getRegionProgress(game);
  const activeRound = game.activeRound;
  const currentChallenge = activeRound?.questions[activeRound.index];
  const candidateRegion = progress.find(
    (region) =>
      region.regionId === game.lastResult?.regionId &&
      (region.status === 'متاحة' || region.status === 'تحتاج مراجعة'),
  );
  const continueRegion =
    candidateRegion ??
    progress.find(
      (region) =>
        region.status === 'متاحة' || region.status === 'تحتاج مراجعة',
    );
  const safeScreen =
    game.screen === 'challenge' && (!activeRound || !currentChallenge)
      ? 'map'
      : game.screen;
  const errorBanner = storageMessage ? (
    <div
      role="alert"
      data-testid="status-storage"
      style={{
        position: 'fixed',
        insetInline: 14,
        top: 12,
        zIndex: 20,
        marginInline: 'auto',
        maxWidth: 820,
        border: '1px solid rgba(255, 199, 109, .55)',
        borderRadius: 14,
        background: '#302a38',
        color: '#ffe1ab',
        padding: '10px 15px',
        textAlign: 'center',
        boxShadow: '0 10px 34px rgba(0,0,0,.3)',
      }}
    >
      {storageMessage}
    </div>
  ) : null;

  let screen;

  if (safeScreen === 'welcome') {
    screen = (
      <WelcomeScreen
        name={playerName}
        savedName={hasSavedProgress ? game.player.name : undefined}
        savedLevel={hasSavedProgress ? game.player.level : undefined}
        hasSavedProgress={hasSavedProgress}
        onNameChange={(name) => setPlayerName(name.slice(0, 24))}
        onStart={beginNewGame}
        onContinue={continueGame}
        onInstructions={openInstructions}
      />
    );
  } else if (safeScreen === 'map') {
    screen = (
      <MapScreen
        player={game.player}
        regions={progress}
        bossUnlocked={isBossUnlocked(game)}
        activeRegionId={continueRegion?.regionId}
        soundOn={game.soundOn}
        onEnterRegion={enterRegion}
        onContinue={continueExploration}
        onBoss={() => {
          setReviewing(false);
          commit(startBoss(game));
        }}
        onSettings={openSettings}
        onToggleSound={toggleSound}
        onReset={resetProgress}
      />
    );
  } else if (safeScreen === 'challenge' && activeRound && currentChallenge) {
    screen = (
      <ChallengeScreen
        player={{ ...game.player, hearts: activeRound.hearts }}
        regionTitle={activeRound.regionTitle}
        challenge={currentChallenge}
        current={activeRound.index + 1}
        total={activeRound.questions.length}
        selected={activeRound.selected}
        removedOptions={activeRound.removedOptions}
        feedback={activeRound.feedback}
        hintText={activeRound.hintText}
        shieldActive={activeRound.shieldActive}
        toolMessage={activeRound.toolMessage}
        bossMode={activeRound.kind === 'boss'}
        onAnswer={answer}
        onNext={nextChallenge}
        onTool={(tool: ToolId) => commit(useTool(game, tool))}
        onExit={() => commit(leaveRound(game))}
      />
    );
  } else if (safeScreen === 'results' && game.lastResult) {
    const result = game.lastResult;
    const zone = REGIONS.find((region) => region.id === result.regionId);
    const masteryValue = zone
      ? progress.find((region) => region.regionId === zone.id)?.mastery ?? 0
      : Math.round(
          progress.reduce((total, region) => total + region.mastery, 0) /
            Math.max(1, progress.length),
        );
    const skills = getSkillSummary(
      game,
      result.kind === 'region' ? result.regionId : undefined,
    );
    const mistakes = getMistakes(game);
    screen = (
      <ResultsScreen
        player={game.player}
        correct={result.correct}
        total={result.total}
        regionTitle={result.regionTitle}
        regionMastery={masteryValue}
        masteryLabel={
          result.kind === 'boss'
            ? 'متوسط إتقان المناطق'
            : 'إتقان المنطقة'
        }
        strongestSkills={skills.strongest}
        reviewSkills={skills.needsReview}
        reviewing={reviewing}
        mistakes={mistakes}
        bossMode={result.kind === 'boss'}
        won={result.bossWon}
        endedEarly={result.endedEarly}
        showMastery={
          result.kind === 'region' ||
          result.kind === 'boss' ||
          result.kind === 'skill'
        }
        practiceNote={
          result.kind === 'training'
            ? 'هذا تمرين تعريفي. لا يغيّر نقاطك ولا إتقان المناطق.'
            : result.kind === 'review'
              ? 'راجعت أسئلة لم تُتقن بعد. الإجابة الصحيحة تُحتسب في الإتقان.'
              : undefined
        }
        canReplay={result.kind !== 'review' || mistakes.length > 0}
        onMap={() => {
          setReviewing(false);
          commit(returnToMap(game));
        }}
        onReplay={() => {
          setReviewing(false);
          if (result.kind === 'boss') commit(startBoss(game));
          else if (result.kind === 'training') commit(startTraining(game));
          else if (result.kind === 'review') commit(startMissedPractice(game));
          else if (result.kind === 'skill' && result.skill) {
            commit(startSkillPractice(game, result.skill));
          } else if (zone) commit(startRegion(game, zone.id));
        }}
        onReview={() => setReviewing((value) => !value)}
        onPracticeMissed={() => {
          setReviewing(false);
          commit(startMissedPractice(game));
        }}
        onPracticeSkill={(skill) => {
          setReviewing(false);
          commit(startSkillPractice(game, skill));
        }}
      />
    );
  } else if (safeScreen === 'instructions') {
    screen = (
      <InstructionsScreen
        onBack={() => commit({ ...game, screen: returnScreen })}
      />
    );
  } else if (safeScreen === 'settings') {
    screen = (
      <SettingsScreen
        soundOn={game.soundOn}
        onToggleSound={toggleSound}
        onReset={resetProgress}
        onBack={() => commit({ ...game, screen: returnScreen })}
      />
    );
  } else {
    screen = (
      <MapScreen
        player={game.player}
        regions={progress}
        bossUnlocked={isBossUnlocked(game)}
        activeRegionId={continueRegion?.regionId}
        soundOn={game.soundOn}
        onEnterRegion={enterRegion}
        onContinue={continueExploration}
        onBoss={() => commit(startBoss(game))}
        onSettings={openSettings}
        onToggleSound={toggleSound}
        onReset={resetProgress}
      />
    );
  }

  return (
    <>
      {errorBanner}
      {screen}
    </>
  );
}

export default App;
