import React from "react";
import { useRouter } from "expo-router";
import { SafeAreaView, StatusBar } from "react-native";
import { appStyles as styles } from "../../App.styles";
import { Login } from "../../components/Login";
import LoadingScreen from "../../controllers/LoadingScreen";
import { useAppSession } from "../../router/state/AppSessionContext";
import { AppScreen } from "../../../packages/types";

export default function LoginRoute() {
  const app = useAppSession();
  const router = useRouter();

  React.useEffect(() => {
    if (!app.currentUser) {
      return;
    }

    if (app.currentUser.type === "researcher") {
      app.setScreen(AppScreen.ResearcherDashboard);
      return;
    }

    if (app.currentUser.type === "teacher") {
      app.setScreen(AppScreen.ParticipantEntry);
      return;
    }

    app.setScreen(AppScreen.Dashboard);
  }, [app.currentUser, app.setScreen]);

  if (app.authBootstrapping) {
    return <LoadingScreen message="Loading session..." />;
  }

  if (app.currentUser) {
    return <LoadingScreen message="Redirecting..." />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <Login
        onLogin={app.handleLogin}
        errorMessage={app.loginError}
        errorCode={app.loginErrorCode}
        onPasswordExpiredPress={() => router.push("/update-password")}
      />
    </SafeAreaView>
  );
}
