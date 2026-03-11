import { Router } from "express";
import mongoose from "mongoose";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { FWIStatistic } from "../models/FWIStatistic";
import { Participant } from "../models/Participant";
import { Statistic } from "../models/Statistic";
import { SystemUser } from "../models/SystemUser";

const router = Router();

const RESEARCH_STAGE1_PARTICIPANTS_TARGET = Number(
  process.env.RESEARCH_STAGE1_PARTICIPANTS_TARGET ?? 30,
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
      teacherMediatorsCount,
      genderByGroup,
      neuroByGroup,
      sesByGroup,
      participantMissing,
      statisticsMissing,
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
      SystemUser.countDocuments({
        role: { $regex: /^\s*teacher\s*$/i },
      }),
      Participant.aggregate([
        {
          $project: {
            group: { $ifNull: ["$group", "unknown"] },
            category: { $ifNull: ["$gender", "unknown"] },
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
            group: { $ifNull: ["$group", "unknown"] },
            diagnosesUpper: {
              $map: {
                input: { $ifNull: ["$diagnoses", []] },
                as: "d",
                in: { $toUpper: "$$d" },
              },
            },
          },
        },
        {
          $project: {
            group: 1,
            hasADHD: { $in: ["ADHD", "$diagnosesUpper"] },
            hasSLD: {
              $gt: [
                {
                  $size: {
                    $setIntersection: [
                      "$diagnosesUpper",
                      ["SLD", "SLD-RD", "SLD-WD", "SLD_RD", "SLD_WD"],
                    ],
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
            category: {
              $switch: {
                branches: [
                  {
                    case: { $and: ["$hasADHD", "$hasSLD"] },
                    then: "ADHD+SLD",
                  },
                  {
                    case: { $and: ["$hasADHD", { $not: ["$hasSLD"] }] },
                    then: "ADHD_ONLY",
                  },
                ],
                default: "OTHER",
              },
            },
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
            group: { $ifNull: ["$group", "unknown"] },
            category: { $ifNull: ["$ses", "MISSING"] },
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
                    { $eq: ["$ses", null] },
                    { $eq: [{ $type: "$ses" }, "missing"] },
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
    const g0AdhdSld = Number(neuroMap["0"]?.["ADHD+SLD"] ?? 0);
    const g1AdhdOnly = Number(neuroMap["1"]?.ADHD_ONLY ?? 0);
    const g1AdhdSld = Number(neuroMap["1"]?.["ADHD+SLD"] ?? 0);
    const g0NeuroTotal = g0AdhdOnly + g0AdhdSld;
    const g1NeuroTotal = g1AdhdOnly + g1AdhdSld;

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
      [g0AdhdOnly, g0AdhdSld],
      [g1AdhdOnly, g1AdhdSld],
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

    const chiSquareTests = [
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
          "H0: התפלגות ADHD בלבד לעומת ADHD+SLD דומה בין קבוצת הניסוי לקבוצת הביקורת",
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
          "H0: התפלגות SES דומה בין קבוצת הניסוי לקבוצת הביקורת",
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
                    ses: 1,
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
              ses: "$participant.ses",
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
                    ses: 1,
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
              ses: "$participant.ses",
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
                    ses: 1,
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
              ses: "$participant.ses",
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
        : 30;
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

    const tests = [
      {
        id: "chi-gender",
        name: "Chi-square: Gender x Group",
        requiredData: ["participants.group", "participants.gender"],
        missingInDb:
          Number(participantMissingRow.missingGroup ?? 0) > 0 ||
          Number(participantMissingRow.missingGender ?? 0) > 0
            ? [
                ...(Number(participantMissingRow.missingGroup ?? 0) > 0
                  ? ["participants.group"]
                  : []),
                ...(Number(participantMissingRow.missingGender ?? 0) > 0
                  ? ["participants.gender"]
                  : []),
              ]
            : [],
        recommendedAggregations: [
          "participants: $group by {group, gender} + counts",
          "participants: crosstab percentages per group",
        ],
      },
      {
        id: "chi-neuro",
        name: "Chi-square: ADHD-only vs ADHD+SLD x Group",
        requiredData: ["participants.group", "participants.diagnoses[]"],
        missingInDb:
          Number(participantMissingRow.missingGroup ?? 0) > 0 ||
          Number(participantMissingRow.missingDiagnoses ?? 0) > 0
            ? [
                ...(Number(participantMissingRow.missingGroup ?? 0) > 0
                  ? ["participants.group"]
                  : []),
                ...(Number(participantMissingRow.missingDiagnoses ?? 0) > 0
                  ? ["participants.diagnoses[]"]
                  : []),
              ]
            : [],
        recommendedAggregations: [
          "participants: derive profile ADHD_ONLY / ADHD+SLD with $project",
          "participants: $group by {group, profile} + counts",
        ],
      },
      {
        id: "chi-ses",
        name: "Chi-square: SES x Group",
        requiredData: ["participants.group", "participants.ses"],
        missingInDb:
          Number(participantMissingRow.missingGroup ?? 0) > 0 ||
          Number(participantMissingRow.missingSes ?? 0) > 0
            ? [
                ...(Number(participantMissingRow.missingGroup ?? 0) > 0
                  ? ["participants.group"]
                  : []),
                ...(Number(participantMissingRow.missingSes ?? 0) > 0
                  ? ["participants.ses"]
                  : []),
              ]
            : [],
        recommendedAggregations: [
          "participants: $group by {group, ses}",
          "participants: optional ses binning (low/medium/high)",
        ],
      },
      {
        id: "fidelity",
        name: "Fidelity Scale: mean, PCA, Cronbach alpha, repeated ANOVA",
        requiredData: [
          "fidelityForms (mediator, participantId, timepoint, item responses)",
        ],
        missingInDb: [],
        recommendedAggregations: [
          "fidelityForms: average per form and global mean",
          "fidelityForms: matrix export (rows=forms, cols=items) for PCA/Cronbach",
          "fidelityForms: long format by factor/time for repeated-measures ANOVA",
        ],
      },
      {
        id: "ancova-eeg",
        name: "Two-way repeated ANCOVA for qEEG",
        requiredData: [
          "eegMeasures (participantId, timepoint pre/post, condition eyesOpen/eyesClosed)",
          "theta/alpha/beta/gamma amplitudes",
          "covariates: age, ses, gender, medication",
        ],
        missingInDb: [],
        recommendedAggregations: [
          "join eegMeasures with participants by participantId",
          "pivot by frequency band and condition",
          "build tidy repeated-measures table for ANCOVA",
        ],
      },
      {
        id: "ancova-behavior",
        name: "Two-way repeated ANCOVA for behavioral outcomes",
        requiredData: [
          "pre/post outcomes: visuospatial WM, self-regulation, ADHD symptoms",
          "written instruction performance, emotion indices",
          "covariates: age, ses, gender, medication",
        ],
        missingInDb: [],
        recommendedAggregations: [
          "derive participant-level pre/post summaries from statistics",
          "separate raw task metrics from validated questionnaire/clinical scales",
          "build long table: participantId, group, timepoint, outcome, covariates",
        ],
      },
      {
        id: "regression",
        name: "Linear regression for written instructions outcome",
        requiredData: [
          "delta visuospatial WM",
          "delta self-regulation",
          "qEEG predictors (open/closed eyes)",
          "target Y: written instruction ability",
          "covariates: age, ses, gender, medication",
        ],
        missingInDb: [],
        recommendedAggregations: [
          "create participant-level feature table with one row per participant",
          "pre/post differencing pipeline for all predictors",
          "join with participants covariates and regression target",
        ],
      },
    ];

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
        description: "ADHD בלבד לעומת ADHD עם הפרעת למידה ספציפית.",
        phaseLabel: "מבחנים מקדימים",
        unlockStage: 1,
        visualization: "matrix",
        values: [
          toPct(g0AdhdOnly, g0NeuroTotal),
          toPct(g0AdhdSld, g0NeuroTotal),
          toPct(g1AdhdOnly, g1NeuroTotal),
          toPct(g1AdhdSld, g1NeuroTotal),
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
          hasIssue: false,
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
      tests,
      chiSquareConfig: {
        alpha: RESEARCH_CHI_SQUARE_ALPHA,
      },
      chiSquareTests,
      analysisSummary: {
        generatedAt: new Date().toISOString(),
        tests: tests.map((test) => ({
          name: test.name,
          status: test.missingInDb.length ? "partial" : "ready",
          note: test.missingInDb.length
            ? `Missing: ${test.missingInDb.join(", ")}`
            : "Ready in current schema",
        })),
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
