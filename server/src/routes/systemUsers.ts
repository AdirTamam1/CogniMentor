import { Router } from "express";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { SystemUser } from "../models/SystemUser";
import { generatePolicyCompliantPassword } from "../utils/passwordPolicy";

const router = Router();

const hasSystemUsersAccess = (user: any) => {
  const role = String(user?.role ?? "").toLowerCase();
  const type = String(user?.type ?? "").toLowerCase();
  return (
    role === "admin" ||
    role === "researcher" ||
    type === "admin" ||
    type === "researcher"
  );
};

const REQUIRED_UPDATE_FIELDS = [
  "id",
  "firstName",
  "lastName",
  "role",
  "mobile",
  "email",
  "status",
] as const;

const REQUIRED_CREATE_FIELDS = [
  "id",
  "firstName",
  "lastName",
  "role",
  "type",
  "mobile",
  "email",
  "status",
] as const;

const normalizeRoleOrType = (value: unknown) => {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!raw) return "";
  if (raw === "חוקר" || raw === "researcher") return "researcher";
  if (raw === "מורה" || raw === "teacher") return "teacher";
  if (raw === "אדמין" || raw === "admin") return "admin";
  return raw;
};

const normalizeStatus = (value: unknown) => {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!raw) return "";
  if (raw === "פעיל" || raw === "active") return "Active";
  if (raw === "לא פעיל" || raw === "inactive") return "Inactive";
  return raw;
};

// GET /systemUsers
// Requires: Authorization: Bearer <token>
// Access: Admin or Researcher
router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    if (!hasSystemUsersAccess(requester)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const users = await SystemUser.find({}).sort({ id: 1 }).lean();
    const usersSafe = users.map((u: any) => {
      const { password: _p, passwordHistory: _h, ...rest } = u;
      return rest;
    });

    return res.json({ systemUsers: usersSafe });
  } catch (err) {
    console.error("systemUsers fetch error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /systemUsers
// Requires: Authorization: Bearer <token>
// Access: Admin or Researcher
router.post("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    if (!hasSystemUsersAccess(requester)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const payload = req.body ?? {};
    const effectiveId = String(
      payload.id ?? payload.participantId ?? "",
    ).trim();

    const missingFields = REQUIRED_CREATE_FIELDS.filter((field) => {
      if (field === "id") {
        return effectiveId === "";
      }

      const value = payload[field];
      return (
        value === undefined ||
        value === null ||
        (typeof value === "string" && value.trim() === "")
      );
    });

    if (missingFields.length > 0) {
      return res.status(400).json({
        error: "missing required fields",
        missingFields,
      });
    }

    const existing = await SystemUser.findOne({ id: effectiveId })
      .select({ _id: 1 })
      .lean();

    if (existing) {
      return res.status(409).json({ error: "id already exists" });
    }

    let generatedPassword: string;
    try {
      generatedPassword = generatePolicyCompliantPassword(effectiveId);
    } catch (error) {
      console.error("systemUsers password generation error", error);
      return res.status(400).json({
        error:
          "cannot generate password that matches policy for this user id",
      });
    }

    const systemUser = await SystemUser.create({
      id: effectiveId,
      firstName: String(payload.firstName ?? "").trim(),
      lastName: String(payload.lastName ?? "").trim(),
      role: normalizeRoleOrType(payload.role),
      type: normalizeRoleOrType(payload.type),
      mobile: String(payload.mobile ?? "").trim(),
      email: String(payload.email ?? "").trim(),
      status: normalizeStatus(payload.status),
      password: generatedPassword,
      passwordHistory: [generatedPassword],
      updatedPassword: new Date(0),
    });

    const userObject = systemUser.toObject() as any;
    const { passwordHistory: _h, ...safeUserWithPassword } = userObject;
    safeUserWithPassword.password = generatedPassword;
    return res.status(201).json({ systemUser: safeUserWithPassword });
  } catch (err) {
    console.error("systemUsers create error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// PUT /systemUsers/:id
// Requires: Authorization: Bearer <token>
// Access: Admin or Researcher
router.put("/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    if (!hasSystemUsersAccess(requester)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const pathId = String(req.params.id || "").trim();
    if (!pathId) {
      return res.status(400).json({ error: "id is required in path" });
    }

    const payload = req.body ?? {};
    const missingFields = REQUIRED_UPDATE_FIELDS.filter((field) => {
      const value = payload[field];
      return (
        value === undefined ||
        value === null ||
        (typeof value === "string" && value.trim() === "")
      );
    });

    if (missingFields.length > 0) {
      return res.status(400).json({
        error: "missing required fields",
        missingFields,
      });
    }

    const systemUser = await SystemUser.findOne({ id: pathId });
    if (!systemUser) {
      return res.status(404).json({ error: "system user not found" });
    }

    const nextId = String(payload.id).trim();
    if (nextId !== pathId) {
      const duplicate = await SystemUser.findOne({ id: nextId })
        .select({ _id: 1 })
        .lean();
      if (duplicate) {
        return res.status(409).json({ error: "id already exists" });
      }
    }

    systemUser.id = nextId;
    systemUser.firstName = String(payload.firstName ?? "").trim();
    systemUser.lastName = String(payload.lastName ?? "").trim();
    systemUser.role = String(payload.role ?? "").trim();
    systemUser.mobile = String(payload.mobile ?? "").trim();
    systemUser.email = String(payload.email ?? "").trim();
    systemUser.status = String(payload.status ?? "").trim();

    if (payload.type !== undefined) {
      systemUser.type = String(payload.type ?? "").trim();
    }

    await systemUser.save();

    const userObject = systemUser.toObject() as any;
    const { password: _p, passwordHistory: _h, ...safeUser } = userObject;
    return res.json({ systemUser: safeUser });
  } catch (err) {
    console.error("systemUsers update error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// DELETE /systemUsers/:id
// Requires: Authorization: Bearer <token>
// Access: Admin or Researcher
router.delete("/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    if (!hasSystemUsersAccess(requester)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const pathId = String(req.params.id || "").trim();
    if (!pathId) {
      return res.status(400).json({ error: "id is required in path" });
    }

    const deletion = await SystemUser.deleteOne({ id: pathId });
    if (!deletion.deletedCount) {
      return res.status(404).json({ error: "system user not found" });
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("systemUsers delete error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;
