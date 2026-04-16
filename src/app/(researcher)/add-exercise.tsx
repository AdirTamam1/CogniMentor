import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import { AddExercise } from "../../components/AddExercise";
import { AppHeader } from "../../components/DashboardLayout";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { fetchExerciseSessionStepPairs, generateExerciseFromImage, generateExerciseWithAI } from "../../services/exerciseService";
import { fetchExerciseBySessionStep } from "../../services/participantService";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function AddExerciseRoute() {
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
      <AppHeader
        title="הוספת תרגיל"
        user={app.currentUser}
        avatars={app.serverAvatars}
        roleLabel="חוקר"
        roleIconSymbol={"🔍"}
        backgroundColor="#2563EB"
        onHome={() => app.setScreen(AppScreen.ResearcherDashboard)}
        onBack={() => app.setScreen(AppScreen.ResearcherDashboard)}
      />
      <AddExercise
        onSave={(exercise, action) => void app.metrics.addNewExercise(exercise, action)}
        onCancel={() => app.setScreen(AppScreen.ResearcherDashboard)}
        onGenerateWithAI={generateExerciseWithAI}
        onGenerateFromImage={generateExerciseFromImage}
        onLoadSessionStepPairs={fetchExerciseSessionStepPairs}
        onLoadExerciseBySessionStep={fetchExerciseBySessionStep}
      />
    </SafeAreaView>
  );
}
