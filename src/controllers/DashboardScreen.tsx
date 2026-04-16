import React from "react";
import { Modal, SafeAreaView, StatusBar, Text, View } from "react-native";
import { DashboardShell } from "../components/DashboardLayout";
import ParticipantDashboardContent from "../components/ParticipantDashboardContent";
import StatsModal from "../components/StatsModal";
import { appStyles as styles } from "../App.styles";
import { getScreenTitle } from "../router/appShared";
import { AppScreen, ExerciseMetrics, User } from "../../packages/types";

type Props = {
  currentUser: User;
  screen: AppScreen;
  serverAvatars: Array<{ id: string; src: string }>;
  avatarDraftId: string | null;
  avatarSaving: boolean;
  statsVisible: boolean;
  allSessionsCompleteVisible: boolean;
  userMetrics: Record<string, ExerciseMetrics[]>;
  setAvatarDraftId: React.Dispatch<React.SetStateAction<string | null>>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  setStatsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  onNavigate: (target: AppScreen) => Promise<void>;
  onLogout: () => Promise<void>;
  onSaveAvatarSelection: (avatarId: string) => Promise<void>;
};

export const DashboardScreen: React.FC<Props> = ({
  currentUser,
  screen,
  serverAvatars,
  avatarDraftId,
  avatarSaving,
  statsVisible,
  allSessionsCompleteVisible,
  userMetrics,
  setAvatarDraftId,
  setScreen,
  setStatsVisible,
  onNavigate,
  onLogout,
  onSaveAvatarSelection,
}) => (
  <SafeAreaView style={styles.container}>
    <StatusBar barStyle="dark-content" />
    <DashboardShell
      user={currentUser}
      avatars={serverAvatars}
      currentScreen={screen}
      title={getScreenTitle(screen)}
      onNavigate={onNavigate}
      onLogout={onLogout}
    >
      <View style={styles.content}>
        <ParticipantDashboardContent
          currentUser={currentUser}
          screen={screen}
          serverAvatars={serverAvatars}
          avatarDraftId={avatarDraftId}
          avatarSaving={avatarSaving}
          onSelectAvatar={setAvatarDraftId}
          onCancelAvatarSelection={() => {
            setAvatarDraftId(null);
            setScreen(AppScreen.Dashboard);
          }}
          onSaveAvatarSelection={onSaveAvatarSelection}
        />
      </View>
    </DashboardShell>
    <StatsModal
      visible={statsVisible}
      onClose={() => setStatsVisible(false)}
      metrics={userMetrics[currentUser.id] || []}
    />
    <Modal visible={allSessionsCompleteVisible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>כל הכבוד!</Text>
          <Text style={styles.modalLine}>סיימת כבר את כל המפגשים</Text>
        </View>
      </View>
    </Modal>
  </SafeAreaView>
);

export default DashboardScreen;
