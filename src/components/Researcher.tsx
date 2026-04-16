import React from "react";
import {
    Image,
    SafeAreaView,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { User } from "../../packages/types";
import { AppHeader } from "./DashboardLayout";
import { researcherStyles } from '../styles/components/researcher';

const cogniLogo = require("../assets/images/reallogo.png");
const dynamicLogo = require("../assets/images/main1.png");
const menuIconLogout = require("../assets/images/menu7.png");

interface ResearcherProps {
  user: User;
  onLogout: () => void;
  onShowStats?: () => void;
  onAddExercises?: () => void;
  onManageParticipants?: () => void;
  onManageUsers?: () => void;
  onHome?: () => void;
  onParticipantEntry?: () => void;
}

export const Researcher: React.FC<ResearcherProps> = ({
  user,
  onLogout,
  onShowStats,
  onAddExercises,
  onManageParticipants,
  onManageUsers,
  onHome,
  onParticipantEntry,
}) => {
  const NavButton = ({
    label,
    onPress,
  }: {
    label: string;
    onPress?: () => void;
  }) => (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.navItem, styles.navSpacing]}
    >
      <View style={styles.navButton}>
        <Text style={styles.navLabel}>{label}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.root}>
      <AppHeader
        title="מסך חוקר"
        user={user}
        roleLabel="חוקר"
        roleIconSymbol={"🔍"}
        backgroundColor="#2563EB"
        onHome={onHome}
      />

      <View style={styles.body}>
        <View style={styles.sidebar}>
          <View style={styles.navList}>
            <NavButton label="מבט כללי" onPress={onShowStats} />
            <NavButton label="ניהול תרגילי אימון" onPress={onAddExercises} />
            <NavButton label="ניהול מתאמנים" onPress={onManageParticipants} />
            <NavButton label="ניהול משתמשים" onPress={onManageUsers} />
            <NavButton label="ממשק למתאמן" onPress={onParticipantEntry} />
          </View>
          <TouchableOpacity
            onPress={onLogout}
            style={[styles.navItem, styles.logoutItem]}
          >
            <Image
              source={menuIconLogout}
              style={styles.logoutIconImage}
              resizeMode="contain"
            />
            <View style={styles.navButton}>
              <Text style={styles.navLabel}>התנתקות</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <View style={styles.welcomeWrap}>
            <Text style={styles.welcomeTitle}>
              {user.firstName}{" "}
              {Number(user.gender) === 2 ? "ברוכה הבאה" : "ברוך הבא"} לממשק
              לחוקר
            </Text>
            <Text style={styles.welcomeInstructions}>
              {Number(user.gender) === 2
                ? "בחרי את הפעילות הרצויה מתוך סרגל הניווט שבצידו הימני של המסך"
                : "בחר את הפעילות הרצויה מתוך סרגל הניווט שבצידו הימני של המסך"}
            </Text>
          </View>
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
                style={[
                  styles.dashboardHeroTitle,
                  styles.dashboardHeroTitleRed,
                ]}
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
      </View>
    </SafeAreaView>
  );
};

const styles = researcherStyles;

export default Researcher;
