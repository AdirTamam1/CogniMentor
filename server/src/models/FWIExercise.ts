import mongoose, { Document, Schema } from "mongoose";

export interface IFWIExercise extends Document {
  id: string;
  instruction?: string;
  instructionMale?: string;
  instructionFemale?: string;
  instructionOther?: string;
  requiresOrder?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

const FWIExerciseSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    instruction: { type: String },
    instructionMale: { type: String },
    instructionFemale: { type: String },
    instructionOther: { type: String },
    requiresOrder: { type: Boolean, default: false },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { strict: false },
);

export const FWIExercise = mongoose.model<IFWIExercise>(
  "FWIExercise",
  FWIExerciseSchema,
  "FWI-exercises",
);
