import { Router } from "express";
import { execFile } from "child_process";
import { existsSync } from "fs";
import fs from "fs/promises";
import mongoose from "mongoose";
import path from "path";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { FWIStatistic } from "../models/FWIStatistic";
import { Participant } from "../models/Participant";
import { Statistic } from "../models/Statistic";
import { SystemUser } from "../models/SystemUser";

const router = Router();

const RESEARCH_STAGE1_PARTICIPANTS_TARGET = Number(
  process.env.RESEARCH_STAGE1_PARTICIPANTS_TARGET ?? 80,
);
const RESEARCH_STAGE3_MAX_SESSION_TARGET = Number(
  process.env.RESEARCH_STAGE3_MAX_SESSION_TARGET ?? 10,
);
const RESEARCH_CHI_SQUARE_ALPHA_RAW = Number(
  process.env.RESEARCH_CHI_SQUARE_ALPHA ?? 0.05,
);
const RESEARCH_CHI_SQUARE_ALPHA =
  Number.isFinite(RESEARCH_CHI_SQUARE_ALPHA_RAW) &&
  RESEARCH_CHI_SQUARE_ALPHA_RAW > 0 &&
  RESEARCH_CHI_SQUARE_ALPHA_RAW < 1
    ? RESEARCH_CHI_SQUARE_ALPHA_RAW
    : 0.05;

const hasResearchReadAccess = (user: any) => {
  const role = String(user?.role ?? "").toLowerCase();
  const type = String(user?.type ?? "").toLowerCase();
  return role === "admin" || role === "researcher" || type === "researcher";
};

const ALLOWED_MONGO_EXPORT_COLLECTIONS = new Set([
  "FWI-exercises",
  "FWI-statistics",
  "avatars",
  "exercises",
  "mediationSessions",
  "participantMediationLinks",
  "participants",
  "sessions",
  "statistics",
  "systemUsers",
  "users",
]);

const toPct = (num: number, den: number) => {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return 0;
  return Math.round((num / den) * 100);
};

const normalCdf = (z: number) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
  const poly =
    0.31938153 * t -
    0.356563782 * t ** 2 +
    1.781477937 * t ** 3 -
    1.821255978 * t ** 4 +
    1.330274429 * t ** 5;
  const approx = 1 - d * poly;
  return z >= 0 ? approx : 1 - approx;
};

const inverseNormalCdf = (p: number) => {
  const a = [
    -3.969683028665376e1,
    2.209460984245205e2,
    -2.759285104469687e2,
    1.38357751867269e2,
    -3.066479806614716e1,
    2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1,
    1.615858368580409e2,
    -1.556989798598866e2,
    6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3,
    -3.223964580411365e-1,
    -2.400758277161838,
    -2.549732539343734,
    4.374664141464968,
    2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3,
    3.224671290700398e-1,
    2.445134137142996,
    3.754408661907416,
  ];

  const plow = 0.02425;
  const phigh = 1 - plow;
  if (p <= 0 || p >= 1) return Number.NaN;

  if (p < plow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }

  if (p > phigh) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }

  const q = p - 0.5;
  const r = q * q;
  return (
    (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  );
};

const chiSquareCriticalValue = (alpha: number, df: number) => {
  if (!Number.isFinite(alpha) || alpha <= 0 || alpha >= 1 || df <= 0) {
    return Number.NaN;
  }
  const z = inverseNormalCdf(1 - alpha);
  if (!Number.isFinite(z)) return Number.NaN;
  const k = df;
  const value = k * (1 - 2 / (9 * k) + z * Math.sqrt(2 / (9 * k))) ** 3;
  return Number.isFinite(value) ? Math.max(0, value) : Number.NaN;
};

const computeChiSquareFromTable = (table: number[][]) => {
  const rowCount = table.length;
  const colCount = rowCount > 0 ? table[0].length : 0;
  if (rowCount < 2 || colCount < 2) return null;

  const rowSums = table.map((row) => row.reduce((sum, value) => sum + value, 0));
  const colSums = Array.from({ length: colCount }, (_, colIndex) =>
    table.reduce((sum, row) => sum + Number(row[colIndex] ?? 0), 0),
  );
  const total = rowSums.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return null;
  if (rowSums.some((value) => value <= 0) || colSums.some((value) => value <= 0)) {
    return null;
  }

  let statistic = 0;
  for (let r = 0; r < rowCount; r += 1) {
    for (let c = 0; c < colCount; c += 1) {
      const observed = Number(table[r][c] ?? 0);
      const expected = (rowSums[r] * colSums[c]) / total;
      if (expected <= 0) return null;
      statistic += ((observed - expected) ** 2) / expected;
    }
  }

  const df = (rowCount - 1) * (colCount - 1);
  if (df <= 0) return null;

  const z =
    ((statistic / df) ** (1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  const pValueApprox = Math.max(0, Math.min(1, 1 - normalCdf(z)));

  return {
    statistic,
    df,
    pValueApprox,
    criticalValue: chiSquareCriticalValue(RESEARCH_CHI_SQUARE_ALPHA, df),
  };
};

const flattenGroupCategory = (
  rows: Array<{ group: number | string; category: number | string; count: number }>,
) => {
  const out: Record<string, Record<string, number>> = {};
  rows.forEach((row) => {
    const g = String(row.group);
    const c = String(row.category);
    if (!out[g]) out[g] = {};
    out[g][c] = Number(row.count ?? 0);
  });
  return out;
};

const getAnalysisDir = () => {
  const candidates = [
    path.resolve(process.cwd(), "server", "statistical-analysis"),
    path.resolve(process.cwd(), "statistical-analysis"),
  ];

  for (const candidate of candidates) {
    const scriptPath = path.join(candidate, "run-analysis.R");
    if (existsSync(scriptPath)) {
      return candidate;
    }
  }

  return candidates[0];
};

const runRAnalysisScript = async () => {
  const analysisDir = getAnalysisDir();
  const scriptPath = path.join(analysisDir, "run-analysis.R");
  const projectRoot = path.resolve(analysisDir, "..", "..");

  await new Promise<void>((resolve, reject) => {
    execFile(
      "Rscript",
      [scriptPath],
      { cwd: projectRoot, windowsHide: true, timeout: 120000 },
      (error, _stdout, stderr) => {
        if (error) {
          const details = String(stderr ?? "").trim();
          reject(
            new Error(details ? `R analysis failed: ${details}` : "R analysis failed"),
          );
          return;
        }
        resolve();
      },
    );
  });
};

type RAnalysisResult = {
  tests?: Array<{
    name?: string;
    result?: {
      status?: string;
      statistic?: number;
      criticalValue?: number;
      df?: number;
      pValue?: number;
      alpha?: number;
      hypothesis?: string;
      plotPath?: string | null;
      note?: string;
    };
  }>;
};

const readRAnalysisResults = async (): Promise<RAnalysisResult | null> => {
  try {
    const analysisDir = getAnalysisDir();
    const resultsPath = path.join(analysisDir, "output", "analysis-results.json");
    const raw = await fs.readFile(resultsPath, "utf8");
    return JSON.parse(raw) as RAnalysisResult;
  } catch {
    return null;
  }
};

const syncParticipantsCollectionForR = async () => {
  const analysisDir = getAnalysisDir();
  const participantsPath = path.join(analysisDir, "participants-collection.json");

  const participants = await Participant.find({})
    .select({
      _id: 0,
      id: 1,
      participantId: 1,
      serialId: 1,
      currentSession: 1,
      currentStep: 1,
      firstName: 1,
      lastName: 1,
      gender: 1,
      age: 1,
      dateOfBirth: 1,
      group: 1,
      subgroup: 1,
      diagnoses: 1,
      school: 1,
      city: 1,
      status: 1,
      createdAt: 1,
      updatedAt: 1,
      medication: 1,
      sas: 1,
      avatar: 1,
    })
    .sort({ serialId: 1 })
    .lean();

  const normalized = participants.filter((participant: any) => {
    const groupValue = Number(participant?.group);
    return groupValue === 0 || groupValue === 1;
  });

  await fs.writeFile(
    participantsPath,
    JSON.stringify(normalized, null, 2),
    "utf8",
  );
};

const getFileNameFromPath = (value?: string | null) => {
  if (!value) return null;
  const normalized = String(value).replace(/\\/g, "/");
  const fileName = normalized.split("/").pop();
  return fileName || null;
};

type ChiSquareApiTest = {
  id: string;
  title: string;
  hypothesis: string;
  alpha: number;
  status: "ok" | "error";
  errorMessage: string | null;
  statistic: number | null;
  criticalValue: number | null;
  df: number | null;
  pValue: number | null;
  plotUrl: string | null;
};

type FidelityQuestionSummary = {
  questionIndex: number;
  mean: number;
  stdDev: number;
  count: number;
  distribution: Array<{
    score: number;
    count: number;
    pct: number;
  }>;
};

type FidelityPcaSummary = {
  status: "ok" | "error";
  note?: string;
  sampleSize: number;
  itemCount: number;
  componentCount: number;
  eigenValues: number[];
  explainedVariancePct: number[];
  cumulativeVariancePct: number[];
  rotatedLoadings: Array<{
    questionIndex: number;
    loadings: number[];
    communality: number;
    uniqueness: number;
  }>;
};

type FidelityRepeatedAnovaEffect = {
  df1: number;
  df2: number;
  fValue: number;
  partialEtaSquared: number;
};

type FidelityRepeatedAnovaSummary = {
  status: "ok" | "error";
  note?: string;
  subjects: number;
  componentCount: number;
  timeLabels: [string, string];
  cellMeans: Array<{
    timeLabel: string;
    factorMeans: number[];
  }>;
  effects?: {
    time: FidelityRepeatedAnovaEffect;
    factor: FidelityRepeatedAnovaEffect;
    interaction: FidelityRepeatedAnovaEffect;
  };
};

type FidelityInterventionSummary = {
  sampleSize: number;
  completeSampleSize: number;
  itemCount: number;
  overallMean: number | null;
  cronbachAlpha: number | null;
  meanByQuestion: FidelityQuestionSummary[];
  pca: FidelityPcaSummary;
  anova: FidelityRepeatedAnovaSummary;
};

const sampleVariance = (values: number[]) => {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const sq = values.reduce((sum, value) => sum + (value - mean) ** 2, 0);
  return sq / (values.length - 1);
};

const matrixMultiplyVector = (matrix: number[][], vector: number[]) => {
  return matrix.map((row) =>
    row.reduce((sum, value, idx) => sum + value * (vector[idx] ?? 0), 0),
  );
};

const vectorNorm = (vector: number[]) =>
  Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));

const normalizeVector = (vector: number[]) => {
  const norm = vectorNorm(vector);
  if (!Number.isFinite(norm) || norm <= 0) {
    return vector.map(() => 0);
  }
  return vector.map((value) => value / norm);
};

const dotProduct = (left: number[], right: number[]) =>
  left.reduce((sum, value, idx) => sum + value * (right[idx] ?? 0), 0);

const cloneMatrix = (matrix: number[][]) => matrix.map((row) => [...row]);

const symmetricEigenDecomposition = (input: number[][]) => {
  const size = input.length;
  const matrix = cloneMatrix(input);
  const values: number[] = [];
  const vectors: number[][] = [];

  for (let componentIdx = 0; componentIdx < size; componentIdx += 1) {
    let vector: number[] = Array.from({ length: size }, (_, idx) =>
      idx === componentIdx ? 1 : 0.5,
    );
    vector = normalizeVector(vector);

    for (let iteration = 0; iteration < 120; iteration += 1) {
      const next = matrixMultiplyVector(matrix, vector);
      const nextNorm = vectorNorm(next);
      if (!Number.isFinite(nextNorm) || nextNorm <= 1e-12) {
        break;
      }

      const normalized = next.map((value) => value / nextNorm);
      const delta = normalized.reduce(
        (sum, value, idx) => sum + Math.abs(value - (vector[idx] ?? 0)),
        0,
      );
      vector = normalized;
      if (delta < 1e-9) {
        break;
      }
    }

    const mv = matrixMultiplyVector(matrix, vector);
    const eigenValue = dotProduct(vector, mv);
    if (!Number.isFinite(eigenValue) || eigenValue <= 1e-10) {
      continue;
    }

    values.push(eigenValue);
    vectors.push(vector);

    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        matrix[r][c] -= eigenValue * (vector[r] ?? 0) * (vector[c] ?? 0);
      }
    }
  }

  const combined = values
    .map((value, idx) => ({ value, vector: vectors[idx] }))
    .sort((a, b) => b.value - a.value);

  return {
    eigenValues: combined.map((entry) => entry.value),
    eigenVectors: combined.map((entry) => entry.vector),
  };
};

const varimaxRotate = (loadings: number[][], maxIterations = 40, tolerance = 1e-6) => {
  if (!loadings.length) return loadings;
  const rowCount = loadings.length;
  const colCount = loadings[0]?.length ?? 0;
  if (colCount < 2) return loadings;

  const rotated = cloneMatrix(loadings);

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    let maxChange = 0;

    for (let first = 0; first < colCount - 1; first += 1) {
      for (let second = first + 1; second < colCount; second += 1) {
        let numerator = 0;
        let denominator = 0;

        for (let row = 0; row < rowCount; row += 1) {
          const u = rotated[row][first] ?? 0;
          const v = rotated[row][second] ?? 0;
          const u2 = u * u;
          const v2 = v * v;

          numerator += 2 * u * v * (u2 - v2);
          denominator += (u2 - v2) ** 2 - 4 * u2 * v2;
        }

        const angle = 0.25 * Math.atan2(numerator, denominator);
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);

        if (Math.abs(angle) <= 1e-12) continue;

        maxChange = Math.max(maxChange, Math.abs(angle));
        for (let row = 0; row < rowCount; row += 1) {
          const u = rotated[row][first] ?? 0;
          const v = rotated[row][second] ?? 0;
          rotated[row][first] = u * cosine + v * sine;
          rotated[row][second] = -u * sine + v * cosine;
        }
      }
    }

    if (maxChange < tolerance) {
      break;
    }
  }

  return rotated;
};

const roundTo = (value: number, digits: number) => {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

const average = (values: number[]) => {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const computeRepeatedFactorTimeAnova = (
  y: number[][][],
  componentCount: number,
): FidelityRepeatedAnovaSummary => {
  const subjects = y.length;
  const timeLevels = 2;

  if (subjects < 2 || componentCount < 2) {
    return {
      status: "error",
      note: "At least 2 mediators and 2 factors are required to run repeated ANOVA",
      subjects,
      componentCount,
      timeLabels: ["Early", "Late"],
      cellMeans: [],
    };
  }

  const meanS = Array.from({ length: subjects }, (_, s) =>
    average(
      Array.from({ length: timeLevels }, (_, t) =>
        average(Array.from({ length: componentCount }, (_, f) => y[s][t][f] ?? 0)),
      ),
    ),
  );
  const meanT = Array.from({ length: timeLevels }, (_, t) =>
    average(
      Array.from({ length: subjects }, (_, s) =>
        average(Array.from({ length: componentCount }, (_, f) => y[s][t][f] ?? 0)),
      ),
    ),
  );
  const meanF = Array.from({ length: componentCount }, (_, f) =>
    average(
      Array.from({ length: subjects }, (_, s) =>
        average(Array.from({ length: timeLevels }, (_, t) => y[s][t][f] ?? 0)),
      ),
    ),
  );
  const meanTF = Array.from({ length: timeLevels }, (_, t) =>
    Array.from({ length: componentCount }, (_, f) =>
      average(Array.from({ length: subjects }, (_, s) => y[s][t][f] ?? 0)),
    ),
  );
  const meanST = Array.from({ length: subjects }, (_, s) =>
    Array.from({ length: timeLevels }, (_, t) =>
      average(Array.from({ length: componentCount }, (_, f) => y[s][t][f] ?? 0)),
    ),
  );
  const meanSF = Array.from({ length: subjects }, (_, s) =>
    Array.from({ length: componentCount }, (_, f) =>
      average(Array.from({ length: timeLevels }, (_, t) => y[s][t][f] ?? 0)),
    ),
  );

  const grand = average(meanS);

  const ssTime =
    subjects *
    componentCount *
    meanT.reduce((sum, value) => sum + (value - grand) ** 2, 0);
  const ssFactor =
    subjects *
    timeLevels *
    meanF.reduce((sum, value) => sum + (value - grand) ** 2, 0);
  const ssInteraction =
    subjects *
    meanTF.reduce(
      (sum, row, t) =>
        sum +
        row.reduce(
          (inner, value, f) => inner + (value - meanT[t] - meanF[f] + grand) ** 2,
          0,
        ),
      0,
    );

  const ssSxT =
    componentCount *
    meanST.reduce(
      (sum, row, s) =>
        sum +
        row.reduce(
          (inner, value, t) => inner + (value - meanS[s] - meanT[t] + grand) ** 2,
          0,
        ),
      0,
    );
  const ssSxF =
    timeLevels *
    meanSF.reduce(
      (sum, row, s) =>
        sum +
        row.reduce(
          (inner, value, f) => inner + (value - meanS[s] - meanF[f] + grand) ** 2,
          0,
        ),
      0,
    );
  const ssSxTxF = y.reduce(
    (sumS, subject, s) =>
      sumS +
      subject.reduce(
        (sumT, timeSlice, t) =>
          sumT +
          timeSlice.reduce((sumF, value, f) => {
            const residual =
              value -
              meanST[s][t] -
              meanSF[s][f] -
              meanTF[t][f] +
              meanS[s] +
              meanT[t] +
              meanF[f] -
              grand;
            return sumF + residual * residual;
          }, 0),
        0,
      ),
    0,
  );

  const dfTime = 1;
  const dfFactor = componentCount - 1;
  const dfInteraction = dfTime * dfFactor;
  const dfSxT = subjects - 1;
  const dfSxF = (subjects - 1) * dfFactor;
  const dfSxTxF = (subjects - 1) * dfInteraction;

  const msTime = dfTime > 0 ? ssTime / dfTime : 0;
  const msFactor = dfFactor > 0 ? ssFactor / dfFactor : 0;
  const msInteraction = dfInteraction > 0 ? ssInteraction / dfInteraction : 0;
  const msSxT = dfSxT > 0 ? ssSxT / dfSxT : 0;
  const msSxF = dfSxF > 0 ? ssSxF / dfSxF : 0;
  const msSxTxF = dfSxTxF > 0 ? ssSxTxF / dfSxTxF : 0;

  const fTime = msSxT > 0 ? msTime / msSxT : 0;
  const fFactor = msSxF > 0 ? msFactor / msSxF : 0;
  const fInteraction = msSxTxF > 0 ? msInteraction / msSxTxF : 0;

  const partialEta = (effectSs: number, errorSs: number) => {
    const den = effectSs + errorSs;
    if (den <= 0) return 0;
    return effectSs / den;
  };

  return {
    status: "ok",
    subjects,
    componentCount,
    timeLabels: ["Early", "Late"],
    cellMeans: [
      {
        timeLabel: "Early",
        factorMeans: meanTF[0].map((value) => roundTo(value, 4)),
      },
      {
        timeLabel: "Late",
        factorMeans: meanTF[1].map((value) => roundTo(value, 4)),
      },
    ],
    effects: {
      time: {
        df1: dfTime,
        df2: dfSxT,
        fValue: roundTo(fTime, 4),
        partialEtaSquared: roundTo(partialEta(ssTime, ssSxT), 4),
      },
      factor: {
        df1: dfFactor,
        df2: dfSxF,
        fValue: roundTo(fFactor, 4),
        partialEtaSquared: roundTo(partialEta(ssFactor, ssSxF), 4),
      },
      interaction: {
        df1: dfInteraction,
        df2: dfSxTxF,
        fValue: roundTo(fInteraction, 4),
        partialEtaSquared: roundTo(partialEta(ssInteraction, ssSxTxF), 4),
      },
    },
  };
};

const computeFidelityInterventionSummary = (
  rows: Array<{
    fidelityInterventionAnswers?: unknown;
    mediatorId?: unknown;
    session?: unknown;
  }>,
): FidelityInterventionSummary => {
  const parsedRows = rows
    .map((row) =>
      Array.isArray(row?.fidelityInterventionAnswers)
        ? {
            answers: row.fidelityInterventionAnswers
              .map((value) => {
                const num = Number(value);
                if (!Number.isFinite(num)) return null;
                const int = Math.trunc(num);
                return int >= 1 && int <= 5 ? int : null;
              })
              .filter((value): value is number => value !== null),
            mediatorId: String(row?.mediatorId ?? "").trim(),
            session: Number.isFinite(Number(row?.session))
              ? Number(row?.session)
              : Number.NaN,
          }
        : null,
    )
    .filter((item): item is { answers: number[]; mediatorId: string; session: number } =>
      Boolean(item && item.answers.length > 0),
    );

  const sampleSize = parsedRows.length;
  const itemCount = parsedRows.reduce((max, row) => Math.max(max, row.answers.length), 0);

  if (!sampleSize || !itemCount) {
    return {
      sampleSize: 0,
      completeSampleSize: 0,
      itemCount: 0,
      overallMean: null,
      cronbachAlpha: null,
      meanByQuestion: [],
      pca: {
        status: "error",
        note: "No valid fidelity-intervention records were found",
        sampleSize: 0,
        itemCount: 0,
        componentCount: 0,
        eigenValues: [],
        explainedVariancePct: [],
        cumulativeVariancePct: [],
        rotatedLoadings: [],
      },
      anova: {
        status: "error",
        note: "No data was found for repeated ANOVA",
        subjects: 0,
        componentCount: 0,
        timeLabels: ["Early", "Late"],
        cellMeans: [],
      },
    };
  }

  const meanByQuestion: FidelityQuestionSummary[] = Array.from(
    { length: itemCount },
    (_, questionIdx) => {
      const values = parsedRows
        .map((row) => row.answers[questionIdx])
        .filter((value): value is number => Number.isFinite(value));
      const count = values.length;
      const mean = count
        ? values.reduce((sum, value) => sum + value, 0) / count
        : 0;
      const stdDev = count > 1 ? Math.sqrt(sampleVariance(values)) : 0;
      const distribution = [1, 2, 3, 4, 5].map((score) => {
        const scoreCount = values.filter((value) => value === score).length;
        return {
          score,
          count: scoreCount,
          pct: count ? roundTo((scoreCount / count) * 100, 2) : 0,
        };
      });

      return {
        questionIndex: questionIdx + 1,
        mean: roundTo(mean, 4),
        stdDev: roundTo(stdDev, 4),
        count,
        distribution,
      };
    },
  );

  const allValues = meanByQuestion.flatMap((item) =>
    item.distribution.flatMap((entry) => Array.from({ length: entry.count }, () => entry.score)),
  );
  const overallMean = allValues.length
    ? roundTo(allValues.reduce((sum, value) => sum + value, 0) / allValues.length, 4)
    : null;

  const completeRows = parsedRows.filter((row) => row.answers.length === itemCount);

  let cronbachAlpha: number | null = null;
  if (completeRows.length >= 2 && itemCount >= 2) {
    const columnVariances = Array.from({ length: itemCount }, (_, idx) =>
      sampleVariance(completeRows.map((row) => row.answers[idx] ?? 0)),
    );
    const totals = completeRows.map((row) =>
      row.answers.reduce((sum, value) => sum + value, 0),
    );
    const totalVariance = sampleVariance(totals);
    const variancesSum = columnVariances.reduce((sum, value) => sum + value, 0);

    if (totalVariance > 0) {
      cronbachAlpha = roundTo(
        (itemCount / (itemCount - 1)) * (1 - variancesSum / totalVariance),
        4,
      );
    }
  }

  let pca: FidelityPcaSummary = {
    status: "error",
    note: "At least 3 complete records are required to run PCA",
    sampleSize: completeRows.length,
    itemCount,
    componentCount: 0,
    eigenValues: [],
    explainedVariancePct: [],
    cumulativeVariancePct: [],
    rotatedLoadings: [],
  };

  let anova: FidelityRepeatedAnovaSummary = {
    status: "error",
    note: "Repeated timepoint data is required to run factor x time ANOVA",
    subjects: 0,
    componentCount: 0,
    timeLabels: ["Early", "Late"],
    cellMeans: [],
  };

  if (completeRows.length >= 3 && itemCount >= 2) {
    const columnMeans = Array.from({ length: itemCount }, (_, colIdx) => {
      const col = completeRows.map((row) => row.answers[colIdx] ?? 0);
      return col.reduce((sum, value) => sum + value, 0) / completeRows.length;
    });

    const columnStd = Array.from({ length: itemCount }, (_, colIdx) => {
      const col = completeRows.map((row) => row.answers[colIdx] ?? 0);
      const variance = sampleVariance(col);
      return variance > 0 ? Math.sqrt(variance) : 0;
    });

    const standardized = completeRows.map((row) =>
      row.answers.map((value, colIdx) => {
        const std = columnStd[colIdx] ?? 0;
        if (std <= 0) return 0;
        return (value - (columnMeans[colIdx] ?? 0)) / std;
      }),
    );

    const correlation = Array.from({ length: itemCount }, () =>
      Array.from({ length: itemCount }, () => 0),
    );

    for (let row = 0; row < itemCount; row += 1) {
      for (let col = row; col < itemCount; col += 1) {
        const covariance =
          standardized.reduce(
            (sum, values) => sum + (values[row] ?? 0) * (values[col] ?? 0),
            0,
          ) / Math.max(standardized.length - 1, 1);
        correlation[row][col] = covariance;
        correlation[col][row] = covariance;
      }
      correlation[row][row] = 1;
    }

    const { eigenValues, eigenVectors } = symmetricEigenDecomposition(correlation);
    const totalEigen = eigenValues.reduce((sum, value) => sum + Math.max(0, value), 0);
    const positiveEigen = eigenValues.filter((value) => value > 1e-8);
    const kaiserCount = positiveEigen.filter((value) => value >= 1).length;
    const componentCount = Math.max(1, Math.min(4, kaiserCount || positiveEigen.length || 1));

    const usedValues = eigenValues.slice(0, componentCount);
    const usedVectors = eigenVectors.slice(0, componentCount);

    const unrotatedLoadings = Array.from({ length: itemCount }, (_, questionIdx) =>
      usedValues.map((eigenValue, compIdx) => {
        const vectorComponent = usedVectors[compIdx]?.[questionIdx] ?? 0;
        return vectorComponent * Math.sqrt(Math.max(eigenValue, 0));
      }),
    );

    const rotatedLoadings = varimaxRotate(unrotatedLoadings);
    const explainedVariancePct = usedValues.map((value) =>
      totalEigen > 0 ? roundTo((Math.max(0, value) / totalEigen) * 100, 2) : 0,
    );
    const cumulativeVariancePct = explainedVariancePct.reduce<number[]>((acc, current) => {
      const prev = acc[acc.length - 1] ?? 0;
      acc.push(roundTo(prev + current, 2));
      return acc;
    }, []);

    pca = {
      status: "ok",
      sampleSize: completeRows.length,
      itemCount,
      componentCount,
      eigenValues: usedValues.map((value) => roundTo(value, 4)),
      explainedVariancePct,
      cumulativeVariancePct,
      rotatedLoadings: rotatedLoadings.map((row, idx) => {
        const communality = row.reduce((sum, value) => sum + value * value, 0);
        return {
          questionIndex: idx + 1,
          loadings: row.map((value) => roundTo(value, 4)),
          communality: roundTo(communality, 4),
          uniqueness: roundTo(Math.max(0, 1 - communality), 4),
        };
      }),
    };

    if (pca.componentCount >= 2) {
      const mediatorBuckets = new Map<
        string,
        Array<{ session: number; order: number; scores: number[] }>
      >();

      const computeFactorScores = (zRow: number[]) =>
        Array.from({ length: pca.componentCount }, (_, factorIdx) => {
          let weighted = 0;
          let norm = 0;
          pca.rotatedLoadings.forEach((row, questionIdx) => {
            const loading = Number(row.loadings[factorIdx] ?? 0);
            weighted += (zRow[questionIdx] ?? 0) * loading;
            norm += Math.abs(loading);
          });
          if (norm <= 0) return 0;
          return weighted / norm;
        });

      completeRows.forEach((row, idx) => {
        const mediatorId = row.mediatorId;
        if (!mediatorId) return;

        const scores = computeFactorScores(standardized[idx] ?? []);
        const session = Number.isFinite(row.session) ? row.session : idx;
        const records = mediatorBuckets.get(mediatorId) ?? [];
        records.push({ session, order: idx, scores });
        mediatorBuckets.set(mediatorId, records);
      });

      const y: number[][][] = [];
      mediatorBuckets.forEach((records) => {
        if (records.length < 2) return;
        const sorted = [...records].sort((a, b) => {
          if (a.session !== b.session) return a.session - b.session;
          return a.order - b.order;
        });
        const early = sorted[0];
        const late = sorted[sorted.length - 1];
        if (early.order === late.order) return;

        y.push([
          early.scores.slice(0, pca.componentCount),
          late.scores.slice(0, pca.componentCount),
        ]);
      });

      anova = computeRepeatedFactorTimeAnova(y, pca.componentCount);
    }
  }

  return {
    sampleSize,
    completeSampleSize: completeRows.length,
    itemCount,
    overallMean,
    cronbachAlpha,
    meanByQuestion,
    pca,
    anova,
  };
};

const normalizeTimepointExpr = {
  $toLower: {
    $toString: {
      $ifNull: ["$timepoint", "$sessionNumber"],
    },
  },
};

const toPrePostFlagExpr = {
  $switch: {
    branches: [
      { case: { $in: [normalizeTimepointExpr, ["pre", "1", "baseline", "t1"]] }, then: "pre" },
      { case: { $in: [normalizeTimepointExpr, ["post", "2", "followup", "t2"]] }, then: "post" },
    ],
    default: "other",
  },
};

type SqlParsedQuery = {
  fields: string[] | null;
  collectionName: string;
  whereClause?: string;
  limit?: number;
};

const parseSqlLiteral = (raw: string): unknown => {
  const value = raw.trim();
  if (/^'.*'$/.test(value) || /^".*"$/.test(value)) {
    return value.slice(1, -1);
  }
  if (/^(true|false)$/i.test(value)) {
    return value.toLowerCase() === "true";
  }
  if (/^null$/i.test(value)) {
    return null;
  }
  if (/^-?\d+(\.\d+)?$/.test(value)) {
    return Number(value);
  }
  throw new Error(`Unsupported literal: ${value}`);
};

const parseSingleSqlSelect = (sql: string): SqlParsedQuery => {
  const trimmed = String(sql ?? "").trim();
  if (!trimmed) {
    throw new Error("SQL query is required");
  }

  const semicolonCount = (trimmed.match(/;/g) || []).length;
  if (semicolonCount > 1 || (semicolonCount === 1 && !trimmed.endsWith(";"))) {
    throw new Error("Only one SQL statement is allowed");
  }

  const normalized = trimmed.endsWith(";")
    ? trimmed.slice(0, -1).trim()
    : trimmed;

  const match = normalized.match(
    /^select\s+(.+?)\s+from\s+([a-zA-Z0-9_.-]+)(?:\s+where\s+(.+?))?(?:\s+limit\s+(\d+))?$/i,
  );
  if (!match) {
    throw new Error("Invalid SQL syntax. Expected SELECT ... FROM ...");
  }

  const fieldsRaw = String(match[1] ?? "").trim();
  const collectionName = String(match[2] ?? "").trim();
  const whereClause = match[3] ? String(match[3]).trim() : undefined;
  const limitRaw = match[4] ? Number(match[4]) : undefined;

  if (!collectionName) {
    throw new Error("Collection name is required in FROM clause");
  }

  const fields =
    fieldsRaw === "*"
      ? null
      : fieldsRaw
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);

  if (fields && fields.length === 0) {
    throw new Error("Invalid SELECT field list");
  }

  if (limitRaw !== undefined && (!Number.isInteger(limitRaw) || limitRaw < 1)) {
    throw new Error("LIMIT must be a positive integer");
  }

  return {
    fields,
    collectionName,
    whereClause,
    limit: limitRaw,
  };
};

const buildMongoFilterFromWhere = (whereClause?: string) => {
  if (!whereClause) return {};

  const conditions = whereClause
    .split(/\s+and\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);

  const mongoConditions = conditions.map((condition) => {
    const m = condition.match(/^([a-zA-Z0-9_.-]+)\s*(=|!=|>=|<=|>|<)\s*(.+)$/);
    if (!m) {
      throw new Error(`Invalid WHERE condition: ${condition}`);
    }

    const field = String(m[1]).trim();
    const op = String(m[2]).trim();
    const literal = parseSqlLiteral(String(m[3]));

    switch (op) {
      case "=":
        return { [field]: literal };
      case "!=":
        return { [field]: { $ne: literal } };
      case ">":
        return { [field]: { $gt: literal } };
      case ">=":
        return { [field]: { $gte: literal } };
      case "<":
        return { [field]: { $lt: literal } };
      case "<=":
        return { [field]: { $lte: literal } };
      default:
        throw new Error(`Unsupported operator: ${op}`);
    }
  });

  if (mongoConditions.length === 1) {
    return mongoConditions[0];
  }

  return { $and: mongoConditions };
};

// GET /statistics/researcher-dashboard
// Access: Admin or Researcher
router.get("/researcher-dashboard", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!hasResearchReadAccess(req.user)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const [
      participantTotal,
      statisticsTotal,
      participantIdsWithStats,
      preFwiParticipantIds,
      postFwiParticipantIds,
      maxCurrentSessionRows,
      participantsForSessionProgress,
      teacherMediatorsCount,
      genderByGroup,
      neuroByGroup,
      sesByGroup,
      participantMissing,
      statisticsMissing,
      fidelityInterventionRows,
    ] = await Promise.all([
      Participant.countDocuments({}),
      Statistic.countDocuments({}),
      Statistic.distinct("participantId"),
      FWIStatistic.distinct("participantId", { "FWI-step": 0 }),
      FWIStatistic.distinct("participantId", { "FWI-step": { $ne: 0 } }),
      Participant.aggregate([
        {
          $group: {
            _id: null,
            maxCurrentSession: {
              $max: {
                $ifNull: ["$currentSession", 0],
              },
            },
          },
        },
      ]),
      Participant.find({})
        .select({
          participantId: 1,
          firstName: 1,
          lastName: 1,
          subgroup: 1,
          currentSession: 1,
        })
        .lean(),
      SystemUser.countDocuments({
        role: { $regex: /^\s*teacher\s*$/i },
      }),
      Participant.aggregate([
        {
          $project: {
            group: {
              $convert: { input: "$group", to: "int", onError: -1, onNull: -1 },
            },
            category: {
              $convert: { input: "$gender", to: "int", onError: -1, onNull: -1 },
            },
          },
        },
        {
          $match: {
            group: { $in: [0, 1] },
            category: { $in: [1, 2] },
          },
        },
        {
          $group: {
            _id: { group: "$group", category: "$category" },
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            group: "$_id.group",
            category: "$_id.category",
            count: 1,
          },
        },
      ]),
      Participant.aggregate([
        {
          $project: {
            group: {
              $convert: { input: "$group", to: "int", onError: -1, onNull: -1 },
            },
            diagnosesUpper: {
              $map: {
                input: { $ifNull: ["$diagnoses", []] },
                as: "d",
                in: {
                  $trim: {
                    input: { $toUpper: { $toString: "$$d" } },
                  },
                },
              },
            },
          },
        },
        {
          $match: {
            group: { $in: [0, 1] },
          },
        },
        {
          $project: {
            group: 1,
            hasNonAdhdDiagnosis: {
              $gt: [
                {
                  $size: {
                    $filter: {
                      input: "$diagnosesUpper",
                      as: "diag",
                      cond: {
                        $and: [
                          { $ne: ["$$diag", ""] },
                          { $ne: ["$$diag", "ADHD"] },
                        ],
                      },
                    },
                  },
                },
                0,
              ],
            },
          },
        },
        {
          $project: {
            group: 1,
            category: { $cond: ["$hasNonAdhdDiagnosis", "HAS_NON_ADHD", "ADHD_ONLY"] },
          },
        },
        {
          $group: {
            _id: { group: "$group", category: "$category" },
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            group: "$_id.group",
            category: "$_id.category",
            count: 1,
          },
        },
      ]),
      Participant.aggregate([
        {
          $project: {
            group: {
              $convert: { input: "$group", to: "int", onError: -1, onNull: -1 },
            },
            category: {
              $convert: { input: "$sas", to: "int", onError: -1, onNull: -1 },
            },
          },
        },
        {
          $match: {
            group: { $in: [0, 1] },
            category: { $in: [1, 2, 3, 4] },
          },
        },
        {
          $group: {
            _id: { group: "$group", category: "$category" },
            count: { $sum: 1 },
          },
        },
        {
          $project: {
            _id: 0,
            group: "$_id.group",
            category: "$_id.category",
            count: 1,
          },
        },
      ]),
      Participant.aggregate([
        {
          $project: {
            missingGender: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$gender", null] },
                    { $eq: [{ $type: "$gender" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
            missingGroup: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$group", null] },
                    { $eq: [{ $type: "$group" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
            missingDiagnoses: {
              $cond: [
                {
                  $or: [
                    { $eq: [{ $type: "$diagnoses" }, "missing"] },
                    { $eq: [{ $size: { $ifNull: ["$diagnoses", []] } }, 0] },
                  ],
                },
                1,
                0,
              ],
            },
            missingSes: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$sas", null] },
                    { $eq: [{ $type: "$sas" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
            missingAge: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$age", null] },
                    { $eq: [{ $type: "$age" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
            missingMedication: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$medication", null] },
                    { $eq: [{ $type: "$medication" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            missingGender: { $sum: "$missingGender" },
            missingGroup: { $sum: "$missingGroup" },
            missingDiagnoses: { $sum: "$missingDiagnoses" },
            missingSes: { $sum: "$missingSes" },
            missingAge: { $sum: "$missingAge" },
            missingMedication: { $sum: "$missingMedication" },
          },
        },
      ]),
      Statistic.aggregate([
        {
          $project: {
            missingResponseTime: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$responseTimeMs", null] },
                    { $eq: [{ $type: "$responseTimeMs" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
            missingTaskDuration: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$taskDurationMs", null] },
                    { $eq: [{ $type: "$taskDurationMs" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
            missingAbsoluteScore: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$absoluteScore", null] },
                    { $eq: [{ $type: "$absoluteScore" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
            missingDimensionScores: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$dimensionScores", null] },
                    { $eq: [{ $type: "$dimensionScores" }, "missing"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            missingResponseTime: { $sum: "$missingResponseTime" },
            missingTaskDuration: { $sum: "$missingTaskDuration" },
            missingAbsoluteScore: { $sum: "$missingAbsoluteScore" },
            missingDimensionScores: { $sum: "$missingDimensionScores" },
          },
        },
      ]),
      Statistic.collection
        .aggregate([
          {
            $match: {
              statisticType: "fidelity-intervention",
              fidelityInterventionAnswers: { $type: "array" },
            },
          },
          {
            $project: {
              _id: 0,
              fidelityInterventionAnswers: 1,
              mediatorId: 1,
              session: 1,
            },
          },
        ])
        .toArray(),
    ]);

    const genderMap = flattenGroupCategory(genderByGroup as any);
    const neuroMap = flattenGroupCategory(neuroByGroup as any);
    const sesMap = flattenGroupCategory(sesByGroup as any);

    const g0Male = Number(genderMap["0"]?.["1"] ?? 0);
    const g0Female = Number(genderMap["0"]?.["2"] ?? 0);
    const g1Male = Number(genderMap["1"]?.["1"] ?? 0);
    const g1Female = Number(genderMap["1"]?.["2"] ?? 0);
    const g0GenderTotal = g0Male + g0Female;
    const g1GenderTotal = g1Male + g1Female;

    const g0AdhdOnly = Number(neuroMap["0"]?.ADHD_ONLY ?? 0);
    const g0NonAdhd = Number(neuroMap["0"]?.HAS_NON_ADHD ?? 0);
    const g1AdhdOnly = Number(neuroMap["1"]?.ADHD_ONLY ?? 0);
    const g1NonAdhd = Number(neuroMap["1"]?.HAS_NON_ADHD ?? 0);
    const g0NeuroTotal = g0AdhdOnly + g0NonAdhd;
    const g1NeuroTotal = g1AdhdOnly + g1NonAdhd;

    const sesEntries = Object.entries(sesMap["0"] ?? {}).filter(
      ([k]) => k !== "MISSING",
    );
    const sesTotals = sesEntries.reduce((acc, [, count]) => acc + Number(count), 0);
    const sesValues = sesEntries
      .map(([, count]) => toPct(Number(count), sesTotals))
      .slice(0, 6);

    const genderTable = [
      [g0Male, g0Female],
      [g1Male, g1Female],
    ];
    const neuroTable = [
      [g0AdhdOnly, g0NonAdhd],
      [g1AdhdOnly, g1NonAdhd],
    ];
    const sesCategories = Array.from(
      new Set([...Object.keys(sesMap["0"] ?? {}), ...Object.keys(sesMap["1"] ?? {})]),
    ).filter((key) => key !== "MISSING");
    const sesTable = [
      sesCategories.map((category) => Number(sesMap["0"]?.[category] ?? 0)),
      sesCategories.map((category) => Number(sesMap["1"]?.[category] ?? 0)),
    ];

    const participantMissingRow =
      Array.isArray(participantMissing) && participantMissing[0]
        ? participantMissing[0]
        : {};
    const statisticsMissingRow =
      Array.isArray(statisticsMissing) && statisticsMissing[0]
        ? statisticsMissing[0]
        : {};

    const genderChi = computeChiSquareFromTable(genderTable);
    const diagnosesChi = computeChiSquareFromTable(neuroTable);
    const sesMissingInDb = Number(participantMissingRow.missingSes ?? 0) > 0;
    const sesChi = sesMissingInDb
      ? null
      : computeChiSquareFromTable(sesTable);
    const fidelityIntervention = computeFidelityInterventionSummary(
      (
        fidelityInterventionRows as Array<{
          fidelityInterventionAnswers?: unknown;
          mediatorId?: unknown;
          session?: unknown;
        }>
      ) ?? [],
    );

    const fallbackChiSquareTests: ChiSquareApiTest[] = [
      {
        id: "chi-gender",
        title: "מבחן χ²: מגדר לפי קבוצת מחקר",
        hypothesis:
          "H0: התפלגות המגדר דומה בין קבוצת הניסוי לקבוצת הביקורת",
        alpha: RESEARCH_CHI_SQUARE_ALPHA,
        status: genderChi ? "ok" : "error",
        errorMessage: genderChi ? null : "אין מספיק נתונים להרצת מבחן זה",
        statistic: genderChi ? Number(genderChi.statistic.toFixed(4)) : null,
        criticalValue: genderChi ? Number(genderChi.criticalValue.toFixed(4)) : null,
        df: genderChi?.df ?? null,
        pValue: genderChi ? Number(genderChi.pValueApprox.toFixed(6)) : null,
        plotUrl: genderChi ? "/plots/chi_square_gender_pdf.png" : null,
      },
      {
        id: "chi-diagnoses",
        title: "מבחן χ²: אבחנות נוירו-התפתחותיות לפי קבוצת מחקר",
        hypothesis:
          "H0: התפלגות ADHD בלבד לעומת קיום אבחנה נוספת שווה בין קבוצת הניסוי לקבוצת הביקורת",
        alpha: RESEARCH_CHI_SQUARE_ALPHA,
        status: diagnosesChi ? "ok" : "error",
        errorMessage: diagnosesChi ? null : "אין מספיק נתונים להרצת מבחן זה",
        statistic: diagnosesChi ? Number(diagnosesChi.statistic.toFixed(4)) : null,
        criticalValue: diagnosesChi
          ? Number(diagnosesChi.criticalValue.toFixed(4))
          : null,
        df: diagnosesChi?.df ?? null,
        pValue: diagnosesChi ? Number(diagnosesChi.pValueApprox.toFixed(6)) : null,
        plotUrl: diagnosesChi ? "/plots/chi_square_diagnosis_pdf.png" : null,
      },
      {
        id: "chi-ses",
        title: "מבחן χ²: מצב סוציו-אקונומי לפי קבוצת מחקר",
        hypothesis:
          "H0: התפלגות sas (ערכים 1-4) דומה בין קבוצת הניסוי לקבוצת הביקורת",
        alpha: RESEARCH_CHI_SQUARE_ALPHA,
        status: sesChi ? "ok" : "error",
        errorMessage: sesChi
          ? null
          : "לא נמצא מידע מסוג זה במערכת",
        statistic: sesChi ? Number(sesChi.statistic.toFixed(4)) : null,
        criticalValue: sesChi ? Number(sesChi.criticalValue.toFixed(4)) : null,
        df: sesChi?.df ?? null,
        pValue: sesChi ? Number(sesChi.pValueApprox.toFixed(6)) : null,
        plotUrl: sesChi ? "/plots/chi_square_ses_pdf.png" : null,
      },
    ];

    const shouldRefreshFromR =
      String(req.query.refresh ?? "").toLowerCase() === "1" ||
      String(req.query.refresh ?? "").toLowerCase() === "true";

    if (shouldRefreshFromR) {
      await syncParticipantsCollectionForR();
      await runRAnalysisScript();
    }

    const rAnalysis = await readRAnalysisResults();
    const rTestsByName = new Map(
      (rAnalysis?.tests ?? []).map((entry) => [String(entry.name ?? ""), entry.result]),
    );

    const mapRTestToChi = (
      id: string,
      title: string,
      fallback: ChiSquareApiTest,
      rName: string,
    ): ChiSquareApiTest => {
      const fromR = rTestsByName.get(rName);
      if (!fromR) return fallback;

      const rStatus = String(fromR.status ?? "").toLowerCase();
      const isOk = rStatus === "ok";
      const rPlotFile = getFileNameFromPath(fromR.plotPath);

      return {
        ...fallback,
        id,
        title,
        hypothesis: String(fromR.hypothesis ?? fallback.hypothesis),
        alpha: Number(fromR.alpha ?? fallback.alpha),
        status: isOk ? "ok" : "error",
        errorMessage: isOk ? null : String(fromR.note ?? fallback.errorMessage ?? "אין מספיק נתונים להרצת מבחן זה"),
        statistic: isOk ? Number(Number(fromR.statistic ?? 0).toFixed(4)) : null,
        criticalValue: isOk ? Number(Number(fromR.criticalValue ?? 0).toFixed(4)) : null,
        df: isOk ? Number(fromR.df ?? 0) : null,
        pValue: isOk ? Number(Number(fromR.pValue ?? 0).toFixed(6)) : null,
        plotUrl: isOk
          ? rPlotFile
            ? `/plots/${rPlotFile}`
            : fallback.plotUrl
          : null,
      };
    };

    const chiSquareTests = [
      mapRTestToChi(
        "chi-gender",
        "מבחן χ²: מגדר לפי קבוצת מחקר",
        fallbackChiSquareTests[0],
        "Chi-square: gender by group",
      ),
      mapRTestToChi(
        "chi-diagnoses",
        "מבחן χ²: אבחנות נוירו-התפתחותיות לפי קבוצת מחקר",
        fallbackChiSquareTests[1],
        "Chi-square: diagnosis by group",
      ),
      mapRTestToChi(
        "chi-ses",
        "מבחן χ²: מצב סוציו-אקונומי לפי קבוצת מחקר",
        fallbackChiSquareTests[2],
        "Chi-square: SES by group",
      ),
    ];

    const db = mongoose.connection.db;
    if (!db) {
      return res.status(500).json({ error: "database connection unavailable" });
    }

    const fidelityForms = db.collection("fidelityForms");
    const eegMeasures = db.collection("eegMeasures");
    const behaviorOutcomes = db.collection("behaviorOutcomes");

    const [
      fidelityMeanByTimepoint,
      fidelityItemsPrepared,
      fidelityFactorTimePrepared,
      eegPreparedForAncova,
      behaviorPreparedForAncova,
      regressionPrepared,
    ] = await Promise.all([
      fidelityForms
        .aggregate([
          {
            $project: {
              timepoint: normalizeTimepointExpr,
              formScore: {
                $ifNull: [
                  "$totalScore",
                  {
                    $ifNull: [
                      "$meanScore",
                      {
                        $avg: {
                          $map: {
                            input: {
                              $objectToArray: {
                                $ifNull: ["$items", "$responses"],
                              },
                            },
                            as: "kv",
                            in: "$$kv.v",
                          },
                        },
                      },
                    ],
                  },
                ],
              },
            },
          },
          {
            $group: {
              _id: "$timepoint",
              count: { $sum: 1 },
              meanScore: { $avg: "$formScore" },
            },
          },
          {
            $project: {
              _id: 0,
              timepoint: "$_id",
              count: 1,
              meanScore: { $round: ["$meanScore", 4] },
            },
          },
          { $sort: { timepoint: 1 } },
        ])
        .toArray(),
      fidelityForms
        .aggregate([
          {
            $project: {
              itemPairs: {
                $objectToArray: {
                  $ifNull: ["$items", "$responses"],
                },
              },
            },
          },
          { $unwind: "$itemPairs" },
          {
            $group: {
              _id: "$itemPairs.k",
              mean: { $avg: "$itemPairs.v" },
              variance: { $stdDevSamp: "$itemPairs.v" },
              n: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              item: "$_id",
              mean: { $round: ["$mean", 4] },
              stdDev: { $round: ["$variance", 4] },
              n: 1,
            },
          },
          { $sort: { item: 1 } },
        ])
        .toArray(),
      fidelityForms
        .aggregate([
          {
            $project: {
              participantId: { $toString: "$participantId" },
              timepoint: normalizeTimepointExpr,
              factorPairs: {
                $objectToArray: {
                  $ifNull: ["$factorScores", {}],
                },
              },
            },
          },
          { $unwind: "$factorPairs" },
          {
            $project: {
              participantId: 1,
              timepoint: 1,
              factor: "$factorPairs.k",
              value: "$factorPairs.v",
            },
          },
          { $sort: { participantId: 1, factor: 1, timepoint: 1 } },
        ])
        .toArray(),
      eegMeasures
        .aggregate([
          {
            $project: {
              participantId: { $toString: "$participantId" },
              condition: {
                $toLower: {
                  $toString: {
                    $ifNull: ["$condition", "$restCondition"],
                  },
                },
              },
              timepoint: toPrePostFlagExpr,
              theta: { $ifNull: ["$theta", "$bands.theta"] },
              alpha: { $ifNull: ["$alpha", "$bands.alpha"] },
              beta: { $ifNull: ["$beta", "$bands.beta"] },
              gamma: { $ifNull: ["$gamma", "$bands.gamma"] },
            },
          },
          {
            $lookup: {
              from: "participants",
              let: { pid: "$participantId" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $or: [
                        { $eq: [{ $toString: "$participantId" }, "$$pid"] },
                        { $eq: [{ $toString: "$id" }, "$$pid"] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    group: 1,
                    age: 1,
                    sas: { $ifNull: ["$sas", "$ses"] },
                    gender: 1,
                    medication: 1,
                  },
                },
              ],
              as: "participant",
            },
          },
          {
            $set: {
              participant: { $ifNull: [{ $first: "$participant" }, {}] },
            },
          },
          {
            $project: {
              participantId: 1,
              group: "$participant.group",
              age: "$participant.age",
              sas: "$participant.sas",
              gender: "$participant.gender",
              medication: "$participant.medication",
              condition: 1,
              timepoint: 1,
              theta: 1,
              alpha: 1,
              beta: 1,
              gamma: 1,
            },
          },
          { $sort: { participantId: 1, timepoint: 1, condition: 1 } },
        ])
        .toArray(),
      behaviorOutcomes
        .aggregate([
          {
            $project: {
              participantId: { $toString: "$participantId" },
              timepoint: toPrePostFlagExpr,
              visuospatialWm: {
                $ifNull: ["$visuospatialWm", "$visualSpatialWorkingMemory"],
              },
              selfRegulation: "$selfRegulation",
              adhdSymptoms: "$adhdSymptoms",
              writtenInstructions: "$writtenInstructions",
              emotionIndex: { $ifNull: ["$emotionIndex", "$emotionScore"] },
            },
          },
          {
            $lookup: {
              from: "participants",
              let: { pid: "$participantId" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $or: [
                        { $eq: [{ $toString: "$participantId" }, "$$pid"] },
                        { $eq: [{ $toString: "$id" }, "$$pid"] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    group: 1,
                    age: 1,
                    sas: { $ifNull: ["$sas", "$ses"] },
                    gender: 1,
                    medication: 1,
                  },
                },
              ],
              as: "participant",
            },
          },
          {
            $set: {
              participant: { $ifNull: [{ $first: "$participant" }, {}] },
            },
          },
          {
            $project: {
              participantId: 1,
              group: "$participant.group",
              age: "$participant.age",
              sas: "$participant.sas",
              gender: "$participant.gender",
              medication: "$participant.medication",
              timepoint: 1,
              visuospatialWm: 1,
              selfRegulation: 1,
              adhdSymptoms: 1,
              writtenInstructions: 1,
              emotionIndex: 1,
            },
          },
          { $sort: { participantId: 1, timepoint: 1 } },
        ])
        .toArray(),
      behaviorOutcomes
        .aggregate([
          {
            $project: {
              participantId: { $toString: "$participantId" },
              timepoint: toPrePostFlagExpr,
              visuospatialWm: {
                $ifNull: ["$visuospatialWm", "$visualSpatialWorkingMemory"],
              },
              selfRegulation: "$selfRegulation",
              writtenInstructions: "$writtenInstructions",
            },
          },
          {
            $group: {
              _id: "$participantId",
              wmPre: {
                $max: {
                  $cond: [{ $eq: ["$timepoint", "pre"] }, "$visuospatialWm", null],
                },
              },
              wmPost: {
                $max: {
                  $cond: [{ $eq: ["$timepoint", "post"] }, "$visuospatialWm", null],
                },
              },
              srPre: {
                $max: {
                  $cond: [{ $eq: ["$timepoint", "pre"] }, "$selfRegulation", null],
                },
              },
              srPost: {
                $max: {
                  $cond: [{ $eq: ["$timepoint", "post"] }, "$selfRegulation", null],
                },
              },
              writtenPost: {
                $max: {
                  $cond: [{ $eq: ["$timepoint", "post"] }, "$writtenInstructions", null],
                },
              },
            },
          },
          {
            $lookup: {
              from: "participants",
              let: { pid: "$_id" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $or: [
                        { $eq: [{ $toString: "$participantId" }, "$$pid"] },
                        { $eq: [{ $toString: "$id" }, "$$pid"] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    group: 1,
                    age: 1,
                    sas: { $ifNull: ["$sas", "$ses"] },
                    gender: 1,
                    medication: 1,
                  },
                },
              ],
              as: "participant",
            },
          },
          {
            $lookup: {
              from: "eegMeasures",
              let: { pid: "$_id" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $eq: [{ $toString: "$participantId" }, "$$pid"],
                    },
                  },
                },
                {
                  $project: {
                    condition: {
                      $toLower: {
                        $toString: {
                          $ifNull: ["$condition", "$restCondition"],
                        },
                      },
                    },
                    timepoint: toPrePostFlagExpr,
                    theta: { $ifNull: ["$theta", "$bands.theta"] },
                    alpha: { $ifNull: ["$alpha", "$bands.alpha"] },
                    beta: { $ifNull: ["$beta", "$bands.beta"] },
                    gamma: { $ifNull: ["$gamma", "$bands.gamma"] },
                  },
                },
                {
                  $group: {
                    _id: {
                      condition: "$condition",
                      timepoint: "$timepoint",
                    },
                    theta: { $avg: "$theta" },
                    alpha: { $avg: "$alpha" },
                    beta: { $avg: "$beta" },
                    gamma: { $avg: "$gamma" },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    condition: "$_id.condition",
                    timepoint: "$_id.timepoint",
                    theta: 1,
                    alpha: 1,
                    beta: 1,
                    gamma: 1,
                  },
                },
              ],
              as: "eeg",
            },
          },
          {
            $set: {
              participant: { $ifNull: [{ $first: "$participant" }, {}] },
              eegOpenPre: {
                $first: {
                  $filter: {
                    input: "$eeg",
                    as: "e",
                    cond: {
                      $and: [
                        { $eq: ["$$e.timepoint", "pre"] },
                        {
                          $in: [
                            "$$e.condition",
                            ["eyesopen", "open", "rest_open", "opened"],
                          ],
                        },
                      ],
                    },
                  },
                },
              },
              eegOpenPost: {
                $first: {
                  $filter: {
                    input: "$eeg",
                    as: "e",
                    cond: {
                      $and: [
                        { $eq: ["$$e.timepoint", "post"] },
                        {
                          $in: [
                            "$$e.condition",
                            ["eyesopen", "open", "rest_open", "opened"],
                          ],
                        },
                      ],
                    },
                  },
                },
              },
              eegClosedPre: {
                $first: {
                  $filter: {
                    input: "$eeg",
                    as: "e",
                    cond: {
                      $and: [
                        { $eq: ["$$e.timepoint", "pre"] },
                        {
                          $in: [
                            "$$e.condition",
                            ["eyesclosed", "closed", "rest_closed"],
                          ],
                        },
                      ],
                    },
                  },
                },
              },
              eegClosedPost: {
                $first: {
                  $filter: {
                    input: "$eeg",
                    as: "e",
                    cond: {
                      $and: [
                        { $eq: ["$$e.timepoint", "post"] },
                        {
                          $in: [
                            "$$e.condition",
                            ["eyesclosed", "closed", "rest_closed"],
                          ],
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
          {
            $project: {
              _id: 0,
              participantId: "$_id",
              group: "$participant.group",
              age: "$participant.age",
              sas: "$participant.sas",
              gender: "$participant.gender",
              medication: "$participant.medication",
              deltaWm: { $subtract: ["$wmPost", "$wmPre"] },
              deltaSelfRegulation: { $subtract: ["$srPost", "$srPre"] },
              deltaThetaOpen: { $subtract: ["$eegOpenPost.theta", "$eegOpenPre.theta"] },
              deltaAlphaOpen: { $subtract: ["$eegOpenPost.alpha", "$eegOpenPre.alpha"] },
              deltaBetaOpen: { $subtract: ["$eegOpenPost.beta", "$eegOpenPre.beta"] },
              deltaGammaOpen: { $subtract: ["$eegOpenPost.gamma", "$eegOpenPre.gamma"] },
              deltaThetaClosed: {
                $subtract: ["$eegClosedPost.theta", "$eegClosedPre.theta"],
              },
              deltaAlphaClosed: {
                $subtract: ["$eegClosedPost.alpha", "$eegClosedPre.alpha"],
              },
              deltaBetaClosed: { $subtract: ["$eegClosedPost.beta", "$eegClosedPre.beta"] },
              deltaGammaClosed: {
                $subtract: ["$eegClosedPost.gamma", "$eegClosedPre.gamma"],
              },
              writtenInstructionsPost: "$writtenPost",
            },
          },
          { $sort: { participantId: 1 } },
        ])
        .toArray(),
    ]);

    const stage1Target =
      Number.isFinite(RESEARCH_STAGE1_PARTICIPANTS_TARGET) &&
      RESEARCH_STAGE1_PARTICIPANTS_TARGET > 0
        ? RESEARCH_STAGE1_PARTICIPANTS_TARGET
        : 80;
    const stage3Target =
      Number.isFinite(RESEARCH_STAGE3_MAX_SESSION_TARGET) &&
      RESEARCH_STAGE3_MAX_SESSION_TARGET > 0
        ? RESEARCH_STAGE3_MAX_SESSION_TARGET
        : 10;
    const stage1Current = Number(participantTotal ?? 0);
    const stage2Current = Array.isArray(preFwiParticipantIds)
      ? preFwiParticipantIds.length
      : 0;
    const stage4Current = Array.isArray(postFwiParticipantIds)
      ? postFwiParticipantIds.length
      : 0;
    const stage3Current = Number(maxCurrentSessionRows?.[0]?.maxCurrentSession ?? 0);

    const subgroupMaxSessionMap = new Map<number, number>();
    const subgroupSessionSetMap = new Map<number, Set<number>>();

    (participantsForSessionProgress as any[]).forEach((participant) => {
      const subgroup = Number(participant?.subgroup);
      if (!Number.isInteger(subgroup)) return;

      const currentSession = Number(participant?.currentSession ?? 0);
      const safeSession = Number.isFinite(currentSession)
        ? Math.max(0, Math.trunc(currentSession))
        : 0;

      const currentMax = subgroupMaxSessionMap.get(subgroup) ?? 0;
      if (safeSession > currentMax) {
        subgroupMaxSessionMap.set(subgroup, safeSession);
      }

      const sessionSet = subgroupSessionSetMap.get(subgroup) ?? new Set<number>();
      sessionSet.add(safeSession);
      subgroupSessionSetMap.set(subgroup, sessionSet);
    });

    const interventionSessionHasIssue = Array.from(
      subgroupSessionSetMap.values(),
    ).some((sessionSet) => sessionSet.size > 1);

    const laggingSessionParticipants = (participantsForSessionProgress as any[])
      .map((participant) => {
        const subgroup = Number(participant?.subgroup);
        if (!Number.isInteger(subgroup)) return null;

        const currentSession = Number(participant?.currentSession ?? 0);
        const safeSession = Number.isFinite(currentSession)
          ? Math.max(0, Math.trunc(currentSession))
          : 0;

        const maxSessionInGroup = subgroupMaxSessionMap.get(subgroup) ?? safeSession;
        if (safeSession >= maxSessionInGroup) return null;

        const firstName = String(participant?.firstName ?? "").trim();
        const lastName = String(participant?.lastName ?? "").trim();
        const fullName = `${firstName} ${lastName}`.trim() || "ללא שם";

        return {
          participantId: String(participant?.participantId ?? "").trim(),
          fullName,
          subgroup,
          currentSession: safeSession,
          maxSessionInGroup,
        };
      })
      .filter(Boolean)
      .sort((a: any, b: any) => {
        if (a.subgroup !== b.subgroup) return a.subgroup - b.subgroup;
        if (a.currentSession !== b.currentSession) {
          return a.currentSession - b.currentSession;
        }
        return a.fullName.localeCompare(b.fullName, "he");
      });

    const cards = [
      {
        id: "chi-gender",
        title: "חי בריבוע χ2: מגדר",
        description: "התפלגות בנים ובנות בין קבוצת הניסוי והביקורת.",
        phaseLabel: "מבחנים מקדימים",
        unlockStage: 1,
        visualization: "splitBars",
        values: [
          toPct(g0Male, g0GenderTotal),
          toPct(g0Female, g0GenderTotal),
          toPct(g1Male, g1GenderTotal),
          toPct(g1Female, g1GenderTotal),
        ],
      },
      {
        id: "chi-neuro",
        title: "חי בריבוע χ2: הפרעות נוירו-התפתחותיות",
        description: "ADHD בלבד לעומת קיום אבחנה נוספת מעבר ל-ADHD.",
        phaseLabel: "מבחנים מקדימים",
        unlockStage: 1,
        visualization: "matrix",
        values: [
          toPct(g0AdhdOnly, g0NeuroTotal),
          toPct(g0NonAdhd, g0NeuroTotal),
          toPct(g1AdhdOnly, g1NeuroTotal),
          toPct(g1NonAdhd, g1NeuroTotal),
        ],
      },
      {
        id: "chi-ses",
        title: "חי בריבוע χ2: מצב סוציו-אקונומי",
        description: "התפלגות משתתפים לפי מצב סוציו-אקונומי בקבוצות המחקר.",
        phaseLabel: "מבחנים מקדימים",
        unlockStage: 1,
        visualization: "splitBars",
        values: sesValues.length > 0 ? sesValues : [0],
      },
    ];

    return res.json({
      generatedAt: new Date().toISOString(),
      counts: {
        participantsTotal: participantTotal,
        statisticsDocuments: statisticsTotal,
        participantsWithStatistics: participantIdsWithStats.length,
      },
      stageProgress: {
        recruitmentParticipants: {
          current: stage1Current,
          target: stage1Target,
          progressPct: toPct(stage1Current, stage1Target),
          hasIssue: false,
          mediatorsCount: teacherMediatorsCount,
        },
        preFwiCollection: {
          current: stage2Current,
          target: stage1Current,
          progressPct: toPct(stage2Current, Math.max(stage1Current, 1)),
          hasIssue: false,
        },
        interventionSessionProgress: {
          current: stage3Current,
          target: stage3Target,
          progressPct: toPct(stage3Current, stage3Target),
          hasIssue: interventionSessionHasIssue,
        },
        postFwiCollection: {
          current: stage4Current,
          target: stage1Current,
          progressPct: toPct(stage4Current, Math.max(stage1Current, 1)),
          hasIssue: false,
        },
        analysisCollected: {
          current: 1,
          target: 1,
          progressPct: 100,
          hasIssue: false,
        },
      },
      cards,
      pretests: {
        genderByGroup,
        neuroByGroup,
        sesByGroup,
      },
      laggingSessionParticipants,
      dataAvailability: {
        participantsMissing: participantMissingRow,
        statisticsMissing: statisticsMissingRow,
      },
      testData: {
        fidelity: {
          meanByTimepoint: fidelityMeanByTimepoint,
          itemsPreparedForPcaAndCronbach: fidelityItemsPrepared,
          factorTimePreparedForRepeatedAnova: fidelityFactorTimePrepared,
        },
        ancovaEeg: {
          repeatedMeasuresTable: eegPreparedForAncova,
        },
        ancovaBehavior: {
          repeatedMeasuresTable: behaviorPreparedForAncova,
        },
        regression: {
          featureTable: regressionPrepared,
        },
      },
      chiSquareConfig: {
        alpha: RESEARCH_CHI_SQUARE_ALPHA,
      },
      chiSquareTests,
      fidelityIntervention,
      analysisSummary: {
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("researcher dashboard aggregation error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// GET /statistics/mongo/collections
// Returns all available collections in the current Mongo database.
router.get("/mongo/collections", async (_req, res) => {
  try {
    const db = mongoose.connection.db;
    if (!db) {
      return res.status(500).json({ error: "database connection unavailable" });
    }

    const collections = await db.listCollections({}, { nameOnly: true }).toArray();
    const names = collections
      .map((item) => String(item.name ?? "").trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    return res.json({ collections: names });
  } catch (err) {
    console.error("mongo collections listing error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /statistics/mongo/sql
// Body: { sql: string }
// Executes a single validated SQL SELECT statement directly against MongoDB.
router.post("/mongo/sql", requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!hasResearchReadAccess(req.user)) {
      return res.status(403).json({ error: "forbidden" });
    }

    const sql = String(req.body?.sql ?? "");
    const parsed = parseSingleSqlSelect(sql);

    const db = mongoose.connection.db;
    if (!db) {
      return res.status(500).json({ error: "database connection unavailable" });
    }

    const collections = await db.listCollections({}, { nameOnly: true }).toArray();
    const existingNames = new Set(
      collections
        .map((item) => String(item.name ?? "").trim())
        .filter(Boolean),
    );

    if (!existingNames.has(parsed.collectionName)) {
      return res.status(400).json({ error: "collection does not exist" });
    }

    const filter = buildMongoFilterFromWhere(parsed.whereClause);
    const projection = parsed.fields
      ? parsed.fields.reduce<Record<string, 0 | 1>>((acc, field) => {
          acc[field] = 1;
          return acc;
        }, {})
      : undefined;

    const limit = Number.isInteger(parsed.limit) ? Math.min(parsed.limit!, 500) : 100;
    const rows = await db
      .collection(parsed.collectionName)
      .find(filter, projection ? { projection } : undefined)
      .limit(limit)
      .toArray();

    return res.json({
      sql,
      collectionName: parsed.collectionName,
      limit,
      rowCount: rows.length,
      rows,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "server error";
    return res.status(400).json({ error: message });
  }
});

// GET /statistics/mongo/export/:collectionName
// Exports all documents from an allowed Mongo collection.
router.get(
  "/mongo/export/:collectionName",
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      if (!hasResearchReadAccess(req.user)) {
        return res.status(403).json({ error: "forbidden" });
      }

      const collectionName = String(req.params?.collectionName ?? "").trim();
      if (!collectionName) {
        return res.status(400).json({ error: "collectionName is required" });
      }

      if (!ALLOWED_MONGO_EXPORT_COLLECTIONS.has(collectionName)) {
        return res.status(400).json({ error: "collection export is not allowed" });
      }

      const db = mongoose.connection.db;
      if (!db) {
        return res.status(500).json({ error: "database connection unavailable" });
      }

      const collections = await db.listCollections({}, { nameOnly: true }).toArray();
      const existingNames = new Set(
        collections
          .map((item) => String(item.name ?? "").trim())
          .filter(Boolean),
      );

      if (!existingNames.has(collectionName)) {
        return res.status(400).json({ error: "collection does not exist" });
      }

      const rows = await db.collection(collectionName).find({}).toArray();
      return res.json({
        collectionName,
        rowCount: rows.length,
        rows,
      });
    } catch (err) {
      console.error("mongo export collection error", err);
      return res.status(500).json({ error: "server error" });
    }
  },
);

// POST /statistics/mongo/upload-json
// Body: { collectionName: string, payload: object | object[] }
// Inserts the provided JSON document(s) into a selected collection.
router.post("/mongo/upload-json", async (req, res) => {
  try {
    const collectionName = String(req.body?.collectionName ?? "").trim();
    const payload = req.body?.payload;

    if (!collectionName) {
      return res.status(400).json({ error: "collectionName is required" });
    }

    if (payload === undefined || payload === null) {
      return res.status(400).json({ error: "payload is required" });
    }

    const db = mongoose.connection.db;
    if (!db) {
      return res.status(500).json({ error: "database connection unavailable" });
    }

    const availableCollections = await db
      .listCollections({}, { nameOnly: true })
      .toArray();
    const availableNames = new Set(
      availableCollections
        .map((item) => String(item.name ?? "").trim())
        .filter(Boolean),
    );

    if (!availableNames.has(collectionName)) {
      return res.status(400).json({ error: "collection does not exist" });
    }

    const docs = Array.isArray(payload) ? payload : [payload];
    if (!docs.length) {
      return res.status(400).json({ error: "payload array cannot be empty" });
    }

    const hasInvalidDoc = docs.some(
      (doc) => !doc || typeof doc !== "object" || Array.isArray(doc),
    );
    if (hasInvalidDoc) {
      return res.status(400).json({
        error: "payload must be a JSON object or array of JSON objects",
      });
    }

    const result = await db
      .collection(collectionName)
      .insertMany(docs as Record<string, unknown>[], { ordered: false });

    return res.status(201).json({
      collectionName,
      insertedCount: Number(result.insertedCount ?? 0),
    });
  } catch (err) {
    console.error("mongo json upload error", err);
    return res.status(500).json({ error: "server error" });
  }
});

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

const normalizeEmotionRatings = (value: unknown) => {
  if (!Array.isArray(value) || value.length !== 12) return null;

  const normalized = value.map((item) => Number(item));
  const isValid = normalized.every(
    (rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5,
  );

  return isValid ? normalized : null;
};

const normalizeFwiHebPayload = (body: any) => {
  const participantId = String(body?.participantId ?? "").trim();
  const currentSession = toNumber(body?.currentSession);
  const fwiStep = toNumber(body?.["FWI-step"] ?? body?.fwiStep);
  const responseTimeMs = toNumber(body?.responseTimeMs);
  const exerciseDurationMs = toNumber(body?.exerciseDurationMs);
  const score = toNumber(body?.score);
  const succeededOnAttempt = toNumber(body?.succeededOnAttempt);

  return {
    participantId,
    currentSession,
    fwiStep,
    responseTimeMs,
    exerciseDurationMs,
    score,
    succeededOnAttempt,
  };
};

const normalizeFwiHebSessionSummaryPayload = (body: any) => {
  const participantId = String(body?.participantId ?? "").trim();
  const currentSession = toNumber(body?.currentSession);
  const totalScore = toNumber(body?.totalScore);
  const questionCount = toNumber(body?.questionCount);
  const personalAverageAccuracy = toNumber(body?.personalAverageAccuracy);
  const averageStepDurationMs = toNumber(body?.averageStepDurationMs);

  return {
    participantId,
    currentSession,
    totalScore,
    questionCount,
    personalAverageAccuracy,
    averageStepDurationMs,
  };
};

const normalizeFidelityAnswers = (value: unknown) => {
  if (!Array.isArray(value) || value.length !== 13) return null;

  const normalized = value.map((item) => Number(item));
  const isValid = normalized.every(
    (rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5,
  );

  return isValid ? normalized : null;
};

// POST /statistics/emotion-gauge
// Body: { participantId: string, ratings: number[12] }
// Saves only when user confirms submission on client side.
router.post("/emotion-gauge", async (req, res) => {
  try {
    const participantIdInput = String(req.body?.participantId ?? "").trim();
    if (!participantIdInput) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const ratings = normalizeEmotionRatings(req.body?.ratings);
    if (!ratings) {
      return res.status(400).json({
        error: "ratings must be an array of 12 integer values between 1 and 5",
      });
    }

    const participant = await Participant.findOne({
      $or: [
        { participantId: participantIdInput },
        { id: participantIdInput },
      ],
    })
      .select({ participantId: 1, currentSession: 1 })
      .lean();

    if (!participant) {
      return res.status(404).json({ error: "participant not found" });
    }

    const session = Number(participant.currentSession);
    if (!Number.isInteger(session) || session < 1) {
      return res
        .status(400)
        .json({ error: "participant currentSession is invalid" });
    }

    const participantId = String(
      participant.participantId ?? participantIdInput,
    ).trim();
    const now = getCurrentDateOnly();

    const filter = {
      participantId,
      session,
      step: 0,
    };

    const existing = await Statistic.collection.findOne(filter, {
      projection: { createdAt: 1 },
    });

    const replacement = {
      participantId,
      session,
      step: 0,
      emotionGaugeRatings: ratings,
      createdAt: String(existing?.createdAt ?? now),
      updatedAt: now,
    };

    const result = await Statistic.collection.findOneAndReplace(
      filter,
      replacement,
      {
        upsert: true,
        returnDocument: "after",
      },
    );

    return res.status(201).json({ statistic: result.value ?? replacement });
  } catch (err) {
    console.error("emotion gauge statistics upsert error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /statistics/fwiheb
// Body: {
//   participantId: string,
//   currentSession: number,
//   FWI-step: number,
//   responseTimeMs: number,
//   exerciseDurationMs: number,
//   score: 0 | 1 | 2,
//   succeededOnAttempt: 0 | 1 | 2
// }
router.post("/fwiheb", async (req, res) => {
  try {
    const payload = normalizeFwiHebPayload(req.body);

    if (!payload.participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    if (
      !Number.isInteger(payload.currentSession) ||
      Number(payload.currentSession) < 1
    ) {
      return res
        .status(400)
        .json({ error: "currentSession must be an integer >= 1" });
    }

    if (!Number.isInteger(payload.fwiStep) || Number(payload.fwiStep) < 1 || Number(payload.fwiStep) > 10) {
      return res
        .status(400)
        .json({ error: "FWI-step must be an integer between 1 and 10" });
    }

    if (
      !Number.isFinite(payload.responseTimeMs) ||
      Number(payload.responseTimeMs) < 0
    ) {
      return res
        .status(400)
        .json({ error: "responseTimeMs must be a number >= 0" });
    }

    if (
      !Number.isFinite(payload.exerciseDurationMs) ||
      Number(payload.exerciseDurationMs) < 0
    ) {
      return res
        .status(400)
        .json({ error: "exerciseDurationMs must be a number >= 0" });
    }

    const allowedScores = new Set([0, 1, 2]);
    if (!Number.isInteger(payload.score) || !allowedScores.has(Number(payload.score))) {
      return res.status(400).json({ error: "score must be 0, 1, or 2" });
    }

    if (
      !Number.isInteger(payload.succeededOnAttempt) ||
      !allowedScores.has(Number(payload.succeededOnAttempt))
    ) {
      return res
        .status(400)
        .json({ error: "succeededOnAttempt must be 0, 1, or 2" });
    }

    const now = getCurrentDateOnly();

    const statistic = await FWIStatistic.findOneAndUpdate(
      {
        participantId: payload.participantId,
        currentSession: Number(payload.currentSession),
        "FWI-step": Number(payload.fwiStep),
      },
      {
        $set: {
          participantId: payload.participantId,
          currentSession: Number(payload.currentSession),
          "FWI-step": Number(payload.fwiStep),
          responseTimeMs: Number(payload.responseTimeMs),
          exerciseDurationMs: Number(payload.exerciseDurationMs),
          score: Number(payload.score),
          succeededOnAttempt: Number(payload.succeededOnAttempt),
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
    console.error("fwiheb statistics upsert error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /statistics/fwiheb/session-summary
// Body: {
//   participantId: string,
//   currentSession: number,
//   totalScore: number,
//   questionCount: number,
//   personalAverageAccuracy: number,
//   averageStepDurationMs: number
// }
// Saved in FWI-statistics with FWI-step = 0 as session aggregate row.
router.post("/fwiheb/session-summary", async (req, res) => {
  try {
    const payload = normalizeFwiHebSessionSummaryPayload(req.body);

    if (!payload.participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    if (
      !Number.isInteger(payload.currentSession) ||
      Number(payload.currentSession) < 1
    ) {
      return res
        .status(400)
        .json({ error: "currentSession must be an integer >= 1" });
    }

    if (!Number.isFinite(payload.totalScore) || Number(payload.totalScore) < 0) {
      return res.status(400).json({ error: "totalScore must be a number >= 0" });
    }

    if (
      !Number.isInteger(payload.questionCount) ||
      Number(payload.questionCount) < 1 ||
      Number(payload.questionCount) > 10
    ) {
      return res
        .status(400)
        .json({ error: "questionCount must be an integer between 1 and 10" });
    }

    if (
      !Number.isFinite(payload.personalAverageAccuracy) ||
      Number(payload.personalAverageAccuracy) < 0
    ) {
      return res
        .status(400)
        .json({ error: "personalAverageAccuracy must be a number >= 0" });
    }

    if (
      !Number.isFinite(payload.averageStepDurationMs) ||
      Number(payload.averageStepDurationMs) < 0
    ) {
      return res
        .status(400)
        .json({ error: "averageStepDurationMs must be a number >= 0" });
    }

    const now = getCurrentDateOnly();

    const filter = {
      participantId: payload.participantId,
      currentSession: Number(payload.currentSession),
      "FWI-step": 0,
    };

    const existing = await FWIStatistic.collection.findOne(filter, {
      projection: { createdAt: 1 },
    });

    const replacement = {
      participantId: payload.participantId,
      currentSession: Number(payload.currentSession),
      "FWI-step": 0,
      summaryType: "session-aggregate",
      totalScore: Number(payload.totalScore),
      questionCount: Number(payload.questionCount),
      personalAverageAccuracy: Number(payload.personalAverageAccuracy),
      averageStepDurationMs: Number(payload.averageStepDurationMs),
      createdAt: String(existing?.createdAt ?? now),
      updatedAt: now,
    };

    const result = await FWIStatistic.collection.findOneAndReplace(
      filter,
      replacement,
      {
        upsert: true,
        returnDocument: "after",
      },
    );

    return res.status(201).json({ statistic: result.value ?? replacement });
  } catch (err) {
    console.error("fwiheb session summary upsert error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /statistics/fidelity-intervention
// Requires: Authorization: Bearer <token>
// Body: { answers: number[13] }
router.post(
  "/fidelity-intervention",
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const answers = normalizeFidelityAnswers(req.body?.answers);
      if (!answers) {
        return res.status(400).json({
          error: "answers must be an array of 13 integer values between 1 and 5",
        });
      }

      const mediatorId = String(req.user?.id ?? "").trim();
      if (!mediatorId) {
        return res.status(400).json({ error: "authenticated user id is missing" });
      }

      const trackedParticipantIds: string[] = Array.isArray(req.user?.lastSubgroup)
        ? req.user.lastSubgroup
            .map((value: unknown) => String(value ?? "").trim())
            .filter((value: string) => Boolean(value))
        : [];

      if (trackedParticipantIds.length === 0) {
        return res.status(400).json({ error: "lastSubgroup is missing for current user" });
      }

      const uniqueTrackedParticipantIds: string[] = Array.from(
        new Set<string>(trackedParticipantIds),
      );

      const trackedParticipants = await Participant.find({
        participantId: { $in: uniqueTrackedParticipantIds },
      })
        .select({ participantId: 1, currentSession: 1 })
        .lean();

      const sessionByParticipantId = new Map(
        trackedParticipants.map((participant) => [
          String(participant.participantId ?? "").trim(),
          Number(participant.currentSession ?? 0),
        ]),
      );

      const nowIso = new Date().toISOString();

      const documents = uniqueTrackedParticipantIds.map((participantId) => ({
        statisticType: "fidelity-intervention",
        participantId,
        fidelityInterventionAnswers: answers,
        mediatorId,
        filledAt: nowIso,
        session: Number(sessionByParticipantId.get(participantId) ?? 0),
        createdAt: nowIso,
        updatedAt: nowIso,
      }));

      const insertResult = await Statistic.collection.insertMany(documents);

      return res.status(201).json({
        statistics: documents.map((document, index) => ({
          id: String(insertResult.insertedIds[index]),
          ...document,
        })),
      });
    } catch (err) {
      console.error("fidelity intervention statistics create error", err);
      return res.status(500).json({ error: "server error" });
    }
  },
);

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
