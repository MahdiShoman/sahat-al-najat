import { useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowLeft, ArrowRight, Award, Binary, Blocks, BookOpen, Brain, Cable, Check, CheckCircle2, ChevronLeft,
  CircleHelp, CircuitBoard, Code2, Cog, Compass, Heart, LockKeyhole, Map, Medal,
  Play, RotateCcw, Shield, Sparkles, Star, Target, Volume2, VolumeX, WandSparkles,
  X, Zap,
} from 'lucide-react';
import type {
  ChallengeScreenProps, InstructionsScreenProps, MapScreenProps, ResultsScreenProps,
  SettingsScreenProps, WelcomeScreenProps,
} from '../../game/ui-contract';
import { loadLeaderboard, type LeaderEntry } from '../../game/progress';
import './arena.css';

function Brand({ label = 'ساحة النجاة الرقمية' }: { label?: string }) {
  return <div className="arena-brand"><span className="arena-brand-mark"><Zap size={20} strokeWidth={2.8} /></span><span>{label}</span></div>;
}

function formatBoardDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ar', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Hebron',
  }).format(date);
}

function regionProgressLine(entry: LeaderEntry) {
  const done = entry.regions.filter((region) => region.status === 'مكتملة').length;
  const started = entry.regions
    .filter((region) => region.status !== 'مغلقة')
    .map((region) => `${region.title} ${region.mastery}%`)
    .join(' · ');
  const summary = `${done} من ${entry.regions.length} مناطق مكتملة`;
  return started ? `${summary} — ${started}` : summary;
}

function LeaderboardDialog({ entries, onClose }: { entries: LeaderEntry[]; onClose: () => void }) {
  useEscapeToClose(true, onClose);
  return (
    <div className="arena-dialog-backdrop" role="presentation">
      <section className="arena-dialog arena-board" role="dialog" aria-modal="true" aria-labelledby="board-title" data-testid="dialog-leaderboard">
        <h2 id="board-title">لوحة المتصدرين</h2>
        <p>الأسماء والنتائج محفوظة في هذا المتصفح فقط، بلا حساب ودون اتصال.</p>
        {entries.length === 0 ? (
          <p data-testid="empty-leaderboard">لم يُسجَّل أحد بعد. أنهِ منطقة لتظهر نتيجتك هنا. التدريب لا يُحتسب.</p>
        ) : (
          <ol className="arena-board-list" data-testid="leaderboard-list">
            {entries.map((entry, index) => (
              <li key={entry.name} data-testid={`leaderboard-row-${index}`}>
                <span className="arena-board-rank">{index + 1}</span>
                <div>
                  <strong data-testid={`leaderboard-name-${index}`}>{entry.name}</strong>
                  <span data-testid={`leaderboard-score-${index}`}>{entry.score} نقطة</span>
                  <time dateTime={entry.date}>{formatBoardDate(entry.date)}</time>
                  <span data-testid={`leaderboard-regions-${index}`}>{regionProgressLine(entry)}</span>
                </div>
              </li>
            ))}
          </ol>
        )}
        <div className="arena-actions">
          <button type="button" className="arena-button arena-button-primary" onClick={onClose} data-testid="button-close-leaderboard">إغلاق</button>
        </div>
      </section>
    </div>
  );
}

function useLeaderboard() {
  const [entries, setEntries] = useState<LeaderEntry[]>([]);
  const [open, setOpen] = useState(false);
  function show() {
    setEntries(loadLeaderboard());
    setOpen(true);
  }
  return { entries, open, show, close: () => setOpen(false) };
}

function useEscapeToClose(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onClose]);
}

const regionIcon = (name: string) => {
  switch (name.toLowerCase()) {
    case 'wheels': return <Cog size={23} />;
    case 'circuit': return <CircuitBoard size={23} />;
    case 'binary': return <Binary size={23} />;
    case 'ports': return <Cable size={23} />;
    case 'shield': return <Shield size={23} />;
    case 'scratch': return <Blocks size={23} />;
    default: return <Compass size={23} />;
  }
};

export function WelcomeScreen({ name, savedName, savedLevel, hasSavedProgress, onNameChange, onStart, onContinue, onInstructions }: WelcomeScreenProps) {
  const [confirmFreshStart, setConfirmFreshStart] = useState(false);
  const canStart = name.trim().length > 0;
  useEscapeToClose(confirmFreshStart, () => setConfirmFreshStart(false));
  function requestStart() {
    if (!canStart) return;
    if (hasSavedProgress) setConfirmFreshStart(true);
    else onStart();
  }
  return (
    <main className="arena" dir="rtl" data-testid="screen-welcome">
      <div className="arena-shell">
        <div className="arena-topline"><Brand /><span className="arena-kicker">مهمّة جديدة بانتظارك</span></div>
        <section className="arena-welcome">
          <div className="arena-welcome-copy">
            <p className="arena-kicker">مستكشفو التقنية · الصف السادس</p>
            <h1 className="arena-title">عقلك هو<br /><span className="arena-title-accent">أقوى أدوات النجاة.</span></h1>
            <p className="arena-subtitle">اعبر مناطق التقنية، حلّ التحديات، واكتشف كيف يفكّر المبرمجون. كل خطوة تقرّبك من إنقاذ الساحة.</p>
            <form className="arena-form" onSubmit={(event) => { event.preventDefault(); requestStart(); }}>
              <label htmlFor="player-name" className="arena-label">ما الاسم الذي نناديك به؟</label>
              <input id="player-name" className="arena-input" data-testid="input-player-name" value={name} onChange={(event) => onNameChange(event.target.value)} maxLength={24} autoComplete="given-name" placeholder="اكتب اسمك هنا" autoFocus />
              <div className="arena-actions">
                <button className="arena-button arena-button-primary" type="submit" disabled={!canStart} data-testid="button-start-game"><Play size={18} fill="currentColor" /> ابدأ المغامرة <ArrowLeft size={17} /></button>
                {hasSavedProgress && <button className="arena-button arena-button-quiet" type="button" onClick={onContinue} data-testid="button-continue-game"><RotateCcw size={17} /> تابع {savedName || 'رحلتك'}{savedLevel ? ` · المستوى ${savedLevel}` : ''}</button>}
              </div>
            </form>
            <button type="button" className="arena-button arena-button-quiet" style={{ marginTop: 14 }} onClick={onInstructions} data-testid="button-open-instructions"><BookOpen size={17} /> كيف ألعب؟</button>
            <p className="arena-footnote">رحلة تعليمية آمنة — تعلّم، جرّب، ثم حاول من جديد.</p>
          </div>
          <div className="arena-welcome-art" aria-hidden="true">
            <div className="arena-orbit"><div className="arena-core"><Zap size={66} /></div><span className="arena-orbit-node n1"><Code2 size={23} /></span><span className="arena-orbit-node n2"><Shield size={23} /></span><span className="arena-orbit-node n3"><Brain size={23} /></span></div>
          </div>
        </section>
      </div>
      {confirmFreshStart && <div className="arena-dialog-backdrop" role="presentation"><section className="arena-dialog" role="alertdialog" aria-modal="true" aria-labelledby="fresh-start-title" aria-describedby="fresh-start-description" data-testid="dialog-confirm-fresh-start"><h2 id="fresh-start-title">بدء رحلة جديدة؟</h2><p id="fresh-start-description">سيُستبدل تقدم {savedName || 'الرحلة الحالية'} المحفوظ في هذا المتصفح. لا يمكن التراجع عن ذلك.</p><div className="arena-actions"><button type="button" className="arena-button arena-button-danger" onClick={() => { setConfirmFreshStart(false); onStart(); }} data-testid="button-confirm-fresh-start">نعم، ابدأ من جديد</button><button type="button" className="arena-button arena-button-quiet" onClick={() => setConfirmFreshStart(false)} data-testid="button-cancel-fresh-start">أكمل التقدم الحالي</button></div></section></div>}
    </main>
  );
}

export function MapScreen({ player, regions, bossUnlocked, activeRegionId, soundOn, onEnterRegion, onContinue, onBoss, onSettings, onToggleSound, onReset }: MapScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const board = useLeaderboard();
  useEscapeToClose(confirmReset, () => setConfirmReset(false));
  const isContinuable = (status: string) => status === 'متاحة' || status === 'تحتاج مراجعة';
  const active = regions.find((region) => region.regionId === activeRegionId && isContinuable(region.status)) ?? regions.find((region) => isContinuable(region.status));
  const statusClass = (status: string) => status === 'متاحة' ? 'is-available' : status === 'تحتاج مراجعة' ? 'is-review' : status === 'مكتملة' ? 'is-complete' : 'is-locked';
  const xpInLevel = player.xp % 240;
  return (
    <main className="arena" dir="rtl" data-testid="screen-map">
      <div className="arena-shell">
        <header className="arena-topline"><Brand /><div className="arena-inline-tools"><button className="arena-icon-button" aria-label={soundOn ? 'إيقاف الصوت' : 'تشغيل الصوت'} onClick={onToggleSound} data-testid="button-toggle-sound">{soundOn ? <Volume2 size={19} /> : <VolumeX size={19} />}</button><button className="arena-icon-button" aria-label="الإعدادات" onClick={onSettings} data-testid="button-open-settings"><WandSparkles size={19} /></button></div></header>
        <div className="arena-row arena-map-head">
          <div><p className="arena-kicker">خريطة الاستكشاف</p><h1 className="arena-heading">أهلاً {player.name}، أين نذهب؟</h1><p className="arena-muted" style={{ margin: '5px 0 0' }}>كل منطقة تفتح لك باباً جديداً في عالم التقنية.</p></div>
        </div>
        <div className="arena-stat-strip" aria-label="حالة اللاعب" data-testid="player-summary">
          <span className="arena-stat"><Star size={17} color="var(--amber)" /> المستوى <strong data-testid="text-player-level">{player.level} · {player.levelTitle}</strong></span>
          <span className="arena-stat"><Award size={17} color="var(--violet)" /> النقاط <strong data-testid="text-player-score">{player.score}</strong></span>
          <span className="arena-stat"><Zap size={17} color="var(--green)" /> نقاط الخبرة <strong data-testid="text-player-xp">{player.xp}</strong></span>
          <span className="arena-stat"><Heart size={17} color="var(--coral)" /> <strong data-testid="text-player-hearts">{player.hearts}</strong></span>
        </div>
        <div className="arena-xp-meter" aria-label="التقدم نحو مستوى الخبرة التالي" data-testid="xp-progress">
          <div className="arena-xp-labels"><span>التقدم في الخبرة</span><span dir="ltr" data-testid="text-xp-in-level">{xpInLevel} / 240 XP</span></div>
          <div className="arena-progress" role="progressbar" aria-label="خبرة نحو المستوى التالي" aria-valuenow={xpInLevel} aria-valuemin={0} aria-valuemax={240}><span style={{ width: `${(xpInLevel / 240) * 100}%`, background: 'var(--violet)' }} /></div>
        </div>
        <section className="arena-map-grid" aria-label="مناطق التقنية" data-testid="region-map">
          {regions.map((region) => {
            const locked = region.status === 'مغلقة';
            return <button key={region.regionId} type="button" disabled={locked} onClick={() => onEnterRegion(region.regionId)} className="arena-zone" style={{ '--zone-color': region.color } as CSSProperties} data-testid={`button-region-${region.regionId}`} aria-label={`${region.title}، ${region.status}`}>
              <span className="arena-row" style={{ justifyContent: 'flex-start', gap: 12 }}><span className="arena-zone-icon">{regionIcon(region.icon)}</span><span className={`arena-status ${statusClass(region.status)}`} data-testid={`status-region-${region.regionId}`}>{locked && <LockKeyhole size={12} />}{region.status}</span></span>
              <span className="arena-zone-title">{region.title}</span><span className="arena-zone-subtitle">{region.subtitle}</span>
              <span className="arena-progress" aria-label={`الإتقان ${region.mastery}%`}><span style={{ width: `${Math.max(0, Math.min(100, region.mastery))}%`, background: region.color }} /></span>
              <span className="arena-zone-meta"><span>الإتقان {region.mastery}%</span><span>{region.attempted}/{region.challengeCount} تحديات</span></span>
            </button>;
          })}
        </section>
        <section className="arena-boss" data-testid="boss-zone">
          <span className="arena-boss-icon"><Target size={25} /></span><div className="arena-boss-copy"><strong>{bossUnlocked ? 'التحدي الكبير جاهز!' : 'بوابة التحدي الكبير'}</strong><div className="arena-muted">{bossUnlocked ? 'جمّع مهاراتك وواجه التحدي الختامي.' : 'واصل الاستكشاف لفتح هذه المغامرة.'}</div></div>
          <button className={`arena-button ${bossUnlocked ? 'arena-button-blue' : 'arena-button-quiet'}`} type="button" disabled={!bossUnlocked} onClick={onBoss} data-testid="button-boss-challenge">{bossUnlocked ? 'دخول التحدي' : <><LockKeyhole size={16} /> مغلق</>}</button>
        </section>
        <div className="arena-bottom-actions"><span className="arena-muted">{active ? `متابعة من: ${active.shortTitle}` : 'اختر منطقة متاحة للبدء'}</span><div className="arena-actions">{active && <button type="button" className="arena-button arena-button-primary" onClick={onContinue} data-testid="button-continue-region">تابع الاستكشاف <ChevronLeft size={18} /></button>}<button type="button" className="arena-button arena-button-quiet" onClick={board.show} data-testid="button-open-leaderboard"><Medal size={16} /> لوحة المتصدرين</button><button type="button" className="arena-button arena-button-quiet" onClick={() => setConfirmReset(true)} data-testid="button-reset-progress"><RotateCcw size={16} /> إعادة الرحلة</button></div></div>
      </div>
      {confirmReset && <div className="arena-dialog-backdrop" role="presentation"><section className="arena-dialog" role="alertdialog" aria-modal="true" aria-labelledby="map-reset-title" aria-describedby="map-reset-description" data-testid="dialog-confirm-map-reset"><h2 id="map-reset-title">هل نبدأ الرحلة من جديد؟</h2><p id="map-reset-description">سيُحذف تقدم هذه الرحلة المحفوظ في هذا المتصفح. لا يمكن التراجع عن هذا الاختيار.</p><div className="arena-actions"><button type="button" className="arena-button arena-button-danger" onClick={() => { setConfirmReset(false); onReset(); }} data-testid="button-confirm-map-reset">نعم، أعد الرحلة</button><button type="button" className="arena-button arena-button-quiet" onClick={() => setConfirmReset(false)} data-testid="button-cancel-map-reset">ابقَ هنا</button></div></section></div>}
      {board.open && <LeaderboardDialog entries={board.entries} onClose={board.close} />}
    </main>
  );
}

export function ChallengeScreen({ player, regionTitle, challenge, current, total, selected, removedOptions, feedback, hintText, shieldActive, toolMessage, bossMode, onAnswer, onNext, onTool, onExit }: ChallengeScreenProps) {
  const finishing = Boolean(feedback) && (current >= total || player.hearts <= 0);
  const mode = challenge.mode ?? 'اختيار';
  const removalBlocked = mode === 'صح/خطأ' || challenge.options.length < 3;
  const answeredCount = feedback ? current : Math.max(0, current - 1);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target;
      const tag = target instanceof HTMLElement ? target.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onExit();
        return;
      }
      if (feedback && event.key === 'Enter' && tag !== 'BUTTON') {
        event.preventDefault();
        onNext();
        return;
      }
      if (feedback || tag === 'BUTTON') return;
      const digit = Number(event.key);
      if (digit >= 1 && digit <= challenge.options.length && !removedOptions.includes(digit - 1)) {
        event.preventDefault();
        onAnswer(digit - 1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [challenge, feedback, onAnswer, onExit, onNext, removedOptions]);
  const toolDetails = [
    { id: 'hint' as const, label: 'تلميح', icon: <CircleHelp size={17} />, count: player.resources.hint },
    { id: 'remove' as const, label: 'احذف خياراً خاطئاً', icon: <Sparkles size={17} />, count: player.resources.remove },
    { id: 'shield' as const, label: 'درع حماية', icon: <Shield size={17} />, count: player.resources.shield },
    { id: 'heart' as const, label: 'قلب إضافي', icon: <Heart size={17} />, count: player.resources.heart },
  ];
  return (
    <main className="arena" dir="rtl" data-testid="screen-challenge">
      <div className="arena-shell arena-challenge-main">
        <header className="arena-challenge-top"><button className="arena-button arena-button-quiet" onClick={onExit} data-testid="button-exit-challenge"><ArrowRight size={17} /> الخريطة</button><Brand label={bossMode ? 'التحدي الكبير' : regionTitle} /><span className="arena-hearts" aria-label={`${player.hearts} قلوب متبقية`} data-testid="status-hearts">{Array.from({ length: Math.max(0, player.hearts) }, (_, index) => <Heart key={index} size={19} fill="currentColor" />)}{player.hearts === 0 && <span className="arena-muted">لا قلوب متبقية</span>}</span></header>
        <div className="arena-question-card arena-panel">
          <div className="arena-question-meta"><span className="arena-kicker">{mode} · {challenge.difficulty}</span><span data-testid="text-challenge-progress">التحدي {current} من {total}</span></div>
          <div className="arena-progress" role="progressbar" aria-label="تقدم التحديات" aria-valuenow={answeredCount} aria-valuemin={0} aria-valuemax={total}><span style={{ width: `${total ? Math.min(100, answeredCount / total * 100) : 0}%`, background: 'var(--blue)' }} /></div>
          <h1 className="arena-question" data-testid="text-challenge-prompt">{challenge.prompt}</h1>
          {(hintText || shieldActive || toolMessage) && <aside className="arena-feedback is-good" role="status" data-testid="challenge-tool-status">
            <span>{shieldActive ? <Shield size={20} color="var(--green)" /> : <Sparkles size={20} color="var(--blue)" />}</span>
            <div>
              {hintText && <p data-testid="text-challenge-hint"><strong>تلميح:</strong> {hintText}</p>}
              {shieldActive && <p data-testid="status-shield-active"><strong>الدرع نشط</strong> — أنت محمي من أثر الإجابة الخاطئة.</p>}
              {toolMessage && <p data-testid="text-tool-message">{toolMessage}</p>}
            </div>
          </aside>}
          <div className={`arena-options${challenge.options.length === 2 ? ' is-pair' : ''}`} role="group" aria-label="خيارات الإجابة" data-testid="challenge-options">
            {challenge.options.map((option, index) => {
              const isCorrect = feedback && index === challenge.answer;
              const wrongSelected = feedback && selected === index && !feedback.correct;
              return <button key={`${challenge.id}-${index}`} type="button" className={`arena-option${selected === index ? ' is-selected' : ''}${isCorrect ? ' is-correct' : ''}${wrongSelected ? ' is-wrong' : ''}${removedOptions.includes(index) ? ' is-removed' : ''}`} disabled={!!feedback || removedOptions.includes(index)} onClick={() => onAnswer(index)} data-testid={`button-answer-${index}`} aria-pressed={selected === index}><span className="arena-option-letter">{isCorrect ? <Check size={17} /> : ['أ', 'ب', 'ج', 'د'][index]}</span><span>{option}</span></button>;
            })}
          </div>
          {feedback && <section className={`arena-feedback ${feedback.correct ? 'is-good' : 'is-bad'}`} role="status" data-testid="challenge-feedback"><span>{feedback.correct ? <CheckCircle2 size={22} color="var(--green)" /> : <BookOpen size={22} color="var(--amber)" />}</span><div><h2 className="arena-feedback-title">{feedback.correct ? (feedback.points > 0 ? `إجابة موفقة! +${feedback.points} نقطة` : 'إجابة موفقة! لم تُضف نقاطاً في هذه المحاولة.') : `الإجابة الصحيحة: ${feedback.correctAnswer}`}</h2><p>{feedback.explanation}</p><small className="arena-muted">+{feedback.xp} خبرة · {challenge.skill}</small></div></section>}
          <div className="arena-tool-row" aria-label="أدوات المساعدة">{toolDetails.map((tool) => {
            const blockedRemove = tool.id === 'remove' && removalBlocked;
            return <button key={tool.id} className="arena-tool" type="button" title={blockedRemove ? 'غير متاح في سؤال صح أو خطأ حتى لا تنكشف الإجابة' : undefined} disabled={tool.count <= 0 || !!feedback || blockedRemove || (tool.id === 'heart' && player.hearts >= 5) || (tool.id === 'shield' && Boolean(shieldActive)) || (tool.id === 'hint' && Boolean(hintText))} onClick={() => onTool(tool.id)} data-testid={`button-tool-${tool.id}`}>{tool.icon}{tool.label}<span aria-label={`المتبقي ${tool.count}`}>×{tool.count}</span></button>;
          })}</div>
          <div className="arena-bottom-actions"><span className="arena-muted">مهارة: {challenge.skill}</span>{feedback ? <button type="button" className="arena-button arena-button-primary" onClick={onNext} data-testid="button-next-challenge">{finishing ? 'عرض النتائج' : 'التحدي التالي'} <ArrowLeft size={17} /></button> : <span className="arena-muted">اختر إجابة للمتابعة · الأرقام 1 إلى {challenge.options.length}</span>}</div>
        </div>
      </div>
    </main>
  );
}

export function ResultsScreen({ player, correct, total, regionTitle, regionMastery, masteryLabel, strongestSkills, reviewSkills, reviewing, mistakes, bossMode, won, endedEarly, showMastery = true, practiceNote, canReplay = true, onMap, onReplay, onReview, onPracticeMissed, onPracticeSkill }: ResultsScreenProps) {
  const board = useLeaderboard();
  const percent = total > 0 ? Math.round(correct / total * 100) : 0;
  const missedSkills = [...new Set((mistakes ?? []).map((mistake) => mistake.skill))];
  return (
    <main className="arena" dir="rtl" data-testid="screen-results">
      <section className="arena-panel arena-result">
        <header className="arena-topline"><Brand label="ملخص الرحلة" /><span className="arena-status is-available" data-testid="status-level">المستوى {player.level} · {player.levelTitle}</span></header>
        <div className={`arena-result-hero${percent >= 60 || won ? ' is-celebrate' : ''}`}><div><p className="arena-kicker">{bossMode ? (won ? 'نجحت المهمة' : 'انتهى التحدي') : 'تقرير المنطقة'}</p><h1 className="arena-heading">{bossMode ? (won ? 'أنقذت الساحة!' : 'مواجهة شجاعة!') : `أحسنت يا ${player.name}`}</h1><p className="arena-muted">{regionTitle} · كل محاولة أضافت شيئاً إلى خبرتك.</p>{practiceNote && <p className="arena-muted" data-testid="text-practice-note">{practiceNote}</p>}{endedEarly && <p className="arena-muted" data-testid="text-ended-early">انتهت الجولة لأن القلوب نفدت. يمكنك المحاولة من جديد.</p>}</div><div className="arena-score-orb" data-testid="result-score"><div><strong>{correct}<span style={{ fontSize: '1rem' }}>/{total}</span></strong>إجابات صحيحة</div></div></div>
        <div className="arena-stat-strip" style={{ marginTop: 20 }}><span className="arena-stat"><Award size={17} color="var(--amber)" /> النتيجة <strong data-testid="text-result-percent">{percent}%</strong></span><span className="arena-stat"><Zap size={17} color="var(--green)" /> نقاطك <strong data-testid="text-result-score">{player.score}</strong></span>{showMastery && <span className="arena-stat"><Medal size={17} color="var(--violet)" /> {masteryLabel ?? 'إتقان المنطقة'} <strong data-testid="text-region-mastery">{regionMastery}%</strong></span>}</div>
        {reviewing ? <section className="arena-stack" style={{ margin: '24px 0' }} aria-label="الأخطاء للمراجعة" data-testid="mistakes-review">
          <div className="arena-row"><h2 className="arena-heading">مراجعة الإجابات</h2><span className="arena-status is-review">{mistakes?.length ?? 0} للتعلّم منها</span></div>
          {mistakes?.length ? mistakes.map((mistake, index) => <article className="arena-skill-card" key={mistake.id} data-testid={`card-mistake-${mistake.id}`}>
            <p className="arena-kicker">سؤال {index + 1} · {mistake.skill}</p>
            <h3 data-testid={`text-mistake-prompt-${mistake.id}`}>{mistake.prompt}</h3>
            <p><strong style={{ color: 'var(--green)' }}>الإجابة الصحيحة:</strong> {mistake.correctAnswer}</p>
            <p className="arena-muted" style={{ marginBottom: 0 }}>{mistake.explanation}</p>
          </article>) : <div className="arena-skill-card" data-testid="empty-mistakes"><CheckCircle2 size={22} color="var(--green)" /><h3>لا توجد إجابات خاطئة للمراجعة</h3><p className="arena-muted" style={{ marginBottom: 0 }}>أجبت عن كل التحديات بشكل صحيح. أحسنت!</p></div>}
        </section> : <div className="arena-result-columns"><section className="arena-skill-card"><h3><CheckCircle2 size={17} color="var(--green)" /> مهارات أتقنتها</h3><div className="arena-chip-list" data-testid="list-strong-skills">{strongestSkills.length ? strongestSkills.map((skill, i) => <span className="arena-chip" key={`${skill}-${i}`}>{skill}</span>) : <span className="arena-muted">لا توجد مهارات مسجلة هنا بعد.</span>}</div></section><section className="arena-skill-card"><h3><BookOpen size={17} color="var(--amber)" /> مهارات تستحق المراجعة</h3><div className="arena-chip-list" data-testid="list-review-skills">{reviewSkills.length ? reviewSkills.map((skill, i) => <span className="arena-chip is-review" key={`${skill}-${i}`}>{skill}</span>) : <span className="arena-muted">ممتاز! لا توجد مهارات للمراجعة حالياً.</span>}</div></section></div>}
        {missedSkills.length > 0 && <section className="arena-skill-card" style={{ margin: '0 0 22px' }} aria-label="التدرب على المهارات التي تحتاج مراجعة" data-testid="missed-skill-practice">
          <h3><Target size={17} color="var(--violet)" /> تدرب على مهارة بعينها</h3>
          <div className="arena-stack" style={{ gap: 8 }}>
            {missedSkills.map((skill, index) => <div className="arena-row" key={skill} data-testid={`practice-skill-${index}`}>
              <span className="arena-chip is-review">{skill}</span>
              <button type="button" className="arena-button arena-button-quiet" onClick={() => onPracticeSkill(skill)} data-testid={`button-practice-skill-${index}`}>تدرّب على هذه المهارة <ArrowLeft size={16} /></button>
            </div>)}
          </div>
        </section>}
        <div className="arena-actions">{mistakes && mistakes.length > 0 && <button type="button" className="arena-button arena-button-blue" onClick={onPracticeMissed} data-testid="button-practice-missed"><Play size={17} /> تدرّب على الأسئلة التي أخطأت فيها</button>}<button type="button" className="arena-button arena-button-primary" onClick={onMap} data-testid="button-results-map"><Map size={17} /> العودة للخريطة</button><button type="button" className="arena-button arena-button-quiet" onClick={board.show} data-testid="button-open-leaderboard"><Medal size={16} /> لوحة المتصدرين</button>{canReplay && <button type="button" className="arena-button arena-button-blue" onClick={onReplay} data-testid="button-replay-region"><RotateCcw size={17} /> أعد التحدي</button>}<button type="button" className="arena-button arena-button-quiet" onClick={onReview} data-testid="button-review-skills"><BookOpen size={17} /> {reviewing ? 'العودة إلى النتائج' : 'راجع الأخطاء'}</button></div>
      </section>
      {board.open && <LeaderboardDialog entries={board.entries} onClose={board.close} />}
    </main>
  );
}

export function InstructionsScreen({ onBack }: InstructionsScreenProps) {
  const instructions = [
    { icon: <Map size={20} />, title: 'استكشف الخريطة', copy: 'اختر منطقة متاحة وتعرّف إلى موضوعها قبل بدء التحديات.' },
    { icon: <Target size={20} />, title: 'فكّر قبل الإجابة', copy: 'اقرأ السؤال والخيارات بهدوء. تعلّم الفكرة أهم من السرعة.' },
    { icon: <WandSparkles size={20} />, title: 'استخدم أدواتك', copy: 'التلميح والدرع والقلب وحذف الخيارات تساعدك عندما تحتاجها.' },
    { icon: <Heart size={20} />, title: 'حافظ على قلوبك', copy: 'تابع قلوبك أثناء اللعب، واستفد من شرح الإجابة بعد كل تحدٍ. من لوحة المفاتيح: 1 إلى 4 للإجابة، وEnter للمتابعة، وEscape للخريطة.' },
  ];
  return <main className="arena" dir="rtl" data-testid="screen-instructions"><section className="arena-panel arena-instructions"><header className="arena-topline"><Brand label="دليل المستكشف" /><span className="arena-kicker">دليلك السريع</span></header><p className="arena-kicker">قبل الانطلاق</p><h1 className="arena-heading">كيف تلعب؟</h1><p className="arena-muted">أنت قائد الرحلة. تقدّم خطوة بخطوة، واستخدم فضولك كأفضل أداة.</p><div className="arena-instruction-grid">{instructions.map((item, index) => <article className="arena-instruction" key={item.title} data-testid={`instruction-step-${index + 1}`}><span className="arena-instruction-icon">{item.icon}</span><div><strong>{item.title}</strong><p>{item.copy}</p></div></article>)}</div><p className="arena-footnote" data-testid="text-progress-storage-note">لا حاجة لتسجيل الدخول؛ يبقى تقدمك محفوظاً في هذا المتصفح ولا تُرسل بياناتك إلى خادم.</p><button type="button" className="arena-button arena-button-primary" onClick={onBack} data-testid="button-instructions-back"><ArrowRight size={18} /> فهمت، لنبدأ</button></section></main>;
}

export function SettingsScreen({ soundOn, onToggleSound, onReset, onBack }: SettingsScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  useEscapeToClose(confirmReset, () => setConfirmReset(false));
  return <main className="arena" dir="rtl" data-testid="screen-settings"><section className="arena-panel arena-settings"><header className="arena-topline"><Brand label="إعدادات الرحلة" /><button type="button" className="arena-icon-button" aria-label="العودة" onClick={onBack} data-testid="button-settings-back"><X size={19} /></button></header><p className="arena-kicker">تخصيص تجربتك</p><h1 className="arena-heading">الإعدادات</h1><div className="arena-setting-row"><div><strong>المؤثرات الصوتية</strong><div className="arena-muted">تشغيل أو إيقاف أصوات اللعبة</div></div><button type="button" role="switch" aria-checked={soundOn} aria-label="المؤثرات الصوتية" className="arena-toggle" onClick={onToggleSound} data-testid="switch-sound"><span className="arena-toggle-thumb" /></button></div><div className="arena-setting-row"><div><strong>إعادة الرحلة من البداية</strong><div className="arena-muted">سيتم حذف التقدم المحفوظ لهذه الرحلة.</div></div><button type="button" className="arena-button arena-button-danger" onClick={() => setConfirmReset(true)} data-testid="button-settings-reset"><RotateCcw size={16} /> إعادة</button></div><div className="arena-actions" style={{ marginTop: 24 }}><button type="button" className="arena-button arena-button-primary" onClick={onBack} data-testid="button-settings-done">حفظ والعودة</button></div></section>{confirmReset && <div className="arena-dialog-backdrop" role="presentation"><section className="arena-dialog" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-description" data-testid="dialog-confirm-reset"><h2 id="reset-title">هل نبدأ من جديد؟</h2><p id="reset-description">سيُعاد ضبط تقدم الرحلة. لا يمكن التراجع عن هذا الاختيار.</p><div className="arena-actions"><button type="button" className="arena-button arena-button-danger" onClick={onReset} data-testid="button-confirm-reset"><RotateCcw size={17} /> نعم، أعد الرحلة</button><button type="button" className="arena-button arena-button-quiet" onClick={() => setConfirmReset(false)} data-testid="button-cancel-reset">ابقَ هنا</button></div></section></div>}</main>;
}
