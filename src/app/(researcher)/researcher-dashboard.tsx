import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import ParticipantJsonModal from "../../components/ParticipantJsonModal";
import { Researcher } from "../../components/Researcher";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function ResearcherDashboardRoute() {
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
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <Researcher
        user={app.currentUser}
        onLogout={app.handleLogout}
        onShowStats={() => {
          void (async () => {
            await app.metrics.loadAllParticipantMetricsAndShow();
            app.setScreen(AppScreen.ResearcherStatisticsDashboard);
          })();
        }}
        onHome={() => app.setScreen(AppScreen.ResearcherDashboard)}
        onAddExercises={() => app.setScreen(AppScreen.AddExercise)}
        onManageParticipants={() => {
          app.setManageParticipantsBackScreen(AppScreen.ResearcherDashboard);
          void app.admin.openManageParticipantsForResearcher();
        }}
        onManageUsers={() => {
          void app.admin.openManageSystemUsersForResearcher();
        }}
        onParticipantEntry={() => {
          void app.participant.leaveParticipantEntryIfNeeded(app.currentUser);
          app.setScreen(AppScreen.ParticipantEntry);
        }}
      />
      <ParticipantJsonModal
        visible={app.selectedResearcherJsonVisible}
        selectedResearcherId={app.selectedResearcherId}
        researcherMetrics={app.researcherMetrics}
        onClose={() => app.setSelectedResearcherJsonVisible(false)}
      />
    </SafeAreaView>
  );
}
