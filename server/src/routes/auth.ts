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

// PATCH /auth/last-subgroup
// body: { lastSubgroup?: number | null }
router.patch("/last-subgroup", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    const id = String(requester?.id ?? "").trim();
    const rawLastSubgroup = req.body?.lastSubgroup;
    const shouldClear = rawLastSubgroup === null;
    const lastSubgroup = Number(rawLastSubgroup);

    if (!id) {
      return res.status(400).json({ error: "missing user id" });
    }

    if (!shouldClear && !Number.isInteger(lastSubgroup)) {
      return res.status(400).json({ error: "lastSubgroup must be an integer" });
    }

    const updatePayload = shouldClear
      ? { $unset: { lastSubgroup: "" } }
      : { $set: { lastSubgroup } };

    const updatedSystemUser = await SystemUser.findOneAndUpdate(
      { id },
      updatePayload,
      { new: true },
    ).lean();

    const updatedUser =
      updatedSystemUser ||
      (await User.findOneAndUpdate(
        { id },
        updatePayload,
        { new: true },
      ).lean());

    if (!updatedUser) {
      return res.status(404).json({ error: "user not found" });
    }

    const { password: _p, ...userSafe } = updatedUser as any;
    return res.json({ user: userSafe });
  } catch (err) {
    console.error("update lastSubgroup error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;
