import React from "react";
import { Image, Modal, SafeAreaView, StatusBar, Text, View } from "react-native";
import { AppHeader } from "../../components/DashboardLayout";
import { Exercise } from "../../components/Exercise";
import StatsModal from "../../components/StatsModal";
import { appStyles as styles } from "../../App.styles";
import { getScreenTitle } from "../appShared";
import { MOCK_EXERCISES } from "../../../packages/constants";
import { AppScreen, ExerciseMetrics } from "../../../packages/types";
import { useAppSession } from "../state/AppSessionContext";
import { requestExerciseAiHint } from "../../services/exerciseService";

const finishOwl = require("../../assets/images/finish_targil.png");
const wellDoneOwl = require("../../assets/images/well_done.png");

type Props = {
  screen: AppScreen.ExerciseDemo | AppScreen.ExerciseTraining | AppScreen.ExerciseMediated;
};

export const ExercisePage: React.FC<Props> = ({ screen }) => {
  const app = useAppSession();

  React.useEffect(() => {
    // Only attempt exercise hydration while this screen is the active app screen.
    if (app.screen !== screen) {
      return;
    }

    if (screen === AppScreen.ExerciseDemo) {
      return;
    }

    if (app.apiExercise) {
      return;
    }

    if (!app.currentUser || app.currentUser.type) {
      return;
    }

    void app.navigation.handleNavigate(screen);
  }, [app.apiExercise, app.currentUser, app.navigation, app.screen, screen]);

  if (app.authBootstrapping || !app.currentUser || app.currentUser.type) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const currentUser = app.currentUser;
  const metricsForUser = app.userMetrics[currentUser.id] || [];
  const isDemo = screen === AppScreen.ExerciseDemo;
  const allExercises = [...app.extraExercises, ...MOCK_EXERCISES];
  const demoExercises = [allExercises[0], allExercises[1], allExercises[2]].filter(Boolean);
  const sessionNumber = currentUser.sessionCount || 1;
  const practiceExercises = allExercises
    .filter((exercise) => (exercise.session ?? 1) === sessionNumber)
    .sort((a, b) => (a.step ?? 0) - (b.step ?? 0));

  const exerciseToUse = isDemo
    ? demoExercises[app.demoIndex]
    : app.apiExercise ?? practiceExercises[app.practiceIndex];

  if (!exerciseToUse) {
    app.setPracticeIndex(0);
    app.setScreen(AppScreen.Dashboard);
    return null;
  }

  const mode =
    screen === AppScreen.ExerciseDemo
      ? "demo"
      : screen === AppScreen.ExerciseTraining
        ? "training"
        : "mediated";

  const resetToDashboard = () => {
    app.setDemoIndex(0);
    app.setPracticeIndex(0);
    app.setApiExercise(null);
    app.setDemoCongratsVisible(false);
    app.setFinalDemoVisible(false);
    app.setSessionCompleteVisible(false);
    app.setStatsVisible(false);
    app.setScreen(AppScreen.Dashboard);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader
        title={getScreenTitle(screen)}
        user={currentUser}
        avatars={app.serverAvatars}
        backgroundColor="#2563EB"
        onHome={resetToDashboard}
      />
      <View style={styles.exerciseContainer}>
        <Exercise
          exercise={exerciseToUse}
          mode={mode as any}
          user={currentUser}
          onRequestHint={requestExerciseAiHint}
          onComplete={(metrics) => {
            const augmented = {
              ...metrics,
              participantId: currentUser.participantId ?? metrics.participantId ?? "",
              session: exerciseToUse.session ?? sessionNumber,
              step: exerciseToUse.step ?? app.practiceIndex + 1,
            } as ExerciseMetrics & { session?: number; step?: number };
            void app.metrics.recordMetrics(augmented);
            if (isDemo) {
              if (app.demoIndex === 0) {
                app.setDemoCongratsVisible(true);
              } else {
                app.setFinalDemoVisible(true);
              }
            } else {
              void app.exerciseProgress.handlePracticeComplete();
            }
          }}
          onExit={resetToDashboard}
        />
        {screen === AppScreen.ExerciseMediated && app.mediationLockActive && (
          <View style={styles.mediationLockOverlay}>
            <View style={styles.mediationLockCard}>
              <Text style={styles.mediationLockTitle}>הקשב למדריך</Text>
              <Text style={styles.mediationLockSubtitle}>התרגיל נעול בזמן תיווך פעיל</Text>
            </View>
          </View>
        )}
      </View>
      {isDemo && (
        <Modal visible={app.demoCongratsVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>כל הכבוד!</Text>
              <Text style={styles.modalLine}>סיימת את התרגיל.</Text>
              <Text style={styles.modalLine}>התרגיל הבא יופיע בעוד {app.demoCountdown} שניות</Text>
              <Image source={finishOwl} style={styles.modalOwl} resizeMode="contain" />
            </View>
          </View>
        </Modal>
      )}
      {isDemo && (
        <Modal visible={app.finalDemoVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>כל הכבוד!</Text>
              <Text style={styles.modalLine}>סיימת את תרגילי ההדגמה!</Text>
              <Image source={wellDoneOwl} style={styles.modalOwl} resizeMode="contain" />
            </View>
          </View>
        </Modal>
      )}
      {!isDemo && (
        <Modal visible={app.sessionCompleteVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>כל הכבוד!</Text>
              <Text style={styles.modalLine}>סיימת את השלבים למפגש</Text>
            </View>
          </View>
        </Modal>
      )}
      <StatsModal
        visible={app.statsVisible}
        onClose={() => app.setStatsVisible(false)}
        metrics={metricsForUser}
      />
    </SafeAreaView>
  );
};

export default ExercisePage;
