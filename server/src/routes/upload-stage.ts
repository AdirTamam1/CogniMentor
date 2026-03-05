import { spawn } from "child_process";
import { Router } from "express";
import fs from "fs";
import multer from "multer";
import os from "os";
import path from "path";
import { Exercise } from "../models/Exercise";

const router = Router();

// Store uploads in the OS temp directory
const upload = multer({ dest: os.tmpdir() });

// Resolve the Python script path relative to this file
const SCRIPT_DIR = path.resolve(__dirname, "../../upload-stage-from-image");
const SCRIPT_PATH = path.join(SCRIPT_DIR, "parse_stage.py");

// Choose the right Python command for the platform
const PYTHON_CMD =
  process.env.PYTHON_CMD || (process.platform === "win32" ? "python" : "python3");

/**
 * POST /
 * Accepts a multipart form upload with field name "image".
 * Returns the parsed stage JSON.
 *
 * Optional query parameter ?save=true  – also persists to MongoDB.
 * When saving, include "session" and "step" as form fields.
 */
router.post("/", upload.single("image"), async (req, res) => {
  const tmpPath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file uploaded. Use field name 'image'." });
    }

    const stageJson = await runPythonParser(tmpPath!);

    // Optionally persist to DB
    if (req.query.save === "true") {
      const session = Number(req.body?.session);
      const step = Number(req.body?.step);

      if (!Number.isInteger(session) || !Number.isInteger(step)) {
        return res.status(400).json({
          error: "When save=true, 'session' and 'step' must be integer form fields.",
          parsed: stageJson,
        });
      }

      const id =
        typeof req.body?.id === "string" && req.body.id.trim().length > 0
          ? req.body.id.trim()
          : `s${session}-st${step}`;

      const payload = {
        id,
        session,
        step,
        rules: typeof req.body?.rules === "string" ? req.body.rules : "",
        boards: stageJson.boards ?? [],
        targetBoard: stageJson.targetBoard ?? {},
      };

      const existing = await Exercise.findOne({ session, step });
      if (existing) {
        await Exercise.findByIdAndUpdate(existing._id, payload);
      } else {
        await Exercise.create(payload);
      }

      return res.json({ saved: true, exercise: payload });
    }

    return res.json(stageJson);
  } catch (err: any) {
    console.error("[upload-stage]", err);
    return res.status(500).json({ error: err.message ?? "Internal error" });
  } finally {
    // Clean up the temp file
    if (tmpPath) {
      fs.unlink(tmpPath, () => {});
    }
  }
});

// ── Helper ──────────────────────────────────────────────────────────────────

function runPythonParser(imagePath: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const proc = spawn(PYTHON_CMD, [SCRIPT_PATH, imagePath], {
      cwd: SCRIPT_DIR,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    proc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    proc.on("close", (code) => {
      if (code !== 0) {
        return reject(
          new Error(
            `Python parser exited with code ${code}.\nstderr: ${stderr}`
          )
        );
      }

      try {
        const parsed = JSON.parse(stdout);
        resolve(parsed);
      } catch {
        reject(
          new Error(
            `Failed to parse Python output as JSON.\nstdout: ${stdout}\nstderr: ${stderr}`
          )
        );
      }
    });

    proc.on("error", (err) => {
      reject(
        new Error(
          `Failed to spawn Python process (${PYTHON_CMD}). Is Python installed?\n${err.message}`
        )
      );
    });
  });
}

export default router;
