import Constants from "expo-constants";
import { Platform } from "react-native";
import {
  getAvatarImageUriFromSource,
  normalizeAvatarId,
  normalizeAvatarRecords,
} from "../../packages/avatarHelpers";
export type {
  FWIExerciseApiRecord,
  MongoCollectionExportResult,
  MongoSqlResult,
  MongoUploadResult,
  ResearchDashboardPayload,
} from "./researchTypes";
import { AppScreen, BoardState, Group, User } from "../../packages/types";

export type ApiError = Error & { status?: number };

export type MediationStatusPayload = {
  isActive?: boolean;
  applies?: boolean;
};

export type MediationWindowPayload = {
  mediationCount?: number;
  mediationDurationMs?: number;
};

export type ParsedStageUploadPayload = {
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

export type UploadImageInput = Blob | { uri: string; name: string; type: string };

const normalizeBoardState = (raw: any): BoardState => {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  return raw as BoardState;
};

export const extractParsedBoards = (payload: ParsedStageUploadPayload) => {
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

export const getErrorStatus = (error: unknown): number | undefined => {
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

export const isMediationEligibleParticipant = (user: User | null) =>
  Boolean(
    user &&
      user.group === Group.Mediated &&
      user.status === "Active" &&
      String(user.participantId ?? "").trim(),
  );

export const isMediatedGroupParticipant = (user: User | null) =>
  Boolean(
    user &&
      user.group === Group.Mediated &&
      String(user.participantId ?? "").trim(),
  );

export const normalizeUserFromApi = (raw: any): User => ({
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
  updatedPassword: raw?.updatedPassword
    ? String(raw.updatedPassword)
    : undefined,
  email: raw?.email,
  mobileNumber: raw?.mobileNumber ?? raw?.mobile,
});

export const normalizeParticipantFromApi = (raw: any): User => ({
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

export const API_BASE_URL = getApiBaseUrl();
export const researchAnalysisSummary: {
  generatedAt?: string;
  variableMapping?: Array<{
    requestedVariable?: string;
    mappedField?: string;
    source?: string;
    status?: string;
  }>;
  tests?: Array<{
    name?: string;
    status?: string;
    note?: string;
  }>;
} = {
  generatedAt: undefined,
  variableMapping: [],
  tests: [],
};

export const getAvatarImageUri = (avatar: { id: string; src: string }, fallbackUri: (avatarId?: string) => string) => {
  const source = getAvatarImageUriFromSource(avatar?.src);
  if (source) {
    return source;
  }
  return fallbackUri(avatar.id);
};

export const normalizeFetchedAvatars = (avatars: any[], fallback: Array<{ id: string; src: string }>) => {
  const normalized = normalizeAvatarRecords(avatars);
  return normalized.length > 0 ? normalized : fallback;
};

export const getScreenTitle = (screen: AppScreen) => {
  switch (screen) {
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
      return "אימות מתאמן";
    case AppScreen.ResearcherDashboard:
      return "דשבורד חוקר";
    case AppScreen.ResearcherStatisticsDashboard:
      return "Research Dashboard";
    case AppScreen.FWIHeb:
      return "אתגר הצורות";
    case AppScreen.FidelityIntervention:
      return "Fidelity Of Intervention";
    case AppScreen.Dashboard:
    default:
      return "מסך ראשי";
  }
};
