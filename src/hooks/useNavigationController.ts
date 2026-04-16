import { getErrorStatus } from "../router/appShared";
import { fetchFwiExercises } from "../services/exerciseService";
import { fetchExerciseBySessionStep } from "../services/participantService";
import { AppScreen, Group, User } from "../../packages/types";

type Params = {
  currentUser: User | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  setApiExercise: React.Dispatch<any>;
  setAllSessionsCompleteVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setFwiExercises: React.Dispatch<React.SetStateAction<any[]>>;
  setMediationLockActive: React.Dispatch<React.SetStateAction<boolean>>;
  setPracticeIndex: React.Dispatch<React.SetStateAction<number>>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  leaveParticipantEntryIfNeeded: (participant: User | null) => Promise<void>;
  loadUserProgress: (
    userId: string,
  ) => Promise<{ sessionCount: number; stepIndex: number } | null>;
};

export const useNavigationController = ({
  currentUser,
  setCurrentUser,
  setApiExercise,
  setAllSessionsCompleteVisible,
  setFwiExercises,
  setMediationLockActive,
  setPracticeIndex,
  setScreen,
  leaveParticipantEntryIfNeeded,
  loadUserProgress,
}: Params) => {
  const handleNavigate = async (target: AppScreen) => {
    if (target === AppScreen.ParticipantEntry) {
      await leaveParticipantEntryIfNeeded(currentUser);
      setMediationLockActive(false);
    }

    if (target === AppScreen.ExerciseMediated) {
      if (!currentUser || currentUser.group !== Group.Mediated) return;
    }

    if (target === AppScreen.ExerciseTraining) {
      if (!currentUser || currentUser.group !== Group.Training) return;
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
        if (getErrorStatus(error) === 404) {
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

    if (
      (target === AppScreen.ExerciseTraining ||
        target === AppScreen.ExerciseMediated) &&
      currentUser
    ) {
      const progress = await loadUserProgress(currentUser.id);
      if (progress) {
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                sessionCount: progress.sessionCount,
                practiceIndex: progress.stepIndex || 0,
              }
            : prev,
        );
        setPracticeIndex(progress.stepIndex || 0);
      } else {
        setPracticeIndex(currentUser.practiceIndex ?? 0);
      }
    }

    setScreen(target);
  };

  return { handleNavigate };
};

export default useNavigationController;
