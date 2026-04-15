import React, { useEffect, useState } from "react";
import { SafeAreaView, StatusBar, View } from "react-native";
import { Login } from "../components/Login";
import ManageParticipants from "../components/ManageParticipants";
import ManageSystemUsers from "../components/ManageSystemUsers";
import ParticipantJsonModal from "../components/ParticipantJsonModal";
import { Researcher } from "../components/Researcher";
import { ResearcherStatisticsDashboard } from "../components/ResearcherStatisticsDashboard";
import { appStyles as styles } from "../App.styles";
import { researchAnalysisSummary } from "../app/appShared";
import { AppScreen, ExerciseMetrics, LoginRequest, User } from "../../packages/types";

type Props = {
  screen: AppScreen;
  currentUser: User | null;
  loginError: string;
  serverParticipants: User[];
  serverSystemUsers: User[];
  systemUsers: User[];
  participants: User[];
  researcherMetricsVisible: boolean;
  researcherMetrics: Record<string, ExerciseMetrics[]>;
  selectedResearcherId: string | null;
  selectedResearcherJsonVisible: boolean;
  researchDashboardPayload: any;
  onLogin: (request: LoginRequest) => Promise<void>;
  onCreateParticipant: (body: any) => Promise<any>;
  onUpdateParticipant: (id: string, body: any) => Promise<any>;
  onDeleteParticipant: (id: string) => Promise<void>;
  onCreateSystemUser: (body: any) => Promise<any>;
  onUpdateSystemUser: (id: string, body: any) => Promise<any>;
  onDeleteSystemUser: (id: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onLoadMetricsAndShow: () => Promise<void>;
  onOpenManageParticipants: () => Promise<void>;
  onOpenManageUsers: () => Promise<void>;
  onOpenAddExercises: () => void;
  onGoParticipantEntry: () => void;
  onBackToResearcherHome: () => void;
  onBackFromManageParticipants: () => void;
  onRefreshDashboardData: () => Promise<any>;
  onExecuteSqlQuery: (sql: string) => Promise<any>;
  onUploadJsonToCollection: (collection: string, payload: any) => Promise<any>;
  onExportCollection: (collection: string) => Promise<any>;
  setResearcherMetricsVisible: (visible: boolean) => void;
  setSelectedResearcherId: (id: string | null) => void;
  setSelectedResearcherJsonVisible: (visible: boolean) => void;
};

export const ResearcherScreens: React.FC<Props> = ({
  screen,
  currentUser,
  loginError,
  serverParticipants,
  serverSystemUsers,
  systemUsers,
  participants,
  researcherMetricsVisible,
  researcherMetrics,
  selectedResearcherId,
  selectedResearcherJsonVisible,
  researchDashboardPayload,
  onLogin,
  onCreateParticipant,
  onUpdateParticipant,
  onDeleteParticipant,
  onCreateSystemUser,
  onUpdateSystemUser,
  onDeleteSystemUser,
  onLogout,
  onLoadMetricsAndShow,
  onOpenManageParticipants,
  onOpenManageUsers,
  onOpenAddExercises,
  onGoParticipantEntry,
  onBackToResearcherHome,
  onBackFromManageParticipants,
  onRefreshDashboardData,
  onExecuteSqlQuery,
  onUploadJsonToCollection,
  onExportCollection,
  setResearcherMetricsVisible,
  setSelectedResearcherId,
  setSelectedResearcherJsonVisible,
}) => {
  const [fallbackAnalysisSummary, setFallbackAnalysisSummary] = useState<any>(
    researchAnalysisSummary,
  );

  useEffect(() => {
    let cancelled = false;

    const ensureAnalysisSummary = async () => {
      if (!researcherMetricsVisible) return;
      if (researchDashboardPayload?.analysisSummary) return;

      try {
        const payload = await onRefreshDashboardData();
        if (!cancelled && payload?.analysisSummary) {
          setFallbackAnalysisSummary(payload.analysisSummary);
        }
      } catch (error) {
        console.warn("Failed to refresh analysis summary", error);
      }
    };

    void ensureAnalysisSummary();

    return () => {
      cancelled = true;
    };
  }, [researcherMetricsVisible, researchDashboardPayload?.analysisSummary, onRefreshDashboardData]);

  if (screen === AppScreen.Login) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <Login onLogin={onLogin} errorMessage={loginError} />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ManageParticipants) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ManageParticipants
          user={currentUser!}
          participants={currentUser?.type === "researcher" ? serverParticipants : participants}
          onCreateParticipant={onCreateParticipant}
          onUpdateParticipant={onUpdateParticipant}
          onDeleteParticipant={onDeleteParticipant}
          onBack={onBackFromManageParticipants}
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
          onCreateSystemUser={onCreateSystemUser}
          onUpdateSystemUser={onUpdateSystemUser}
          onDeleteSystemUser={onDeleteSystemUser}
          onBack={onBackToResearcherHome}
        />
      </SafeAreaView>
    );
  }

  if (screen !== AppScreen.ResearcherDashboard) {
    return null;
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
            onExecuteSqlQuery={onExecuteSqlQuery}
            onUploadJsonToCollection={onUploadJsonToCollection}
            onExportCollection={onExportCollection}
            analysisSummary={researchDashboardPayload?.analysisSummary ?? fallbackAnalysisSummary}
            pipelineReport={researchDashboardPayload}
            onRefreshDashboardData={onRefreshDashboardData}
            onBackToResearcherHome={() => setResearcherMetricsVisible(false)}
            onViewParticipantJson={(participantId) => {
              setSelectedResearcherId(participantId);
              setSelectedResearcherJsonVisible(true);
            }}
          />
        </View>
        <ParticipantJsonModal
          visible={selectedResearcherJsonVisible}
          selectedResearcherId={selectedResearcherId}
          researcherMetrics={researcherMetrics}
          onClose={() => setSelectedResearcherJsonVisible(false)}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <Researcher
        user={currentUser!}
        onLogout={onLogout}
        onShowStats={() => void onLoadMetricsAndShow()}
        onHome={onBackToResearcherHome}
        onAddExercises={onOpenAddExercises}
        onManageParticipants={() => void onOpenManageParticipants()}
        onManageUsers={() => void onOpenManageUsers()}
        onParticipantEntry={onGoParticipantEntry}
      />
      <ParticipantJsonModal
        visible={selectedResearcherJsonVisible}
        selectedResearcherId={selectedResearcherId}
        researcherMetrics={researcherMetrics}
        onClose={() => setSelectedResearcherJsonVisible(false)}
      />
    </SafeAreaView>
  );
};

export default ResearcherScreens;
