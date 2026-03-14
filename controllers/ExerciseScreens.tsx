import React from "react";
import { Image, Modal, SafeAreaView, StatusBar, Text, View } from "react-native";
import { AppHeader } from "../components/DashboardLayout";
import { Exercise } from "../components/Exercise";
import StatsModal from "../components/StatsModal";
import { appStyles as styles } from "../App.styles";
import { getScreenTitle } from "../app/appShared";
import { MOCK_EXERCISES } from "../constants";
import { AppScreen, ExerciseMetrics, User } from "../types";

const finishOwl = require("../assets/images/finish_targil.png");
const wellDoneOwl = require("../assets/images/well_done.png");

type Props = {
  screen: AppScreen;
  currentUser: User | null;
  demoIndex: number;
  demoCountdown: number;
  practiceIndex: number;
  extraExercises: any[];
  apiExercise: any;
  userMetrics: Record<string, ExerciseMetrics[]>;
  serverAvatars: Array<{ id: string; src: string }>;
  demoCongratsVisible: boolean;
  finalDemoVisible: boolean;
  sessionCompleteVisible: boolean;
  statsVisible: boolean;
  mediationLockActive: boolean;
  setDemoIndex: React.Dispatch<React.SetStateAction<number>>;
  setPracticeIndex: React.Dispatch<React.SetStateAction<number>>;
  setApiExercise: React.Dispatch<any>;
  setDemoCongratsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setFinalDemoVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setSessionCompleteVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setStatsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  onRequestHint: (exercise: any, board: any) => Promise<any>;
  onRecordMetrics: (metrics: ExerciseMetrics) => Promise<void>;
  onPracticeComplete: () => Promise<void>;
};

export const ExerciseScreens: React.FC<Props> = (props) => {
  const {
    screen,
    currentUser,
    demoIndex,
    demoCountdown,
    practiceIndex,
    extraExercises,
    apiExercise,
    userMetrics,
    serverAvatars,
    demoCongratsVisible,
    finalDemoVisible,
    sessionCompleteVisible,
    statsVisible,
    mediationLockActive,
  } = props;

  if (
    screen !== AppScreen.ExerciseDemo &&
    screen !== AppScreen.ExerciseTraining &&
    screen !== AppScreen.ExerciseMediated
  ) {
    return null;
  }

  if (!currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const metricsForUser = userMetrics[currentUser.id] || [];
  const isDemo = screen === AppScreen.ExerciseDemo;
  const allExercises = [...extraExercises, ...MOCK_EXERCISES];
  const demoExercises = [allExercises[0], allExercises[1], allExercises[2]].filter(Boolean);
  const sessionNumber = currentUser.sessionCount || 1;
  const practiceExercises = allExercises
    .filter((exercise) => (exercise.session ?? 1) === sessionNumber)
    .sort((a, b) => (a.step ?? 0) - (b.step ?? 0));
  const exerciseToUse = isDemo
    ? demoExercises[demoIndex]
    : apiExercise ?? practiceExercises[practiceIndex];

  if (!exerciseToUse) {
    props.setPracticeIndex(0);
    props.setScreen(AppScreen.Dashboard);
    return null;
  }

  const mode =
    screen === AppScreen.ExerciseDemo
      ? "demo"
      : screen === AppScreen.ExerciseTraining
        ? "training"
        : "mediated";

  const resetToDashboard = () => {
    props.setDemoIndex(0);
    props.setPracticeIndex(0);
    props.setApiExercise(null);
    props.setDemoCongratsVisible(false);
    props.setFinalDemoVisible(false);
    props.setSessionCompleteVisible(false);
    props.setStatsVisible(false);
    props.setScreen(AppScreen.Dashboard);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppHeader
        title={getScreenTitle(screen)}
        user={currentUser}
        avatars={serverAvatars}
        backgroundColor="#2563EB"
        onExit={
          screen === AppScreen.ExerciseMediated || screen === AppScreen.ExerciseTraining
            ? undefined
            : () => props.setScreen(AppScreen.Dashboard)
        }
        onHome={resetToDashboard}
      />
      <View style={styles.exerciseContainer}>
        <Exercise
          exercise={exerciseToUse}
          mode={mode as any}
          user={currentUser}
          onRequestHint={props.onRequestHint}
          onComplete={(metrics) => {
            const augmented = {
              ...metrics,
              participantId: currentUser.participantId ?? metrics.participantId ?? "",
              session: exerciseToUse.session ?? sessionNumber,
              step: exerciseToUse.step ?? practiceIndex + 1,
            } as ExerciseMetrics & { session?: number; step?: number };
            void props.onRecordMetrics(augmented);
            if (isDemo) {
              if (demoIndex === 0) {
                props.setDemoCongratsVisible(true);
              } else {
                props.setFinalDemoVisible(true);
              }
            } else {
              void props.onPracticeComplete();
            }
          }}
          onExit={resetToDashboard}
        />
        {screen === AppScreen.ExerciseMediated && mediationLockActive && (
          <View style={styles.mediationLockOverlay}>
            <View style={styles.mediationLockCard}>
              <Text style={styles.mediationLockTitle}>הקשב למדריך</Text>
              <Text style={styles.mediationLockSubtitle}>התרגיל נעול בזמן תיווך פעיל</Text>
            </View>
          </View>
        )}
      </View>
      {isDemo && (
        <Modal visible={demoCongratsVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>כל הכבוד!</Text>
              <Text style={styles.modalLine}>סיימת את התרגיל.</Text>
              <Text style={styles.modalLine}>התרגיל הבא יופיע בעוד {demoCountdown} שניות</Text>
              <Image source={finishOwl} style={styles.modalOwl} resizeMode="contain" />
            </View>
          </View>
        </Modal>
      )}
      {isDemo && (
        <Modal visible={finalDemoVisible} transparent animationType="fade">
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
        <Modal visible={sessionCompleteVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>כל הכבוד!</Text>
              <Text style={styles.modalLine}>סיימת את השלבים למפגש</Text>
            </View>
          </View>
        </Modal>
      )}
      <StatsModal
        visible={statsVisible}
        onClose={() => props.setStatsVisible(false)}
        metrics={metricsForUser}
      />
    </SafeAreaView>
  );
};

export default ExerciseScreens;
