import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import ManageParticipants from "../../components/ManageParticipants";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { participants } from "../../../packages/constants";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function ManageParticipantsRoute() {
  const app = useAppSession();

  React.useEffect(() => {
    if (!app.currentUser) {
      app.setScreen(AppScreen.Login);
    }
  }, [app.currentUser, app.setScreen]);

  if (app.authBootstrapping) {
    return <LoadingScreen message="Loading session..." />;
  }

  if (!app.currentUser) {
    return <LoadingScreen message="Redirecting..." />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ManageParticipants
        user={app.currentUser}
        participants={
          app.currentUser.type === "researcher" ? app.serverParticipants : participants
        }
        onCreateParticipant={app.admin.handleParticipantCreate}
        onUpdateParticipant={app.admin.handleParticipantUpdate}
        onDeleteParticipant={app.admin.handleParticipantDelete}
        onBack={() => {
          if (app.manageParticipantsBackScreen === AppScreen.ParticipantEntry) {
            app.setScreen(AppScreen.ParticipantEntry);
            return;
          }
          app.setScreen(AppScreen.ResearcherDashboard);
        }}
      />
    </SafeAreaView>
  );
}
