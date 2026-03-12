import mongoose, { Document, Schema } from "mongoose";

export interface IParticipant extends Document {
  id: string;
  currentSession?: number;
  currentStep?: number;
  participantId?: string;
  serialId?: number;
  firstName?: string;
  lastName?: string;
  gender?: number;
  age?: number;
  dateOfBirth?: string;
  group?: number;
  subgroup?: number;
  diagnoses?: string[];
  medication?: number;
  sas?: number;
  school?: string;
  city?: string;
  avatar?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

const ParticipantSchema: Schema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    currentSession: { type: Number, default: 1 },
    currentStep: { type: Number, default: 1 },
    participantId: { type: String },
    serialId: { type: Number },
    firstName: { type: String },
    lastName: { type: String },
    gender: { type: Number },
    age: { type: Number },
    dateOfBirth: { type: String },
    group: { type: Number },
    subgroup: { type: Number },
    diagnoses: [{ type: String }],
    medication: { type: Number, default: 0 },
    sas: { type: Number },
    school: { type: String },
    city: { type: String },
    avatar: { type: String, default: "0" },
    status: { type: String },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { strict: false },
);

export const Participant = mongoose.model<IParticipant>(
  "Participant",
  ParticipantSchema,
  "participants",
);
