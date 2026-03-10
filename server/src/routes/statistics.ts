import { Router } from "express";
import mongoose from "mongoose";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { FWIStatistic } from "../models/FWIStatistic";
import { Participant } from "../models/Participant";
import { Statistic } from "../models/Statistic";

const router = Router();

const hasResearchReadAccess = (user: any) => {
  const role = String(user?.role ?? "").toLowerCase();
  const type = String(user?.type ?? "").toLowerCase();
  return role === "admin" || role === "researcher" || type === "researcher";
};

const toPct = (num: number, den: number) => {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return 0;
  return Math.round((num / den) * 100);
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
      genderByGroup,
      neuroByGroup,
      sesByGroup,
      participantMissing,
      statisticsMissing,
    ] = await Promise.all([
      Participant.countDocuments({}),
      Statistic.countDocuments({}),
      Statistic.distinct("participantId"),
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

    const participantMissingRow =
      Array.isArray(participantMissing) && participantMissing[0]
        ? participantMissing[0]
        : {};
    const statisticsMissingRow =
      Array.isArray(statisticsMissing) && statisticsMissing[0]
        ? statisticsMissing[0]
        : {};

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
