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
const PARSE_STAGE_TIMEOUT_MS = 30_000;

// Choose the right Python command for the platform
const PYTHON_CMD =
  process.env.PYTHON_CMD || (process.platform === "win32" ? "python" : "python3");

function isPngUpload(file: Express.Multer.File): boolean {
  const mimeType = String(file.mimetype || "").toLowerCase();
  const originalName = String(file.originalname || "").toLowerCase();

  return (
    mimeType === "image/png" ||
    mimeType === "image/apng" ||
    originalName.endsWith(".png") ||
    originalName.endsWith(".apng")
  );
}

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

    if (!isPngUpload(req.file)) {
      return res.status(400).json({
        error: "Uploaded file must be a PNG image.",
        uncertain: false,
        warnings: [],
      });
    }

    const stageJson = await runPythonParser(tmpPath!);
    const parsedStage = stageJson?.parsed ?? stageJson;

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
        boards: parsedStage?.boards ?? [],
        targetBoard: parsedStage?.targetBoard ?? {},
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
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      proc.kill();
    }, PARSE_STAGE_TIMEOUT_MS);

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    proc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    proc.on("close", (code) => {
      clearTimeout(timeoutId);
      try {
        if (timedOut) {
          return reject(
            new Error(`Python parser timed out after ${PARSE_STAGE_TIMEOUT_MS}ms.`),
          );
        }

        const parsed = parseParserPayload(stdout);
        if (code !== 0) {
          return resolve({
            parsed: parsed?.parsed ?? parsed,
            uncertain: true,
            error:
              parsed?.error ||
              `Python parser exited with code ${code}.`,
            warnings: [
              ...(Array.isArray(parsed?.warnings) ? parsed.warnings : []),
              ...(stderr
                ? [stderr.trim()]
                : []),
            ].filter((item) => Boolean(item)),
          });
        }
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
      clearTimeout(timeoutId);
      reject(
        new Error(
          `Failed to spawn Python process (${PYTHON_CMD}). Is Python installed?\n${err.message}`
        )
      );
    });
  });
}

function parseParserPayload(stdout: string): any {
  const trimmed = stdout.trim();
  if (!trimmed) {
    return {
      parsed: {
        boards: [{}, {}, {}],
        targetBoard: {},
      },
      uncertain: true,
      error: "Python parser returned empty output.",
      warnings: [],
    };
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    // Fallback: keep only JSON-like lines and parse the last one.
    const jsonLines = trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith("{") && line.endsWith("}"));

    if (jsonLines.length > 0) {
      return JSON.parse(jsonLines[jsonLines.length - 1]);
    }

    return {
      parsed: {
        boards: [{}, {}, {}],
        targetBoard: {},
      },
      uncertain: true,
      error: "Failed to parse parser output as JSON.",
      warnings: [trimmed],
    };
  }
}

export default router;
