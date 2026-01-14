export enum Gender {
  Male = 1,
  Female = 2,
  Other = 3
}

export enum Group {
  Experimental = 1, // Full access
  Control = 2,      // No mediated training
  Unassigned = 3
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

// 0: TL, 1: TR, 2: BL, 3: BR
export type SlotId = 0 | 1 | 2 | 3;

export interface CellContent {
  // Map of slot index (0-3) to Cube. 
  slots: Record<number, Cube>;
}

// Map of cell ID (1-8) to content
export type BoardState = Record<number, CellContent>;

export interface Exercise {
  id: string;
  sequence: string; // e.g., "SQ11-A"
  boards: [BoardState, BoardState, BoardState]; // First 3 boards (static)
  targetBoard: BoardState; // The solution for board 4
  rules: string[]; // Descriptions of rules for AI analysis
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  group: Group;
  school: string;
  city: string;
  avatarId?: string;
  sessionCount: number;
  status: 'Active' | 'Inactive';
  createdAt: string;
  updatedAt: string;
}

export enum AppScreen {
  Login,
  ParticipantEntry,
  Dashboard,
  ExerciseDemo,
  ExerciseTraining,
  ExerciseMediated,
  EmotionGauge,
  ResearcherDashboard,
  AvatarSelection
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
