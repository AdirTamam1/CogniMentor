import React from "react";
import LoadingScreen from "../../controllers/LoadingScreen";
import { AppScreen } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";
import ExercisePage from "../../router/components/ExercisePage";

export default function ExerciseDemoRoute() {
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

  return <ExercisePage screen={AppScreen.ExerciseDemo} />;
}
