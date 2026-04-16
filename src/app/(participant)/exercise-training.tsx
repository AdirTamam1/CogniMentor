import React from "react";
import LoadingScreen from "../../controllers/LoadingScreen";
import { AppScreen, Group } from "../../../packages/types";
import { useAppSession } from "../../router/state/AppSessionContext";
import ExercisePage from "../../router/components/ExercisePage";

export default function ExerciseTrainingRoute() {
  const app = useAppSession();

  React.useEffect(() => {
    if (!app.currentUser || app.currentUser.type) {
      app.setScreen(AppScreen.Login);
      return;
    }

    if (app.currentUser.group !== Group.Training) {
      app.setScreen(AppScreen.Dashboard);
    }
  }, [app.currentUser, app.setScreen]);

  if (app.authBootstrapping) {
    return <LoadingScreen message="Loading session..." />;
  }

  if (!app.currentUser || app.currentUser.type) {
    return <LoadingScreen message="Redirecting..." />;
  }

  if (app.currentUser.group !== Group.Training) {
    return <LoadingScreen message="Redirecting..." />;
  }

  return <ExercisePage screen={AppScreen.ExerciseTraining} />;
}
