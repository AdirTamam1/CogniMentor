import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import React, { useEffect, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { AddExercise } from "./components/AddExercise";
import { AppHeader, DashboardShell } from "./components/DashboardLayout";
import { EmotionGauge } from "./components/EmotionGauge";
import { Exercise } from "./components/Exercise";
import { FidelityIntervention } from "./components/FidelityIntervention";
import { FWIHeb } from "./components/FWIHeb";
import { Login } from "./components/Login";
import ManageParticipants from "./components/ManageParticipants";
import ManageSystemUsers from "./components/ManageSystemUsers";
import { ParticipantEntry } from "./components/ParticipantEntry";
import { Researcher } from "./components/Researcher";
import { ResearcherStatisticsDashboard } from "./components/ResearcherStatisticsDashboard";
import {
  getAvatarImageUriFromSource,
  normalizeAvatarId,
  normalizeAvatarRecords,
} from "./avatarHelpers";
import {
  AVATARS,
  getAvatarUri,
  MOCK_EXERCISES,
  participants,
  systemUsers,
} from "./constants";
import "./serverMockData";
import {
  AppScreen,
  BoardState,
  CubeColor,
  ExerciseMetrics,
  Exercise as ExerciseType,
  FWIHebQuestionStatistic,
  FWIHebSessionStatistic,
  FWITestResult,
  Group,
  LoginRequest,
  User,
} from "./types";
const cogniLogo = require("./assets/images/reallogo.png");
const dynamicLogo = require("./assets/images/main1.png");
const finishOwl = require("./assets/images/finish_targil.png");
const wellDoneOwl = require("./assets/images/well_done.png");

const AUTH_TOKEN_KEY = "auth:token";
const AUTH_USER_KEY = "auth:user";

type ApiError = Error & { status?: number };

type MediationStatusPayload = {
  isActive?: boolean;
  applies?: boolean;
};

type MediationWindowPayload = {
  mediationCount?: number;
  mediationDurationMs?: number;
};

type ParsedStageUploadPayload = {
  parsed?: {
    boards?: any[];
    targetBoard?: any;
  };
  uncertain?: boolean;
  error?: string;
  warnings?: string[];
  boards?: any[];
  targetBoard?: any;
};

type UploadImageInput = Blob | { uri: string; name: string; type: string };

const normalizeBoardState = (raw: any): BoardState => {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  return raw as BoardState;
};

const extractParsedBoards = (payload: ParsedStageUploadPayload) => {
  const parsedContainer =
    payload?.parsed && typeof payload.parsed === "object"
      ? payload.parsed
      : payload;

  const rawBoards = Array.isArray(parsedContainer?.boards)
    ? parsedContainer.boards
    : [];

  const board1 = normalizeBoardState(rawBoards[0]);
  const board2 = normalizeBoardState(rawBoards[1]);
  const board3 = normalizeBoardState(rawBoards[2]);
  const board4 = normalizeBoardState(parsedContainer?.targetBoard);

  return {
    boards: [board1, board2, board3] as [BoardState, BoardState, BoardState],
    targetBoard: board4,
  };
};

const getErrorStatus = (error: unknown): number | undefined => {
  if (error && typeof error === "object" && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") {
      return status;
    }
  }
  return undefined;
};

const normalizeGender = (gender: unknown) => {
  if (typeof gender === "number") return gender;
  if (typeof gender === "string") {
    return gender.toLowerCase() === "female" ? 2 : 1;
  }
  return 1;
};

const normalizeLastSubgroupParticipantIds = (
  rawLastSubgroup: unknown,
): string[] | undefined => {
  if (!Array.isArray(rawLastSubgroup)) {
    return undefined;
  }

  const participantIds = rawLastSubgroup
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);

  return participantIds.length > 0 ? participantIds : [];
};

const isMediationEligibleParticipant = (user: User | null) =>
  Boolean(
    user &&
    user.group === Group.Mediated &&
    user.status === "Active" &&
    String(user.participantId ?? "").trim(),
  );

const isMediatedGroupParticipant = (user: User | null) =>
  Boolean(
    user &&
    user.group === Group.Mediated &&
    String(user.participantId ?? "").trim(),
  );

const normalizeUserFromApi = (raw: any): User => ({
  id: String(raw?.id ?? ""),
  firstName: String(raw?.firstName ?? ""),
  lastName: String(raw?.lastName ?? ""),
  password: raw?.password,
  type: (raw?.type ?? "teacher") as "teacher" | "researcher",
  gender: normalizeGender(raw?.gender) as any,
  group:
    typeof raw?.group === "number" &&
      (raw.group === Group.Training ||
        raw.group === Group.Mediated ||
        raw.group === Group.Unassigned)
      ? raw.group
      : Group.Mediated,
  school: String(raw?.school ?? ""),
  city: String(raw?.city ?? ""),
  avatarId: normalizeAvatarId(raw?.avatarId ?? raw?.avatar),
  participantId: raw?.participantId,
  age: raw?.age,
  subgroup: raw?.subgroup,
  lastSubgroup: normalizeLastSubgroupParticipantIds(raw?.lastSubgroup),
  schoolId: raw?.schoolId,
  cityId: raw?.cityId,
  medication: raw?.medication,
  sas: raw?.sas ?? raw?.ses,
  sessionCount: typeof raw?.sessionCount === "number" ? raw.sessionCount : 0,
  practiceIndex: typeof raw?.practiceIndex === "number" ? raw.practiceIndex : 0,
  status: raw?.status === "Inactive" ? "Inactive" : "Active",
  createdAt: String(raw?.createdAt ?? ""),
  updatedAt: String(raw?.updatedAt ?? ""),
  email: raw?.email,
  mobileNumber: raw?.mobileNumber ?? raw?.mobile,
});

const normalizeParticipantFromApi = (raw: any): User => ({
  id: String(raw?.id ?? ""),
  participantId: raw?.participantId ? String(raw.participantId) : undefined,
  serialId: typeof raw?.serialId === "number" ? raw.serialId : undefined,
  firstName: String(raw?.firstName ?? ""),
  lastName: String(raw?.lastName ?? ""),
  gender: normalizeGender(raw?.gender) as any,
  age: typeof raw?.age === "number" ? raw.age : undefined,
  dateOfBirth: raw?.dateOfBirth ? String(raw.dateOfBirth) : undefined,
  group:
    typeof raw?.group === "number" &&
      (raw.group === Group.Training ||
        raw.group === Group.Mediated ||
        raw.group === Group.Unassigned)
      ? raw.group
      : Group.Mediated,
  subgroup: typeof raw?.subgroup === "number" ? raw.subgroup : undefined,
  diagnoses: Array.isArray(raw?.diagnoses) ? raw.diagnoses : [],
  school: String(raw?.school ?? ""),
  city: String(raw?.city ?? ""),
  avatarId: normalizeAvatarId(raw?.avatarId ?? raw?.avatar),
  schoolId: typeof raw?.schoolId === "number" ? raw.schoolId : undefined,
  cityId: typeof raw?.cityId === "number" ? raw.cityId : undefined,
  medication: typeof raw?.medication === "number" ? raw.medication : undefined,
  sas:
    typeof raw?.sas === "number"
      ? raw.sas
      : typeof raw?.ses === "number"
        ? raw.ses
        : undefined,
  sessionCount: typeof raw?.sessionCount === "number" ? raw.sessionCount : 1,
  practiceIndex: typeof raw?.practiceIndex === "number" ? raw.practiceIndex : 0,
  currentSession:
    typeof raw?.currentSession === "number"
      ? raw.currentSession
      : Number(raw?.currentSession ?? 1),
  currentStep:
    typeof raw?.currentStep === "number"
      ? raw.currentStep
      : Number(raw?.currentStep ?? 1),
  status: raw?.status === "Inactive" ? "Inactive" : "Active",
  createdAt: String(raw?.createdAt ?? ""),
  updatedAt: String(raw?.updatedAt ?? ""),
});

const getApiBaseUrl = () => {
  const envBase = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envBase) return envBase;
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(":")[0];
  if (host) return `http://${host}:4000`;
  return Platform.OS === "android"
    ? "http://10.0.2.2:4000"
    : "http://localhost:4000";
};

const API_BASE_URL = getApiBaseUrl();
const researchAnalysisSummary = require("./server/statistical-analysis/output/analysis-summary.json");

type ResearchDashboardPayload = {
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

type MongoUploadResult = {
  collectionName: string;
  insertedCount: number;
};

type MongoSqlResult = {
  rowCount?: number;
  rows?: Array<Record<string, unknown>>;
};

type MongoCollectionExportResult = {
  collectionName: string;
  rowCount: number;
  rows: Array<Record<string, unknown>>;
};

type FWIExerciseApiRecord = {
  id: string;
  instruction: string;
  instructionMale: string;
  instructionFemale: string;
  instructionOther: string;
  requiresOrder?: boolean;
};

export default function App() {
  const [screen, setScreen] = useState<AppScreen>(AppScreen.Login);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loginError, setLoginError] = useState("");
  const [authBootstrapping, setAuthBootstrapping] = useState(true);
  const [demoIndex, setDemoIndex] = useState(0);
  const [practiceIndex, setPracticeIndex] = useState(0); // מתקדם על כל התרגילים באימון/אימון מתווך
  const [userMetrics, setUserMetrics] = useState<
    Record<string, ExerciseMetrics[]>
  >({});
  const [demoCongratsVisible, setDemoCongratsVisible] = useState(false);
  const [demoCountdown, setDemoCountdown] = useState(5);
  const [finalDemoVisible, setFinalDemoVisible] = useState(false);
  const [sessionCompleteVisible, setSessionCompleteVisible] = useState(false);
  const [allSessionsCompleteVisible, setAllSessionsCompleteVisible] =
    useState(false);
  const [statsVisible, setStatsVisible] = useState(false);
  const [researcherMetricsVisible, setResearcherMetricsVisible] =
    useState(false);
  const [researcherMetrics, setResearcherMetrics] = useState<
    Record<string, ExerciseMetrics[]>
  >({});
  const [selectedResearcherId, setSelectedResearcherId] = useState<
    string | null
  >(null);
  const [selectedResearcherJsonVisible, setSelectedResearcherJsonVisible] =
    useState(false);
  const [researchDashboardPayload, setResearchDashboardPayload] =
    useState<ResearchDashboardPayload | null>(null);
  const [extraExercises, setExtraExercises] = useState<ExerciseType[]>([]);
  const [serverParticipants, setServerParticipants] = useState<User[]>([]);
  const [serverSystemUsers, setServerSystemUsers] = useState<User[]>([]);
  const [serverAvatars, setServerAvatars] =
    useState<Array<{ id: string; src: string }>>(AVATARS);
  const [apiExercise, setApiExercise] = useState<ExerciseType | null>(null);
  const [avatarDraftId, setAvatarDraftId] = useState<string | null>(null);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [fwiExercises, setFwiExercises] = useState<FWIExerciseApiRecord[]>([]);
  const [mediationLockActive, setMediationLockActive] = useState(false);

  const normalizeFwiExerciseFromApi = (raw: any): FWIExerciseApiRecord => ({
    id: String(raw?.id ?? "").trim(),
    instruction: String(raw?.instruction ?? "").trim(),
    instructionMale: String(raw?.instructionMale ?? raw?.instruction ?? "").trim(),
    instructionFemale: String(raw?.instructionFemale ?? raw?.instruction ?? "").trim(),
    instructionOther: String(raw?.instructionOther ?? raw?.instruction ?? "").trim(),
    requiresOrder: Boolean(raw?.requiresOrder),
  });

  const fetchFwiExercises = async () => {
    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/exercises/fwi`, {
        method: "GET",
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `fwi exercises fetch failed (${result.response.status})`,
      );
    }

    const list: any[] = Array.isArray(result.payload?.exercises)
      ? result.payload.exercises
      : [];

    const normalized = list
      .map(normalizeFwiExerciseFromApi)
      .filter((item: FWIExerciseApiRecord) => item.id.length > 0 && item.instruction.length > 0)
      .sort((a: FWIExerciseApiRecord, b: FWIExerciseApiRecord) =>
        a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" }),
      );

    return normalized;
  };

  const getAvatarImageUri = (avatar: { id: string; src: string }) => {
    const source = getAvatarImageUriFromSource(avatar?.src);
    if (source) {
      return source;
    }
    return getAvatarUri(avatar.id);
  };

  useEffect(() => {
    if (!demoCongratsVisible) return;
    setDemoCountdown(5);
    const tick = setInterval(() => {
      setDemoCountdown((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);
    const timeout = setTimeout(() => {
      setDemoCongratsVisible(false);
      setDemoIndex(1);
    }, 5000);
    return () => {
      clearInterval(tick);
      clearTimeout(timeout);
    };
  }, [demoCongratsVisible]);

  useEffect(() => {
    if (!finalDemoVisible) return;
    const timeout = setTimeout(() => {
      setFinalDemoVisible(false);
      setDemoIndex(0);
      setScreen(AppScreen.Dashboard);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [finalDemoVisible]);

  useEffect(() => {
    if (!sessionCompleteVisible) return;
    const timeout = setTimeout(() => {
      setSessionCompleteVisible(false);
      setApiExercise(null);
      setPracticeIndex(0);
      setScreen(AppScreen.Dashboard);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [sessionCompleteVisible]);

  useEffect(() => {
    if (!allSessionsCompleteVisible) return;
    const timeout = setTimeout(() => {
      setAllSessionsCompleteVisible(false);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [allSessionsCompleteVisible]);

  useEffect(() => {
    if (screen !== AppScreen.AvatarSelection) return;

    let isMounted = true;

    const loadAvatars = async () => {
      const avatars = await fetchAvatars();
      if (isMounted) {
        setServerAvatars(avatars);
      }
    };

    void loadAvatars();

    return () => {
      isMounted = false;
    };
  }, [screen]);

  useEffect(() => {
    if (screen !== AppScreen.ParticipantEntry) return;

    let isMounted = true;

    const loadAvatars = async () => {
      const avatars = await fetchAvatars();
      if (isMounted) {
        setServerAvatars(avatars);
      }
    };

    void loadAvatars();

    return () => {
      isMounted = false;
    };
  }, [screen]);

  useEffect(() => {
    if (screen !== AppScreen.ExerciseMediated || !currentUser) {
      setMediationLockActive(false);
      return;
    }

    if (!isMediationEligibleParticipant(currentUser)) {
      setMediationLockActive(false);
      return;
    }

    const participantId = String(currentUser.participantId ?? "").trim();
    if (!participantId) {
      setMediationLockActive(false);
      return;
    }

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const pollStatus = async () => {
      try {
        const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
        if (!token) {
          if (!cancelled) setMediationLockActive(false);
          return;
        }

        const status = await fetchMediationStatusWithToken(
          token,
          participantId,
        );
        if (!cancelled) {
          setMediationLockActive(Boolean(status.applies && status.isActive));
        }
      } catch (error) {
        if (!cancelled) {
          setMediationLockActive(false);
        }
      }
    };

    void pollStatus();
    intervalId = setInterval(() => {
      void pollStatus();
    }, 2000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, [screen, currentUser]);

  const navigateByUserType = (user: User) => {
    if (user.type === "researcher") {
      setScreen(AppScreen.ResearcherDashboard);
    } else {
      setScreen(AppScreen.ParticipantEntry);
    }
  };

  const clearAuthSession = async () => {
    setAuthToken(null);
    try {
      await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, AUTH_USER_KEY]);
    } catch (e) {
      console.warn("Failed to clear auth session", e);
    }
  };

  const getAuthToken = async () => {
    if (authToken) {
      return authToken;
    }

    const tokenFromStorage = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (tokenFromStorage) {
      setAuthToken(tokenFromStorage);
    }
    return tokenFromStorage;
  };

  const verifyTokenAndLoadUser = async (token: string) => {
    const meResponse = await fetch(`${API_BASE_URL}/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!meResponse.ok) {
      throw new Error("token verification failed");
    }

    const meData = await meResponse.json();
    if (!meData?.user) {
      throw new Error("missing user in verification response");
    }

    return normalizeUserFromApi(meData.user);
  };

  const updateLastSubgroupWithToken = async (
    token: string,
    participantId: string,
  ) => {
    const response = await fetch(`${API_BASE_URL}/auth/last-subgroup`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ participantId }),
    });

    const rawText = await response.text();
    let payload: any = null;
    try {
      payload = rawText ? JSON.parse(rawText) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      throw new Error(payload?.error || "last subgroup participant list update failed");
    }

    if (!payload?.user) {
      throw new Error("invalid user payload after last subgroup update");
    }

    return normalizeUserFromApi(payload.user);
  };

  const clearLastSubgroupWithToken = async (token: string) => {
    const response = await fetch(`${API_BASE_URL}/auth/last-subgroup`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ lastSubgroup: [] }),
    });

    const rawText = await response.text();
    let payload: any = null;
    try {
      payload = rawText ? JSON.parse(rawText) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      throw new Error(payload?.error || "last subgroup reset failed");
    }

    if (!payload?.user) {
      throw new Error("invalid user payload after last subgroup reset");
    }

    return normalizeUserFromApi(payload.user);
  };

  const fetchAvatars = async () => {
    const sendFetchRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/avatars`, {
        method: "GET",
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendFetchRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendFetchRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      console.warn("avatars fetch failed, using fallback");
      return AVATARS;
    }

    const list = Array.isArray(result.payload?.avatars)
      ? result.payload.avatars
      : AVATARS;
    const normalized = normalizeAvatarRecords(list);
    return normalized.length > 0 ? normalized : AVATARS;
  };

  const fetchParticipantsWithToken = async (token: string) => {
    const sendFetchRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/participants`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendFetchRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendFetchRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `participants fetch failed (${result.response.status})`,
      );
    }

    const list = Array.isArray(result.payload?.participants)
      ? result.payload.participants
      : [];
    return list.map((item: any) => normalizeParticipantFromApi(item));
  };

  const fetchExerciseBySessionStep = async (session: number, step: number) => {
    const response = await fetch(
      `${API_BASE_URL}/exercises/session/${session}/step/${step}`,
      {
        method: "GET",
      },
    );

    if (!response.ok) {
      const error = new Error("exercise fetch failed") as ApiError;
      error.status = response.status;
      throw error;
    }

    const payload = await response.json();
    if (!payload?.exercise) {
      throw new Error("missing exercise in response");
    }

    return payload.exercise as ExerciseType;
  };

  const updateParticipantAvatar = async (
    participantId: string,
    avatarId: string,
  ) => {
    const payload = { participantId, avatarId };

    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/participants/avatar`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const rawText = await response.text();
      let responsePayload: any = null;
      try {
        responsePayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        responsePayload = null;
      }

      return { response, responsePayload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.responsePayload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.responsePayload?.error ||
        `participant avatar update failed (${result.response.status})`,
      );
    }

    return result.responsePayload?.participant;
  };

  const createExercise = async (exercise: ExerciseType) => {
    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/exercises`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(exercise),
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `exercise create failed (${result.response.status})`,
      );
    }

    if (!result.payload?.exercise) {
      throw new Error("missing exercise in create response");
    }

    return result.payload.exercise as ExerciseType;
  };

  const updateExercise = async (exercise: ExerciseType) => {
    const session = Number(exercise.session ?? 0);
    const step = Number(exercise.step ?? 0);

    if (!Number.isInteger(session) || !Number.isInteger(step)) {
      throw new Error("session and step are required for update");
    }

    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(
        `${baseUrl}/exercises/session/${session}/step/${step}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(exercise),
        },
      );

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `exercise update failed (${result.response.status})`,
      );
    }

    if (!result.payload?.exercise) {
      throw new Error("missing exercise in update response");
    }

    return result.payload.exercise as ExerciseType;
  };

  const createStatistic = async (metrics: ExerciseMetrics) => {
    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/statistics`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(metrics),
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `statistics create failed (${result.response.status})`,
      );
    }
  };

  const createEmotionGaugeStatistic = async (
    participantId: string,
    answers: Record<number, number>,
  ) => {
    const ratings = Array.from({ length: 12 }, (_, index) => {
      const answer = Number(answers[index + 1]);
      return Number.isInteger(answer) ? answer : 0;
    });

    if (ratings.some((rating) => rating < 1 || rating > 5)) {
      throw new Error("emotion gauge answers must include 12 ratings (1-5)");
    }

    const payload = {
      participantId,
      ratings,
    };

    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/statistics/emotion-gauge`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const rawText = await response.text();
      let responsePayload: any = null;
      try {
        responsePayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        responsePayload = null;
      }

      return { response, responsePayload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.responsePayload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.responsePayload?.error ||
        `emotion gauge save failed (${result.response.status})`,
      );
    }
  };

  const createFidelityInterventionStatistic = async (
    answers: Record<number, number>,
  ) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      throw new Error("Authentication token missing");
    }

    const normalizedAnswers = Array.from({ length: 13 }, (_, index) => {
      const answer = Number(answers[index + 1]);
      return Number.isInteger(answer) ? answer : 0;
    });

    if (normalizedAnswers.some((rating) => rating < 1 || rating > 5)) {
      throw new Error(
        "fidelity intervention answers must include 13 ratings (1-5)",
      );
    }

    const payload = {
      answers: normalizedAnswers,
    };

    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/statistics/fidelity-intervention`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const rawText = await response.text();
      let responsePayload: any = null;
      try {
        responsePayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        responsePayload = null;
      }

      return { response, responsePayload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.responsePayload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.responsePayload?.error ||
        `fidelity intervention save failed (${result.response.status})`,
      );
    }
  };

  const createFwiHebStatistic = async (
    participantId: string,
    currentSession: number,
    metric: FWIHebQuestionStatistic,
  ) => {
    const payload = {
      participantId,
      currentSession,
      "FWI-step": metric.fwiStep,
      responseTimeMs: metric.responseTimeMs,
      exerciseDurationMs: metric.exerciseDurationMs,
      score: metric.score,
      succeededOnAttempt: metric.succeededOnAttempt,
    };

    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/statistics/fwiheb`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const rawText = await response.text();
      let responsePayload: any = null;
      try {
        responsePayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        responsePayload = null;
      }

      return { response, responsePayload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.responsePayload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.responsePayload?.error ||
        `fwiheb statistics save failed (${result.response.status})`,
      );
    }
  };

  const createFwiHebSessionSummary = async (
    participantId: string,
    currentSession: number,
    summary: FWIHebSessionStatistic,
  ) => {
    const payload = {
      participantId,
      currentSession,
      totalScore: summary.totalScore,
      questionCount: summary.questionCount,
      personalAverageAccuracy: summary.personalAverageAccuracy,
      averageStepDurationMs: summary.averageStepDurationMs,
    };

    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/statistics/fwiheb/session-summary`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const rawText = await response.text();
      let responsePayload: any = null;
      try {
        responsePayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        responsePayload = null;
      }

      return { response, responsePayload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.responsePayload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.responsePayload?.error ||
        `fwiheb session summary save failed (${result.response.status})`,
      );
    }
  };

  const sendMediationRequestWithToken = async (
    token: string,
    path: string,
    method: "GET" | "POST",
    body?: Record<string, unknown>,
  ) => {
    const requestBody = body ? JSON.stringify(body) : undefined;

    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: requestBody,
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      const error = new Error(
        result.payload?.error ||
        `mediation request failed (${result.response.status})`,
      ) as ApiError;
      error.status = result.response.status;
      throw error;
    }

    return result.payload;
  };

  const createMediationEntryWithToken = async (
    token: string,
    participantId: string,
  ) =>
    sendMediationRequestWithToken(token, "/mediations/entry", "POST", {
      participantId,
    });

  const leaveMediationEntryWithToken = async (
    token: string,
    participantId: string,
  ) =>
    sendMediationRequestWithToken(token, "/mediations/leave", "POST", {
      participantId,
    });

  const unlinkMediationEntryWithToken = async (
    token: string,
    participantId: string,
  ) =>
    sendMediationRequestWithToken(token, "/mediations/unlink", "POST", {
      participantId,
    });

  const startMediationWithToken = async (
    token: string,
    participantId: string,
  ) =>
    sendMediationRequestWithToken(token, "/mediations/start", "POST", {
      participantId,
    });

  const stopMediationWithToken = async (token: string, participantId: string) =>
    sendMediationRequestWithToken(token, "/mediations/stop", "POST", {
      participantId,
    });

  const startAllMediationsWithToken = async (token: string) =>
    sendMediationRequestWithToken(token, "/mediations/start-all", "POST");

  const stopAllMediationsWithToken = async (token: string) =>
    sendMediationRequestWithToken(token, "/mediations/stop-all", "POST");

  const fetchMyMediationStatusWithToken = async (token: string) =>
    (await sendMediationRequestWithToken(
      token,
      "/mediations/status-mine",
      "GET",
    )) as MediationStatusPayload;

  const fetchMediationStatusWithToken = async (
    token: string,
    participantId: string,
  ) =>
    (await sendMediationRequestWithToken(
      token,
      `/mediations/status/${encodeURIComponent(participantId)}`,
      "GET",
    )) as MediationStatusPayload;

  const fetchMediationWindowWithToken = async (
    token: string,
    participantId: string,
    fromMs: number,
    toMs: number,
  ) =>
    (await sendMediationRequestWithToken(
      token,
      `/mediations/participant/${encodeURIComponent(participantId)}?fromMs=${fromMs}&toMs=${toMs}`,
      "GET",
    )) as MediationWindowPayload;

  const fetchResearcherDashboardWithToken = async (
    token: string,
    options?: { refresh?: boolean },
  ) => {
    const sendRequest = async (baseUrl: string) => {
      const refreshSuffix = options?.refresh ? "?refresh=true" : "";
      const response = await fetch(`${baseUrl}/statistics/researcher-dashboard${refreshSuffix}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `researcher dashboard fetch failed (${result.response.status})`,
      );
    }

    return (result.payload || null) as ResearchDashboardPayload | null;
  };

  const uploadJsonToMongoCollectionWithToken = async (
    token: string,
    collectionName: string,
    payload: Record<string, unknown> | Record<string, unknown>[],
  ) => {
    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/statistics/mongo/upload-json`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ collectionName, payload }),
      });

      const rawText = await response.text();
      let responsePayload: any = null;
      try {
        responsePayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        responsePayload = null;
      }

      return { response, responsePayload };
    };

    let result = await sendRequest(API_BASE_URL);
    const shouldRetryOnLocalhost = result.response.status === 404;

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.responsePayload?.error ||
        `json upload failed (${result.response.status})`,
      );
    }

    return result.responsePayload as MongoUploadResult;
  };

  const executeMongoSqlWithToken = async (token: string, sql: string) => {
    const sendRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/statistics/mongo/sql`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ sql }),
      });

      const rawText = await response.text();
      let responsePayload: any = null;
      try {
        responsePayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        responsePayload = null;
      }

      return { response, responsePayload };
    };

    let result = await sendRequest(API_BASE_URL);
    if (result.response.status === 404 && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.responsePayload?.error ||
        `sql execution failed (${result.response.status})`,
      );
    }

    return result.responsePayload as MongoSqlResult;
  };

  const exportMongoCollectionWithToken = async (
    token: string,
    collectionName: string,
  ) => {
    const sendRequest = async (baseUrl: string) => {
      const encodedCollectionName = encodeURIComponent(collectionName);
      const response = await fetch(
        `${baseUrl}/statistics/mongo/export/${encodedCollectionName}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const rawText = await response.text();
      let responsePayload: any = null;
      try {
        responsePayload = rawText ? JSON.parse(rawText) : null;
      } catch {
        responsePayload = null;
      }

      return { response, responsePayload };
    };

    let result = await sendRequest(API_BASE_URL);
    if (result.response.status === 404 && API_BASE_URL !== "http://localhost:4000") {
      result = await sendRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.responsePayload?.error ||
        `collection export failed (${result.response.status})`,
      );
    }

    return result.responsePayload as MongoCollectionExportResult;
  };

  const fetchExerciseSessionStepPairs = async () => {
    const sendFetchRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/exercises/session-step-pairs`, {
        method: "GET",
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendFetchRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendFetchRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `exercise pairs fetch failed (${result.response.status})`,
      );
    }

    const pairs = Array.isArray(result.payload?.pairs)
      ? result.payload.pairs
      : [];
    return pairs
      .map((pair: any) => ({
        session: Number(pair?.session),
        step: Number(pair?.step),
      }))
      .filter(
        (pair: { session: number; step: number }) =>
          Number.isInteger(pair.session) && Number.isInteger(pair.step),
      )
      .sort(
        (
          a: { session: number; step: number },
          b: { session: number; step: number },
        ) => {
          if (a.session !== b.session) {
            return a.session - b.session;
          }
          return a.step - b.step;
        },
      );
  };

  const generateExerciseFromImage = async (
    file: UploadImageInput,
    fileName: string,
    session: number,
    step: number,
  ) => {
    const sendUploadRequest = async (baseUrl: string) => {
      const formData = new FormData();
      if (typeof file === "object" && file !== null && "uri" in file) {
        formData.append("image", file as any);
      } else {
        formData.append("image", file as any, fileName || "stage.png");
      }

      const response = await fetch(`${baseUrl}/exercises/upload-from-image`, {
        method: "POST",
        body: formData,
      });

      const rawText = await response.text();
      let payload: ParsedStageUploadPayload | null = null;
      try {
        payload = rawText ? (JSON.parse(rawText) as ParsedStageUploadPayload) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendUploadRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendUploadRequest("http://localhost:4000");
    }

    if (!result.response.ok || !result.payload) {
      throw new Error(
        result.payload?.error ||
        `upload-from-image failed (${result.response.status})`,
      );
    }

    const payload = result.payload;
    const normalizedBoards = extractParsedBoards(payload);

    const exercise: ExerciseType = {
      id: `s${session}-st${step}`,
      boards: normalizedBoards.boards,
      targetBoard: normalizedBoards.targetBoard,
      rules: "",
      session,
      step,
    };

    const lowConfidence = Boolean(
      payload.uncertain ||
      payload.error ||
      (Array.isArray(payload.warnings) && payload.warnings.length > 0),
    );

    return {
      exercise,
      lowConfidence,
      uncertain: Boolean(payload.uncertain),
      error: payload.error ?? null,
      warnings: Array.isArray(payload.warnings) ? payload.warnings : [],
    };
  };

  const requestExerciseAiHint = async (
    exercise: ExerciseType,
    currentBoard: BoardState,
    userQuestion?: string,
  ) => {
    const payload = {
      exercise,
      currentBoard,
      userQuestion,
    };

    console.log("🔍 [RequestHint] Preparation:", {
      exerciseId: exercise.id,
      rulesLength: exercise.rules?.length,
      rulesPreview: exercise.rules?.substring(0, 50),
      boardsCount: exercise.boards?.length,
      hasTargetBoard: !!exercise.targetBoard,
      currentBoardKeys: Object.keys(currentBoard || {}),
      apiBase: API_BASE_URL,
    });

    const sendHintRequest = async (baseUrl: string) => {
      console.log(`📡 [RequestHint] Sending to: ${baseUrl}/exercises/hint`);
      console.log(
        `📋 [RequestHint] Payload total size: ${JSON.stringify(payload).length} bytes`,
      );

      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        console.warn("⏱️ [RequestHint] Timeout triggered (60s)");
        controller.abort();
      }, 60000);

      try {
        const response = await fetch(`${baseUrl}/exercises/hint`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        console.log(
          `📥 [RequestHint] Response status from ${baseUrl}:`,
          response.status,
          response.statusText,
        );

        const rawText = await response.text();
        console.log(`📥 [RequestHint] Response text length:`, rawText.length);

        let parsed: any = null;
        try {
          parsed = rawText ? JSON.parse(rawText) : null;
          console.log(
            `✅ [RequestHint] Parsed successfully, has hint:`,
            !!parsed?.hint,
          );
          if (parsed?.hint) {
            console.log(
              `📝 [RequestHint] Hint length: ${parsed.hint.length}, preview: ${parsed.hint.substring(0, 80)}`,
            );
          }
        } catch (e) {
          console.warn(
            `⚠️ [RequestHint] Failed to parse response as JSON`,
            e instanceof Error ? e.message : e,
          );
          console.log(
            `⚠️ [RequestHint] Raw response start: ${rawText.substring(0, 200)}`,
          );
          parsed = null;
        }

        return { response, parsed };
      } finally {
        clearTimeout(timeoutId);
      }
    };

    let result = await sendHintRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.parsed || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      console.log("🔄 [RequestHint] Retrying on localhost...");
      result = await sendHintRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      console.error(
        "❌ [RequestHint] Response not ok:",
        result.response.status,
      );
      throw new Error(
        result.parsed?.error ||
        `exercise AI hint failed (${result.response.status})`,
      );
    }

    const hint =
      typeof result.parsed?.hint === "string" ? result.parsed.hint.trim() : "";

    console.log(
      "🎯 [RequestHint] Final hint extracted, length:",
      hint?.length || 0,
    );

    if (!hint) {
      console.error("❌ [RequestHint] Empty hint response");
      throw new Error("empty hint response");
    }

    console.log("✅ [RequestHint] Returning hint successfully");
    return hint;
  };

  const generateExerciseWithAI = async (session: number, step: number) => {
    const randomInt = (min: number, max: number) =>
      Math.floor(Math.random() * (max - min + 1)) + min;

    const pickOne = <T,>(arr: T[]): T => arr[randomInt(0, arr.length - 1)];

    const pickDistinct = (arr: number[], count: number) => {
      const pool = [...arr];
      const out: number[] = [];
      while (out.length < count && pool.length > 0) {
        const index = randomInt(0, pool.length - 1);
        out.push(pool.splice(index, 1)[0]);
      }
      return out;
    };

    const cloneBoard = (board: BoardState): BoardState =>
      JSON.parse(JSON.stringify(board)) as BoardState;

    const allCells = [1, 2, 3, 4, 5, 6, 7, 8];
    const allSlots = [0, 1, 2, 3];
    const allColors = [
      CubeColor.Red,
      CubeColor.Blue,
      CubeColor.Yellow,
      CubeColor.Green,
    ];

    let cubeCounter = 0;

    const generateBoard1 = (): BoardState => {
      const board: BoardState = {};
      const selectedCells = pickDistinct(allCells, 2);

      for (const [selectedIndex, cellId] of selectedCells.entries()) {
        const fillCount =
          selectedIndex === 1 ? randomInt(0, 4) : randomInt(1, 4);
        if (fillCount === 0) {
          continue;
        }
        const selectedSlots = pickDistinct(allSlots, fillCount);
        const slots: Record<number, any> = {};

        for (const slotId of selectedSlots) {
          slots[slotId] = {
            id: `rnd-${session}-${step}-${cubeCounter++}`,
            color: pickOne(allColors),
            size: randomInt(1, 4),
          };
        }

        board[cellId] = { slots };
      }

      return board;
    };

    const applyRotateCells = (board: BoardState, steps: number): BoardState => {
      const rotated: BoardState = {};
      for (const [cellKey, cellValue] of Object.entries(board)) {
        const cellId = Number(cellKey);
        const index = allCells.indexOf(cellId);
        if (index < 0) {
          rotated[cellId] = { slots: { ...(cellValue?.slots || {}) } };
          continue;
        }

        const targetIndex =
          (((index - steps) % allCells.length) + allCells.length) %
          allCells.length;
        const targetCell = allCells[targetIndex];
        rotated[targetCell] = { slots: { ...(cellValue?.slots || {}) } };
      }

      return rotated;
    };

    const applyRotateInsideCell = (
      board: BoardState,
      steps: number,
    ): BoardState => {
      const next = cloneBoard(board);

      for (const [cellKey, cellValue] of Object.entries(next)) {
        if (!cellValue?.slots) continue;
        const rotatedSlots: Record<number, any> = {};

        for (const [slotKey, cube] of Object.entries(cellValue.slots)) {
          if (!cube) continue;
          const slotId = Number(slotKey);
          const targetSlot = (((slotId - steps) % 4) + 4) % 4;
          rotatedSlots[targetSlot] = cube;
        }

        next[Number(cellKey)] = { slots: rotatedSlots };
      }

      return next;
    };

    const selectedRuleIds: number[] =
      Math.random() < 0.5 ? [pickOne([1, 2])] : pickDistinct([1, 2], 2);

    const operations = selectedRuleIds.map((ruleId) => {
      if (ruleId === 1) {
        return { type: "rotate_clockwise", steps: randomInt(1, 3) };
      }
      return { type: "rotate_slots_clockwise", steps: randomInt(1, 3) };
    });

    const applyRules = (board: BoardState) => {
      let next = cloneBoard(board);
      for (const op of operations) {
        if (op.type === "rotate_clockwise") {
          next = applyRotateCells(next, op.steps);
        } else if (op.type === "rotate_slots_clockwise") {
          next = applyRotateInsideCell(next, op.steps);
        }
      }
      return next;
    };

    const board1 = generateBoard1();
    const board2 = applyRules(board1);
    const board3 = applyRules(board2);
    const targetBoard = applyRules(board3);

    const rulesLabel = operations
      .map((operation) =>
        operation.type === "rotate_clockwise"
          ? `סיבוב בין תאים ב-${operation.steps}`
          : `סיבוב בתוך התא ב-${operation.steps}`,
      )
      .join(" + ");

    const generatedExercise: ExerciseType = {
      id: `rnd-s${session}-st${step}-${Date.now()}`,
      session,
      step,
      rules: `חוקים: ${rulesLabel}`,
      boards: [board1, board2, board3],
      targetBoard,
    };

    return generatedExercise;
  };

  const advanceParticipantWithToken = async (
    token: string,
    participantId: string,
  ) => {
    const response = await fetch(
      `${API_BASE_URL}/participants/${participantId}/advance`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      },
    );

    if (!response.ok) {
      throw new Error("participant advance failed");
    }

    const payload = await response.json();
    if (!payload?.participant) {
      throw new Error("missing participant in advance response");
    }

    return payload.participant as {
      participantId?: string;
      currentSession?: number;
      currentStep?: number;
    };
  };

  const activateParticipantWithToken = async (
    token: string,
    participantId: string,
  ) => {
    const response = await fetch(
      `${API_BASE_URL}/participants/${participantId}/activate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      },
    );

    if (!response.ok) {
      throw new Error("participant activate failed");
    }

    const payload = await response.json();
    if (!payload?.participant) {
      throw new Error("missing participant in activate response");
    }

    return normalizeParticipantFromApi(payload.participant);
  };

  const deactivateParticipantWithToken = async (
    token: string,
    participantId: string,
  ) => {
    const response = await fetch(
      `${API_BASE_URL}/participants/${participantId}/deactivate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      },
    );

    if (!response.ok) {
      throw new Error("participant deactivate failed");
    }

    const payload = await response.json();
    if (!payload?.participant) {
      throw new Error("missing participant in deactivate response");
    }

    return normalizeParticipantFromApi(payload.participant);
  };

  const fetchSystemUsersWithToken = async (token: string) => {
    const response = await fetch(`${API_BASE_URL}/systemUsers`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("systemUsers fetch failed");
    }

    const payload = await response.json();
    const list = Array.isArray(payload?.systemUsers) ? payload.systemUsers : [];
    return list.map((item: any) => normalizeUserFromApi(item));
  };

  const updateSystemUserWithToken = async (
    token: string,
    pathUserId: string,
    body: {
      id: string;
      firstName: string;
      lastName: string;
      role: string;
      mobile: string;
      email: string;
      status: string;
      type?: string;
    },
  ) => {
    const requestBody = JSON.stringify(body);

    const sendUpdateRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/systemUsers/${pathUserId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: requestBody,
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, rawText, payload };
    };

    let result = await sendUpdateRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const isHtml404 =
      result.response.status === 404 &&
      contentType.toLowerCase().includes("text/html");

    if (isHtml404 && API_BASE_URL !== "http://localhost:4000") {
      result = await sendUpdateRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `system user update failed (${result.response.status})`,
      );
    }

    if (!result.payload?.systemUser) {
      throw new Error("invalid system user update response");
    }

    return normalizeUserFromApi(result.payload.systemUser);
  };

  const createSystemUserWithToken = async (
    token: string,
    body: {
      id: string;
      firstName: string;
      lastName: string;
      role: string;
      mobile: string;
      email: string;
      status: string;
      type?: string;
    },
  ) => {
    const requestBody = JSON.stringify(body);

    const sendCreateRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/systemUsers`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: requestBody,
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendCreateRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendCreateRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `system user create failed (${result.response.status})`,
      );
    }

    if (!result.payload?.systemUser) {
      throw new Error("invalid system user create response");
    }

    return normalizeUserFromApi(result.payload.systemUser);
  };

  const deleteSystemUserWithToken = async (
    token: string,
    pathUserId: string,
  ) => {
    const encodedUserId = encodeURIComponent(pathUserId);

    const sendDeleteRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/systemUsers/${encodedUserId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendDeleteRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendDeleteRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `system user delete failed (${result.response.status})`,
      );
    }
  };

  const handleSystemUserUpdate = async (
    pathUserId: string,
    body: {
      id: string;
      firstName: string;
      lastName: string;
      role: string;
      mobile: string;
      email: string;
      status: string;
      type?: string;
    },
  ) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      throw new Error("missing auth token");
    }

    const updatedUser = await updateSystemUserWithToken(
      token,
      pathUserId,
      body,
    );

    setServerSystemUsers((prev) =>
      prev.map((systemUser) =>
        String(systemUser.id) === pathUserId ? updatedUser : systemUser,
      ),
    );

    if (currentUser && String(currentUser.id) === pathUserId) {
      setCurrentUser(updatedUser);
    }

    return updatedUser;
  };

  const handleSystemUserCreate = async (body: {
    id: string;
    firstName: string;
    lastName: string;
    role: string;
    mobile: string;
    email: string;
    status: string;
    type?: string;
  }) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      throw new Error("missing auth token");
    }

    const createdUser = await createSystemUserWithToken(token, body);

    try {
      const refreshedUsers = await fetchSystemUsersWithToken(token);
      setServerSystemUsers(refreshedUsers);
    } catch {
      setServerSystemUsers((prev) => [...prev, createdUser]);
    }

    return createdUser;
  };

  const handleSystemUserDelete = async (pathUserId: string) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      throw new Error("missing auth token");
    }

    await deleteSystemUserWithToken(token, pathUserId);

    setServerSystemUsers((prev) =>
      prev.filter((systemUser) => String(systemUser.id) !== pathUserId),
    );
  };

  const updateParticipantWithToken = async (
    token: string,
    pathParticipantId: string,
    body: {
      participantId: string;
      firstName: string;
      lastName: string;
      gender: number;
      dateOfBirth: string;
      school: string;
      city: string;
      group: number;
      diagnoses: string[];
      medication: number;
      sas: number;
      subgroup?: number;
      age?: number;
      status?: string;
      currentSession?: number;
      currentStep?: number;
    },
  ) => {
    const response = await fetch(
      `${API_BASE_URL}/participants/${pathParticipantId}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );

    const rawText = await response.text();
    let payload: any = null;
    try {
      payload = rawText ? JSON.parse(rawText) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const fallbackMessage =
        rawText && rawText.trim().length > 0
          ? `participant update failed (${response.status})`
          : "participant update failed";
      throw new Error(payload?.error || fallbackMessage);
    }
    if (!payload?.participant) {
      throw new Error("invalid update response from server");
    }

    return normalizeParticipantFromApi(payload.participant);
  };

  const createParticipantWithToken = async (
    token: string,
    body: {
      participantId: string;
      firstName: string;
      lastName: string;
      gender: number;
      dateOfBirth: string;
      school: string;
      city: string;
      group: number | string;
      diagnoses: string[];
      medication: number;
      sas: number;
      status?: string;
      age?: number;
      subgroup?: number;
      currentSession?: number;
      currentStep?: number;
      id?: string;
    },
  ) => {
    const requestBody = JSON.stringify(body);

    const sendCreateRequest = async (baseUrl: string) => {
      const response = await fetch(`${baseUrl}/participants`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: requestBody,
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendCreateRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const isHtml404 =
      result.response.status === 404 &&
      contentType.toLowerCase().includes("text/html");

    if (isHtml404 && API_BASE_URL !== "http://localhost:4000") {
      result = await sendCreateRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `participant create failed (${result.response.status})`,
      );
    }

    if (!result.payload?.participant) {
      throw new Error("invalid create response from server");
    }

    return normalizeParticipantFromApi(result.payload.participant);
  };

  const deleteParticipantWithToken = async (
    token: string,
    pathParticipantId: string,
  ) => {
    const encodedParticipantId = encodeURIComponent(pathParticipantId);

    const sendDeleteRequest = async (baseUrl: string) => {
      const response = await fetch(
        `${baseUrl}/participants/${encodedParticipantId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      return { response, payload };
    };

    let result = await sendDeleteRequest(API_BASE_URL);

    const contentType = result.response.headers.get("content-type") || "";
    const shouldRetryOnLocalhost =
      result.response.status === 404 &&
      (!result.payload || contentType.toLowerCase().includes("text/html"));

    if (shouldRetryOnLocalhost && API_BASE_URL !== "http://localhost:4000") {
      result = await sendDeleteRequest("http://localhost:4000");
    }

    if (!result.response.ok) {
      throw new Error(
        result.payload?.error ||
        `participant delete failed (${result.response.status})`,
      );
    }
  };

  const handleParticipantCreate = async (body: {
    participantId: string;
    firstName: string;
    lastName: string;
    gender: number;
    dateOfBirth: string;
    school: string;
    city: string;
    group: number | string;
    diagnoses: string[];
    medication: number;
    sas: number;
    status?: string;
    age?: number;
    subgroup?: number;
    currentSession?: number;
    currentStep?: number;
    id?: string;
  }) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      throw new Error("missing auth token");
    }

    const createdParticipant = await createParticipantWithToken(token, body);
    setServerParticipants((prev) => [...prev, createdParticipant]);
    return createdParticipant;
  };

  const handleParticipantUpdate = async (
    pathParticipantId: string,
    body: {
      participantId: string;
      firstName: string;
      lastName: string;
      gender: number;
      dateOfBirth: string;
      school: string;
      city: string;
      group: number;
      diagnoses: string[];
      medication: number;
      sas: number;
      subgroup?: number;
      age?: number;
      status?: string;
      currentSession?: number;
      currentStep?: number;
    },
  ) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      throw new Error("missing auth token");
    }

    const updatedParticipant = await updateParticipantWithToken(
      token,
      pathParticipantId,
      body,
    );

    setServerParticipants((prev) =>
      prev.map((participant) =>
        String(participant.participantId ?? participant.id) ===
          pathParticipantId
          ? updatedParticipant
          : participant,
      ),
    );

    if (
      currentUser &&
      String(currentUser.participantId ?? currentUser.id) === pathParticipantId
    ) {
      setCurrentUser(updatedParticipant);
    }

    return updatedParticipant;
  };

  const handleParticipantDelete = async (pathParticipantId: string) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      throw new Error("missing auth token");
    }

    await deleteParticipantWithToken(token, pathParticipantId);

    setServerParticipants((prev) =>
      prev.filter(
        (participant) =>
          String(participant.participantId ?? participant.id) !==
          pathParticipantId,
      ),
    );

    if (
      currentUser &&
      String(currentUser.participantId ?? currentUser.id) === pathParticipantId
    ) {
      setCurrentUser(null);
      setScreen(AppScreen.Login);
      await clearAuthSession();
    }
  };

  const handleLogin = async (request: LoginRequest) => {
    try {
      setLoginError("");
      const userId = String(request.userId ?? "").trim();
      const password = String(request.password ?? "").trim();

      if (!userId || !password) {
        setLoginError("יש להזין מזהה משתמש וסיסמה");
        return;
      }

      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: userId,
          password,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setLoginError(payload?.error || "Login failed");
        return;
      }

      const token = payload?.token;
      if (!token) {
        setLoginError("Login failed: missing token");
        return;
      }

      const verifiedUser = await verifyTokenAndLoadUser(token);
      if (verifiedUser.type === "teacher") {
        const [fetchedParticipants, fetchedAvatars] = await Promise.all([
          fetchParticipantsWithToken(token),
          fetchAvatars(),
        ]);
        setServerParticipants(fetchedParticipants);
        setServerAvatars(fetchedAvatars);
      } else {
        const fetchedAvatars = await fetchAvatars();
        setServerAvatars(fetchedAvatars);
      }
      await AsyncStorage.multiSet([
        [AUTH_TOKEN_KEY, token],
        [AUTH_USER_KEY, JSON.stringify(verifiedUser)],
      ]);
      setAuthToken(token);

      setStatsVisible(false);
      setCurrentUser(verifiedUser);
      navigateByUserType(verifiedUser);
    } catch (error) {
      console.warn("Login request failed", error);
      setLoginError("התחברות נכשלה, בדוק חיבור לשרת");
    }
  };

  const handleLogout = async () => {
    await leaveParticipantEntryIfNeeded(currentUser);
    setCurrentUser(null);
    setServerParticipants([]);
    setServerSystemUsers([]);
    setServerAvatars(AVATARS);
    setApiExercise(null);
    setMediationLockActive(false);
    setScreen(AppScreen.Login);
    setLoginError("");
    setStatsVisible(false);
    await clearAuthSession();
  };

  const refreshParticipantsForVerification = async () => {
    try {
      const token = await getAuthToken();
      if (!token) return serverParticipants;

      const [fetchedParticipants, fetchedAvatars] = await Promise.all([
        fetchParticipantsWithToken(token),
        fetchAvatars(),
      ]);
      setServerParticipants(fetchedParticipants);
      setServerAvatars(fetchedAvatars);
      return fetchedParticipants;
    } catch (error) {
      console.warn("Participant refresh for verification failed", error);
      return serverParticipants;
    }
  };

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await getAuthToken();
        if (!token) {
          setAuthBootstrapping(false);
          return;
        }

        const verifiedUser = await verifyTokenAndLoadUser(token);
        if (verifiedUser.type === "teacher") {
          const fetchedParticipants = await fetchParticipantsWithToken(token);
          setServerParticipants(fetchedParticipants);
        }

        const fetchedAvatars = await fetchAvatars();
        setServerAvatars(fetchedAvatars);

        setCurrentUser(verifiedUser);
        navigateByUserType(verifiedUser);
      } catch (error) {
        console.warn("Session restore failed", error);
        await clearAuthSession();
        setCurrentUser(null);
        setScreen(AppScreen.Login);
      } finally {
        setAuthBootstrapping(false);
      }
    };

    void restoreSession();
  }, []);

  const leaveParticipantEntryIfNeeded = async (participant: User | null) => {
    const participantId = String(participant?.participantId ?? "").trim();
    if (!participantId) return;

    const isMediatedGroup = participant?.group === Group.Mediated;

    try {
      const token = await getAuthToken();
      if (!token) return;

      if (isMediatedGroup) {
        try {
          await stopMediationWithToken(token, participantId);
        } catch (error) {
          const status = getErrorStatus(error);
          if (status !== 404) {
            console.warn("Failed to stop active mediation", error);
          }
        }

        try {
          await unlinkMediationEntryWithToken(token, participantId);
        } catch (error) {
          const status = getErrorStatus(error);
          if (status !== 404) {
            console.warn("Failed to unlink mediation entry", error);
          }
        }
      }

      await deactivateParticipantWithToken(token, participantId);

      setServerParticipants((prev) =>
        prev.map((item) =>
          String(item.participantId ?? item.id) === participantId
            ? { ...item, status: "Inactive" }
            : item,
        ),
      );

      setCurrentUser((prev) => {
        if (!prev || prev.type) return prev;
        if (String(prev.participantId ?? prev.id) !== participantId)
          return prev;
        return { ...prev, status: "Inactive" };
      });
    } catch (error) {
      console.warn("Failed to disconnect participant session", error);
    }
  };

  const handleParticipantEnter = async (participant: User) => {
    const previousParticipant =
      currentUser && !currentUser.type ? currentUser : null;

    if (
      previousParticipant &&
      String(previousParticipant.participantId ?? "") !==
      String(participant.participantId ?? "")
    ) {
      await leaveParticipantEntryIfNeeded(previousParticipant);
    }

    if (isMediatedGroupParticipant(participant)) {
      const participantId = String(participant.participantId ?? "").trim();
      try {
        const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
        if (token && participantId) {
          await createMediationEntryWithToken(token, participantId);
        }
      } catch (error) {
        console.warn("Failed to create mediation entry", error);
      }
    }

    const participantId = String(participant.participantId ?? "").trim();
    if (participant.group === Group.Mediated && participantId) {
      try {
        const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
        if (token) {
          const updatedOperator = await updateLastSubgroupWithToken(
            token,
            participantId,
          );
          setCurrentUser((prev) => {
            if (!prev || prev.type !== updatedOperator.type) return prev;
            if (String(prev.id) !== String(updatedOperator.id)) return prev;
            return { ...prev, lastSubgroup: updatedOperator.lastSubgroup };
          });
        }
      } catch (error) {
        console.warn("Failed to update operator lastSubgroup", error);
      }
    }

    let activeParticipant = participant;
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      const participantId = String(participant.participantId ?? "").trim();
      if (token && participantId) {
        activeParticipant = await activateParticipantWithToken(
          token,
          participantId,
        );
      }
    } catch (error) {
      console.warn("Failed to activate participant on enter", error);
      activeParticipant = { ...participant, status: "Active" };
    }

    setServerParticipants((prev) =>
      prev.map((item) =>
        String(item.participantId ?? item.id) ===
          String(activeParticipant.participantId ?? activeParticipant.id)
          ? { ...item, status: "Active" }
          : item,
      ),
    );

    try {
      const fetchedAvatars = await fetchAvatars();
      setServerAvatars(fetchedAvatars);
    } catch (error) {
      console.warn("Failed to preload avatars on participant verification", error);
    }

    setCurrentUser(activeParticipant);
    setAvatarDraftId(null);
    setScreen(AppScreen.Dashboard);
    setStatsVisible(false);
  };

  const loadMediationStatusForParticipant = async () => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      return false;
    }

    const status = await fetchMyMediationStatusWithToken(token);
    return Boolean(status.isActive);
  };

  const toggleMediationForParticipant = async (shouldStart: boolean) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      throw new Error("missing auth token");
    }

    if (shouldStart) {
      await startAllMediationsWithToken(token);
      return true;
    }

    await stopAllMediationsWithToken(token);
    return false;
  };

  const openManageParticipantsForResearcher = async () => {
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      if (token) {
        const fetchedParticipants = await fetchParticipantsWithToken(token);
        setServerParticipants(fetchedParticipants);
      }
    } catch (error) {
      console.warn("Failed to fetch participants for researcher", error);
    } finally {
      setScreen(AppScreen.ManageParticipants);
    }
  };

  const openManageSystemUsersForResearcher = async () => {
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      if (token) {
        const fetchedUsers = await fetchSystemUsersWithToken(token);
        setServerSystemUsers(fetchedUsers);
      }
    } catch (error) {
      console.warn("Failed to fetch system users for researcher", error);
    } finally {
      setScreen(AppScreen.ManageSystemUsers);
    }
  };

  const enrichMetricsWithMediation = async (metrics: ExerciseMetrics) => {
    if (!isMediationEligibleParticipant(currentUser)) {
      return metrics;
    }

    const participantId = String(metrics.participantId ?? "").trim();
    if (!participantId) {
      return metrics;
    }

    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      return metrics;
    }

    const toMs = Number(metrics.timestamp ?? Date.now());
    const fromMs = Math.max(0, toMs - Number(metrics.taskDurationMs ?? 0));

    try {
      const summary = await fetchMediationWindowWithToken(
        token,
        participantId,
        fromMs,
        toMs,
      );

      return {
        ...metrics,
        numberOfMediations: Number(summary.mediationCount ?? 0),
        mediationDurationMs: Number(summary.mediationDurationMs ?? 0),
      };
    } catch (error) {
      console.warn("Failed to load mediation summary", error);
      return metrics;
    }
  };

  const recordMetrics = async (metrics: ExerciseMetrics) => {
    const metricsWithMediation = await enrichMetricsWithMediation(metrics);

    setUserMetrics((prev) => {
      const nextForUser = [
        ...(prev[metricsWithMediation.userId] || []),
        metricsWithMediation,
      ];
      return { ...prev, [metricsWithMediation.userId]: nextForUser };
    });
    // persist this metric immediately (per-step)
    void persistMetricToStorage(metricsWithMediation);
    void createStatistic(metricsWithMediation);
  };

  const METRICS_KEY = (userId: string) => `metrics:${userId}`;
  const PROGRESS_KEY = (userId: string) => `progress:${userId}`;

  const persistMetricToStorage = async (metrics: ExerciseMetrics) => {
    try {
      const key = METRICS_KEY(metrics.userId);
      const existing = await AsyncStorage.getItem(key);
      const arr: ExerciseMetrics[] = existing ? JSON.parse(existing) : [];
      arr.push(metrics);
      await AsyncStorage.setItem(key, JSON.stringify(arr));
    } catch (e) {
      console.warn("Failed to persist metric", e);
    }
  };

  const persistUserProgress = async (
    userId: string,
    sessionCount: number,
    stepIndex: number,
  ) => {
    try {
      const key = PROGRESS_KEY(userId);
      await AsyncStorage.setItem(
        key,
        JSON.stringify({ sessionCount, stepIndex }),
      );
    } catch (e) {
      console.warn("Failed to persist user progress", e);
    }
  };

  const addNewExercise = async (
    exercise: ExerciseType,
    action: "create" | "update",
  ) => {
    const session = exercise.session ?? 1;
    const providedStep =
      typeof exercise.step === "number" ? exercise.step : null;
    const all = [...MOCK_EXERCISES, ...extraExercises];
    const maxStep = all
      .filter((ex) => (ex.session ?? 1) === session)
      .reduce((acc, ex) => Math.max(acc, ex.step ?? 0), 0);
    const nextStep = providedStep ?? (maxStep || 0) + 1;
    const withStep = { ...exercise, step: nextStep, session };

    try {
      const persistedExercise =
        action === "update"
          ? await updateExercise(withStep)
          : await createExercise(withStep);

      setExtraExercises((prev) => {
        const persistedSession = Number(persistedExercise.session ?? session);
        const persistedStep = Number(persistedExercise.step ?? nextStep);
        const withoutSamePair = prev.filter(
          (ex) =>
            !(
              (ex.session ?? 1) === persistedSession &&
              (ex.step ?? 0) === persistedStep
            ),
        );
        return [...withoutSamePair, { ...persistedExercise }];
      });

      setScreen(AppScreen.ResearcherDashboard);
    } catch (error) {
      console.warn("Failed to save exercise", error);
    }
  };

  const loadUserProgress = async (userId: string) => {
    try {
      const key = PROGRESS_KEY(userId);
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as { sessionCount: number; stepIndex: number };
    } catch (e) {
      console.warn("Failed to load user progress", e);
      return null;
    }
  };

  const serializeUserMetrics = (
    allMetrics: Record<string, ExerciseMetrics[]>,
    userId: string,
  ) => ({
    userId,
    metrics: allMetrics[userId] || [],
  });

  const persistUserMetricsLocally = async (userId: string) => {
    const payload = serializeUserMetrics(userMetrics, userId);
    if (!payload.metrics.length) return;
    try {
      // log to console for debugging
      console.log("Metrics JSON:", JSON.stringify(payload, null, 2));
      // also persist full metrics array to AsyncStorage (backup)
      await AsyncStorage.setItem(
        METRICS_KEY(userId),
        JSON.stringify(payload.metrics),
      );
    } catch (err) {
      console.warn("Failed to persist metrics locally", err);
    }
  };

  const loadAllParticipantMetrics = async () => {
    const result: Record<string, ExerciseMetrics[]> = {};
    try {
      for (const p of participants) {
        try {
          const raw = await AsyncStorage.getItem(METRICS_KEY(p.id));
          result[p.id] = raw ? (JSON.parse(raw) as ExerciseMetrics[]) : [];
        } catch (e) {
          console.warn("Failed to load metrics for", p.id, e);
          result[p.id] = [];
        }
      }
    } catch (e) {
      console.warn("Failed to load participant metrics", e);
    }
    // merge in-memory metrics (current run) so researcher sees fresh data even before reload
    Object.entries(userMetrics).forEach(([uid, arr]) => {
      if (!result[uid]) result[uid] = [];
      // avoid duplicates by appending only new items not already present by timestamp+exerciseId
      const existing = new Set(
        result[uid].map((m) => `${m.exerciseId}-${m.timestamp}`),
      );
      arr.forEach((m) => {
        const key = `${m.exerciseId}-${m.timestamp}`;
        if (!existing.has(key)) {
          result[uid].push(m);
        }
      });
    });
    console.log(
      "Loaded participant metrics counts:",
      Object.fromEntries(Object.keys(result).map((k) => [k, result[k].length])),
    );
    return result;
  };

  const loadAllParticipantMetricsAndShow = async () => {
    const all = await loadAllParticipantMetrics();
    setResearcherMetrics(all);
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      if (token) {
        const payload = await fetchResearcherDashboardWithToken(token);
        setResearchDashboardPayload(payload);
      }
    } catch (error) {
      console.warn("Failed to fetch researcher dashboard pipeline", error);
      setResearchDashboardPayload(null);
    }
    console.log("Researcher metrics prepared, opening modal");
    setResearcherMetricsVisible(true);
  };

  // בכל כניסה למסכי האימון הרגילים מאפסים את האינדקס כדי לעבור על כל התרגילים לפי הסדר
  useEffect(() => {
    if (
      screen === AppScreen.ExerciseTraining ||
      screen === AppScreen.ExerciseMediated
    ) {
      setPracticeIndex(0);
    }
  }, [screen]);

  const getScreenTitle = (scr: AppScreen) => {
    switch (scr) {
      case AppScreen.ExerciseDemo:
        return "תרגילי הדגמה";
      case AppScreen.ExerciseMediated:
        return "תרגילי אימון מתווך";
      case AppScreen.ExerciseTraining:
        return "אימון";
      case AppScreen.EmotionGauge:
        return "מד רגשות";
      case AppScreen.AvatarSelection:
        return "בחירת אווטר";
      case AppScreen.ParticipantEntry:
        return "אימות משתתף";
      case AppScreen.ResearcherDashboard:
        return "דשבורד חוקר";
      case AppScreen.FWIHeb:
        return "אתגר הצורות";
      case AppScreen.FidelityIntervention:
        return "Fidelity Of Intervention";
      case AppScreen.Dashboard:
      default:
        return "מסך ראשי";
    }
  };

  const renderDashboardContent = () => {
    if (!currentUser) {
      return (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      );
    }

    switch (screen) {
      case AppScreen.Dashboard:
        return (
          <View style={styles.dashboardContainer}>
            <View style={styles.dashboardRowCenter}>
              <View style={styles.dashboardCardHero}>
                <View style={styles.dashboardCircleHero}>
                  <Image
                    source={cogniLogo}
                    style={styles.dashboardLogoHero}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.dashboardHeroTitle}>CogniMentor</Text>
                <Text style={styles.dashboardHeroSubtitle}>
                  Computerized Mediated Visuospatial Working Memory Training
                </Text>
              </View>

              <View style={styles.dashboardCardHero}>
                <View style={styles.dashboardCircleHeroAlt}>
                  <Image
                    source={dynamicLogo}
                    style={styles.dashboardLogoHero}
                    resizeMode="contain"
                  />
                </View>
                <Text
                  style={[
                    styles.dashboardHeroTitle,
                    styles.dashboardHeroTitleRed,
                  ]}
                >
                  Dynamic Assessment
                </Text>
                <Text
                  style={[
                    styles.dashboardHeroSubtitle,
                    styles.dashboardHeroSubtitleRed,
                  ]}
                >
                  David Tzuriel Prof.
                </Text>
              </View>
            </View>

            <Text style={styles.dashboardFooter}>All Rights Reserved ©</Text>
          </View>
        );
      case AppScreen.AvatarSelection:
        const selectedAvatarId = normalizeAvatarId(
          avatarDraftId ?? currentUser.avatarId,
        );
        const currentAvatarId = normalizeAvatarId(currentUser.avatarId);
        const isAvatarDirty =
          selectedAvatarId.length > 0 && selectedAvatarId !== currentAvatarId;
        const canSaveAvatar = isAvatarDirty && !avatarSaving;

        return (
          <ScrollView contentContainerStyle={styles.avatarContainer}>
            <Text style={styles.avatarTitle}>בחירת אווטר</Text>
            <View style={styles.avatarGrid}>
              {serverAvatars.map((av) => (
                <TouchableOpacity
                  key={av.id}
                  onPress={() => {
                    setAvatarDraftId(normalizeAvatarId(av.id));
                  }}
                  style={[
                    styles.avatarItem,
                    selectedAvatarId === normalizeAvatarId(av.id) &&
                      styles.avatarItemActive,
                  ]}
                >
                  <Image
                    source={{ uri: getAvatarImageUri(av) }}
                    style={styles.avatarImage}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.avatarButtonsRow}>
              <TouchableOpacity
                onPress={() => {
                  setAvatarDraftId(null);
                  setScreen(AppScreen.Dashboard);
                }}
                style={[styles.avatarButton, styles.avatarButtonPrimary]}
              >
                <Text style={styles.avatarButtonTextPrimary}>ביטול</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  if (!canSaveAvatar) return;

                  const participantId = String(currentUser?.participantId ?? "").trim();
                  const avatarId = selectedAvatarId;

                  if (!participantId || !avatarId) {
                    console.warn("Missing participantId or avatarId for avatar save");
                    return;
                  }

                  try {
                    setAvatarSaving(true);
                    await updateParticipantAvatar(participantId, avatarId);
                    setServerParticipants((prev) =>
                      prev.map((participant) =>
                        String(participant.participantId ?? "") === participantId
                          ? { ...participant, avatarId }
                          : participant,
                      ),
                    );
                    setCurrentUser((prev) =>
                      prev ? { ...prev, avatarId } : prev,
                    );
                    setAvatarDraftId(null);
                    setScreen(AppScreen.Dashboard);
                  } catch (error) {
                    console.warn("Failed to save avatar", error);
                  } finally {
                    setAvatarSaving(false);
                  }
                }}
                disabled={!canSaveAvatar}
                style={[
                  styles.avatarButton,
                  canSaveAvatar
                    ? styles.avatarButtonSecondaryEnabled
                    : styles.avatarButtonSecondary,
                ]}
              >
                <Text
                  style={
                    canSaveAvatar
                      ? styles.avatarButtonTextSecondaryEnabled
                      : styles.avatarButtonTextSecondary
                  }
                >
                  {avatarSaving ? "שומר..." : "שמירה"}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        );
      default:
        return (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Screen not implemented</Text>
          </View>
        );
    }
  };

  if (authBootstrapping) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading session...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.Login) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <Login onLogin={handleLogin} errorMessage={loginError} />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ManageParticipants) {
    const isResearcher = currentUser?.type === "researcher";
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ManageParticipants
          user={currentUser!}
          participants={isResearcher ? serverParticipants : participants}
          onCreateParticipant={handleParticipantCreate}
          onUpdateParticipant={handleParticipantUpdate}
          onDeleteParticipant={handleParticipantDelete}
          onBack={() =>
            setScreen(
              currentUser?.type === "teacher"
                ? AppScreen.ParticipantEntry
                : AppScreen.ResearcherDashboard,
            )
          }
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ManageSystemUsers) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ManageSystemUsers
          user={currentUser!}
          users={serverSystemUsers.length > 0 ? serverSystemUsers : systemUsers}
          onCreateSystemUser={handleSystemUserCreate}
          onUpdateSystemUser={handleSystemUserUpdate}
          onDeleteSystemUser={handleSystemUserDelete}
          onBack={() => setScreen(AppScreen.ResearcherDashboard)}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ResearcherDashboard) {
    if (!currentUser) {
      setScreen(AppScreen.Login);
    }

    if (researcherMetricsVisible) {
      return (
        <View style={styles.container}>
          <StatusBar barStyle="dark-content" />
          <View style={styles.statsFullScreenContainer}>
            <ResearcherStatisticsDashboard
              user={currentUser!}
              participants={participants}
              metricsByParticipant={researcherMetrics}
              onExecuteSqlQuery={async (sql) => {
                const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
                if (!token) throw new Error("Authentication token missing");
                const result = await executeMongoSqlWithToken(token, sql);
                return result;
              }}
              onUploadJsonToCollection={async (collectionName, payload) => {
                const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
                if (!token) throw new Error("Authentication token missing");
                return uploadJsonToMongoCollectionWithToken(
                  token,
                  collectionName,
                  payload,
                );
              }}
              onExportCollection={async (collectionName) => {
                const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
                if (!token) throw new Error("Authentication token missing");
                return exportMongoCollectionWithToken(token, collectionName);
              }}
              analysisSummary={
                researchDashboardPayload?.analysisSummary ??
                researchAnalysisSummary
              }
              pipelineReport={researchDashboardPayload}
              onRefreshDashboardData={async () => {
                const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
                if (!token) throw new Error("Authentication token missing");

                const payload = await fetchResearcherDashboardWithToken(token, {
                  refresh: true,
                });
                setResearchDashboardPayload(payload);

                return {
                  pipelineReport: payload,
                  analysisSummary:
                    payload?.analysisSummary ??
                    (researchAnalysisSummary as {
                      generatedAt?: string;
                      tests?: Array<{
                        name?: string;
                        status?: string;
                        note?: string;
                      }>;
                    }),
                };
              }}
              onBackToResearcherHome={() => setResearcherMetricsVisible(false)}
              onViewParticipantJson={(participantId) => {
                setSelectedResearcherId(participantId);
                setSelectedResearcherJsonVisible(true);
              }}
            />
          </View>
          <Modal
            visible={selectedResearcherJsonVisible}
            transparent
            animationType="fade"
          >
            <View style={styles.modalOverlay}>
              <View style={[styles.statsCard, { maxHeight: 520 }]}>
                <Text style={styles.modalTitle}>Participant JSON</Text>
                <ScrollView style={{ maxHeight: 420 }}>
                  <Text style={styles.modalLine}>
                    {selectedResearcherId
                      ? JSON.stringify(
                        researcherMetrics[selectedResearcherId] || [],
                        null,
                        2,
                      )
                      : "No data"}
                  </Text>
                </ScrollView>
                <TouchableOpacity
                  onPress={() => setSelectedResearcherJsonVisible(false)}
                  style={[
                    styles.completeButton,
                    styles.completeButtonRaised,
                    { marginTop: 12 },
                  ]}
                >
                  <Text style={styles.completeButtonText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      );
    }

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <Researcher
          user={currentUser!}
          onLogout={handleLogout}
          onShowStats={() => void loadAllParticipantMetricsAndShow()}
          onHome={() => setScreen(AppScreen.ResearcherDashboard)}
          onAddExercises={() => setScreen(AppScreen.AddExercise)}
          onManageParticipants={() =>
            void openManageParticipantsForResearcher()
          }
          onManageUsers={() => void openManageSystemUsersForResearcher()}
          onParticipantEntry={() => {
            void leaveParticipantEntryIfNeeded(currentUser);
            setScreen(AppScreen.ParticipantEntry);
          }}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ParticipantEntry) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ParticipantEntry
          participants={
            currentUser?.type === "teacher" ? serverParticipants : participants
          }
          currentOperator={currentUser}
          avatars={serverAvatars}
          onRefreshParticipants={refreshParticipantsForVerification}
          onEnter={handleParticipantEnter}
          onCancel={() => {
            void handleLogout();
          }}
          onManageParticipants={() => setScreen(AppScreen.ManageParticipants)}
          onOpenFidelityIntervention={() =>
            setScreen(AppScreen.FidelityIntervention)
          }
          onLoadMediationStatus={loadMediationStatusForParticipant}
          onToggleMediation={toggleMediationForParticipant}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.AddExercise) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title="הוספת תרגיל"
          user={currentUser || systemUsers[0]}
          avatars={serverAvatars}
          roleLabel="חוקר"
          roleIconSymbol={"🔍"}
          backgroundColor="#2563EB"
          onHome={() => setScreen(AppScreen.ResearcherDashboard)}
          onBack={() => setScreen(AppScreen.ResearcherDashboard)}
        />
        <AddExercise
          onSave={(ex, action) => void addNewExercise(ex, action)}
          onCancel={() => setScreen(AppScreen.ResearcherDashboard)}
          onGenerateWithAI={generateExerciseWithAI}
          onGenerateFromImage={generateExerciseFromImage}
          onLoadSessionStepPairs={fetchExerciseSessionStepPairs}
          onLoadExerciseBySessionStep={fetchExerciseBySessionStep}
        />
      </SafeAreaView>
    );
  }

  if (
    (screen === AppScreen.ExerciseDemo ||
      screen === AppScreen.ExerciseTraining ||
      screen === AppScreen.ExerciseMediated) &&
    !currentUser
  ) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.FWIHeb && currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser}
          avatars={serverAvatars}
          backgroundColor="#9966ff"
          onHome={() => setScreen(AppScreen.Dashboard)}
        />
        <FWIHeb
          user={currentUser}
          questions={fwiExercises}
          onQuestionMetric={async (metric: FWIHebQuestionStatistic) => {
            const participantId = String(currentUser.participantId ?? "").trim();
            if (!participantId) {
              console.warn("Missing participantId for FWIHeb statistic save");
              return;
            }

            const currentSession = Number(currentUser.currentSession ?? 1);
            if (!Number.isInteger(currentSession) || currentSession < 1) {
              console.warn("Invalid currentSession for FWIHeb statistic save");
              return;
            }

            try {
              await createFwiHebStatistic(participantId, currentSession, metric);
            } catch (error) {
              console.warn("FWIHeb statistic save error", error);
            }
          }}
          onComplete={(result: FWITestResult) => {
            console.log("FWI-Heb Result:", JSON.stringify(result, null, 2));
            // TODO: Persist FWI result to storage
            setScreen(AppScreen.Dashboard);
          }}
          onSessionSummary={async (summary: FWIHebSessionStatistic) => {
            const participantId = String(currentUser.participantId ?? "").trim();
            if (!participantId) {
              console.warn("Missing participantId for FWIHeb summary save");
              return;
            }

            const currentSession = Number(currentUser.currentSession ?? 1);
            if (!Number.isInteger(currentSession) || currentSession < 1) {
              console.warn("Invalid currentSession for FWIHeb summary save");
              return;
            }

            try {
              await createFwiHebSessionSummary(participantId, currentSession, summary);
            } catch (error) {
              console.warn("FWIHeb summary save error", error);
            }
          }}
          onExit={() => setScreen(AppScreen.Dashboard)}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.EmotionGauge && currentUser) {
    const metricsForUser = userMetrics[currentUser.id] || [];
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />

        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser}
          avatars={serverAvatars}
          onHome={() => {
            setStatsVisible(false);
            setScreen(AppScreen.Dashboard);
          }}
        />
        <EmotionGauge
          gender={currentUser.gender}
          user={currentUser}
          onComplete={async (answers) => {
            const participantId = String(currentUser.participantId ?? "").trim();
            if (!participantId) {
              console.warn("Missing participantId for emotion gauge save");
              return;
            }

            try {
              await createEmotionGaugeStatistic(participantId, answers);
              setScreen(AppScreen.Dashboard);
            } catch (error) {
              console.warn("Emotion gauge save error", error);
            }
          }}
          onBack={() => setScreen(AppScreen.Dashboard)}
        />
        <StatsModal
          visible={statsVisible}
          onClose={() => setStatsVisible(false)}
          metrics={metricsForUser}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.FidelityIntervention && currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />

        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser}
          avatars={serverAvatars}
          onHome={() => setScreen(AppScreen.ParticipantEntry)}
        />

        <FidelityIntervention
          onComplete={async (answers) => {
            try {
              await createFidelityInterventionStatistic(answers);
              const token = await getAuthToken();
              if (token) {
                const updatedOperator = await clearLastSubgroupWithToken(token);
                setCurrentUser((prev) => {
                  if (!prev || prev.type !== updatedOperator.type) return prev;
                  if (String(prev.id) !== String(updatedOperator.id)) return prev;
                  return { ...prev, lastSubgroup: updatedOperator.lastSubgroup };
                });
              }
              setScreen(AppScreen.ParticipantEntry);
            } catch (error) {
              console.warn("Fidelity intervention save error", error);
            }
          }}
          onBack={() => setScreen(AppScreen.ParticipantEntry)}
        />
      </SafeAreaView>
    );
  }

  if (
    screen === AppScreen.ExerciseDemo ||
    screen === AppScreen.ExerciseTraining ||
    screen === AppScreen.ExerciseMediated
  ) {
    const metricsForUser = currentUser ? userMetrics[currentUser.id] || [] : [];
    const isDemo = screen === AppScreen.ExerciseDemo;
    const allExercises = [...extraExercises, ...MOCK_EXERCISES];
    const demoExercises = [
      allExercises[0],
      allExercises[1],
      allExercises[2],
    ].filter(Boolean);
    const sessionNumber = currentUser ? currentUser.sessionCount || 1 : 1;
    const practiceExercises = allExercises
      .filter((ex) => (ex.session ?? 1) === sessionNumber)
      .sort((a, b) => (a.step ?? 0) - (b.step ?? 0)); // אימון מבוסס על session
    const exerciseToUse = isDemo
      ? demoExercises[demoIndex]
      : (apiExercise ?? practiceExercises[practiceIndex]);

    // אם לא נמצא תרגיל (אינדקס מחוץ לטווח), חוזרים לדשבורד ומאפסים אינדקסים כדי למנוע קריסה
    if (!exerciseToUse) {
      setPracticeIndex(0);
      setScreen(AppScreen.Dashboard);
      return null;
    }
    const mode =
      screen === AppScreen.ExerciseDemo
        ? "demo"
        : screen === AppScreen.ExerciseTraining
          ? "training"
          : "mediated";
    // Do not show the mediation 'exit' button on the mediated exercise screen or training screen
    const exitHandler =
      screen !== AppScreen.ExerciseMediated &&
        screen !== AppScreen.ExerciseTraining
        ? () => setScreen(AppScreen.Dashboard)
        : undefined;
    const handleDemoComplete = () => {
      if (demoIndex === 0) {
        setDemoCongratsVisible(true);
      } else {
        setFinalDemoVisible(true);
      }
    };
    const handlePracticeComplete = async () => {
      if (!currentUser) return;

      const participantId = String(currentUser.participantId ?? "").trim();
      if (!participantId) {
        console.warn("Missing participantId for advance flow");
        return;
      }

      const previousSession = Number(currentUser.currentSession ?? 1);

      try {
        const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
        if (!token) {
          console.warn("Missing auth token for advance flow");
          return;
        }

        const advanced = await advanceParticipantWithToken(
          token,
          participantId,
        );
        const nextSession = Number(advanced.currentSession ?? 1);
        const nextStep = Number(advanced.currentStep ?? 1);

        setCurrentUser((prev) =>
          prev
            ? {
              ...prev,
              currentSession: nextSession,
              currentStep: nextStep,
            }
            : prev,
        );

        setServerParticipants((prev) =>
          prev.map((participant) =>
            String(participant.participantId ?? "") === participantId
              ? {
                ...participant,
                currentSession: nextSession,
                currentStep: nextStep,
              }
              : participant,
          ),
        );

        if (nextSession > previousSession) {
          setSessionCompleteVisible(true);
          return;
        }

        try {
          const nextExercise = await fetchExerciseBySessionStep(
            nextSession,
            nextStep,
          );
          setApiExercise(nextExercise);
        } catch (error) {
          const status = getErrorStatus(error);
          if (status === 404) {
            setSessionCompleteVisible(true);
            return;
          }
          throw error;
        }
      } catch (error) {
        console.warn(
          "Failed to advance participant and load next exercise",
          error,
        );
      }
    };
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser!}
          avatars={serverAvatars}
          backgroundColor="#2563EB"
          onExit={
            screen === AppScreen.ExerciseMediated ? undefined : exitHandler
          }
          onHome={() => {
            setDemoIndex(0);
            setPracticeIndex(0);
            setApiExercise(null);
            setDemoCongratsVisible(false);
            setFinalDemoVisible(false);
            setSessionCompleteVisible(false);
            setStatsVisible(false);
            setScreen(AppScreen.Dashboard);
          }}
        />
        <View style={styles.exerciseContainer}>
          <Exercise
            exercise={exerciseToUse}
            mode={mode as any}
            user={currentUser!}
            onRequestHint={(exercise, currentBoard) =>
              requestExerciseAiHint(exercise, currentBoard)
            }
            onComplete={(metrics) => {
              // attach session / step metadata so stored metrics are ready for DB upload
              const augmented = {
                ...metrics,
                participantId:
                  currentUser?.participantId ?? metrics.participantId ?? "",
                session: (exerciseToUse.session ?? sessionNumber) as number,
                step: (exerciseToUse.step ?? practiceIndex + 1) as number,
              } as ExerciseMetrics & { session?: number; step?: number };
              void recordMetrics(augmented);
              if (isDemo) {
                handleDemoComplete();
              } else {
                void handlePracticeComplete();
              }
            }}
            onExit={() => {
              setDemoIndex(0);
              setPracticeIndex(0);
              setApiExercise(null);
              setDemoCongratsVisible(false);
              setFinalDemoVisible(false);
              setSessionCompleteVisible(false);
              setScreen(AppScreen.Dashboard);
            }}
          />
          {screen === AppScreen.ExerciseMediated && mediationLockActive && (
            <View style={styles.mediationLockOverlay}>
              <View style={styles.mediationLockCard}>
                <Text style={styles.mediationLockTitle}>הקשב למדריך</Text>
                <Text style={styles.mediationLockSubtitle}>
                  התרגיל נעול בזמן תיווך פעיל
                </Text>
              </View>
            </View>
          )}
        </View>
        {isDemo && (
          <Modal visible={demoCongratsVisible} transparent animationType="fade">
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>כל הכבוד!</Text>
                <Text style={styles.modalLine}>סיימת את התרגיל.</Text>
                <Text style={styles.modalLine}>
                  התרגיל הבא יופיע בעוד {demoCountdown} שניות
                </Text>
                <Image
                  source={finishOwl}
                  style={styles.modalOwl}
                  resizeMode="contain"
                />
              </View>
            </View>
          </Modal>
        )}
        {isDemo && (
          <Modal visible={finalDemoVisible} transparent animationType="fade">
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>כל הכבוד!</Text>
                <Text style={styles.modalLine}>סיימת את תרגילי ההדגמה!</Text>
                <Image
                  source={wellDoneOwl}
                  style={styles.modalOwl}
                  resizeMode="contain"
                />
              </View>
            </View>
          </Modal>
        )}
        {!isDemo && (
          <Modal
            visible={sessionCompleteVisible}
            transparent
            animationType="fade"
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>כל הכבוד!</Text>
                <Text style={styles.modalLine}>סיימת את השלבים למפגש</Text>
              </View>
            </View>
          </Modal>
        )}
        <StatsModal
          visible={statsVisible}
          onClose={() => setStatsVisible(false)}
          metrics={metricsForUser}
        />
      </SafeAreaView>
    );
  }

  const handleNavigate = async (target: AppScreen) => {
    if (target === AppScreen.ParticipantEntry) {
      await leaveParticipantEntryIfNeeded(currentUser);
      setMediationLockActive(false);
    }

    // enforce participant group access rules:
    // Group.Mediated (1) => only ExerciseMediated
    // Group.Training (0) => only ExerciseTraining
    if (target === AppScreen.ExerciseMediated) {
      if (!currentUser) return;
      if (currentUser.group !== Group.Mediated) return;
    }
    if (target === AppScreen.ExerciseTraining) {
      if (!currentUser) return;
      if (currentUser.group !== Group.Training) return;
    }

    if (
      (target === AppScreen.ExerciseTraining ||
        target === AppScreen.ExerciseMediated) &&
      currentUser
    ) {
      const currentSession = Number(currentUser.currentSession ?? 1);
      const currentStep = Number(currentUser.currentStep ?? 1);
      try {
        const exerciseFromApi = await fetchExerciseBySessionStep(
          currentSession,
          currentStep,
        );
        setApiExercise(exerciseFromApi);
        setScreen(target);
        return;
      } catch (error) {
        const status = getErrorStatus(error);
        if (status === 404) {
          setAllSessionsCompleteVisible(true);
          return;
        }
        console.warn("Failed to load exercise from API", error);
        return;
      }
    }

    if (target === AppScreen.FWIHeb) {
      try {
        const items = await fetchFwiExercises();
        if (!items.length) {
          console.warn("No FWI exercises returned from API");
          return;
        }
        setFwiExercises(items);
        setScreen(target);
      } catch (error) {
        console.warn("Failed to load FWI exercises from API", error);
      }
      return;
    }

    if (
      target !== AppScreen.ExerciseTraining &&
      target !== AppScreen.ExerciseMediated
    ) {
      setApiExercise(null);
    }

    // if navigating to an exercise screen, try to restore progress for this user
    if (
      (target === AppScreen.ExerciseTraining ||
        target === AppScreen.ExerciseMediated) &&
      currentUser
    ) {
      const prog = await loadUserProgress(currentUser.id);
      if (prog) {
        // restore sessionCount and practiceIndex
        setCurrentUser((prev) =>
          prev
            ? {
              ...prev,
              sessionCount: prog.sessionCount,
              practiceIndex: prog.stepIndex || 0,
            }
            : prev,
        );
        setPracticeIndex(prog.stepIndex || 0);
      } else {
        // ensure starting at beginning of session
        setPracticeIndex(currentUser.practiceIndex ?? 0);
      }
    }
    setScreen(target);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <DashboardShell
        user={currentUser!}
        avatars={serverAvatars}
        currentScreen={screen}
        title={getScreenTitle(screen)}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      >
        <View style={styles.content}>{renderDashboardContent()}</View>
      </DashboardShell>
      <StatsModal
        visible={statsVisible}
        onClose={() => setStatsVisible(false)}
        metrics={userMetrics[currentUser!.id] || []}
      />
      <Modal
        visible={allSessionsCompleteVisible}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>כל הכבוד!</Text>
            <Text style={styles.modalLine}>סיימת כבר את כל המפגשים</Text>
          </View>
        </View>
      </Modal>
      <Modal
        visible={researcherMetricsVisible}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.statsCard}>
            <Text style={styles.modalTitle}>Metrics per participant</Text>
            <ScrollView style={{ maxHeight: 360 }}>
              {participants.map((p) => {
                const arr = researcherMetrics[p.id] || [];
                return (
                  <View key={p.id} style={styles.statsRow}>
                    <Text style={styles.statsRowTitle}>
                      {p.firstName} {p.lastName} ({p.id})
                    </Text>
                    <Text style={styles.statsRowText}>
                      Records: {arr.length}
                    </Text>
                    <View
                      style={{ flexDirection: "row", gap: 8, marginTop: 6 }}
                    >
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedResearcherId(p.id);
                          setSelectedResearcherJsonVisible(true);
                        }}
                        style={[
                          styles.completeButton,
                          styles.completeButtonRaised,
                        ]}
                      >
                        <Text style={styles.completeButtonText}>View JSON</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={async () => {
                          // quick reload for this participant
                          try {
                            const raw = await AsyncStorage.getItem(
                              METRICS_KEY(p.id),
                            );
                            const arr = raw
                              ? (JSON.parse(raw) as ExerciseMetrics[])
                              : [];
                            setResearcherMetrics((prev) => ({
                              ...prev,
                              [p.id]: arr,
                            }));
                          } catch (e) {
                            console.warn(
                              "Failed to reload metrics for",
                              p.id,
                              e,
                            );
                          }
                        }}
                        style={[
                          styles.completeButton,
                          styles.completeButtonOutlined,
                          { marginLeft: 8 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.completeButtonText,
                            { color: "#1f2937" },
                          ]}
                        >
                          Refresh
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
            {Object.keys(researcherMetrics).length === 0 && (
              <Text style={[styles.modalLine, { marginTop: 8 }]}>
                No persisted metrics found. Make sure participants completed
                steps first.
              </Text>
            )}
            <TouchableOpacity
              onPress={() => setResearcherMetricsVisible(false)}
              style={[
                styles.completeButton,
                styles.completeButtonRaised,
                { marginTop: 12 },
              ]}
            >
              <Text style={styles.completeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal
        visible={selectedResearcherJsonVisible}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.statsCard, { maxHeight: 520 }]}>
            <Text style={styles.modalTitle}>Participant JSON</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={styles.modalLine}>
                {selectedResearcherId
                  ? JSON.stringify(
                    researcherMetrics[selectedResearcherId] || [],
                    null,
                    2,
                  )
                  : "No data"}
              </Text>
            </ScrollView>
            <TouchableOpacity
              onPress={() => setSelectedResearcherJsonVisible(false)}
              style={[
                styles.completeButton,
                styles.completeButtonRaised,
                { marginTop: 12 },
              ]}
            >
              <Text style={styles.completeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const StatsModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  metrics: ExerciseMetrics[];
}> = ({ visible, onClose, metrics }) => {
  const avg = (arr: number[]) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  const responseTimes = metrics
    .map((m) => m.responseTimeMs)
    .filter((v): v is number => v !== null);
  const taskDurations = metrics.map((m) => m.taskDurationMs);
  const moves = metrics.map((m) => m.moveCount);
  const formatBoard = (board: ExerciseMetrics["userBoard"]) => {
    return Object.entries(board)
      .map(([cellId, cell]) => {
        const items = Object.values(cell.slots || {})
          .map((c) => `${c.color}${c.size}`)
          .join(",");
        return `${cellId}:${items || "-"}`;
      })
      .join(" | ");
  };
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.statsCard}>
          <Text style={styles.modalTitle}>סטטיסטיקה</Text>
          {metrics.length === 0 ? (
            <Text style={styles.modalLine}>אין נתונים עדיין.</Text>
          ) : (
            <View style={{ maxHeight: 360 }}>
              <Text style={styles.modalLine}>
                מספר תרגילים: {metrics.length}
              </Text>
              <Text style={styles.modalLine}>
                ממוצע זמן תגובה: {avg(responseTimes).toFixed(0)} מ"ש
              </Text>
              <Text style={styles.modalLine}>
                ממוצע משך תרגיל: {(avg(taskDurations) / 1000).toFixed(1)} שניות
              </Text>
              <Text style={styles.modalLine}>
                ממוצע תנועות: {avg(moves).toFixed(1)}
              </Text>
              <View style={styles.statsList}>
                <ScrollView>
                  {metrics
                    .slice()
                    .reverse()
                    .map((m, idx) => (
                      <View key={idx} style={styles.statsRow}>
                        <Text style={styles.statsRowTitle}>
                          {m.exerciseId} ({m.mode})
                        </Text>
                        <Text style={styles.statsRowText}>
                          RT: {m.responseTimeMs ?? "-"} ms | Dur:{" "}
                          {(m.taskDurationMs / 1000).toFixed(1)}s | Moves:{" "}
                          {m.moveCount}
                        </Text>
                        <Text style={styles.statsRowText}>
                          Abs: {m.absoluteScore} | Dim: C
                          {m.dimensionScores.color} S{m.dimensionScores.size} N
                          {m.dimensionScores.number} L
                          {m.dimensionScores.location} | Success:{" "}
                          {m.successRate.toFixed(0)}%
                        </Text>
                        <Text style={styles.statsRowText}>
                          Board4: {formatBoard(m.userBoard)}
                        </Text>
                        <Text style={styles.statsRowText}>
                          Target: {formatBoard(m.targetBoard)}
                        </Text>
                      </View>
                    ))}
                </ScrollView>
              </View>
            </View>
          )}
          <TouchableOpacity
            onPress={onClose}
            style={[
              styles.completeButton,
              styles.completeButtonRaised,
              { marginTop: 12 },
            ]}
          >
            <Text style={styles.completeButtonText}>סגור</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  content: { flex: 1 },
  exerciseContainer: { flex: 1 },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#444",
  },
  dashboardContainer: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  dashboardCenter: {
    alignItems: "center",
    justifyContent: "center",
  },
  dashboardTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: "#1f2937",
    textAlign: "center",
  },
  dashboardSubtitle: {
    fontSize: 16,
    color: "#4b5563",
    marginBottom: 20,
    textAlign: "center",
  },
  dashboardRowCenter: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
    gap: 28,
  },
  dashboardCardHero: {
    alignItems: "center",
    width: 220,
  },
  dashboardCircleHero: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  dashboardCircleHeroAlt: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  dashboardLogoHero: {
    width: 100,
    height: 100,
  },
  dashboardHeroTitle: {
    fontFamily: "serif",
    fontWeight: "700",
    fontSize: 22,
    color: "#1f2937",
    textAlign: "center",
    marginTop: 4,
  },
  dashboardHeroSubtitle: {
    fontFamily: "serif",
    fontSize: 15,
    color: "#374151",
    textAlign: "center",
    marginTop: 6,
  },
  dashboardHeroTitleRed: {
    color: "#b91c1c",
  },
  dashboardHeroSubtitleRed: {
    color: "#b91c1c",
  },
  dashboardFooter: {
    marginTop: 40,
    color: "#4b5563",
    fontSize: 14,
    fontFamily: "serif",
  },
  avatarContainer: {
    padding: 16,
  },
  avatarTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 16,
    textAlign: "center",
  },
  avatarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  avatarItem: {
    width: "23%",
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarItemActive: {
    borderColor: "#22c55e",
    backgroundColor: "#f0fdf4",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    resizeMode: "contain",
  },
  avatarButtonsRow: {
    marginTop: 20,
    flexDirection: "row",
    justifyContent: "center",
  },
  avatarButton: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 12,
    minWidth: 120,
    alignItems: "center",
    marginHorizontal: 6,
  },
  avatarButtonPrimary: {
    backgroundColor: "#f87171",
  },
  avatarButtonSecondary: {
    backgroundColor: "#e5e7eb",
  },
  avatarButtonSecondaryEnabled: {
    backgroundColor: "#22c55e",
  },
  avatarButtonTextPrimary: {
    color: "#fff",
    fontWeight: "700",
  },
  avatarButtonTextSecondary: {
    color: "#4b5563",
    fontWeight: "700",
  },
  avatarButtonTextSecondaryEnabled: {
    color: "#fff",
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  mediationLockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  mediationLockCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  mediationLockTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  mediationLockSubtitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    textAlign: "center",
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 10,
    color: "#111827",
  },
  modalLine: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    textAlign: "center",
    marginBottom: 6,
  },
  modalOwl: {
    width: 120,
    height: 140,
    marginTop: 10,
  },
  statsCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: "stretch",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 8,
  },
  statsFullScreenContainer: {
    flex: 1,
    paddingHorizontal: 0,
    paddingVertical: 0,
    backgroundColor: "#fff",
  },
  statsList: {
    marginTop: 10,
    maxHeight: 300,
  },
  statsRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  statsRowTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  statsRowText: {
    fontSize: 14,
    color: "#374151",
  },
  completeButton: {
    backgroundColor: "#2E7D32",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  completeButtonRaised: {
    transform: [{ translateY: -2 }],
  },
  completeButtonOutlined: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  completeButtonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
