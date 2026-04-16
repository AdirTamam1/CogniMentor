import { useState } from "react";
import { AVATARS } from "../../packages/constants";
import {
  AppScreen,
  ExerciseMetrics,
  Exercise as ExerciseType,
  PasswordResetIdentity,
  User,
} from "../../packages/types";
import { FWIExerciseApiRecord, ResearchDashboardPayload } from "../router/appShared";

export const useAppState = () => {
  const [screen, setScreen] = useState<AppScreen>(AppScreen.Login);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loginError, setLoginError] = useState("");
  const [loginErrorCode, setLoginErrorCode] = useState<string | null>(null);
  const [passwordResetIdentity, setPasswordResetIdentity] =
    useState<PasswordResetIdentity | null>(null);
  const [authBootstrapping, setAuthBootstrapping] = useState(true);
  const [demoIndex, setDemoIndex] = useState(0);
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [userMetrics, setUserMetrics] = useState<Record<string, ExerciseMetrics[]>>({});
  const [demoCongratsVisible, setDemoCongratsVisible] = useState(false);
  const [demoCountdown, setDemoCountdown] = useState(5);
  const [finalDemoVisible, setFinalDemoVisible] = useState(false);
  const [sessionCompleteVisible, setSessionCompleteVisible] = useState(false);
  const [allSessionsCompleteVisible, setAllSessionsCompleteVisible] = useState(false);
  const [statsVisible, setStatsVisible] = useState(false);
  const [researcherMetricsVisible, setResearcherMetricsVisible] = useState(false);
  const [researcherMetrics, setResearcherMetrics] = useState<Record<string, ExerciseMetrics[]>>({});
  const [selectedResearcherId, setSelectedResearcherId] = useState<string | null>(null);
  const [selectedResearcherJsonVisible, setSelectedResearcherJsonVisible] = useState(false);
  const [researchDashboardPayload, setResearchDashboardPayload] =
    useState<ResearchDashboardPayload | null>(null);
  const [extraExercises, setExtraExercises] = useState<ExerciseType[]>([]);
  const [serverParticipants, setServerParticipants] = useState<User[]>([]);
  const [serverSystemUsers, setServerSystemUsers] = useState<User[]>([]);
  const [serverAvatars, setServerAvatars] = useState<Array<{ id: string; src: string }>>(AVATARS);
  const [apiExercise, setApiExercise] = useState<ExerciseType | null>(null);
  const [avatarDraftId, setAvatarDraftId] = useState<string | null>(null);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [fwiExercises, setFwiExercises] = useState<FWIExerciseApiRecord[]>([]);
  const [mediationLockActive, setMediationLockActive] = useState(false);
  const [manageParticipantsBackScreen, setManageParticipantsBackScreen] =
    useState<AppScreen>(AppScreen.ResearcherDashboard);

  return {
    screen, setScreen,
    currentUser, setCurrentUser,
    authToken, setAuthToken,
    loginError, setLoginError,
    loginErrorCode, setLoginErrorCode,
    passwordResetIdentity, setPasswordResetIdentity,
    authBootstrapping, setAuthBootstrapping,
    demoIndex, setDemoIndex,
    practiceIndex, setPracticeIndex,
    userMetrics, setUserMetrics,
    demoCongratsVisible, setDemoCongratsVisible,
    demoCountdown, setDemoCountdown,
    finalDemoVisible, setFinalDemoVisible,
    sessionCompleteVisible, setSessionCompleteVisible,
    allSessionsCompleteVisible, setAllSessionsCompleteVisible,
    statsVisible, setStatsVisible,
    researcherMetricsVisible, setResearcherMetricsVisible,
    researcherMetrics, setResearcherMetrics,
    selectedResearcherId, setSelectedResearcherId,
    selectedResearcherJsonVisible, setSelectedResearcherJsonVisible,
    researchDashboardPayload, setResearchDashboardPayload,
    extraExercises, setExtraExercises,
    serverParticipants, setServerParticipants,
    serverSystemUsers, setServerSystemUsers,
    serverAvatars, setServerAvatars,
    apiExercise, setApiExercise,
    avatarDraftId, setAvatarDraftId,
    avatarSaving, setAvatarSaving,
    fwiExercises, setFwiExercises,
    mediationLockActive, setMediationLockActive,
    manageParticipantsBackScreen, setManageParticipantsBackScreen,
  };
};

export default useAppState;
