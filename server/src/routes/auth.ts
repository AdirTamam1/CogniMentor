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
    const id = String(req.body?.id ?? "").trim();
    const password = String(req.body?.password ?? "").trim();

    if (!id) return res.status(400).json({ error: "missing id" });
    if (!password) {
      return res.status(400).json({ error: "missing password" });
    }

    // Prefer systemUsers collection for login if present
    const user =
      (await SystemUser.findOne({ id }).lean()) ||
      (await User.findOne({ id }).lean());
    if (!user) return res.status(401).json({ error: "user not found" });

    // NOTE: this scaffold compares raw passwords from the DB. For production,
    // store hashed passwords (bcrypt) and compare here.
    if (String((user as any).password ?? "").trim() !== password) {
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
// body: { participantId?: string, lastSubgroup?: [] | null }
router.patch("/last-subgroup", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    const id = String(requester?.id ?? "").trim();
    const rawLastSubgroup = req.body?.lastSubgroup;
    const shouldClear =
      rawLastSubgroup === null ||
      (Array.isArray(rawLastSubgroup) && rawLastSubgroup.length === 0);
    const participantId = String(req.body?.participantId ?? "").trim();

    if (!id) {
      return res.status(400).json({ error: "missing user id" });
    }

    if (!shouldClear && !participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const existingSystemUser = await SystemUser.findOne({ id }).lean();
    const existingFallbackUser = existingSystemUser
      ? null
      : await User.findOne({ id }).lean();

    const existingUser = existingSystemUser || existingFallbackUser;

    if (!existingUser) {
      return res.status(404).json({ error: "user not found" });
    }

    const existingLastSubgroup = Array.isArray(existingUser.lastSubgroup)
      ? existingUser.lastSubgroup
          .map((value: unknown) => String(value ?? "").trim())
          .filter(Boolean)
      : [];

    const nextLastSubgroup = shouldClear
      ? []
      : Array.from(new Set([...existingLastSubgroup, participantId]));

    const updatePayload = shouldClear
      ? { $set: { lastSubgroup: [] } }
      : { $set: { lastSubgroup: nextLastSubgroup } };

    const updatedUser = existingSystemUser
      ? await SystemUser.findOneAndUpdate(
          { id },
          updatePayload,
          { new: true },
        ).lean()
      : await User.findOneAndUpdate(
          { id },
          updatePayload,
          { new: true },
        ).lean();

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
