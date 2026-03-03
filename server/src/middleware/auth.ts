import { NextFunction, Request, Response } from "express";
import { SystemUser } from "../models/SystemUser";
import { User } from "../models/User";
import { verifyToken } from "../utils/jwt";

export interface AuthRequest extends Request {
  user?: any;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith("Bearer "))
      return res.status(401).json({ error: "missing token" });
    const token = auth.slice(7);
    const payload = verifyToken<{ id: string }>(token);
    if (!payload?.id) return res.status(401).json({ error: "invalid token" });
    // Check systemUsers first, then fallback to users
    const user =
      (await SystemUser.findOne({ id: payload.id }).lean()) ||
      (await User.findOne({ id: payload.id }).lean());
    if (!user) return res.status(401).json({ error: "user not found" });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "invalid token" });
  }
}
