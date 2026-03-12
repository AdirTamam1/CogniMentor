import { SERVER_MOCK_DATA } from "./serverMockData";
import {
    CubeFace,
    Diagnosis,
    EmotionState,
    Exercise,
    ExerciseItem,
    User,
} from "./types";

export const systemUsers: User[] = SERVER_MOCK_DATA.systemUsers.map((u) => ({
  id: u.id,
  firstName: u.firstName,
  lastName: u.lastName,
  password: u.password,
  type: (u as any).type || "teacher",
  gender: (u as any).gender
    ? typeof (u as any).gender === "string"
      ? (u as any).gender.toLowerCase() === "female"
        ? 2
        : 1
      : (u as any).gender
    : 1,
  group: 1,
  school: "",
  city: "",
  sessionCount: 0,
  practiceIndex: 0,
  status: u.status as "Active" | "Inactive",
  createdAt: "",
  updatedAt: "",
  email: (u as any).email ?? "",
  mobileNumber: (u as any).mobile ?? (u as any).mobileNumber ?? "",
}));

export const participants: User[] = SERVER_MOCK_DATA.participants.map(
  (u: any, idx: number) =>
    ({
      ...u,
      practiceIndex: (u as any).practiceIndex ?? 0,
      status: u.status as "Active" | "Inactive",
      diagnoses:
        (u.diagnoses as Diagnosis[]) ??
        (u.diagnosis !== undefined && u.diagnosis !== null
          ? [u.diagnosis === 1 ? Diagnosis.ADHD : Diagnosis.NONE]
          : u.diagnoses && Array.isArray(u.diagnoses)
            ? u.diagnoses
            : [Diagnosis.NONE]),
      dateOfBirth: u.dateOfBirth ?? "",
      serialId: u.serialId ?? idx + 1,
    }) as User,
);

export const AVATARS = SERVER_MOCK_DATA.avatars;

export const getAvatarUri = (avatarId?: string, fallbackSeed?: string) => {
  const match = AVATARS.find((av) => av.id === avatarId)?.src;
  if (match) {
    return match.replace("/svg", "/png");
  }
  const seed = avatarId || fallbackSeed || "student";
  return `https://api.dicebear.com/7.x/avataaars/png?seed=${seed}`;
};

export const MOCK_EXERCISES: Exercise[] = ((): Exercise[] => {
  if ((SERVER_MOCK_DATA as any).sessions) {
    // flatten sessions into ordered exercises, preserving session and step
    return (SERVER_MOCK_DATA as any).sessions.flatMap((s: any) =>
      s.exercises.map((ex: any, idx: number) => ({
        ...ex,
        boards: ex.boards as [any, any, any],
        targetBoard: ex.targetBoard as any,
        session: ex.session ?? s.sessionNumber,
        step: ex.step ?? idx + 1,
      })),
    );
  }
  return SERVER_MOCK_DATA.exercises.map((ex: any) => ({
    ...ex,
    boards: ex.boards as [any, any, any],
    targetBoard: ex.targetBoard as any,
  }));
})();

export const mockEmotion: EmotionState = 65;

export const mockExerciseItems: ExerciseItem[] = [
  { id: "e1", text: "התאם את הצורות לפי הסדר הנכון" },
  { id: "e2", text: "בחר את הכיוון הנכון לסיבוב" },
  { id: "e3", text: "השלם את הסדרה החסרה" },
];

export const mockCubeFaces: CubeFace[] = [
  { id: "f1", label: "צד אדום", emoji: "🟥" },
  { id: "f2", label: "צד כחול", emoji: "🟦" },
  { id: "f3", label: "צד ירוק", emoji: "🟩" },
  { id: "f4", label: "צד צהוב", emoji: "🟨" },
];

export const RESEARCH_PROGRESS_TARGETS = {
  recruitmentParticipants: 80,
  interventionSessionMax: 10,
} as const;
