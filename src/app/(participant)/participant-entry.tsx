import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import { ParticipantEntry } from "../../components/ParticipantEntry";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { participants } from "../../../packages/constants";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function ParticipantEntryRoute() {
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
      <ParticipantEntry
        participants={
          app.currentUser.type === "teacher" ? app.serverParticipants : participants
        }
        currentOperator={app.currentUser}
        avatars={app.serverAvatars}
        onRefreshParticipants={app.participant.refreshParticipantsForVerification}
        onEnter={app.participant.handleParticipantEnter}
        onCancel={() => {
          void app.handleLogout();
        }}
        onManageParticipants={() => {
          app.setManageParticipantsBackScreen(AppScreen.ParticipantEntry);
          app.setScreen(AppScreen.ManageParticipants);
        }}
        onOpenFidelityIntervention={() => app.setScreen(AppScreen.FidelityIntervention)}
        onLoadMediationStatus={app.participant.loadMediationStatusForParticipant}
        onToggleMediation={app.participant.toggleMediationForParticipant}
      />
    </SafeAreaView>
  );
}
