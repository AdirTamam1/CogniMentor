import React from "react";
import { requestExerciseAiHint, fetchExerciseSessionStepPairs, generateExerciseFromImage, generateExerciseWithAI } from "../services/exerciseService";
import { fetchExerciseBySessionStep } from "../services/participantService";
import { AppScreen } from "../../packages/types";
import { participants, systemUsers } from "../../packages/constants";
import useAppState from "../hooks/useAppState";
import useSessionController from "../hooks/useSessionController";
import useAppEffects from "../hooks/useAppEffects";
import useAdminController from "../hooks/useAdminController";
import useParticipantController from "../hooks/useParticipantController";
import useMetricsController from "../hooks/useMetricsController";
import useNavigationController from "../hooks/useNavigationController";
import useAssessmentController from "../hooks/useAssessmentController";
import useExerciseProgressController from "../hooks/useExerciseProgressController";
import useResearcherDashboardController from "../hooks/useResearcherDashboardController";
import LoadingScreen from "./LoadingScreen";
import ResearcherScreens from "./ResearcherScreens";
import ParticipantScreens from "./ParticipantScreens";
import ExerciseScreens from "./ExerciseScreens";
import DashboardScreen from "./DashboardScreen";

export default function AppRootController() {
  const state = useAppState();
  const {
    clearAuthSession,
    getAuthToken,
    handleLogin,
  } = useSessionController(state);

  const admin = useAdminController({
    currentUser: state.currentUser,
    setCurrentUser: state.setCurrentUser,
    setServerParticipants: state.setServerParticipants,
    setServerSystemUsers: state.setServerSystemUsers,
    setScreen: state.setScreen,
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
    setScreen: state.setScreen,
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
    setScreen: state.setScreen,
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
    setScreen: state.setScreen,
    leaveParticipantEntryIfNeeded: participant.leaveParticipantEntryIfNeeded,
    loadUserProgress: metrics.loadUserProgress,
  });

  const assessment = useAssessmentController({
    currentUser: state.currentUser,
    setScreen: state.setScreen,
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
    setScreen: state.setScreen,
    setApiExercise: state.setApiExercise,
    setServerAvatars: state.setServerAvatars,
    setMediationLockActive: state.setMediationLockActive,
    getAuthToken,
  });

  const handleLogout = async () => {
    await participant.leaveParticipantEntryIfNeeded(state.currentUser);
    state.setCurrentUser(null);
    state.setServerParticipants([]);
    state.setServerSystemUsers([]);
    state.setApiExercise(null);
    state.setMediationLockActive(false);
    state.setManageParticipantsBackScreen(AppScreen.ResearcherDashboard);
    state.setScreen(AppScreen.Login);
    state.setLoginError("");
    state.setStatsVisible(false);
    await clearAuthSession();
  };

  if (state.authBootstrapping) {
    return <LoadingScreen message="Loading session..." />;
  }

  const researcherScreens = (
    <ResearcherScreens
      screen={state.screen}
      currentUser={state.currentUser}
      loginError={state.loginError}
      serverParticipants={state.serverParticipants}
      serverSystemUsers={state.serverSystemUsers}
      systemUsers={systemUsers}
      participants={participants}
      researcherMetricsVisible={state.researcherMetricsVisible}
      researcherMetrics={state.researcherMetrics}
      selectedResearcherId={state.selectedResearcherId}
      selectedResearcherJsonVisible={state.selectedResearcherJsonVisible}
      researchDashboardPayload={state.researchDashboardPayload}
      onLogin={handleLogin}
      onCreateParticipant={admin.handleParticipantCreate}
      onUpdateParticipant={admin.handleParticipantUpdate}
      onDeleteParticipant={admin.handleParticipantDelete}
      onCreateSystemUser={admin.handleSystemUserCreate}
      onUpdateSystemUser={admin.handleSystemUserUpdate}
      onDeleteSystemUser={admin.handleSystemUserDelete}
      onLogout={handleLogout}
      onLoadMetricsAndShow={metrics.loadAllParticipantMetricsAndShow}
      onOpenManageParticipants={async () => {
        state.setManageParticipantsBackScreen(AppScreen.ResearcherDashboard);
        await admin.openManageParticipantsForResearcher();
      }}
      onOpenManageUsers={admin.openManageSystemUsersForResearcher}
      onOpenAddExercises={() => state.setScreen(AppScreen.AddExercise)}
      onGoParticipantEntry={() => {
        void participant.leaveParticipantEntryIfNeeded(state.currentUser);
        state.setScreen(AppScreen.ParticipantEntry);
      }}
      onBackToResearcherHome={() => state.setScreen(AppScreen.ResearcherDashboard)}
      onBackFromManageParticipants={() => {
        if (state.manageParticipantsBackScreen === AppScreen.ParticipantEntry) {
          state.setScreen(AppScreen.ParticipantEntry);
          return;
        }
        state.setScreen(AppScreen.ResearcherDashboard);
      }}
      onRefreshDashboardData={researcherDashboard.refreshDashboardData}
      onExecuteSqlQuery={researcherDashboard.executeSqlQuery}
      onUploadJsonToCollection={researcherDashboard.uploadJsonToCollection}
      onExportCollection={researcherDashboard.exportCollection}
      setResearcherMetricsVisible={state.setResearcherMetricsVisible}
      setSelectedResearcherId={state.setSelectedResearcherId}
      setSelectedResearcherJsonVisible={state.setSelectedResearcherJsonVisible}
    />
  );

  if (researcherScreens) {
    const researcherScreenTargets = [
      AppScreen.Login,
      AppScreen.ManageParticipants,
      AppScreen.ManageSystemUsers,
      AppScreen.ResearcherDashboard,
    ];
    if (researcherScreenTargets.includes(state.screen)) {
      return researcherScreens;
    }
  }

  const participantScreens = (
    <ParticipantScreens
      screen={state.screen}
      currentUser={state.currentUser}
      serverParticipants={state.serverParticipants}
      serverAvatars={state.serverAvatars}
      fwiExercises={state.fwiExercises}
      statsVisible={state.statsVisible}
      userMetrics={state.userMetrics}
      setScreen={state.setScreen}
      setStatsVisible={state.setStatsVisible}
      onRefreshParticipants={participant.refreshParticipantsForVerification}
      onEnterParticipant={participant.handleParticipantEnter}
      onLogout={handleLogout}
      onOpenManageParticipants={() => {
        state.setManageParticipantsBackScreen(AppScreen.ParticipantEntry);
        state.setScreen(AppScreen.ManageParticipants);
      }}
      onLoadMediationStatus={participant.loadMediationStatusForParticipant}
      onToggleMediation={participant.toggleMediationForParticipant}
      onAddExercise={metrics.addNewExercise}
      onGenerateWithAI={generateExerciseWithAI}
      onGenerateFromImage={generateExerciseFromImage}
      onLoadSessionStepPairs={fetchExerciseSessionStepPairs}
      onLoadExerciseBySessionStep={fetchExerciseBySessionStep}
      onSaveFwiQuestion={assessment.saveFwiQuestion}
      onSaveFwiSummary={assessment.saveFwiSummary}
      onSaveEmotionGauge={assessment.saveEmotionGauge}
      onSaveFidelityIntervention={assessment.saveFidelityIntervention}
    />
  );

  if (participantScreens && [
    AppScreen.ParticipantEntry,
    AppScreen.AddExercise,
    AppScreen.FWIHeb,
    AppScreen.EmotionGauge,
    AppScreen.FidelityIntervention,
  ].includes(state.screen)) {
    return participantScreens;
  }

  const exerciseScreens = (
    <ExerciseScreens
      screen={state.screen}
      currentUser={state.currentUser}
      demoIndex={state.demoIndex}
      demoCountdown={state.demoCountdown}
      practiceIndex={state.practiceIndex}
      extraExercises={state.extraExercises}
      apiExercise={state.apiExercise}
      userMetrics={state.userMetrics}
      serverAvatars={state.serverAvatars}
      demoCongratsVisible={state.demoCongratsVisible}
      finalDemoVisible={state.finalDemoVisible}
      sessionCompleteVisible={state.sessionCompleteVisible}
      statsVisible={state.statsVisible}
      mediationLockActive={state.mediationLockActive}
      setDemoIndex={state.setDemoIndex}
      setPracticeIndex={state.setPracticeIndex}
      setApiExercise={state.setApiExercise}
      setDemoCongratsVisible={state.setDemoCongratsVisible}
      setFinalDemoVisible={state.setFinalDemoVisible}
      setSessionCompleteVisible={state.setSessionCompleteVisible}
      setStatsVisible={state.setStatsVisible}
      setScreen={state.setScreen}
      onRequestHint={requestExerciseAiHint}
      onRecordMetrics={metrics.recordMetrics}
      onPracticeComplete={exerciseProgress.handlePracticeComplete}
    />
  );

  if (
    [
      AppScreen.ExerciseDemo,
      AppScreen.ExerciseTraining,
      AppScreen.ExerciseMediated,
    ].includes(state.screen)
  ) {
    return exerciseScreens;
  }

  if (!state.currentUser) {
    return <LoadingScreen message="Loading..." />;
  }

  return (
    <DashboardScreen
      currentUser={state.currentUser}
      screen={state.screen}
      serverAvatars={state.serverAvatars}
      avatarDraftId={state.avatarDraftId}
      avatarSaving={state.avatarSaving}
      statsVisible={state.statsVisible}
      allSessionsCompleteVisible={state.allSessionsCompleteVisible}
      userMetrics={state.userMetrics}
      setAvatarDraftId={state.setAvatarDraftId}
      setScreen={state.setScreen}
      setStatsVisible={state.setStatsVisible}
      onNavigate={navigation.handleNavigate}
      onLogout={handleLogout}
      onSaveAvatarSelection={participant.handleSaveAvatarSelection}
    />
  );
}
