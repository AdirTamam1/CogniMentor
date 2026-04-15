import React from "react";
import {
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { normalizeAvatarId } from "../../packages/avatarHelpers";
import { appStyles as styles } from "../App.styles";
import { getAvatarImageUri } from "../../src/app/appShared";
import { getAvatarUri } from "../../packages/constants";
import { AppScreen, User } from "../../packages/types";

const cogniLogo = require("../assets/images/reallogo.png");
const dynamicLogo = require("../assets/images/main1.png");

type ParticipantDashboardContentProps = {
  currentUser: User | null;
  screen: AppScreen;
  serverAvatars: Array<{ id: string; src: string }>;
  avatarDraftId: string | null;
  avatarSaving: boolean;
  onSelectAvatar: (avatarId: string) => void;
  onCancelAvatarSelection: () => void;
  onSaveAvatarSelection: (avatarId: string) => Promise<void>;
};

export const ParticipantDashboardContent: React.FC<
  ParticipantDashboardContentProps
> = ({
  currentUser,
  screen,
  serverAvatars,
  avatarDraftId,
  avatarSaving,
  onSelectAvatar,
  onCancelAvatarSelection,
  onSaveAvatarSelection,
}) => {
  if (!currentUser) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (screen === AppScreen.Dashboard) {
    return (
      <View style={styles.dashboardContainer}>
        <View style={styles.dashboardRowCenter}>
          <View style={styles.dashboardCardHero}>
            <View style={styles.dashboardCircleHero}>
              <Image
                source={cogniLogo}
                style={styles.dashboardLogoHero}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.dashboardHeroTitle}>CogniMentor</Text>
            <Text style={styles.dashboardHeroSubtitle}>
              Computerized Mediated Visuospatial Working Memory Training
            </Text>
          </View>

          <View style={styles.dashboardCardHero}>
            <View style={styles.dashboardCircleHeroAlt}>
              <Image
                source={dynamicLogo}
                style={styles.dashboardLogoHero}
                resizeMode="contain"
              />
            </View>
            <Text
              style={[styles.dashboardHeroTitle, styles.dashboardHeroTitleRed]}
            >
              Dynamic Assessment
            </Text>
            <Text
              style={[
                styles.dashboardHeroSubtitle,
                styles.dashboardHeroSubtitleRed,
              ]}
            >
              David Tzuriel Prof.
            </Text>
          </View>
        </View>

        <Text style={styles.dashboardFooter}>All Rights Reserved ©</Text>
      </View>
    );
  }

  if (screen === AppScreen.AvatarSelection) {
    const selectedAvatarId = normalizeAvatarId(avatarDraftId ?? currentUser.avatarId);
    const currentAvatarId = normalizeAvatarId(currentUser.avatarId);
    const isAvatarDirty =
      selectedAvatarId.length > 0 && selectedAvatarId !== currentAvatarId;
    const canSaveAvatar = isAvatarDirty && !avatarSaving;

    return (
      <ScrollView contentContainerStyle={styles.avatarContainer}>
        <Text style={styles.avatarTitle}>בחירת אווטר</Text>
        <View style={styles.avatarGrid}>
          {serverAvatars.map((avatar) => (
            <TouchableOpacity
              key={avatar.id}
              onPress={() => onSelectAvatar(normalizeAvatarId(avatar.id))}
              style={[
                styles.avatarItem,
                selectedAvatarId === normalizeAvatarId(avatar.id) &&
                  styles.avatarItemActive,
              ]}
            >
              <Image
                source={{ uri: getAvatarImageUri(avatar, getAvatarUri) }}
                style={styles.avatarImage}
              />
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.avatarButtonsRow}>
          <TouchableOpacity
            onPress={onCancelAvatarSelection}
            style={[styles.avatarButton, styles.avatarButtonPrimary]}
          >
            <Text style={styles.avatarButtonTextPrimary}>ביטול</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              if (!canSaveAvatar) return;
              void onSaveAvatarSelection(selectedAvatarId);
            }}
            disabled={!canSaveAvatar}
            style={[
              styles.avatarButton,
              canSaveAvatar
                ? styles.avatarButtonSecondaryEnabled
                : styles.avatarButtonSecondary,
            ]}
          >
            <Text
              style={
                canSaveAvatar
                  ? styles.avatarButtonTextSecondaryEnabled
                  : styles.avatarButtonTextSecondary
              }
            >
              {avatarSaving ? "שומר..." : "שמירה"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.loadingContainer}>
      <Text style={styles.loadingText}>Screen not implemented</Text>
    </View>
  );
};

export default ParticipantDashboardContent;
