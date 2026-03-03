import mongoose, { Document, Schema } from "mongoose";

interface IMoveStats {
  placed?: number;
  removed?: number;
  total?: number;
}

export interface IStatistic extends Document {
  participantId: string;
  exerciseId: string;
  session: number;
  step: number;
  mode?: "demo" | "training" | "mediated";
  userId?: string;
  timestamp?: number;
  responseTimeMs?: number | null;
  taskDurationMs?: number;
  moveCount?: number;
  moveStats?: IMoveStats;
  scoringAccuracy?: [0 | 1, string];
  matchedPlaced?: number;
  targetTotal?: number;
  errorTypes?: [number, number];
  numberOfMediations?: number;
  mediationDurationMs?: number;
  absoluteScore?: 0 | 1;
  successRate?: number;
  userBoard?: Record<string, unknown>;
  targetBoard?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

const StatisticSchema = new Schema(
  {
    participantId: { type: String, required: true, trim: true },
    exerciseId: { type: String, required: true, trim: true },
    session: { type: Number, required: true },
    step: { type: Number, required: true },
    mode: { type: String },
    userId: { type: String },
    timestamp: { type: Number },
    responseTimeMs: { type: Number, default: null },
    taskDurationMs: { type: Number },
    moveCount: { type: Number },
    moveStats: {
      placed: { type: Number, default: 0 },
      removed: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    scoringAccuracy: [{ type: Schema.Types.Mixed }],
    matchedPlaced: { type: Number },
    targetTotal: { type: Number },
    errorTypes: [{ type: Number }],
    numberOfMediations: { type: Number, default: 0 },
    mediationDurationMs: { type: Number, default: 0 },
    absoluteScore: { type: Number },
    successRate: { type: Number },
    userBoard: { type: Schema.Types.Mixed },
    targetBoard: { type: Schema.Types.Mixed },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { strict: false },
);

StatisticSchema.index(
  { participantId: 1, session: 1, step: 1 },
  { unique: true },
);

export const Statistic = mongoose.model<IStatistic>(
  "Statistic",
  StatisticSchema,
  "statistics",
);
