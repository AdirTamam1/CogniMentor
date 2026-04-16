import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import { AppHeader } from "../../components/DashboardLayout";
import { EmotionGauge } from "../../components/EmotionGauge";
import StatsModal from "../../components/StatsModal";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { getScreenTitle } from "../../router/appShared";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function EmotionGaugeRoute() {
  const app = useAppSession();

  React.useEffect(() => {
    if (!app.currentUser || app.currentUser.type) {
      app.setScreen(AppScreen.Login);
    }
  }, [app.currentUser, app.setScreen]);

  if (app.authBootstrapping) {
    return <LoadingScreen message="Loading session..." />;
  }

  if (!app.currentUser || app.currentUser.type) {
    return <LoadingScreen message="Redirecting..." />;
  }

  const currentUser = app.currentUser;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader
        title={getScreenTitle(AppScreen.EmotionGauge)}
        user={currentUser}
        avatars={app.serverAvatars}
        onHome={() => {
          app.setStatsVisible(false);
          app.setScreen(AppScreen.Dashboard);
        }}
      />
      <EmotionGauge
        gender={currentUser.gender}
        user={currentUser}
        onComplete={(answers) => void app.assessment.saveEmotionGauge(answers)}
        onBack={() => app.setScreen(AppScreen.Dashboard)}
      />
      <StatsModal
        visible={app.statsVisible}
        onClose={() => app.setStatsVisible(false)}
        metrics={app.userMetrics[currentUser.id] || []}
      />
    </SafeAreaView>
  );
}
