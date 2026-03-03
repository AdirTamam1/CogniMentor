import mongoose, { Document, Schema } from "mongoose";

export interface IExercise extends Document {
  id: string;
  sequence?: string;
  session?: number;
  step?: number;
  Session?: number;
  Step?: number;
  rules?: string[];
  boards?: any[];
  targetBoard?: Record<string, unknown>;
}

const ExerciseSchema: Schema = new Schema(
  {
    id: { type: String, required: true },
    sequence: { type: String },
    session: { type: Number },
    step: { type: Number },
    Session: { type: Number },
    Step: { type: Number },
    rules: [{ type: String }],
    boards: [{ type: Schema.Types.Mixed }],
    targetBoard: { type: Schema.Types.Mixed },
  },
  { strict: false },
);

export const Exercise = mongoose.model<IExercise>(
  "Exercise",
  ExerciseSchema,
  "exercises",
);
