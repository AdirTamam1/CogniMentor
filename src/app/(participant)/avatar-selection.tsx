import React from "react";
import DashboardScreen from "../../controllers/DashboardScreen";
import LoadingScreen from "../../controllers/LoadingScreen";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function AvatarSelectionRoute() {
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

  return (
    <DashboardScreen
      currentUser={app.currentUser}
      screen={AppScreen.AvatarSelection}
      serverAvatars={app.serverAvatars}
      avatarDraftId={app.avatarDraftId}
      avatarSaving={app.avatarSaving}
      statsVisible={app.statsVisible}
      allSessionsCompleteVisible={app.allSessionsCompleteVisible}
      userMetrics={app.userMetrics}
      setAvatarDraftId={app.setAvatarDraftId}
      setScreen={app.setScreen}
      setStatsVisible={app.setStatsVisible}
      onNavigate={app.navigation.handleNavigate}
      onLogout={app.handleLogout}
      onSaveAvatarSelection={app.participant.handleSaveAvatarSelection}
    />
  );
}
