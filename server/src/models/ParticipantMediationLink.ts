import mongoose, { Document, Schema } from "mongoose";

export interface IParticipantMediationLink extends Document {
  participantId: string;
  teacherId: string;
  isActive: boolean;
  enteredAtMs: number;
  leftAtMs?: number;
  createdAt?: string;
  updatedAt?: string;
}

const ParticipantMediationLinkSchema: Schema = new Schema(
  {
    participantId: { type: String, required: true, index: true, trim: true },
    teacherId: { type: String, required: true, index: true, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    enteredAtMs: { type: Number, required: true },
    leftAtMs: { type: Number },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { strict: false },
);

ParticipantMediationLinkSchema.index(
  { participantId: 1, teacherId: 1, isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);

export const ParticipantMediationLink =
  mongoose.model<IParticipantMediationLink>(
    "ParticipantMediationLink",
    ParticipantMediationLinkSchema,
    "participantMediationLinks",
  );
