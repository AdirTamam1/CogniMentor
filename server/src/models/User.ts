import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  id: string;
  password?: string;
  passwordHistory?: string[];
  updatedPassword?: Date;
  firstName?: string;
  lastName?: string;
  role?: string;
  type?: string;
  status?: string;
  lastSubgroup?: string[];
}

const UserSchema: Schema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    password: { type: String },
    passwordHistory: [{ type: String }],
    updatedPassword: { type: Date },
    firstName: { type: String },
    lastName: { type: String },
    role: { type: String },
    type: { type: String },
    status: { type: String },
    lastSubgroup: [{ type: String }]
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
