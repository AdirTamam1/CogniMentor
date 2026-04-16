import { Router } from "express";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { SystemUser } from "../models/SystemUser";
import { User } from "../models/User";
import { signToken } from "../utils/jwt";
import {
  isPasswordExpired,
  PASSWORD_CONFIRM_MISMATCH_CODE,
  PASSWORD_CURRENT_MISMATCH_CODE,
  PASSWORD_EXPIRED_CODE,
  PASSWORD_POLICY_INVALID_CODE,
  PASSWORD_REUSED_REASON,
  validatePasswordAgainstPolicy,
} from "../utils/passwordPolicy";

const router = Router();
const PASSWORD_HISTORY_LIMIT = 10;

const toPasswordResetUser = (user: any) => ({
  id: String(user?.id ?? ""),
  firstName: String(user?.firstName ?? ""),
  lastName: String(user?.lastName ?? ""),
});

const normalizePasswordHistory = (history: unknown) => {
  if (!Array.isArray(history)) {
    return [] as string[];
  }

  return history
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);
};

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

    if (String((user as any).password ?? "").trim() !== password) {
      return res.status(401).json({ error: "invalid credentials" });
    }

    const updatedPasswordValue = (user as any).updatedPassword;
    const isUpdatedPasswordMissing = 
      updatedPasswordValue === undefined || 
      updatedPasswordValue === null || 
      updatedPasswordValue === "";

    if (isUpdatedPasswordMissing || isPasswordExpired(updatedPasswordValue)) {
      return res.status(403).json({
        error: "תוקף הסיסמה פג! יצירת סיסמה חדשה",
        code: PASSWORD_EXPIRED_CODE,
        user: toPasswordResetUser(user),
      });
    }

    const { password: _p, passwordHistory: _h, ...userSafe } = user as any;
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
  const { password: _p, passwordHistory: _h, ...userSafe } = user as any;
  return res.json({ user: userSafe });
});

// POST /auth/update-password
// body: { id, firstName, lastName, currentPassword, newPassword, confirmPassword }
router.post("/update-password", async (req, res) => {
  try {
    const id = String(req.body?.id ?? "").trim();
    const currentPassword = String(req.body?.currentPassword ?? "").trim();
    const newPassword = String(req.body?.newPassword ?? "").trim();
    const confirmPassword = String(req.body?.confirmPassword ?? "").trim();

    if (!id || !currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: "missing required fields" });
    }

    const userDoc =
      (await SystemUser.findOne({ id })) ||
      (await User.findOne({ id }));

    if (!userDoc) {
      return res.status(404).json({ error: "user not found" });
    }

    const userObject = userDoc.toObject() as any;
    const currentStoredPassword = String(userObject.password ?? "").trim();
    const history = normalizePasswordHistory(userObject.passwordHistory);
    const historyWithCurrent = Array.from(
      new Set([...history, currentStoredPassword].filter(Boolean)),
    );
    const historyRuleSatisfied = !historyWithCurrent.includes(newPassword);

    if (currentStoredPassword !== currentPassword) {
      return res.status(401).json({
        error: "current password mismatch",
        code: PASSWORD_CURRENT_MISMATCH_CODE,
        historyRuleSatisfied,
      });
    }

    if (confirmPassword !== newPassword) {
      return res.status(400).json({
        error: "password confirmation mismatch",
        code: PASSWORD_CONFIRM_MISMATCH_CODE,
        historyRuleSatisfied,
      });
    }

    const validation = validatePasswordAgainstPolicy(newPassword, id);
    if (!validation.isValid) {
      return res.status(400).json({
        error: "new password violates policy",
        code: PASSWORD_POLICY_INVALID_CODE,
        reason: validation.reason,
        historyRuleSatisfied,
      });
    }

    if (!historyRuleSatisfied) {
      return res.status(400).json({
        error: "new password violates policy",
        code: PASSWORD_POLICY_INVALID_CODE,
        reason: PASSWORD_REUSED_REASON,
        historyRuleSatisfied: false,
      });
    }

    const nextHistory = [...historyWithCurrent, newPassword].slice(-PASSWORD_HISTORY_LIMIT);

    (userDoc as any).password = newPassword;
    (userDoc as any).updatedPassword = new Date();
    (userDoc as any).passwordHistory = nextHistory;

    await userDoc.save();

    const savedObject = userDoc.toObject() as any;

    return res.json({
      ok: true,
      historyRuleSatisfied: true,
      user: toPasswordResetUser(savedObject),
    });
  } catch (err) {
    console.error("update password error", err);
    return res.status(500).json({ error: "server error" });
  }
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

    const { password: _p, passwordHistory: _h, ...userSafe } = updatedUser as any;
    return res.json({ user: userSafe });
  } catch (err) {
    console.error("update lastSubgroup error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;
