import React from "react";
import { StatusBar, View } from "react-native";
import ParticipantJsonModal from "../../components/ParticipantJsonModal";
import { ResearcherStatisticsDashboard } from "../../components/ResearcherStatisticsDashboard";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { AppScreen } from "../../../packages/types";
import { participants } from "../../../packages/constants";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function ResearcherStatisticsDashboardRoute() {
  const app = useAppSession();

  React.useEffect(() => {
    if (!app.currentUser || app.currentUser.type !== "researcher") {
      app.setScreen(AppScreen.Login);
    }
  }, [app.currentUser, app.setScreen]);

  if (app.authBootstrapping) {
    return <LoadingScreen message="Loading session..." />;
  }

  if (!app.currentUser || app.currentUser.type !== "researcher") {
    return <LoadingScreen message="Redirecting..." />;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.statsFullScreenContainer}>
        <ResearcherStatisticsDashboard
          user={app.currentUser}
          participants={participants}
          metricsByParticipant={app.researcherMetrics}
          onExecuteSqlQuery={app.researcherDashboard.executeSqlQuery}
          onUploadJsonToCollection={app.researcherDashboard.uploadJsonToCollection}
          onExportCollection={app.researcherDashboard.exportCollection}
          analysisSummary={app.researchDashboardPayload?.analysisSummary}
          pipelineReport={app.researchDashboardPayload}
          onRefreshDashboardData={async () => {
            const payload = await app.researcherDashboard.refreshDashboardData();
            return {
              analysisSummary: payload?.analysisSummary ?? null,
              pipelineReport: payload ?? null,
            };
          }}
          onBackToResearcherHome={() => {
            app.setResearcherMetricsVisible(false);
            app.setScreen(AppScreen.ResearcherDashboard);
          }}
          onViewParticipantJson={(participantId) => {
            app.setSelectedResearcherId(participantId);
            app.setSelectedResearcherJsonVisible(true);
          }}
        />
      </View>
      <ParticipantJsonModal
        visible={app.selectedResearcherJsonVisible}
        selectedResearcherId={app.selectedResearcherId}
        researcherMetrics={app.researcherMetrics}
        onClose={() => app.setSelectedResearcherJsonVisible(false)}
      />
    </View>
  );
}
