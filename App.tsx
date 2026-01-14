import React, { useEffect, useState } from 'react';
import { Image, Modal, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader, DashboardShell } from './components/DashboardLayout';
import { EmotionGauge } from './components/EmotionGauge';
import { Exercise } from './components/Exercise';
import { Login } from './components/Login';
import { ParticipantEntry } from './components/ParticipantEntry';
import { Researcher } from './components/Researcher';
import { AVATARS, getAvatarUri, MOCK_EXERCISES, participants, systemUsers } from './constants';
import { SERVER_MOCK_DATA } from './serverMockData';
import { AppScreen, LoginRequest, User } from './types';
const cogniLogo = require('./assets/images/reallogo.png');
const dynamicLogo = require('./assets/images/main1.png');
const finishOwl = require('./assets/images/finish_targil.png');
const wellDoneOwl = require('./assets/images/well_done.png');
const SCREENS_REQUIRING_USER: AppScreen[] = [
  AppScreen.Dashboard,
  AppScreen.AvatarSelection,
  AppScreen.EmotionGauge,
  AppScreen.ExerciseDemo,
  AppScreen.ExerciseTraining,
  AppScreen.ExerciseMediated,
];

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(SERVER_MOCK_DATA.participants.find((user) => user.firstName === 'testUser') as User || null);
    const [screen, setScreen] = useState<AppScreen>(AppScreen.ExerciseTraining); //todo remove, quick toggle for developing
  // const [screen, setScreen] = useState<AppScreen>(AppScreen.Login);
  const [loginError, setLoginError] = useState('');
  const [demoIndex, setDemoIndex] = useState(0);
  const [demoCongratsVisible, setDemoCongratsVisible] = useState(false);
  const [demoCountdown, setDemoCountdown] = useState(5);
  const [finalDemoVisible, setFinalDemoVisible] = useState(false);

  useEffect(() => {
    if (!demoCongratsVisible) return;
    setDemoCountdown(5);
    const tick = setInterval(() => {
      setDemoCountdown((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);
    const timeout = setTimeout(() => {
      setDemoCongratsVisible(false);
      setDemoIndex(1);
    }, 5000);
    return () => {
      clearInterval(tick);
      clearTimeout(timeout);
    };
  }, [demoCongratsVisible]);

  useEffect(() => {
    if (!finalDemoVisible) return;
    const timeout = setTimeout(() => {
      setFinalDemoVisible(false);
      setDemoIndex(0);
      setScreen(AppScreen.Dashboard);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [finalDemoVisible]);

  useEffect(() => {
    if (!currentUser && SCREENS_REQUIRING_USER.includes(screen)) {
      setScreen(AppScreen.Login);
    }
  }, [currentUser, screen]);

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
                <Text style={[styles.dashboardHeroSubtitle, styles.dashboardHeroSubtitleRed]}>David Tzuriel water Prof.</Text>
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
    const exitHandler = screen === AppScreen.ExerciseMediated ? () => setScreen(AppScreen.Dashboard) : undefined;
    const handleDemoComplete = () => {
      if (demoIndex === 0) {
        setDemoCongratsVisible(true);
      } else {
        setFinalDemoVisible(true);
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
            setDemoCongratsVisible(false);
            setFinalDemoVisible(false);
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
            setDemoCongratsVisible(false);
            setFinalDemoVisible(false);
            setScreen(AppScreen.Dashboard);
          }}
        />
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
    color: '#111827',
  },
  modalLine: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 6,
  },
  modalOwl: {
    width: 120,
    height: 140,
    marginTop: 10,
  },
});
