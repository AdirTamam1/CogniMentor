import React from "react";
import {
    Image,
    SafeAreaView,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { AppScreen, Group, User } from "../../packages/types";
import { findAvatarById, getAvatarImageUriFromSource } from "../../packages/avatarHelpers";
import { dashboardLayoutStyles } from "../styles/components/dashboardLayout";
const menuIconDemo = require("../assets/images/menu1.png");
const menuIcon2 = require("../assets/images/menu2.png");
const menuIcon3 = require("../assets/images/menu3.png");
const menuIcon4 = require("../assets/images/menu4.png");
const menuIcon5 = require("../assets/images/menu5.png");
const menuIcon6 = require("../assets/images/menu6.png");
const menuIcon7 = require("../assets/images/menu7.png");
const endTivuIcon = require("../assets/images/endtivu.png");
const brandLogo = require("../assets/images/reallogo.png");
const backButtonIcon = require("../assets/images/back-button.png");
const defaultAvatar = require("../assets/images/no_pro.png");

interface DashboardLayoutProps {
  user: User;
  avatars?: Array<{ id: string; src: string }>;
  currentScreen: AppScreen;
  title: string;
  onNavigate: (screen: AppScreen) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

interface AppHeaderProps {
  title: string;
  user: User;
  avatars?: Array<{ id: string; src: string }>;
  roleLabel?: string;
  roleIcon?: any;
  roleIconSymbol?: string;
  backgroundColor?: string;
  onExit?: () => void;
  onHome?: () => void;
  onBack?: () => void;
  textColor?: string;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  user,
  avatars,
  roleLabel = "תלמיד",
  roleIcon,
  roleIconSymbol,
  backgroundColor,
  onExit,
  onHome,
  onBack,
  textColor,
}) => {
  const avatarSrc = findAvatarById(avatars, user.avatarId)?.src;
  const avatarUri = getAvatarImageUriFromSource(avatarSrc) ?? undefined;

  return (
    <View style={[styles.header, backgroundColor ? { backgroundColor } : null]}>
      <View style={styles.headerLeft}>
        <View style={styles.brandLogoWrap}>
          <Image
            source={brandLogo}
            style={styles.brandLogo}
            resizeMode="contain"
          />
        </View>
        <Text
          style={[styles.brandName, textColor ? { color: textColor } : null]}
        >
          CogniMentor
        </Text>
        {onHome && (
          <TouchableOpacity
            onPress={onHome}
            style={styles.homeButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.85}
          >
            <Text style={styles.homeIcon}>🏠</Text>
          </TouchableOpacity>
        )}
        {onExit && (
          <TouchableOpacity
            onPress={onExit}
            style={styles.exitButton}
            activeOpacity={0.85}
          >
            <Image
              source={endTivuIcon}
              style={styles.exitIconImage}
              resizeMode="contain"
            />
            <Text
              style={[
                styles.exitText,
                textColor
                  ? { color: textColor === "#ffffff" ? "#1f2937" : textColor }
                  : null,
              ]}
            >
              סיום תיווך
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View pointerEvents="none" style={styles.headerTitleWrap}>
        <Text style={[styles.headerTitle, textColor ? { color: textColor } : null]}>
          {title}
        </Text>
      </View>

      <View style={styles.headerRight}>
        <Text
          style={[styles.userName, textColor ? { color: textColor } : null]}
        >
          {roleLabel} {user.firstName} {user.lastName}
        </Text>
        {roleIcon ? (
          <Image source={roleIcon} style={styles.avatar} />
        ) : roleIconSymbol ? (
          <View style={[styles.avatar, styles.roleSymbolWrap]}>
            <Text
              style={[
                styles.roleSymbol,
                textColor ? { color: textColor } : null,
              ]}
            >
              {roleIconSymbol}
            </Text>
          </View>
        ) : (
          <View style={[styles.avatar, styles.roleSymbolWrap]}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatar} />
            ) : (
              <Image
                source={defaultAvatar}
                style={styles.avatar}
                resizeMode="contain"
              />
            )}
          </View>
        )}
        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            style={styles.backButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.85}
          >
            <Image
              source={backButtonIcon}
              style={styles.backButtonIcon}
              resizeMode="contain"
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const NAV_ICONS: Record<string, string> = {
  demo: "▶️",
  mediated: "🎓",
  training: "🎯",
  emotion: "🌡️",
  fwi: "📄",
  avatar: "🙂",
};

const navButtonColor = "#00BCD4";

export const DashboardShell: React.FC<DashboardLayoutProps> = ({
  user,
  avatars,
  currentScreen,
  title,
  onNavigate,
  onLogout,
  children,
}) => {
  const NavItem = ({
    screen,
    label,
    color,
    icon,
    iconImage,
    compactSpacing,
  }: {
    screen: AppScreen | number;
    label: string;
    color: string;
    icon: string;
    iconImage?: any;
    compactSpacing?: boolean;
  }) => {
    const isActive = currentScreen === screen;
    const navTextColor = "#fff";
    const bgColor = currentScreen === AppScreen.Dashboard ? "#2563EB" : color;
    return (
      <TouchableOpacity
        onPress={() =>
          typeof screen === "number" && screen >= 0
            ? onNavigate(screen as AppScreen)
            : undefined
        }
        style={[
          styles.navItem,
          compactSpacing && styles.navItemCompactSpacing,
          isActive && styles.navItemActive,
        ]}
      >
        {iconImage ? (
          <Image
            source={iconImage}
            style={styles.navIconImageLarge}
            resizeMode="contain"
          />
        ) : (
          <Text style={styles.navIcon}>{icon}</Text>
        )}
        <View style={[styles.navButton, { backgroundColor: bgColor }]}>
          <Text style={[styles.navLabel, { color: navTextColor }]}>
            {label}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.root}>
      <AppHeader
        title={title}
        user={user}
        avatars={avatars}
        roleLabel="תלמיד"
        onHome={() => onNavigate(AppScreen.Dashboard)}
        textColor={currentScreen === AppScreen.Dashboard ? "#000" : undefined}
      />

      <View style={styles.body}>
        <View style={styles.sidebar}>
          <View style={styles.navList}>
            <NavItem
              screen={AppScreen.ExerciseDemo}
              label="הדגמה"
              color={navButtonColor}
              icon={NAV_ICONS.demo}
              iconImage={menuIconDemo}
            />
            {user.group === Group.Mediated ? (
              <NavItem
                screen={AppScreen.ExerciseMediated}
                label="משחק מתווך"
                color={navButtonColor}
                icon={NAV_ICONS.mediated}
                iconImage={menuIcon2}
              />
            ) : (
              <NavItem
                screen={AppScreen.ExerciseTraining}
                label="משחק"
                color={navButtonColor}
                icon={NAV_ICONS.training}
                iconImage={menuIcon3}
              />
            )}
            <NavItem
              screen={AppScreen.EmotionGauge}
              label="מד רגשות"
              color={navButtonColor}
              icon={NAV_ICONS.emotion}
              iconImage={menuIcon4}
            />
            <NavItem
              screen={AppScreen.FWIHeb}
              label="מבחן FWI-Heb"
              color={navButtonColor}
              icon={NAV_ICONS.fwi}
              iconImage={menuIcon5}
            />
            <NavItem
              screen={AppScreen.AvatarSelection}
              label="בחירת אווטר"
              color={navButtonColor}
              icon={NAV_ICONS.avatar}
              iconImage={menuIcon6}
              compactSpacing
            />
          </View>

          <TouchableOpacity
            onPress={onLogout}
            style={[styles.navItem, styles.logoutItem]}
          >
            <Image
              source={menuIcon7}
              style={styles.logoutIconImage}
              resizeMode="contain"
            />
            <View
              style={[
                styles.navButton,
                {
                  backgroundColor:
                    currentScreen === AppScreen.Dashboard
                      ? "#2563EB"
                      : navButtonColor,
                },
              ]}
            >
              <Text style={[styles.navLabel, { color: "#fff" }]}>התנתקות</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>{children}</View>
      </View>
    </SafeAreaView>
  );
};

export const DashboardLayout = DashboardShell;

const styles = dashboardLayoutStyles;
