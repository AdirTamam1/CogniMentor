import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  id: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  type?: string;
  status?: string;
  lastSubgroup?: number;
}

const UserSchema: Schema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    password: { type: String },
    firstName: { type: String },
    lastName: { type: String },
    role: { type: String },
    type: { type: String },
    status: { type: String },
    lastSubgroup: { type: Number }
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
