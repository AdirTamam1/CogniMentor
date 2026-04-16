import { useEffect } from "react";
import { AVATARS } from "../../packages/constants";
import { isMediationEligibleParticipant } from "../router/appShared";
import { fetchMediationStatusWithToken } from "../services/mediationService";
import { fetchAvatars } from "../services/participantService";
import { AppScreen, User } from "../../packages/types";

type Params = {
  screen: AppScreen;
  currentUser: User | null;
  demoCongratsVisible: boolean;
  finalDemoVisible: boolean;
  sessionCompleteVisible: boolean;
  allSessionsCompleteVisible: boolean;
  setDemoCountdown: React.Dispatch<React.SetStateAction<number>>;
  setDemoCongratsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setDemoIndex: React.Dispatch<React.SetStateAction<number>>;
  setFinalDemoVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setSessionCompleteVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setAllSessionsCompleteVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setPracticeIndex: React.Dispatch<React.SetStateAction<number>>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  setApiExercise: React.Dispatch<any>;
  setServerAvatars: React.Dispatch<
    React.SetStateAction<Array<{ id: string; src: string }>>
  >;
  setMediationLockActive: React.Dispatch<React.SetStateAction<boolean>>;
  getAuthToken: () => Promise<string | null>;
};

export const useAppEffects = ({
  screen,
  currentUser,
  demoCongratsVisible,
  finalDemoVisible,
  sessionCompleteVisible,
  allSessionsCompleteVisible,
  setDemoCountdown,
  setDemoCongratsVisible,
  setDemoIndex,
  setFinalDemoVisible,
  setSessionCompleteVisible,
  setAllSessionsCompleteVisible,
  setPracticeIndex,
  setScreen,
  setApiExercise,
  setServerAvatars,
  setMediationLockActive,
  getAuthToken,
}: Params) => {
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
    if (
      screen !== AppScreen.AvatarSelection &&
      screen !== AppScreen.ParticipantEntry
    ) {
      return;
    }

    let isMounted = true;

    const loadAvatars = async () => {
      const avatars = await fetchAvatars(AVATARS);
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
        const token = await getAuthToken();
        if (!token || cancelled) {
          if (!cancelled) setMediationLockActive(false);
          return;
        }

        const status = await fetchMediationStatusWithToken(token, participantId);
        if (!cancelled) {
          setMediationLockActive(Boolean(status.applies && status.isActive));
        }
      } catch {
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

  useEffect(() => {
    if (
      screen === AppScreen.ExerciseTraining ||
      screen === AppScreen.ExerciseMediated
    ) {
      setPracticeIndex(0);
    }
  }, [screen]);
};

export default useAppEffects;
