export enum Gender {
  Male = 1,
  Female = 2,
  Other = 3
}

export enum Group {
  Training = 0,
  Mediated = 1,
  Unassigned = 2
}

export enum CubeColor {
  Red = 'ad',
  Blue = 'ka',
  Yellow = 'tz',
  Green = 'ya'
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
  sequence: string;
  boards: [BoardState, BoardState, BoardState];
  targetBoard: BoardState;
  rules: string[];
  session?: number;
  step?: number;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  type?: 'teacher' | 'researcher';
  gender: Gender;
  group: Group;
  school: string;
  city: string;
  avatarId?: string;
  sessionCount: number;
  practiceIndex?: number;
  status: 'Active' | 'Inactive';
  createdAt: string;
  updatedAt: string;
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
  AvatarSelection,
  AddExercise,
  FWIHeb
}

export type FWIShapeType = 'triangle' | 'square' | 'circle';
export type FWISize = 'big' | 'small';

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
  grid: FWIGridCell[];
  correctAnswerIds: string[]; // List of cell IDs that should be selected
}


export interface LogEntry {
  timestamp: number;
  type: 'login' | 'exercise_start' | 'exercise_end' | 'mediation_start' | 'mediation_end' | 'emotion';
  details: string;
}

export interface DragItem {
    type: 'new' | 'move';
    cube: Cube;
    sourceCellId?: number;
    sourceSlotId?: number;
}

export interface LoginRequest {
  userId: string;
  password: string;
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
  mode: 'demo' | 'training' | 'mediated';
  userId: string;
  timestamp: number;
  responseTimeMs: number | null;
  taskDurationMs: number;
  moveCount: number;
  absoluteScore: 0 | 1;
  dimensionScores: DimensionScores;
  successRate: number;
  errorFlags: ErrorFlags;
  userBoard: BoardState;
  targetBoard: BoardState;
  session?: number;
  step?: number;
}
