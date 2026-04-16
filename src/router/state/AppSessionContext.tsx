import React from "react";
import { usePathname, useRootNavigationState, useRouter } from "expo-router";
import { AppScreen } from "../../../packages/types";
import useAdminController from "../../hooks/useAdminController";
import useAppEffects from "../../hooks/useAppEffects";
import useAppState from "../../hooks/useAppState";
import useAssessmentController from "../../hooks/useAssessmentController";
import useExerciseProgressController from "../../hooks/useExerciseProgressController";
import useMetricsController from "../../hooks/useMetricsController";
import useNavigationController from "../../hooks/useNavigationController";
import useParticipantController from "../../hooks/useParticipantController";
import useResearcherDashboardController from "../../hooks/useResearcherDashboardController";
import useSessionController from "../../hooks/useSessionController";

const normalizePath = (path: string) => {
  if (path.length > 1 && path.endsWith("/")) {
    return path.slice(0, -1);
  }
  return path;
};

export const screenToPath = (screen: AppScreen) => {
  switch (screen) {
    case AppScreen.Login:
      return "/login";
    case AppScreen.ParticipantEntry:
      return "/participant-entry";
    case AppScreen.Dashboard:
      return "/student-dashboard";
    case AppScreen.ExerciseDemo:
      return "/exercise-demo";
    case AppScreen.ExerciseTraining:
      return "/exercise-training";
    case AppScreen.ExerciseMediated:
      return "/exercise-mediated";
    case AppScreen.EmotionGauge:
      return "/emotion-gauge";
    case AppScreen.ResearcherDashboard:
      return "/researcher-dashboard";
    case AppScreen.ResearcherStatisticsDashboard:
      return "/researcher-statistics-dashboard";
    case AppScreen.ManageParticipants:
      return "/manage-participants";
    case AppScreen.ManageSystemUsers:
      return "/manage-system-users";
    case AppScreen.AvatarSelection:
      return "/avatar-selection";
    case AppScreen.AddExercise:
      return "/add-exercise";
    case AppScreen.FWIHeb:
      return "/fwi-heb";
    case AppScreen.FidelityIntervention:
      return "/fidelity-intervention";
    default:
      return "/login";
  }
};

export const pathToScreen = (path: string): AppScreen | null => {
  switch (normalizePath(path)) {
    case "/":
    case "/login":
    case "/update-password":
      return AppScreen.Login;
    case "/participant-entry":
      return AppScreen.ParticipantEntry;
    case "/student-dashboard":
      return AppScreen.Dashboard;
    case "/exercise-demo":
      return AppScreen.ExerciseDemo;
    case "/exercise-training":
      return AppScreen.ExerciseTraining;
    case "/exercise-mediated":
      return AppScreen.ExerciseMediated;
    case "/emotion-gauge":
      return AppScreen.EmotionGauge;
    case "/researcher-dashboard":
      return AppScreen.ResearcherDashboard;
    case "/researcher-statistics-dashboard":
      return AppScreen.ResearcherStatisticsDashboard;
    case "/manage-participants":
      return AppScreen.ManageParticipants;
    case "/manage-system-users":
      return AppScreen.ManageSystemUsers;
    case "/avatar-selection":
      return AppScreen.AvatarSelection;
    case "/add-exercise":
      return AppScreen.AddExercise;
    case "/fwi-heb":
      return AppScreen.FWIHeb;
    case "/fidelity-intervention":
      return AppScreen.FidelityIntervention;
    default:
      return null;
  }
};

const useAppSessionValue = () => {
  const router = useRouter();
  const pathname = usePathname();
  const rootNavigationState = useRootNavigationState();
  const normalizedPath = normalizePath(pathname || "/");
  const state = useAppState();
  const pendingPathRef = React.useRef<string | null>(null);

  const setScreenWithRoute = React.useCallback(
    (nextScreen: React.SetStateAction<AppScreen>) => {
      state.setScreen((prevScreen) => {
        const resolvedScreen =
          typeof nextScreen === "function"
            ? (nextScreen as (prevState: AppScreen) => AppScreen)(prevScreen)
            : nextScreen;

        // Keep navigation side-effects out of this updater to avoid setState during render warnings.
        pendingPathRef.current = screenToPath(resolvedScreen);

        return resolvedScreen;
      });
    },
    [state.setScreen],
  );

  React.useEffect(() => {
    if (!rootNavigationState?.key) {
      return;
    }

    const pendingPath = pendingPathRef.current;

    if (pendingPath) {
      if (normalizedPath !== pendingPath) {
        router.replace(pendingPath as any);
        return;
      }

      pendingPathRef.current = null;
      const pendingScreen = pathToScreen(pendingPath);
      if (pendingScreen !== null && pendingScreen !== state.screen) {
        state.setScreen(pendingScreen);
      }
      return;
    }

    const screenFromRoute = pathToScreen(normalizedPath);

    if (screenFromRoute === null) {
      const fallbackPath = screenToPath(state.screen);
      if (normalizedPath !== fallbackPath) {
        router.replace(fallbackPath as any);
      }
      return;
    }

    if (screenFromRoute !== state.screen) {
      state.setScreen(screenFromRoute);
    }
  }, [normalizedPath, rootNavigationState?.key, router, state.screen, state.setScreen]);

  const sessionState = React.useMemo(
    () => ({
      ...state,
      setScreen: setScreenWithRoute,
    }),
    [state, setScreenWithRoute],
  );

  const {
    clearAuthSession,
    getAuthToken,
    handleLogin,
  } = useSessionController(sessionState);

  const admin = useAdminController({
    currentUser: state.currentUser,
    setCurrentUser: state.setCurrentUser,
    setServerParticipants: state.setServerParticipants,
    setServerSystemUsers: state.setServerSystemUsers,
    setScreen: setScreenWithRoute,
    clearAuthSession,
    getAuthToken,
  });

  const participant = useParticipantController({
    currentUser: state.currentUser,
    serverParticipants: state.serverParticipants,
    setCurrentUser: state.setCurrentUser,
    setServerParticipants: state.setServerParticipants,
    setServerAvatars: state.setServerAvatars,
    setAvatarDraftId: state.setAvatarDraftId,
    setAvatarSaving: state.setAvatarSaving,
    setScreen: setScreenWithRoute,
    setStatsVisible: state.setStatsVisible,
    getAuthToken,
  });

  const metrics = useMetricsController({
    currentUser: state.currentUser,
    extraExercises: state.extraExercises,
    userMetrics: state.userMetrics,
    setUserMetrics: state.setUserMetrics,
    setExtraExercises: state.setExtraExercises,
    setResearcherMetrics: state.setResearcherMetrics,
    setResearchDashboardPayload: state.setResearchDashboardPayload,
    setResearcherMetricsVisible: state.setResearcherMetricsVisible,
    setScreen: setScreenWithRoute,
    getAuthToken,
  });

  const navigation = useNavigationController({
    currentUser: state.currentUser,
    setCurrentUser: state.setCurrentUser,
    setApiExercise: state.setApiExercise,
    setAllSessionsCompleteVisible: state.setAllSessionsCompleteVisible,
    setFwiExercises: state.setFwiExercises,
    setMediationLockActive: state.setMediationLockActive,
    setPracticeIndex: state.setPracticeIndex,
    setScreen: setScreenWithRoute,
    leaveParticipantEntryIfNeeded: participant.leaveParticipantEntryIfNeeded,
    loadUserProgress: metrics.loadUserProgress,
  });

  const assessment = useAssessmentController({
    currentUser: state.currentUser,
    setScreen: setScreenWithRoute,
    getAuthToken,
    clearTeacherLastSubgroup: participant.clearTeacherLastSubgroup,
  });

  const exerciseProgress = useExerciseProgressController({
    currentUser: state.currentUser,
    setCurrentUser: state.setCurrentUser,
    setServerParticipants: state.setServerParticipants,
    setApiExercise: state.setApiExercise,
    setSessionCompleteVisible: state.setSessionCompleteVisible,
    getAuthToken,
  });

  const researcherDashboard = useResearcherDashboardController({
    setResearchDashboardPayload: state.setResearchDashboardPayload,
    setResearcherMetricsVisible: state.setResearcherMetricsVisible,
    getAuthToken,
  });

  useAppEffects({
    screen: state.screen,
    currentUser: state.currentUser,
    demoCongratsVisible: state.demoCongratsVisible,
    finalDemoVisible: state.finalDemoVisible,
    sessionCompleteVisible: state.sessionCompleteVisible,
    allSessionsCompleteVisible: state.allSessionsCompleteVisible,
    setDemoCountdown: state.setDemoCountdown,
    setDemoCongratsVisible: state.setDemoCongratsVisible,
    setDemoIndex: state.setDemoIndex,
    setFinalDemoVisible: state.setFinalDemoVisible,
    setSessionCompleteVisible: state.setSessionCompleteVisible,
    setAllSessionsCompleteVisible: state.setAllSessionsCompleteVisible,
    setPracticeIndex: state.setPracticeIndex,
    setScreen: setScreenWithRoute,
    setApiExercise: state.setApiExercise,
    setServerAvatars: state.setServerAvatars,
    setMediationLockActive: state.setMediationLockActive,
    getAuthToken,
  });

  const handleLogout = React.useCallback(async () => {
    await participant.leaveParticipantEntryIfNeeded(state.currentUser);
    state.setCurrentUser(null);
    state.setServerParticipants([]);
    state.setServerSystemUsers([]);
    state.setApiExercise(null);
    state.setMediationLockActive(false);
    state.setManageParticipantsBackScreen(AppScreen.ResearcherDashboard);
    setScreenWithRoute(AppScreen.Login);
    state.setLoginError("");
    state.setLoginErrorCode(null);
    state.setPasswordResetIdentity(null);
    state.setStatsVisible(false);
    await clearAuthSession();
  }, [clearAuthSession, participant, setScreenWithRoute, state]);

  return {
    ...state,
    setScreen: setScreenWithRoute,
    clearAuthSession,
    getAuthToken,
    handleLogin,
    handleLogout,
    admin,
    participant,
    metrics,
    navigation,
    assessment,
    exerciseProgress,
    researcherDashboard,
  };
};

type AppSessionContextValue = ReturnType<typeof useAppSessionValue>;

const AppSessionContext = React.createContext<AppSessionContextValue | null>(null);

export const AppSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = useAppSessionValue();
  return <AppSessionContext.Provider value={value}>{children}</AppSessionContext.Provider>;
};

export const useAppSession = () => {
  const context = React.useContext(AppSessionContext);
  if (!context) {
    throw new Error("useAppSession must be used inside AppSessionProvider");
  }
  return context;
};
