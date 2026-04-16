import mongoose, { Document, Schema } from "mongoose";

export interface ISystemUser extends Document {
  id: string;
  password?: string;
  passwordHistory?: string[];
  updatedPassword?: Date;
  firstName?: string;
  lastName?: string;
  mobile?: string;
  email?: string;
  role?: string;
  type?: string;
  status?: string;
  lastSubgroup?: string[];
}

const SystemUserSchema: Schema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    password: { type: String },
    passwordHistory: [{ type: String }],
    updatedPassword: { type: Date },
    firstName: { type: String },
    lastName: { type: String },
    mobile: { type: String },
    email: { type: String },
    role: { type: String },
    type: { type: String },
    status: { type: String },
    lastSubgroup: [{ type: String }],
  },
  { timestamps: true },
);

// Bind explicitly to the `systemUsers` collection
export const SystemUser = mongoose.model<ISystemUser>(
  "SystemUser",
  SystemUserSchema,
  "systemUsers",
);
