import mongoose, { Document, Schema } from "mongoose";

export interface IMediationSession extends Document {
  participantId: string;
  startedAtMs: number;
  endedAtMs?: number;
  durationMs?: number;
  isActive: boolean;
  startedBy?: string;
  endedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

const MediationSessionSchema: Schema = new Schema(
  {
    participantId: { type: String, required: true, index: true, trim: true },
    startedAtMs: { type: Number, required: true, index: true },
    endedAtMs: { type: Number },
    durationMs: { type: Number },
    isActive: { type: Boolean, default: true, index: true },
    startedBy: { type: String },
    endedBy: { type: String },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { strict: false },
);

MediationSessionSchema.index(
  { participantId: 1, isActive: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true },
  },
);

export const MediationSession = mongoose.model<IMediationSession>(
  "MediationSession",
  MediationSessionSchema,
  "mediationSessions",
);
