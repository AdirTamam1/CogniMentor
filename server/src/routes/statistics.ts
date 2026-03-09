import { Router } from "express";
import { Participant } from "../models/Participant";
import { Statistic } from "../models/Statistic";

const router = Router();

const getCurrentDateOnly = () => new Date().toISOString().slice(0, 10);

const toNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const normalizePayload = (body: any) => {
  const participantId = String(body?.participantId ?? "").trim();
  const exerciseId = String(body?.exerciseId ?? "").trim();
  const session = toNumber(body?.session);
  const step = toNumber(body?.step);

  return {
    participantId,
    exerciseId,
    session,
    step,
    mode: body?.mode,
    userId: body?.userId,
    timestamp: toNumber(body?.timestamp),
    responseTimeMs:
      body?.responseTimeMs === null ? null : toNumber(body?.responseTimeMs),
    taskDurationMs: toNumber(body?.taskDurationMs),
    moveCount: toNumber(body?.moveCount),
    moveStats: {
      placed: toNumber(body?.moveStats?.placed) ?? 0,
      removed: toNumber(body?.moveStats?.removed) ?? 0,
      total: toNumber(body?.moveStats?.total) ?? 0,
    },
    scoringAccuracy: Array.isArray(body?.scoringAccuracy)
      ? body.scoringAccuracy
      : undefined,
    matchedPlaced: toNumber(body?.matchedPlaced),
    targetTotal: toNumber(body?.targetTotal),
    errorTypes: Array.isArray(body?.errorTypes) ? body.errorTypes : undefined,
    numberOfMediations: toNumber(body?.numberOfMediations),
    mediationDurationMs: toNumber(body?.mediationDurationMs),
    absoluteScore: toNumber(body?.absoluteScore),
    successRate: toNumber(body?.successRate),
    dimensionScores:
      body?.dimensionScores && typeof body.dimensionScores === "object"
        ? body.dimensionScores
        : undefined,
    errorFlags:
      body?.errorFlags && typeof body.errorFlags === "object"
        ? body.errorFlags
        : undefined,
    userBoard:
      body?.userBoard && typeof body.userBoard === "object"
        ? body.userBoard
        : undefined,
    targetBoard:
      body?.targetBoard && typeof body.targetBoard === "object"
        ? body.targetBoard
        : undefined,
  };
};

const safeNumber = (value: unknown): number | null => {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const mean = (values: Array<number | null | undefined>) => {
  const nums = values
    .map((value) => safeNumber(value))
    .filter((value): value is number => value !== null);
  if (nums.length === 0) return null;
  return nums.reduce((sum, value) => sum + value, 0) / nums.length;
};

const diagnosisProfile = (diagnoses: unknown) => {
  const normalized = Array.isArray(diagnoses)
    ? diagnoses.map((value) => String(value).trim().toUpperCase())
    : [];
  const hasAdhd = normalized.includes("ADHD");
  const hasSld =
    normalized.includes("SLD-RD") ||
    normalized.includes("SLD_WD") ||
    normalized.includes("SLD-WD");
  if (hasAdhd && hasSld) return "ADHD_PLUS_SLD";
  if (hasAdhd) return "ADHD_ONLY";
  return "OTHER";
};

const buildContingencyRows = (
  items: Array<Record<string, string | number | null | undefined>>,
  rowKey: string,
  colKey: string,
) => {
  const rows = Array.from(
    new Set(items.map((item) => String(item[rowKey] ?? "UNKNOWN"))),
  ).sort();
  const cols = Array.from(
    new Set(items.map((item) => String(item[colKey] ?? "UNKNOWN"))),
  ).sort();
  const matrix = rows.map((row) =>
    cols.map(
      (col) =>
        items.filter(
          (item) =>
            String(item[rowKey] ?? "UNKNOWN") === row &&
            String(item[colKey] ?? "UNKNOWN") === col,
        ).length,
    ),
  );
  return { rows, cols, matrix };
};

const logGamma = (z: number): number => {
  const coeffs = [
    676.5203681218851,
    -1259.1392167224028,
    771.3234287776531,
    -176.6150291621406,
    12.507343278686905,
    -0.13857109526572012,
    9.984369578019571e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  let x = 0.9999999999998099;
  const g = 7;
  const adjustedZ = z - 1;
  for (let i = 0; i < coeffs.length; i += 1) {
    x += coeffs[i] / (adjustedZ + i + 1);
  }
  const t = adjustedZ + g + 0.5;
  return (
    0.5 * Math.log(2 * Math.PI) +
    (adjustedZ + 0.5) * Math.log(t) -
    t +
    Math.log(x)
  );
};

const gammaLowerRegularized = (s: number, x: number) => {
  if (x <= 0) return 0;
  if (x < s + 1) {
    let sum = 1 / s;
    let term = 1 / s;
    for (let n = 1; n < 200; n += 1) {
      term *= x / (s + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-12) break;
    }
    return sum * Math.exp(-x + s * Math.log(x) - logGamma(s));
  }
  let b = x + 1 - s;
  let c = 1 / 1e-30;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 200; i += 1) {
    const an = -i * (i - s);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-12) break;
  }
  return 1 - Math.exp(-x + s * Math.log(x) - logGamma(s)) * h;
};

const chiSquareTest = (matrix: number[][]) => {
  if (matrix.length < 2 || (matrix[0] || []).length < 2) {
    return { chiSquare: null, degreesOfFreedom: null, pValue: null };
  }
  const rowSums = matrix.map((row) => row.reduce((sum, value) => sum + value, 0));
  const colCount = matrix[0].length;
  const colSums = Array.from({ length: colCount }, (_value, colIndex) =>
    matrix.reduce((sum, row) => sum + row[colIndex], 0),
  );
  const total = rowSums.reduce((sum, value) => sum + value, 0);
  if (total === 0) {
    return { chiSquare: null, degreesOfFreedom: null, pValue: null };
  }
  let chiSquare = 0;
  for (let rowIndex = 0; rowIndex < matrix.length; rowIndex += 1) {
    for (let colIndex = 0; colIndex < colCount; colIndex += 1) {
      const expected = (rowSums[rowIndex] * colSums[colIndex]) / total;
      if (expected > 0) {
        chiSquare += ((matrix[rowIndex][colIndex] - expected) ** 2) / expected;
      }
    }
  }
  const degreesOfFreedom = (matrix.length - 1) * (colCount - 1);
  const pValue = 1 - gammaLowerRegularized(degreesOfFreedom / 2, chiSquare / 2);
  return {
    chiSquare: Number(chiSquare.toFixed(4)),
    degreesOfFreedom,
    pValue: Number(pValue.toFixed(6)),
  };
};

router.get("/summary", async (_req, res) => {
  try {
    const [participants, statistics] = await Promise.all([
      Participant.find({}).lean(),
      Statistic.find({}).lean(),
    ]);

    const participantByAnyId = new Map<string, any>();
    participants.forEach((participant) => {
      const keys = [
        String(participant.id ?? "").trim(),
        String(participant.participantId ?? "").trim(),
      ].filter(Boolean);
      keys.forEach((key) => participantByAnyId.set(key, participant));
    });

    const participantsWithGroup = participants.filter((participant) =>
      Number.isFinite(Number(participant.group)),
    );

    const demographicRows = participantsWithGroup.map((participant) => ({
      group: Number(participant.group),
      gender: Number.isFinite(Number(participant.gender))
        ? Number(participant.gender)
        : "UNKNOWN",
      diagnosisProfile: diagnosisProfile(participant.diagnoses),
      ses: Number.isFinite(Number((participant as any).ses))
        ? Number((participant as any).ses)
        : "UNKNOWN",
    }));

    const genderTable = buildContingencyRows(demographicRows, "gender", "group");
    const diagnosisTable = buildContingencyRows(
      demographicRows,
      "diagnosisProfile",
      "group",
    );
    const sesTable = buildContingencyRows(demographicRows, "ses", "group");

    const participantSummary = Array.from(
      statistics.reduce((acc, item) => {
        const participantId = String(item.participantId ?? "").trim();
        if (!participantId) return acc;
        const current = acc.get(participantId) ?? {
          participantId,
          successRates: [] as number[],
          completionRates: [] as number[],
          sessions: [] as number[],
          group: null as number | null,
        };
        const successRate = safeNumber(item.successRate);
        if (successRate !== null) current.successRates.push(successRate);
        const matchedPlaced = safeNumber(item.matchedPlaced);
        const targetTotal = safeNumber(item.targetTotal);
        if (matchedPlaced !== null && targetTotal !== null && targetTotal > 0) {
          current.completionRates.push(matchedPlaced / targetTotal);
        }
        const session = safeNumber(item.session);
        if (session !== null) current.sessions.push(session);
        const participant = participantByAnyId.get(participantId);
        if (participant && Number.isFinite(Number(participant.group))) {
          current.group = Number(participant.group);
        }
        acc.set(participantId, current);
        return acc;
      }, new Map<string, any>()),
    ).map((entry) => entry[1]);

    const regressionRows = participantSummary
      .map((item) => ({
        x: mean(item.successRates),
        y: mean(item.completionRates),
      }))
      .filter((item) => item.x !== null && item.y !== null) as Array<{
      x: number;
      y: number;
    }>;

    const xMean = mean(regressionRows.map((item) => item.x));
    const yMean = mean(regressionRows.map((item) => item.y));
    let slope: number | null = null;
    let intercept: number | null = null;
    let rSquared: number | null = null;
    if (xMean !== null && yMean !== null && regressionRows.length >= 2) {
      let numerator = 0;
      let denominator = 0;
      regressionRows.forEach((row) => {
        numerator += (row.x - xMean) * (row.y - yMean);
        denominator += (row.x - xMean) ** 2;
      });
      if (denominator > 0) {
        slope = numerator / denominator;
        intercept = yMean - slope * xMean;
        let ssRes = 0;
        let ssTot = 0;
        regressionRows.forEach((row) => {
          const predicted = intercept! + slope! * row.x;
          ssRes += (row.y - predicted) ** 2;
          ssTot += (row.y - yMean) ** 2;
        });
        rSquared = ssTot > 0 ? 1 - ssRes / ssTot : null;
      }
    }

    const byGroup = participantSummary.reduce(
      (acc, item) => {
        const key = String(item.group ?? "UNKNOWN");
        if (!acc[key]) {
          acc[key] = { group: item.group, successRates: [], completionRates: [] };
        }
        const mSuccess = mean(item.successRates);
        const mCompletion = mean(item.completionRates);
        if (mSuccess !== null) acc[key].successRates.push(mSuccess);
        if (mCompletion !== null) acc[key].completionRates.push(mCompletion);
        return acc;
      },
      {} as Record<
        string,
        { group: number | null; successRates: number[]; completionRates: number[] }
      >,
    );

    const groupSummaries = (Object.values(byGroup) as { group: number | null; successRates: number[]; completionRates: number[] }[]).map((groupRow) => ({
      group: groupRow.group,
      meanSuccessRate: mean(groupRow.successRates),
      meanCompletionRate: mean(groupRow.completionRates),
      participants: groupRow.successRates.length,
    }));

    return res.json({
      generatedAt: new Date().toISOString(),
      totals: {
        participants: participants.length,
        statistics: statistics.length,
      },
      preliminaryTests: {
        genderByGroup: {
          labels: { rows: genderTable.rows, columns: genderTable.cols },
          observed: genderTable.matrix,
          test: chiSquareTest(genderTable.matrix),
        },
        diagnosisByGroup: {
          labels: { rows: diagnosisTable.rows, columns: diagnosisTable.cols },
          observed: diagnosisTable.matrix,
          test: chiSquareTest(diagnosisTable.matrix),
        },
        sesByGroup: {
          labels: { rows: sesTable.rows, columns: sesTable.cols },
          observed: sesTable.matrix,
          test: chiSquareTest(sesTable.matrix),
        },
      },
      interventionFindings: {
        groupSummaries,
        linearRegression: {
          dependentVariable:
            "completionRateProxyForWrittenInstructions (matchedPlaced/targetTotal)",
          predictors: ["successRateProxyForWorkingMemory"],
          slope: slope === null ? null : Number(slope.toFixed(6)),
          intercept: intercept === null ? null : Number(intercept.toFixed(6)),
          rSquared: rSquared === null ? null : Number(rSquared.toFixed(6)),
          sampleSize: regressionRows.length,
        },
      },
      missingVariables: [
        "EEG-derived oscillation amplitudes (theta/alpha/beta/gamma) were not found in statistics records",
        "FWI-Heb self-regulation, ADHD symptom scales, and emotion scales are not available in current statistics collection",
      ],
    });
  } catch (err) {
    console.error("statistics summary error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /statistics
// No token required
router.post("/", async (req, res) => {
  try {
    const payload = normalizePayload(req.body);

    if (!payload.participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    if (!payload.exerciseId) {
      return res.status(400).json({ error: "exerciseId is required" });
    }

    if (!Number.isInteger(payload.session) || !Number.isInteger(payload.step)) {
      return res
        .status(400)
        .json({ error: "session and step must be integer numbers" });
    }

    const now = getCurrentDateOnly();

    const statistic = await Statistic.findOneAndUpdate(
      {
        participantId: payload.participantId,
        session: payload.session,
        step: payload.step,
      },
      {
        $set: {
          ...payload,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      {
        new: true,
        upsert: true,
      },
    ).lean();

    return res.status(201).json({ statistic });
  } catch (err) {
    console.error("statistics upsert error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;
