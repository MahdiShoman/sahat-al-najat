export type Difficulty = 'سهل' | 'متوسط' | 'صعب' | 'متقدم';

export type ChallengeMode =
  | 'اختيار'
  | 'صح/خطأ'
  | 'أكمل'
  | 'مطابقة'
  | 'تحليل موقف'
  | 'تحليل بيانات'
  | 'اكتشاف خطأ'
  | 'ترتيب خطوات'
  | 'تتبع برنامج';

export type ToolId = 'hint' | 'shield' | 'heart' | 'remove';

export interface Challenge {
  id: string;
  zoneId: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  skill: string;
  hint?: string;
  difficulty: Difficulty;
  mode: ChallengeMode;
}

export interface Region {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: string;
  color: string;
  challenges: Challenge[];
}

export interface PlayerState {
  name: string;
  score: number;
  xp: number;
  level: number;
  levelTitle: string;
  hearts: number;
  resources: Record<ToolId, number>;
}

export interface RegionProgress {
  regionId: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: string;
  color: string;
  challengeCount: number;
  mastery: number;
  attempted: number;
  correct: number;
  status: 'متاحة' | 'مغلقة' | 'مكتملة' | 'تحتاج مراجعة';
}

export interface MapScreenProps {
  player: PlayerState;
  regions: RegionProgress[];
  bossUnlocked: boolean;
  activeRegionId?: string;
  soundOn: boolean;
  onEnterRegion: (regionId: string) => void;
  onContinue: () => void;
  onBoss: () => void;
  onSettings: () => void;
  onToggleSound: () => void;
  onReset: () => void;
}

export interface WelcomeScreenProps {
  name: string;
  savedName?: string;
  savedLevel?: number;
  hasSavedProgress: boolean;
  onNameChange: (name: string) => void;
  onStart: () => void;
  onContinue: () => void;
  onInstructions: () => void;
}

export interface ChallengeFeedback {
  correct: boolean;
  explanation: string;
  correctAnswer: string;
  points: number;
  xp: number;
}

export interface ChallengeScreenProps {
  player: PlayerState;
  regionTitle: string;
  challenge: Challenge;
  current: number;
  total: number;
  selected?: number;
  removedOptions: number[];
  feedback?: ChallengeFeedback;
  hintText?: string;
  shieldActive?: boolean;
  toolMessage?: string;
  bossMode?: boolean;
  onAnswer: (choice: number) => void;
  onNext: () => void;
  onTool: (tool: ToolId) => void;
  onExit: () => void;
}

export interface ResultsScreenProps {
  player: PlayerState;
  correct: number;
  total: number;
  regionTitle: string;
  regionMastery: number;
  masteryLabel?: string;
  strongestSkills: string[];
  reviewSkills: string[];
  reviewing?: boolean;
  mistakes?: {
    id: string;
    prompt: string;
    correctAnswer: string;
    explanation: string;
    skill: string;
  }[];
  bossMode?: boolean;
  won?: boolean;
  endedEarly?: boolean;
  showMastery?: boolean;
  practiceNote?: string;
  canReplay?: boolean;
  onMap: () => void;
  onReplay: () => void;
  onReview: () => void;
  onPracticeMissed: () => void;
  onPracticeSkill: (skill: string) => void;
}

export interface InstructionsScreenProps {
  onBack: () => void;
}

export interface SettingsScreenProps {
  soundOn: boolean;
  onToggleSound: () => void;
  onReset: () => void;
  onBack: () => void;
}
