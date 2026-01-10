import React, { useState } from 'react';
import { SafeAreaView, StatusBar, View, StyleSheet, Text, ScrollView, TouchableOpacity, Image } from 'react-native';
import { DashboardShell, AppHeader } from './components/DashboardLayout';
import { Login } from './components/Login';
import { ParticipantEntry } from './components/ParticipantEntry';
import { EmotionGauge } from './components/EmotionGauge';
import { Researcher } from './components/Researcher';
import { Exercise } from './components/Exercise';
import { AppScreen, LoginRequest, User } from './types';
import { systemUsers, participants, MOCK_EXERCISES, AVATARS, getAvatarUri } from './constants';
const cogniLogo = require('./assets/images/reallogo.png');
const dynamicLogo = require('./assets/images/main1.png');
import './serverMockData';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>(AppScreen.Login);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loginError, setLoginError] = useState('');
  const [demoIndex, setDemoIndex] = useState(0);

  const handleLogin = (request: LoginRequest) => {
    const found = systemUsers.find((u) => u.id === request.userId && u.password === request.password);
    if (found) {
      setLoginError('');
      setScreen(AppScreen.ParticipantEntry);
    } else {
      setLoginError('מזהה או סיסמה שגויים');
    }
  };

  const handleParticipantEnter = (participant: User) => {
    setCurrentUser(participant);
    setScreen(AppScreen.Dashboard);
  };

  const getScreenTitle = (scr: AppScreen) => {
    switch (scr) {
      case AppScreen.ExerciseDemo:
        return 'תרגילי הדגמה';
      case AppScreen.ExerciseMediated:
        return 'אימון מתווך';
      case AppScreen.ExerciseTraining:
        return 'אימון';
      case AppScreen.EmotionGauge:
        return 'מד רגשות';
      case AppScreen.AvatarSelection:
        return 'בחירת אווטר';
      case AppScreen.ParticipantEntry:
        return 'אימות משתתף';
      case AppScreen.ResearcherDashboard:
        return 'דשבורד חוקר';
      case AppScreen.Dashboard:
      default:
        return 'מסך ראשי';
    }
  };

  const renderDashboardContent = () => {
    if (!currentUser) {
      return (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      );
    }

    switch (screen) {
      case AppScreen.Dashboard:
        return (
          <View style={styles.dashboardContainer}>
            <View style={styles.dashboardRowCenter}>
              <View style={styles.dashboardCardHero}>
                <View style={styles.dashboardCircleHero}>
                  <Image source={cogniLogo} style={styles.dashboardLogoHero} resizeMode="contain" />
                </View>
                <Text style={styles.dashboardHeroTitle}>CogniMentor</Text>
                <Text style={styles.dashboardHeroSubtitle}>Computerized Mediated Visuospatial Working Memory Training</Text>
              </View>

              <View style={styles.dashboardCardHero}>
                <View style={styles.dashboardCircleHeroAlt}>
                  <Image source={dynamicLogo} style={styles.dashboardLogoHero} resizeMode="contain" />
                </View>
                <Text style={[styles.dashboardHeroTitle, styles.dashboardHeroTitleRed]}>Dynamic Assessment</Text>
                <Text style={[styles.dashboardHeroSubtitle, styles.dashboardHeroSubtitleRed]}>David Tzuriel Prof.</Text>
              </View>
            </View>

            <Text style={styles.dashboardFooter}>All Rights Reserved ©</Text>
          </View>
        );
      case AppScreen.AvatarSelection:
        return (
          <ScrollView contentContainerStyle={styles.avatarContainer}>
            <Text style={styles.avatarTitle}>בחירת אווטר</Text>
            <View style={styles.avatarGrid}>
              {AVATARS.map((av) => (
                <TouchableOpacity
                  key={av.id}
                  onPress={() => {
                    setCurrentUser({ ...currentUser, avatarId: av.id });
                    setScreen(AppScreen.Dashboard);
                  }}
                  style={[styles.avatarItem, currentUser.avatarId === av.id && styles.avatarItemActive]}
                >
                  <Image source={{ uri: getAvatarUri(av.id) }} style={styles.avatarImage} />
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.avatarButtonsRow}>
              <TouchableOpacity onPress={() => setScreen(AppScreen.Dashboard)} style={[styles.avatarButton, styles.avatarButtonPrimary]}>
                <Text style={styles.avatarButtonTextPrimary}>ביטול</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setScreen(AppScreen.Dashboard)} style={[styles.avatarButton, styles.avatarButtonSecondary]}>
                <Text style={styles.avatarButtonTextSecondary}>שמירה</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        );
      default:
        return (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Screen not implemented</Text>
          </View>
        );
    }
  };

  if (screen === AppScreen.Login) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <Login onLogin={handleLogin} errorMessage={loginError} />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ResearcherDashboard) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <Researcher />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ParticipantEntry) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ParticipantEntry participants={participants} onEnter={handleParticipantEnter} onCancel={() => setScreen(AppScreen.Login)} />
      </SafeAreaView>
    );
  }

  if ((screen === AppScreen.ExerciseDemo || screen === AppScreen.ExerciseTraining || screen === AppScreen.ExerciseMediated) && !currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.EmotionGauge && currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />

        <AppHeader title={getScreenTitle(screen)} user={currentUser} onHome={() => setScreen(AppScreen.Dashboard)} />
        <EmotionGauge
          gender={currentUser.gender}
          user={currentUser}
          onComplete={(_answers) => setScreen(AppScreen.Dashboard)}
          onBack={() => setScreen(AppScreen.Dashboard)}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ExerciseDemo || screen === AppScreen.ExerciseTraining || screen === AppScreen.ExerciseMediated) {
    const isDemo = screen === AppScreen.ExerciseDemo;
    const demoExercises = [MOCK_EXERCISES[0], MOCK_EXERCISES[1] ?? MOCK_EXERCISES[0]];
    const exerciseIndex = screen === AppScreen.ExerciseTraining ? 1 : 0;
    const exerciseToUse = isDemo ? demoExercises[demoIndex] : MOCK_EXERCISES[exerciseIndex];
    const mode = screen === AppScreen.ExerciseDemo ? 'demo' : screen === AppScreen.ExerciseTraining ? 'training' : 'mediated';
    const exitHandler = isDemo ? undefined : () => setScreen(AppScreen.Dashboard);
    const handleDemoComplete = () => {
      if (demoIndex === 0) {
        setDemoIndex(1);
      } else {
        setDemoIndex(0);
        setScreen(AppScreen.Dashboard);
      }
    };
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser!}
          onExit={exitHandler}
          onHome={() => {
            setDemoIndex(0);
            setScreen(AppScreen.Dashboard);
          }}
        />
        <Exercise
          exercise={exerciseToUse}
          mode={mode as any}
          user={currentUser!}
          onComplete={() => {
            if (isDemo) {
              handleDemoComplete();
            } else {
              setScreen(AppScreen.Dashboard);
            }
          }}
          onExit={() => {
            setDemoIndex(0);
            setScreen(AppScreen.Dashboard);
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <DashboardShell
        user={currentUser!}
        currentScreen={screen}
        title={getScreenTitle(screen)}
        onNavigate={setScreen}
        onLogout={() => {
          setScreen(AppScreen.Login);
          setCurrentUser(null);
          setLoginError('');
        }}
      >
        <View style={styles.content}>{renderDashboardContent()}</View>
      </DashboardShell>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { flex: 1 },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#444',
  },
  dashboardContainer: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashboardCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashboardTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#1f2937',
    textAlign: 'center',
  },
  dashboardSubtitle: {
    fontSize: 16,
    color: '#4b5563',
    marginBottom: 20,
    textAlign: 'center',
  },
  dashboardRowCenter: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 28,
  },
  dashboardCardHero: {
    alignItems: 'center',
    width: 220,
  },
  dashboardCircleHero: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  dashboardCircleHeroAlt: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  dashboardLogoHero: {
    width: 100,
    height: 100,
  },
  dashboardHeroTitle: {
    fontFamily: 'serif',
    fontWeight: '700',
    fontSize: 22,
    color: '#1f2937',
    textAlign: 'center',
    marginTop: 4,
  },
  dashboardHeroSubtitle: {
    fontFamily: 'serif',
    fontSize: 15,
    color: '#374151',
    textAlign: 'center',
    marginTop: 6,
  },
  dashboardHeroTitleRed: {
    color: '#b91c1c',
  },
  dashboardHeroSubtitleRed: {
    color: '#b91c1c',
  },
  dashboardFooter: {
    marginTop: 40,
    color: '#4b5563',
    fontSize: 14,
    fontFamily: 'serif',
  },
  avatarContainer: {
    padding: 16,
  },
  avatarTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 16,
    textAlign: 'center',
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  avatarItem: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#e5e7eb',
    backgroundColor: '#fff',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarItemActive: {
    borderColor: '#22c55e',
    backgroundColor: '#f0fdf4',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  avatarButtonsRow: {
    marginTop: 20,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  avatarButton: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 12,
    minWidth: 120,
    alignItems: 'center',
    marginHorizontal: 6,
  },
  avatarButtonPrimary: {
    backgroundColor: '#f87171',
  },
  avatarButtonSecondary: {
    backgroundColor: '#e5e7eb',
  },
  avatarButtonTextPrimary: {
    color: '#fff',
    fontWeight: '700',
  },
  avatarButtonTextSecondary: {
    color: '#4b5563',
    fontWeight: '700',
  },
});
