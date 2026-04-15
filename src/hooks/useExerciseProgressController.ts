import { advanceParticipantWithToken, fetchExerciseBySessionStep } from "../services/participantService";
import { User } from "../../packages/types";

type Params = {
  currentUser: User | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  setServerParticipants: React.Dispatch<React.SetStateAction<User[]>>;
  setApiExercise: React.Dispatch<any>;
  setSessionCompleteVisible: React.Dispatch<React.SetStateAction<boolean>>;
  getAuthToken: () => Promise<string | null>;
};

export const useExerciseProgressController = ({
  currentUser,
  setCurrentUser,
  setServerParticipants,
  setApiExercise,
  setSessionCompleteVisible,
  getAuthToken,
}: Params) => {
  const handlePracticeComplete = async () => {
    if (!currentUser) return;

    const participantId = String(currentUser.participantId ?? "").trim();
    if (!participantId) {
      console.warn("Missing participantId for advance flow");
      return;
    }

    const previousSession = Number(currentUser.currentSession ?? 1);

    try {
      const token = await getAuthToken();
      if (!token) return;

      const advanced = await advanceParticipantWithToken(token, participantId);
      const nextSession = Number(advanced.currentSession ?? 1);
      const nextStep = Number(advanced.currentStep ?? 1);

      setCurrentUser((prev) =>
        prev ? { ...prev, currentSession: nextSession, currentStep: nextStep } : prev,
      );
      setServerParticipants((prev) =>
        prev.map((participant) =>
          String(participant.participantId ?? "") === participantId
            ? { ...participant, currentSession: nextSession, currentStep: nextStep }
            : participant,
        ),
      );

      if (nextSession > previousSession) {
        setSessionCompleteVisible(true);
        return;
      }

      try {
        const nextExercise = await fetchExerciseBySessionStep(nextSession, nextStep);
        setApiExercise(nextExercise);
      } catch (error) {
        if ((error as { status?: number })?.status === 404) {
          setSessionCompleteVisible(true);
          return;
        }
        throw error;
      }
    } catch (error) {
      console.warn("Failed to advance participant and load next exercise", error);
    }
  };

  return { handlePracticeComplete };
};

export default useExerciseProgressController;
