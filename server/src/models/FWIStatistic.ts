import mongoose, { Document, Schema } from "mongoose";

export interface IFWIStatistic extends Document {
  participantId: string;
  currentSession: number;
  "FWI-step": number;
  responseTimeMs: number;
  exerciseDurationMs: number;
  score: 0 | 1 | 2;
  succeededOnAttempt: 0 | 1 | 2;
  createdAt?: string;
  updatedAt?: string;
}

const FWIStatisticSchema = new Schema(
  {
    participantId: { type: String, required: true, trim: true },
    currentSession: { type: Number, required: true },
    "FWI-step": { type: Number, required: true },
    responseTimeMs: { type: Number, required: true, min: 0 },
    exerciseDurationMs: { type: Number, required: true, min: 0 },
    score: { type: Number, required: true, enum: [0, 1, 2] },
    succeededOnAttempt: { type: Number, required: true, enum: [0, 1, 2] },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { strict: false },
);

FWIStatisticSchema.index(
  { participantId: 1, currentSession: 1, "FWI-step": 1 },
  { unique: true },
);

export const FWIStatistic = mongoose.model<IFWIStatistic>(
  "FWIStatistic",
  FWIStatisticSchema,
  "FWI-statistics",
);
