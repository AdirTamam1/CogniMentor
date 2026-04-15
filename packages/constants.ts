import {
    CubeFace,
    EmotionState,
    Exercise,
    ExerciseItem,
    User,
} from "./types";

export const systemUsers: User[] = [];

export const participants: User[] = [];

export const AVATARS: Array<{ id: string; src: string }> = [];

export const getAvatarUri = (avatarId?: string, fallbackSeed?: string) => {
  const match = AVATARS.find((av) => av.id === avatarId)?.src;
  if (match) {
    return match.replace("/svg", "/png");
  }
  const seed = avatarId || fallbackSeed || "student";
  return `https://api.dicebear.com/7.x/avataaars/png?seed=${seed}`;
};

export const MOCK_EXERCISES: Exercise[] = [];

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
