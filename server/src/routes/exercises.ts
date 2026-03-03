import { Router } from "express";
import { Exercise } from "../models/Exercise";

const router = Router();

// GET /exercises/session/:session/step/:step
// No token required
router.get("/session/:session/step/:step", async (req, res) => {
  try {
    const session = Number(req.params.session);
    const step = Number(req.params.step);

    if (!Number.isInteger(session) || !Number.isInteger(step)) {
      return res
        .status(400)
        .json({ error: "session and step must be numbers" });
    }

    const exercise = await Exercise.findOne({
      $or: [
        { session, step },
        { session: String(session), step: String(step) },
        { Session: session, Step: step },
        { Session: String(session), Step: String(step) },
      ],
    }).lean();

    if (!exercise) {
      return res.status(404).json({ error: "exercise not found" });
    }

    return res.json({ exercise });
  } catch (err) {
    console.error("exercise fetch error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;
