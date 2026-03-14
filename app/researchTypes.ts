export type ResearchDashboardPayload = {
  generatedAt?: string;
  counts?: {
    participantsTotal?: number;
    statisticsDocuments?: number;
    participantsWithStatistics?: number;
  };
  stageProgress?: {
    recruitmentParticipants?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
      mediatorsCount?: number;
    };
    preFwiCollection?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
    };
    interventionSessionProgress?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
    };
    postFwiCollection?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
    };
    analysisCollected?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
    };
  };
  cards?: Array<{
    id: string;
    title: string;
    description: string;
    phaseLabel: string;
    unlockStage: number;
    visualization: "splitBars" | "twoStateBars" | "radial" | "trend" | "matrix";
    values: number[];
  }>;
  chiSquareConfig?: {
    alpha?: number;
  };
  chiSquareTests?: Array<{
    id: string;
    title: string;
    hypothesis: string;
    alpha: number;
    status: "ok" | "error";
    errorMessage?: string | null;
    statistic?: number | null;
    criticalValue?: number | null;
    df?: number | null;
    pValue?: number | null;
  }>;
  analysisSummary?: {
    generatedAt?: string;
    tests?: Array<{
      name?: string;
      status?: string;
      note?: string;
    }>;
  };
};

export type MongoUploadResult = {
  collectionName: string;
  insertedCount: number;
};

export type MongoSqlResult = {
  rowCount?: number;
  rows?: Array<Record<string, unknown>>;
};

export type MongoCollectionExportResult = {
  collectionName: string;
  rowCount: number;
  rows: Array<Record<string, unknown>>;
};

export type FWIExerciseApiRecord = {
  id: string;
  instruction: string;
  instructionMale: string;
  instructionFemale: string;
  instructionOther: string;
  requiresOrder?: boolean;
};
