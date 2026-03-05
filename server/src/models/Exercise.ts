import mongoose, { Document, Schema } from "mongoose";

export interface IExercise extends Document {
  id: string;
  session?: number;
  step?: number;
  rules?: string;
  boards?: any[];
  targetBoard?: Record<string, unknown>;
  patternLogic?: Record<string, unknown>;
  fingerprint?: number;
}

const ExerciseSchema: Schema = new Schema(
  {
    id: { type: String, required: true },
    session: { type: Number },
    step: { type: Number },
    rules: { type: String, default: "" },
    boards: [{ type: Schema.Types.Mixed }],
    targetBoard: { type: Schema.Types.Mixed },
    patternLogic: { type: Schema.Types.Mixed },
    fingerprint: { type: Number, index: true },
  },
  { strict: false },
);

ExerciseSchema.index({ fingerprint: 1 }, { unique: true, sparse: true });

export const Exercise = mongoose.model<IExercise>(
  "Exercise",
  ExerciseSchema,
  "exercises",
);
