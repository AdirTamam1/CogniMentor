import { Router } from "express";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { Participant } from "../models/Participant";

const router = Router();

const hasParticipantsWriteAccess = (user: any) => {
  const role = String(user?.role ?? "").toLowerCase();
  const type = String(user?.type ?? "").toLowerCase();
  return role === "admin" || role === "researcher" || type === "researcher";
};

const REQUIRED_UPDATE_FIELDS = [
  "firstName",
  "lastName",
  "participantId",
  "gender",
  "dateOfBirth",
  "school",
  "city",
  "group",
  "diagnoses",
  "medication",
  "sas",
] as const;

const REQUIRED_CREATE_FIELDS = [
  "firstName",
  "lastName",
  "participantId",
  "gender",
  "dateOfBirth",
  "school",
  "city",
  "group",
  "diagnoses",
  "medication",
  "sas",
] as const;

const normalizeGroup = (value: unknown) => {
  if (typeof value === "number") return value;
  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  if (text === "trial" || text === "ניסוי") return 0;
  if (text === "control" || text === "ביקורת") return 1;
  const asNumber = Number(text);
  return Number.isFinite(asNumber) ? asNumber : 0;
};

const normalizeMedication = (value: unknown) => {
  if (typeof value === "number") return value === 1 ? 1 : 0;
  if (typeof value === "boolean") return value ? 1 : 0;
  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  return text === "1" || text === "true" || text === "כן" ? 1 : 0;
};

const normalizeSas = (value: unknown) => {
  const numericValue = Number(value);
  if (!Number.isInteger(numericValue) || numericValue < 1 || numericValue > 4) {
    return null;
  }
  return numericValue;
};

const computeAgeFromDateOfBirth = (dateOfBirth: string) => {
  const raw = String(dateOfBirth ?? "").trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;

  const birthYear = Number(match[1]);
  const birthMonth = Number(match[2]);
  const birthDay = Number(match[3]);
  if (!birthYear || !birthMonth || !birthDay) return undefined;

  const today = new Date();
  let age = today.getFullYear() - birthYear;
  const currentMonth = today.getMonth() + 1;
  const currentDay = today.getDate();

  if (
    currentMonth < birthMonth ||
    (currentMonth === birthMonth && currentDay < birthDay)
  ) {
    age -= 1;
  }

  if (!Number.isFinite(age) || age < 0) return undefined;
  return age;
};

const getCurrentDateOnly = () => new Date().toISOString().slice(0, 10);

// GET /participants
// Requires: Authorization: Bearer <token>
router.get("/", requireAuth, async (_req, res) => {
  try {
    const participants = await Participant.find({})
      .sort({ serialId: 1 })
      .lean();

    return res.json({ participants });
  } catch (err) {
    console.error("participants fetch error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /participants
// Requires: Authorization: Bearer <token>
// Access: Admin or Researcher
router.post("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    if (!hasParticipantsWriteAccess(requester)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const payload = req.body ?? {};
    const missingFields = REQUIRED_CREATE_FIELDS.filter((field) => {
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

    const participantId = String(payload.participantId).trim();
    const existingByParticipantId = await Participant.findOne({ participantId })
      .select({ _id: 1 })
      .lean();

    if (existingByParticipantId) {
      return res.status(409).json({ error: "participantId already exists" });
    }

    const lastParticipant = await Participant.findOne({})
      .sort({ serialId: -1 })
      .select({ serialId: 1 })
      .lean();

    const nextSerialId = Number(lastParticipant?.serialId ?? 0) + 1;
    const explicitId = String(payload.id ?? "").trim();
    const nextId = explicitId || String(nextSerialId);

    const existingById = await Participant.findOne({ id: nextId })
      .select({ _id: 1 })
      .lean();
    if (existingById) {
      return res.status(409).json({ error: "id already exists" });
    }

    const diagnoses = Array.isArray(payload.diagnoses)
      ? payload.diagnoses.map((item: unknown) => String(item).trim())
      : [];

    const sas = normalizeSas(payload.sas);
    if (sas === null) {
      return res.status(400).json({ error: "sas must be an integer between 1 and 4" });
    }

    const dateOfBirth = String(payload.dateOfBirth ?? "").trim();
    const ageFromDob = computeAgeFromDateOfBirth(dateOfBirth);

    const participant = await Participant.create({
      id: nextId,
      serialId: nextSerialId,
      participantId,
      firstName: String(payload.firstName ?? "").trim(),
      lastName: String(payload.lastName ?? "").trim(),
      avatar: "0",
      gender: Number(payload.gender),
      dateOfBirth,
      school: String(payload.school ?? "").trim(),
      city: String(payload.city ?? "").trim(),
      group: normalizeGroup(payload.group),
      diagnoses: diagnoses.length > 0 ? diagnoses : ["NONE"],
      medication: normalizeMedication(payload.medication),
      sas,
      status: "Inactive",
      age:
        ageFromDob !== undefined
          ? ageFromDob
          : payload.age !== undefined
            ? Number(payload.age)
            : undefined,
      subgroup:
        payload.subgroup !== undefined ? Number(payload.subgroup) : undefined,
      currentSession:
        payload.currentSession !== undefined
          ? Number(payload.currentSession)
          : 1,
      currentStep:
        payload.currentStep !== undefined ? Number(payload.currentStep) : 1,
      createdAt: getCurrentDateOnly(),
      updatedAt: getCurrentDateOnly(),
    });

    return res.status(201).json({ participant: participant.toObject() });
  } catch (err) {
    console.error("participants create error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// PUT /participants/:participantId
// Requires: Authorization: Bearer <token>
// Access: Admin or Researcher
router.put("/:participantId", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    if (!hasParticipantsWriteAccess(requester)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const pathParticipantId = String(req.params.participantId || "").trim();
    if (!pathParticipantId) {
      return res
        .status(400)
        .json({ error: "participantId is required in path" });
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

    const participant = await Participant.findOne({
      participantId: pathParticipantId,
    });
    if (!participant) {
      return res.status(404).json({ error: "participant not found" });
    }

    const nextParticipantId = String(payload.participantId).trim();
    if (nextParticipantId !== pathParticipantId) {
      const duplicate = await Participant.findOne({
        participantId: nextParticipantId,
      })
        .select({ _id: 1 })
        .lean();
      if (duplicate) {
        return res.status(409).json({ error: "participantId already exists" });
      }
    }

    participant.participantId = nextParticipantId;
    participant.firstName = String(payload.firstName ?? "").trim();
    participant.lastName = String(payload.lastName ?? "").trim();
    participant.gender = Number(payload.gender);
    participant.dateOfBirth = String(payload.dateOfBirth ?? "").trim();
    participant.school = String(payload.school ?? "").trim();
    participant.city = String(payload.city ?? "").trim();
    participant.group = Number(payload.group);
    participant.diagnoses = Array.isArray(payload.diagnoses)
      ? payload.diagnoses.map((item: unknown) => String(item))
      : [];

    const sas = normalizeSas(payload.sas);
    if (sas === null) {
      return res.status(400).json({ error: "sas must be an integer between 1 and 4" });
    }

    (participant as any).medication = Number(payload.medication);
    (participant as any).sas = sas;

    if (payload.subgroup !== undefined)
      participant.subgroup = Number(payload.subgroup);

    const ageFromDob = computeAgeFromDateOfBirth(participant.dateOfBirth);
    if (ageFromDob !== undefined) {
      participant.age = ageFromDob;
    } else if (payload.age !== undefined) {
      participant.age = Number(payload.age);
    }

    if (payload.status !== undefined)
      participant.status = String(payload.status);
    if (payload.currentSession !== undefined) {
      participant.currentSession = Number(payload.currentSession);
    }
    if (payload.currentStep !== undefined) {
      participant.currentStep = Number(payload.currentStep);
    }

    participant.updatedAt = getCurrentDateOnly();
    await participant.save();

    const updatedParticipant = participant.toObject();
    return res.json({ participant: updatedParticipant });
  } catch (err) {
    console.error("participants update error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// PATCH /participants/avatar
// Body: { participantId: string, avatarId: string }
// No token required (participant-facing update)
router.patch("/avatar", async (req, res) => {
  try {
    const participantId = String(req.body?.participantId ?? "").trim();
    const avatarId = String(req.body?.avatarId ?? "").trim();

    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    if (!avatarId) {
      return res.status(400).json({ error: "avatarId is required" });
    }

    const participant = await Participant.findOne({ participantId });
    if (!participant) {
      return res.status(404).json({ error: "participant not found" });
    }

    participant.avatar = avatarId;
    (participant as any).avatarId = avatarId;
    participant.updatedAt = getCurrentDateOnly();

    await participant.save();

    return res.json({
      participant: {
        id: participant.id,
        participantId: participant.participantId,
        avatar: participant.avatar,
        avatarId,
        updatedAt: participant.updatedAt,
      },
    });
  } catch (err) {
    console.error("participant avatar update error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /participants/:participantId/advance
// Requires: Authorization: Bearer <token>
router.post("/:participantId/advance", requireAuth, async (req, res) => {
  try {
    const participantId = String(req.params.participantId || "").trim();

    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const participant = await Participant.findOne({ participantId });

    if (!participant) {
      return res.status(404).json({ error: "participant not found" });
    }

    const currentSession = Number(participant.currentSession ?? 1);
    const currentStep = Number(participant.currentStep ?? 1);

    let nextSession = currentSession;
    let nextStep = currentStep;

    if (currentStep <= 4) {
      nextStep = currentStep + 1;
    } else if (currentStep === 5) {
      nextSession = currentSession + 1;
      nextStep = 1;
    }

    participant.currentSession = nextSession;
    participant.currentStep = nextStep;
    await participant.save();

    return res.json({
      participant: {
        id: participant.id,
        participantId: participant.participantId,
        currentSession: participant.currentSession,
        currentStep: participant.currentStep,
      },
    });
  } catch (err) {
    console.error("participants advance error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /participants/:participantId/activate
// Requires: Authorization: Bearer <token>
router.post("/:participantId/activate", requireAuth, async (req, res) => {
  try {
    const participantId = String(req.params.participantId || "").trim();

    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const participant = await Participant.findOne({ participantId });

    if (!participant) {
      return res.status(404).json({ error: "participant not found" });
    }

    participant.status = "Active";
    participant.updatedAt = getCurrentDateOnly();
    await participant.save();

    return res.json({ participant: participant.toObject() });
  } catch (err) {
    console.error("participants activate error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /participants/:participantId/deactivate
// Requires: Authorization: Bearer <token>
router.post("/:participantId/deactivate", requireAuth, async (req, res) => {
  try {
    const participantId = String(req.params.participantId || "").trim();

    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const participant = await Participant.findOne({ participantId });

    if (!participant) {
      return res.status(404).json({ error: "participant not found" });
    }

    participant.status = "Inactive";
    participant.updatedAt = getCurrentDateOnly();
    await participant.save();

    return res.json({ participant: participant.toObject() });
  } catch (err) {
    console.error("participants deactivate error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// DELETE /participants/:participantId
// Requires: Authorization: Bearer <token>
// Access: Admin or Researcher
router.delete("/:participantId", requireAuth, async (req: AuthRequest, res) => {
  try {
    const requester = req.user;
    if (!hasParticipantsWriteAccess(requester)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const participantId = String(req.params.participantId || "").trim();
    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const deletion = await Participant.deleteOne({ participantId });
    if (!deletion.deletedCount) {
      return res.status(404).json({ error: "participant not found" });
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("participants delete error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// PATCH /participants/:participantId/avatar
// Requires: Authorization: Bearer <token>
// Access: Admin or Researcher
// Body: { avatarId: string }
router.patch(
  "/:participantId/avatar",
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const requester = req.user;
      if (!hasParticipantsWriteAccess(requester)) {
        return res.status(403).json({ error: "forbidden" });
      }

      const participantId = String(req.params.participantId || "").trim();
      if (!participantId) {
        return res.status(400).json({ error: "participantId is required" });
      }

      const { avatarId } = req.body ?? {};
      if (!avatarId || typeof avatarId !== "string") {
        return res
          .status(400)
          .json({ error: "avatarId is required and must be a string" });
      }

      const participant = await Participant.findOne({ participantId });
      if (!participant) {
        return res.status(404).json({ error: "participant not found" });
      }

      participant.avatar = String(avatarId).trim();
      await participant.save();

      const participantObj = participant.toObject() as any;
      return res.json({ participant: participantObj });
    } catch (err) {
      console.error("participants avatar update error", err);
      return res.status(500).json({ error: "server error" });
    }
  },
);

export default router;
