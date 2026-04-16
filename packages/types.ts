export enum Gender {
  Male = 1,
  Female = 2,
  Other = 3,
}

export enum Group {
  Training = 0,
  Mediated = 1,
  Unassigned = 2,
}

// Diagnosis codes for FWI-Heb instruction timing
// Diagnosis codes for FWI-Heb instruction timing
export enum Diagnosis {
  NONE = "NONE",
  ADHD = "ADHD",
  SLD_RD = "SLD-RD",
  SLD_WD = "SLD-WD",
  DCD = "DCD",
  ASD = "ASD",
  IDD = "IDD",
}

export enum CubeColor {
  Red = "ad",
  Blue = "ka",
  Yellow = "tz",
  Green = "ya",
}

export interface Cube {
  id: string;
  color: CubeColor;
  size: 1 | 2 | 3 | 4;
}

export type SlotId = 0 | 1 | 2 | 3;

export interface CellContent {
  slots: Record<number, Cube>;
}

export type BoardState = Record<number, CellContent>;

export interface Exercise {
  id: string;
  boards: [BoardState, BoardState, BoardState];
  targetBoard: BoardState;
  rules: string;
  session?: number;
  step?: number;
}
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  type?: "teacher" | "researcher";
  gender: Gender;
  email?: string;
  mobileNumber?: string;
  group: Group;
  diagnoses?: Diagnosis[]; // multiple diagnoses allowed
  dateOfBirth?: string; // ISO date string
  serialId?: number; // participant serial id (1-based)
  school: string;
  city: string;
  avatarId?: string;
  participantId?: string;
  age?: number;
  subgroup?: number;
  lastSubgroup?: string[];
  schoolId?: number;
  cityId?: number;
  medication?: number;
  sas?: number;
  ses?: number;
  currentSession?: number;
  currentStep?: number;
  sessionCount: number;
  practiceIndex?: number;
  status: "Active" | "Inactive";
  createdAt: string;
  updatedAt: string;
  updatedPassword?: string;
  password?: string;
}

export type Participant = User;

export enum AppScreen {
  Login,
  ParticipantEntry,
  Dashboard,
  ExerciseDemo,
  ExerciseTraining,
  ExerciseMediated,
  EmotionGauge,
  ResearcherDashboard,
  ResearcherStatisticsDashboard,
  ManageParticipants,
  ManageSystemUsers,
  AvatarSelection,
  AddExercise,
  FWIHeb,
  FidelityIntervention,
}

export type FWIShapeType = "triangle" | "square" | "circle";
export type FWISize = "big" | "small";

export interface FWIGridCell {
  id: string; // e.g., 'A1', 'C2'
  shape: FWIShapeType;
  color: CubeColor;
  size: FWISize;
  row: number; // 1-3
  col: number; // 1-6
}

export interface FWIQuestion {
  id: string;
  instruction: string;
  instructionMale: string;
  instructionFemale: string;
  instructionOther: string;
  grid: FWIGridCell[];
  correctAnswerIds: string[]; // List of cell IDs that should be selected
  requiresOrder?: boolean; // If true, selection order matters
}

// FWI-Heb test result for a single question
export interface FWIQuestionResult {
  questionId: string;
  responseTimeMs: number; // Time from instruction display to first selection
  taskDurationMs: number; // Total time including second chance
  selectedIds: string[]; // IDs selected by user in order
  correctIds: string[]; // Expected correct IDs
  score: 0 | 1 | 2; // 0=wrong, 1=correct on 2nd try, 2=correct on 1st try
  usedSecondChance: boolean;
  timestamp: number;
}

export interface FWIHebQuestionStatistic {
  fwiStep: number;
  responseTimeMs: number;
  exerciseDurationMs: number;
  score: 0 | 1 | 2;
  succeededOnAttempt: 0 | 1 | 2;
}

export interface FWIHebSessionStatistic {
  totalScore: number;
  questionCount: number;
  personalAverageAccuracy: number;
  averageStepDurationMs: number;
}

// FWI-Heb complete test result
export interface FWITestResult {
  testId: string;
  userId: string;
  sessionNumber: 1 | 2; // Pre or post intervention
  startTime: number;
  endTime: number;
  totalDurationMs: number;
  totalScore: number; // 0-20
  questionResults: FWIQuestionResult[];
  status: "Pending" | "InProgress" | "Completed" | "Aborted";
  timedOut: boolean; // If 8-minute cap was reached
}

// FWI-Heb test phase
export type FWIPhase =
  | "opening"
  | "howToPlay"
  | "demo"
  | "transition"
  | "fixation"
  | "question"
  | "secondChance"
  | "completion";

export interface LogEntry {
  timestamp: number;
  type:
    | "login"
    | "exercise_start"
    | "exercise_end"
    | "mediation_start"
    | "mediation_end"
    | "emotion";
  details: string;
}

export interface DragItem {
  type: "new" | "move";
  cube: Cube;
  sourceCellId?: number;
  sourceSlotId?: number;
}

export interface LoginRequest {
  userId: string;
  password: string;
}

export interface PasswordResetIdentity {
  id: string;
  firstName: string;
  lastName: string;
}

export interface ExerciseItem {
  id: string;
  text: string;
}

export type EmotionState = number;

export interface CubeFace {
  id: string;
  label: string;
  emoji: string;
}

export interface DimensionScores {
  color: 0 | 1;
  size: 0 | 1;
  number: 0 | 1;
  location: 0 | 1;
}

export interface ErrorFlags {
  color: boolean;
  size: boolean;
  number: boolean;
  location: boolean;
}

export interface ExerciseMetrics {
  exerciseId: string;
  mode: "demo" | "training" | "mediated";
  userId: string;
  participantId?: string;
  timestamp: number;
  responseTimeMs: number | null;
  taskDurationMs: number;
  moveCount: number;
  moveStats: {
    placed: number;
    removed: number;
    total: number;
  };
  absoluteScore: 0 | 1;
  scoringAccuracy: [0 | 1, string];
  matchedPlaced: number;
  targetTotal: number;
  dimensionScores: DimensionScores;
  successRate: number;
  errorFlags: ErrorFlags;
  errorTypes: [number, number]; // [sizeErrors, colorErrors]
  userBoard: BoardState;
  targetBoard: BoardState;
  numberOfMediations?: number;
  mediationDurationMs?: number;
  session?: number;
  step?: number;
}
