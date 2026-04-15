import React from "react";
import { SafeAreaView, StatusBar } from "react-native";
import { AddExercise } from "../components/AddExercise";
import { AppHeader } from "../components/DashboardLayout";
import { EmotionGauge } from "../components/EmotionGauge";
import { FidelityIntervention } from "../components/FidelityIntervention";
import { FWIHeb } from "../components/FWIHeb";
import { ParticipantEntry } from "../components/ParticipantEntry";
import StatsModal from "../components/StatsModal";
import { appStyles as styles } from "../App.styles";
import { getScreenTitle } from "../app/appShared";
import { participants, systemUsers } from "../../packages/constants";
import {
  AppScreen,
  FWIHebQuestionStatistic,
  FWIHebSessionStatistic,
  FWITestResult,
  User,
} from "../../packages/types";

type Props = {
  screen: AppScreen;
  currentUser: User | null;
  serverParticipants: User[];
  serverAvatars: Array<{ id: string; src: string }>;
  fwiExercises: any[];
  statsVisible: boolean;
  userMetrics: Record<string, any[]>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  setStatsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  onRefreshParticipants: () => Promise<User[]>;
  onEnterParticipant: (participant: User) => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenManageParticipants: () => void;
  onLoadMediationStatus: () => Promise<boolean>;
  onToggleMediation: (shouldStart: boolean) => Promise<boolean>;
  onAddExercise: (exercise: any, action: "create" | "update") => Promise<void>;
  onGenerateWithAI: (...args: any[]) => Promise<any>;
  onGenerateFromImage: (...args: any[]) => Promise<any>;
  onLoadSessionStepPairs: () => Promise<any>;
  onLoadExerciseBySessionStep: (session: number, step: number) => Promise<any>;
  onSaveFwiQuestion: (metric: FWIHebQuestionStatistic) => Promise<void>;
  onSaveFwiSummary: (summary: FWIHebSessionStatistic) => Promise<void>;
  onSaveEmotionGauge: (answers: any) => Promise<void>;
  onSaveFidelityIntervention: (answers: any) => Promise<void>;
};

export const ParticipantScreens: React.FC<Props> = ({
  screen,
  currentUser,
  serverParticipants,
  serverAvatars,
  fwiExercises,
  statsVisible,
  userMetrics,
  setScreen,
  setStatsVisible,
  onRefreshParticipants,
  onEnterParticipant,
  onLogout,
  onOpenManageParticipants,
  onLoadMediationStatus,
  onToggleMediation,
  onAddExercise,
  onGenerateWithAI,
  onGenerateFromImage,
  onLoadSessionStepPairs,
  onLoadExerciseBySessionStep,
  onSaveFwiQuestion,
  onSaveFwiSummary,
  onSaveEmotionGauge,
  onSaveFidelityIntervention,
}) => {
  if (screen === AppScreen.ParticipantEntry) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ParticipantEntry
          participants={currentUser?.type === "teacher" ? serverParticipants : participants}
          currentOperator={currentUser}
          avatars={serverAvatars}
          onRefreshParticipants={onRefreshParticipants}
          onEnter={onEnterParticipant}
          onCancel={() => {
            void onLogout();
          }}
          onManageParticipants={onOpenManageParticipants}
          onOpenFidelityIntervention={() => setScreen(AppScreen.FidelityIntervention)}
          onLoadMediationStatus={onLoadMediationStatus}
          onToggleMediation={onToggleMediation}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.AddExercise) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title="הוספת תרגיל"
          user={currentUser || systemUsers[0]}
          avatars={serverAvatars}
          roleLabel="חוקר"
          roleIconSymbol={"🔍"}
          backgroundColor="#2563EB"
          onHome={() => setScreen(AppScreen.ResearcherDashboard)}
          onBack={() => setScreen(AppScreen.ResearcherDashboard)}
        />
        <AddExercise
          onSave={(exercise, action) => void onAddExercise(exercise, action)}
          onCancel={() => setScreen(AppScreen.ResearcherDashboard)}
          onGenerateWithAI={onGenerateWithAI}
          onGenerateFromImage={onGenerateFromImage}
          onLoadSessionStepPairs={onLoadSessionStepPairs}
          onLoadExerciseBySessionStep={onLoadExerciseBySessionStep}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.FWIHeb && currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser}
          avatars={serverAvatars}
          backgroundColor="#9966ff"
          onHome={() => setScreen(AppScreen.Dashboard)}
        />
        <FWIHeb
          user={currentUser}
          questions={fwiExercises}
          onQuestionMetric={(metric: FWIHebQuestionStatistic) => {
            void onSaveFwiQuestion(metric);
          }}
          onComplete={(_result: FWITestResult) => {
            setScreen(AppScreen.Dashboard);
          }}
          onSessionSummary={(summary: FWIHebSessionStatistic) => {
            void onSaveFwiSummary(summary);
          }}
          onExit={() => setScreen(AppScreen.Dashboard)}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.EmotionGauge && currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser}
          avatars={serverAvatars}
          onHome={() => {
            setStatsVisible(false);
            setScreen(AppScreen.Dashboard);
          }}
        />
        <EmotionGauge
          gender={currentUser.gender}
          user={currentUser}
          onComplete={(answers) => void onSaveEmotionGauge(answers)}
          onBack={() => setScreen(AppScreen.Dashboard)}
        />
        <StatsModal
          visible={statsVisible}
          onClose={() => setStatsVisible(false)}
          metrics={userMetrics[currentUser.id] || []}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.FidelityIntervention && currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser}
          avatars={serverAvatars}
          onHome={() => setScreen(AppScreen.ParticipantEntry)}
        />
        <FidelityIntervention
          onComplete={(answers) => void onSaveFidelityIntervention(answers)}
          onBack={() => setScreen(AppScreen.ParticipantEntry)}
        />
      </SafeAreaView>
    );
  }

  return null;
};

export default ParticipantScreens;
