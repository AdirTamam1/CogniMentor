import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import { AppHeader } from "../../components/DashboardLayout";
import { FidelityIntervention } from "../../components/FidelityIntervention";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { getScreenTitle } from "../../router/appShared";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function FidelityInterventionRoute() {
  const app = useAppSession();

  React.useEffect(() => {
    if (!app.currentUser || app.currentUser.type === undefined) {
      app.setScreen(AppScreen.Login);
    }
  }, [app.currentUser, app.setScreen]);

  if (app.authBootstrapping) {
    return <LoadingScreen message="Loading session..." />;
  }

  if (!app.currentUser || app.currentUser.type === undefined) {
    return <LoadingScreen message="Redirecting..." />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader
        title={getScreenTitle(AppScreen.FidelityIntervention)}
        user={app.currentUser}
        avatars={app.serverAvatars}
        onHome={() => app.setScreen(AppScreen.ParticipantEntry)}
      />
      <FidelityIntervention
        onComplete={(answers) => void app.assessment.saveFidelityIntervention(answers)}
        onBack={() => app.setScreen(AppScreen.ParticipantEntry)}
      />
    </SafeAreaView>
  );
}
