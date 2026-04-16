import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import ManageSystemUsers from "../../components/ManageSystemUsers";
import LoadingScreen from "../../controllers/LoadingScreen";
import { appStyles as styles } from "../../App.styles";
import { systemUsers } from "../../../packages/constants";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";

export default function ManageSystemUsersRoute() {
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
      <ManageSystemUsers
        user={app.currentUser}
        users={app.serverSystemUsers.length > 0 ? app.serverSystemUsers : systemUsers}
        onCreateSystemUser={app.admin.handleSystemUserCreate}
        onUpdateSystemUser={app.admin.handleSystemUserUpdate}
        onDeleteSystemUser={app.admin.handleSystemUserDelete}
        onBack={() => app.setScreen(AppScreen.ResearcherDashboard)}
      />
    </SafeAreaView>
  );
}
