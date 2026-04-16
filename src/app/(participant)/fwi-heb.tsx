import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import { AppHeader } from "../../components/DashboardLayout";
import { FWIHeb } from "../../components/FWIHeb";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { getScreenTitle } from "../../router/appShared";
import {
  AppScreen,
  FWIHebQuestionStatistic,
  FWIHebSessionStatistic,
  FWITestResult,
} from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function FWIHebRoute() {
  const app = useAppSession();

  React.useEffect(() => {
    if (!app.currentUser || app.currentUser.type) {
      app.setScreen(AppScreen.Login);
      return;
    }

    if (app.fwiExercises.length > 0) {
      return;
    }

    void app.navigation.handleNavigate(AppScreen.FWIHeb);
  }, [app.currentUser, app.fwiExercises.length, app.navigation, app.setScreen]);

  if (app.authBootstrapping) {
    return <LoadingScreen message="Loading session..." />;
  }

  if (!app.currentUser || app.currentUser.type) {
    return <LoadingScreen message="Redirecting..." />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader
        title={getScreenTitle(AppScreen.FWIHeb)}
        user={app.currentUser}
        avatars={app.serverAvatars}
        backgroundColor="#9966ff"
        onHome={() => app.setScreen(AppScreen.Dashboard)}
      />
      <FWIHeb
        user={app.currentUser}
        questions={app.fwiExercises}
        onQuestionMetric={(metric: FWIHebQuestionStatistic) => {
          void app.assessment.saveFwiQuestion(metric);
        }}
        onComplete={(_result: FWITestResult) => {
          app.setScreen(AppScreen.Dashboard);
        }}
        onSessionSummary={(summary: FWIHebSessionStatistic) => {
          void app.assessment.saveFwiSummary(summary);
        }}
        onExit={() => app.setScreen(AppScreen.Dashboard)}
      />
    </SafeAreaView>
  );
}
