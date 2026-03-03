import { Router } from "express";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { SystemUser } from "../models/SystemUser";
import { User } from "../models/User";
import { signToken } from "../utils/jwt";

const router = Router();

// POST /auth/login
// body: { id, password }
router.post("/login", async (req, res) => {
  try {
    const { id, password } = req.body;
    if (!id) return res.status(400).json({ error: "missing id" });

    // Prefer systemUsers collection for login if present
    const user =
      (await SystemUser.findOne({ id }).lean()) ||
      (await User.findOne({ id }).lean());
    if (!user) return res.status(401).json({ error: "user not found" });

    // NOTE: this scaffold compares raw passwords from the DB. For production,
    // store hashed passwords (bcrypt) and compare here.
    if (user.password && password && user.password !== password) {
      return res.status(401).json({ error: "invalid credentials" });
    }

    const { password: _p, ...userSafe } = user as any;
    const token = signToken({ id: user.id });
    return res.json({ token, user: userSafe });
  } catch (err) {
    console.error("login error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// GET /auth/me
router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const user = req.user;
  const { password: _p, ...userSafe } = user as any;
  return res.json({ user: userSafe });
});

export default router;
