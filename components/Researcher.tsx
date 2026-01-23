import React from "react";
import {
    Image,
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { User } from "../types";
import { AppHeader } from "./DashboardLayout";

const cogniLogo = require("../assets/images/reallogo.png");
const dynamicLogo = require("../assets/images/main1.png");
const menuIconLogout = require("../assets/images/menu7.png");
const stepsIcon = require("../assets/images/steps.png");
// use an emoji symbol for the research role icon instead of an image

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
        onStats={onShowStats}
      />

      <View style={styles.body}>
        <View style={styles.sidebar}>
          <View style={styles.navList}>
            <NavButton label="מבט כללי" onPress={onShowStats} />
            <NavButton label="ניהול תרגילי אימון" onPress={onAddExercises} />
            <NavButton label="ניהול משתתפים" onPress={onManageParticipants} />
            <NavButton label="ניהול משתמשים" onPress={onManageUsers} />
            <NavButton label="ממשק למשתתף" onPress={onParticipantEntry} />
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  body: { flex: 1, flexDirection: "row-reverse" },
  sidebar: {
    width: 120,
    backgroundColor: "#4FC3D7",
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "space-between",
    borderLeftWidth: 1,
    borderLeftColor: "#e5e7eb",
  },
  navList: {
    flex: 1,
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  navItem: {
    width: 110,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  navItemActive: { borderWidth: 2, borderColor: "#B2EBF2" },
  navSpacing: { marginBottom: 6 },
  navIcon: { fontSize: 28, marginBottom: 6 },
  navIconImageLarge: { width: 44, height: 44, marginBottom: 6 },
  navButton: {
    width: "100%",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "#2563EB",
  },
  navLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
  },
  logoutItem: { marginTop: "auto", marginBottom: 4 },
  logoutIconImage: { width: 36, height: 36, marginBottom: 6 },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  dashboardRowCenter: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 12,
    gap: 28,
  },
  dashboardCardHero: { alignItems: "center", width: 220 },
  dashboardCircleHero: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  dashboardCircleHeroAlt: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  dashboardLogoHero: { width: 100, height: 100 },
  dashboardHeroTitle: {
    fontFamily: "serif",
    fontWeight: "700",
    fontSize: 22,
    color: "#1f2937",
    textAlign: "center",
    marginTop: 4,
  },
  dashboardHeroSubtitle: {
    fontFamily: "serif",
    fontSize: 15,
    color: "#374151",
    textAlign: "center",
    marginTop: 6,
  },
  dashboardHeroTitleRed: { color: "#b91c1c" },
  dashboardHeroSubtitleRed: { color: "#b91c1c" },
  dashboardFooter: {
    marginTop: 24,
    color: "#4b5563",
    fontSize: 14,
    fontFamily: "serif",
  },
  welcomeWrap: {
    width: "100%",
    paddingHorizontal: 8,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
    marginBottom: 6,
    textAlign: "center",
  },
  welcomeInstructions: {
    fontSize: 15,
    color: "#374151",
    textAlign: "center",
  },
});
