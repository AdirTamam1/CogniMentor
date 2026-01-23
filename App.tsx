import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import {
    Image,
    Modal,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { AddExercise } from "./components/AddExercise";
import { AppHeader, DashboardShell } from "./components/DashboardLayout";
import { EmotionGauge } from "./components/EmotionGauge";
import { Exercise } from "./components/Exercise";
import { FWIHeb } from "./components/FWIHeb";
import { Login } from "./components/Login";
import ManageParticipants from "./components/ManageParticipants";
import ManageSystemUsers from "./components/ManageSystemUsers";
import { ParticipantEntry } from "./components/ParticipantEntry";
import { Researcher } from "./components/Researcher";
import {
    AVATARS,
    getAvatarUri,
    MOCK_EXERCISES,
    participants,
    systemUsers,
} from "./constants";
import "./serverMockData";
import {
    AppScreen,
    ExerciseMetrics,
    Exercise as ExerciseType,
    FWITestResult,
    Group,
    LoginRequest,
    User,
} from "./types";
const cogniLogo = require("./assets/images/reallogo.png");
const dynamicLogo = require("./assets/images/main1.png");
const finishOwl = require("./assets/images/finish_targil.png");
const wellDoneOwl = require("./assets/images/well_done.png");

export default function App() {
  const [screen, setScreen] = useState<AppScreen>(AppScreen.Login);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loginError, setLoginError] = useState("");
  const [demoIndex, setDemoIndex] = useState(0);
  const [practiceIndex, setPracticeIndex] = useState(0); // מתקדם על כל התרגילים באימון/אימון מתווך
  const [userMetrics, setUserMetrics] = useState<
    Record<string, ExerciseMetrics[]>
  >({});
  const [demoCongratsVisible, setDemoCongratsVisible] = useState(false);
  const [demoCountdown, setDemoCountdown] = useState(5);
  const [finalDemoVisible, setFinalDemoVisible] = useState(false);
  const [statsVisible, setStatsVisible] = useState(false);
  const [researcherMetricsVisible, setResearcherMetricsVisible] =
    useState(false);
  const [researcherMetrics, setResearcherMetrics] = useState<
    Record<string, ExerciseMetrics[]>
  >({});
  const [selectedResearcherId, setSelectedResearcherId] = useState<
    string | null
  >(null);
  const [selectedResearcherJsonVisible, setSelectedResearcherJsonVisible] =
    useState(false);
  const [extraExercises, setExtraExercises] = useState<ExerciseType[]>([]);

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

  const handleLogin = (request: LoginRequest) => {
    const found = systemUsers.find(
      (u) => u.id === request.userId && u.password === request.password,
    );
    if (found) {
      setLoginError("");
      setStatsVisible(false);
      setCurrentUser(found);
      if (found.type === "researcher") {
        setScreen(AppScreen.ResearcherDashboard);
      } else {
        setScreen(AppScreen.ParticipantEntry);
      }
    } else {
      setLoginError("מזהה או סיסמה שגויים");
    }
  };

  const handleParticipantEnter = (participant: User) => {
    setCurrentUser(participant);
    setScreen(AppScreen.Dashboard);
    setStatsVisible(false);
  };

  const recordMetrics = (metrics: ExerciseMetrics) => {
    setUserMetrics((prev) => {
      const nextForUser = [...(prev[metrics.userId] || []), metrics];
      return { ...prev, [metrics.userId]: nextForUser };
    });
    // persist this metric immediately (per-step)
    void persistMetricToStorage(metrics);
  };

  const METRICS_KEY = (userId: string) => `metrics:${userId}`;
  const PROGRESS_KEY = (userId: string) => `progress:${userId}`;

  const persistMetricToStorage = async (metrics: ExerciseMetrics) => {
    try {
      const key = METRICS_KEY(metrics.userId);
      const existing = await AsyncStorage.getItem(key);
      const arr: ExerciseMetrics[] = existing ? JSON.parse(existing) : [];
      arr.push(metrics);
      await AsyncStorage.setItem(key, JSON.stringify(arr));
    } catch (e) {
      console.warn("Failed to persist metric", e);
    }
  };

  const persistUserProgress = async (
    userId: string,
    sessionCount: number,
    stepIndex: number,
  ) => {
    try {
      const key = PROGRESS_KEY(userId);
      await AsyncStorage.setItem(
        key,
        JSON.stringify({ sessionCount, stepIndex }),
      );
    } catch (e) {
      console.warn("Failed to persist user progress", e);
    }
  };

  const addNewExercise = (exercise: ExerciseType) => {
    const session = exercise.session ?? 1;
    const all = [...MOCK_EXERCISES, ...extraExercises];
    const maxStep = all
      .filter((ex) => (ex.session ?? 1) === session)
      .reduce((acc, ex) => Math.max(acc, ex.step ?? 0), 0);
    const nextStep = (maxStep || 0) + 1;
    const withStep = { ...exercise, step: nextStep, session };
    setExtraExercises((prev) => [...prev, withStep]);
    setScreen(AppScreen.ResearcherDashboard);
  };

  const loadUserProgress = async (userId: string) => {
    try {
      const key = PROGRESS_KEY(userId);
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as { sessionCount: number; stepIndex: number };
    } catch (e) {
      console.warn("Failed to load user progress", e);
      return null;
    }
  };

  const serializeUserMetrics = (
    allMetrics: Record<string, ExerciseMetrics[]>,
    userId: string,
  ) => ({
    userId,
    metrics: allMetrics[userId] || [],
  });

  const persistUserMetricsLocally = async (userId: string) => {
    const payload = serializeUserMetrics(userMetrics, userId);
    if (!payload.metrics.length) return;
    try {
      // log to console for debugging
      console.log("Metrics JSON:", JSON.stringify(payload, null, 2));
      // also persist full metrics array to AsyncStorage (backup)
      await AsyncStorage.setItem(
        METRICS_KEY(userId),
        JSON.stringify(payload.metrics),
      );
    } catch (err) {
      console.warn("Failed to persist metrics locally", err);
    }
  };

  const loadAllParticipantMetrics = async () => {
    const result: Record<string, ExerciseMetrics[]> = {};
    try {
      for (const p of participants) {
        try {
          const raw = await AsyncStorage.getItem(METRICS_KEY(p.id));
          result[p.id] = raw ? (JSON.parse(raw) as ExerciseMetrics[]) : [];
        } catch (e) {
          console.warn("Failed to load metrics for", p.id, e);
          result[p.id] = [];
        }
      }
    } catch (e) {
      console.warn("Failed to load participant metrics", e);
    }
    // merge in-memory metrics (current run) so researcher sees fresh data even before reload
    Object.entries(userMetrics).forEach(([uid, arr]) => {
      if (!result[uid]) result[uid] = [];
      // avoid duplicates by appending only new items not already present by timestamp+exerciseId
      const existing = new Set(
        result[uid].map((m) => `${m.exerciseId}-${m.timestamp}`),
      );
      arr.forEach((m) => {
        const key = `${m.exerciseId}-${m.timestamp}`;
        if (!existing.has(key)) {
          result[uid].push(m);
        }
      });
    });
    console.log(
      "Loaded participant metrics counts:",
      Object.fromEntries(Object.keys(result).map((k) => [k, result[k].length])),
    );
    return result;
  };

  const loadAllParticipantMetricsAndShow = async () => {
    const all = await loadAllParticipantMetrics();
    setResearcherMetrics(all);
    console.log("Researcher metrics prepared, opening modal");
    setResearcherMetricsVisible(true);
  };

  // בכל כניסה למסכי האימון הרגילים מאפסים את האינדקס כדי לעבור על כל התרגילים לפי הסדר
  useEffect(() => {
    if (
      screen === AppScreen.ExerciseTraining ||
      screen === AppScreen.ExerciseMediated
    ) {
      setPracticeIndex(0);
    }
  }, [screen]);

  const getScreenTitle = (scr: AppScreen) => {
    switch (scr) {
      case AppScreen.ExerciseDemo:
        return "תרגילי הדגמה";
      case AppScreen.ExerciseMediated:
        return "תרגילי אימון מתווך";
      case AppScreen.ExerciseTraining:
        return "אימון";
      case AppScreen.EmotionGauge:
        return "מד רגשות";
      case AppScreen.AvatarSelection:
        return "בחירת אווטר";
      case AppScreen.ParticipantEntry:
        return "אימות משתתף";
      case AppScreen.ResearcherDashboard:
        return "דשבורד חוקר";
      case AppScreen.FWIHeb:
        return "אתגר הצורות";
      case AppScreen.Dashboard:
      default:
        return "מסך ראשי";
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
                  style={[
                    styles.avatarItem,
                    currentUser.avatarId === av.id && styles.avatarItemActive,
                  ]}
                >
                  <Image
                    source={{ uri: getAvatarUri(av.id) }}
                    style={styles.avatarImage}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.avatarButtonsRow}>
              <TouchableOpacity
                onPress={() => setScreen(AppScreen.Dashboard)}
                style={[styles.avatarButton, styles.avatarButtonPrimary]}
              >
                <Text style={styles.avatarButtonTextPrimary}>ביטול</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setScreen(AppScreen.Dashboard)}
                style={[styles.avatarButton, styles.avatarButtonSecondary]}
              >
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

  if (screen === AppScreen.ManageParticipants) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ManageParticipants
          user={currentUser!}
          participants={participants}
          onBack={() =>
            setScreen(
              currentUser?.type === "teacher"
                ? AppScreen.ParticipantEntry
                : AppScreen.ResearcherDashboard,
            )
          }
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ManageSystemUsers) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ManageSystemUsers
          user={currentUser!}
          onBack={() => setScreen(AppScreen.ResearcherDashboard)}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ResearcherDashboard) {
    if (!currentUser) {
      setScreen(AppScreen.Login);
    }
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <Researcher
          user={currentUser!}
          onLogout={() => {
            setCurrentUser(null);
            setScreen(AppScreen.Login);
          }}
          onShowStats={() => void loadAllParticipantMetricsAndShow()}
          onHome={() => setScreen(AppScreen.ResearcherDashboard)}
          onAddExercises={() => setScreen(AppScreen.AddExercise)}
          onManageParticipants={() => setScreen(AppScreen.ManageParticipants)}
          onManageUsers={() => setScreen(AppScreen.ManageSystemUsers)}
          onParticipantEntry={() => setScreen(AppScreen.ParticipantEntry)}
        />
        {/* researcher metrics modals available inside researcher screen */}
        <Modal
          visible={researcherMetricsVisible}
          transparent
          animationType="slide"
        >
          <View style={styles.modalOverlay}>
            <View style={styles.statsCard}>
              <Text style={styles.modalTitle}>Metrics per participant</Text>
              <ScrollView style={{ maxHeight: 360 }}>
                {participants.map((p) => {
                  const arr = researcherMetrics[p.id] || [];
                  return (
                    <View key={p.id} style={styles.statsRow}>
                      <Text style={styles.statsRowTitle}>
                        {p.firstName} {p.lastName} ({p.id})
                      </Text>
                      <Text style={styles.statsRowText}>
                        Records: {arr.length}
                      </Text>
                      <View
                        style={{ flexDirection: "row", gap: 8, marginTop: 6 }}
                      >
                        <TouchableOpacity
                          onPress={() => {
                            setSelectedResearcherId(p.id);
                            setSelectedResearcherJsonVisible(true);
                          }}
                          style={[
                            styles.completeButton,
                            styles.completeButtonRaised,
                          ]}
                        >
                          <Text style={styles.completeButtonText}>
                            View JSON
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={async () => {
                            try {
                              const raw = await AsyncStorage.getItem(
                                METRICS_KEY(p.id),
                              );
                              const arr = raw
                                ? (JSON.parse(raw) as ExerciseMetrics[])
                                : [];
                              setResearcherMetrics((prev) => ({
                                ...prev,
                                [p.id]: arr,
                              }));
                            } catch (e) {
                              console.warn(
                                "Failed to reload metrics for",
                                p.id,
                                e,
                              );
                            }
                          }}
                          style={[
                            styles.completeButton,
                            styles.completeButtonOutlined,
                            { marginLeft: 8 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.completeButtonText,
                              { color: "#1f2937" },
                            ]}
                          >
                            Refresh
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
              {Object.values(researcherMetrics).every(
                (arr) => (arr || []).length === 0,
              ) && (
                <Text style={[styles.modalLine, { marginTop: 8 }]}>
                  אין נתונים שמורים עדיין. יש להשלים שלבים כתלמיד ואז לחזור
                  לכאן.
                </Text>
              )}
              <TouchableOpacity
                onPress={() => setResearcherMetricsVisible(false)}
                style={[
                  styles.completeButton,
                  styles.completeButtonRaised,
                  { marginTop: 12 },
                ]}
              >
                <Text style={styles.completeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        <Modal
          visible={selectedResearcherJsonVisible}
          transparent
          animationType="fade"
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.statsCard, { maxHeight: 520 }]}>
              <Text style={styles.modalTitle}>Participant JSON</Text>
              <ScrollView style={{ maxHeight: 420 }}>
                <Text style={styles.modalLine}>
                  {selectedResearcherId
                    ? JSON.stringify(
                        researcherMetrics[selectedResearcherId] || [],
                        null,
                        2,
                      )
                    : "No data"}
                </Text>
              </ScrollView>
              <TouchableOpacity
                onPress={() => setSelectedResearcherJsonVisible(false)}
                style={[
                  styles.completeButton,
                  styles.completeButtonRaised,
                  { marginTop: 12 },
                ]}
              >
                <Text style={styles.completeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.ParticipantEntry) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <ParticipantEntry
          participants={participants}
          onEnter={handleParticipantEnter}
          onCancel={() => setScreen(AppScreen.Login)}
          onManageParticipants={() => setScreen(AppScreen.ManageParticipants)}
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
          roleLabel="חוקר"
          roleIconSymbol={"🔍"}
          backgroundColor="#2563EB"
          onHome={() => setScreen(AppScreen.ResearcherDashboard)}
        />
        <AddExercise
          onSave={(ex) => addNewExercise(ex)}
          onCancel={() => setScreen(AppScreen.ResearcherDashboard)}
        />
      </SafeAreaView>
    );
  }

  if (
    (screen === AppScreen.ExerciseDemo ||
      screen === AppScreen.ExerciseTraining ||
      screen === AppScreen.ExerciseMediated) &&
    !currentUser
  ) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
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
          backgroundColor="#9966ff"
          onHome={() => setScreen(AppScreen.Dashboard)}
        />
        <FWIHeb
          user={currentUser}
          onComplete={(result: FWITestResult) => {
            console.log("FWI-Heb Result:", JSON.stringify(result, null, 2));
            // TODO: Persist FWI result to storage
            setScreen(AppScreen.Dashboard);
          }}
          onExit={() => setScreen(AppScreen.Dashboard)}
        />
      </SafeAreaView>
    );
  }

  if (screen === AppScreen.EmotionGauge && currentUser) {
    const metricsForUser = userMetrics[currentUser.id] || [];
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />

        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser}
          onHome={() => {
            setStatsVisible(false);
            setScreen(AppScreen.Dashboard);
          }}
          onStats={() => setStatsVisible(true)}
        />
        <EmotionGauge
          gender={currentUser.gender}
          user={currentUser}
          onComplete={(_answers) => setScreen(AppScreen.Dashboard)}
          onBack={() => setScreen(AppScreen.Dashboard)}
        />
        <StatsModal
          visible={statsVisible}
          onClose={() => setStatsVisible(false)}
          metrics={metricsForUser}
        />
      </SafeAreaView>
    );
  }

  if (
    screen === AppScreen.ExerciseDemo ||
    screen === AppScreen.ExerciseTraining ||
    screen === AppScreen.ExerciseMediated
  ) {
    const metricsForUser = currentUser ? userMetrics[currentUser.id] || [] : [];
    const isDemo = screen === AppScreen.ExerciseDemo;
    const allExercises = [...MOCK_EXERCISES, ...extraExercises];
    const demoExercises = [
      allExercises[0],
      allExercises[1],
      allExercises[2],
    ].filter(Boolean);
    const sessionNumber = currentUser ? currentUser.sessionCount || 1 : 1;
    const practiceExercises = allExercises
      .filter((ex) => (ex.session ?? 1) === sessionNumber)
      .sort((a, b) => (a.step ?? 0) - (b.step ?? 0)); // אימון מבוסס על session
    const exerciseToUse = isDemo
      ? demoExercises[demoIndex]
      : practiceExercises[practiceIndex];

    // אם לא נמצא תרגיל (אינדקס מחוץ לטווח), חוזרים לדשבורד ומאפסים אינדקסים כדי למנוע קריסה
    if (!exerciseToUse) {
      setPracticeIndex(0);
      setScreen(AppScreen.Dashboard);
      return null;
    }
    const mode =
      screen === AppScreen.ExerciseDemo
        ? "demo"
        : screen === AppScreen.ExerciseTraining
          ? "training"
          : "mediated";
    // Do not show the mediation 'exit' button on the mediated exercise screen
    const exitHandler =
      screen !== AppScreen.ExerciseMediated
        ? () => setScreen(AppScreen.Dashboard)
        : undefined;
    const handleDemoComplete = () => {
      if (demoIndex === 0) {
        setDemoCongratsVisible(true);
      } else {
        setFinalDemoVisible(true);
      }
    };
    const handlePracticeComplete = async () => {
      const nextIndex = practiceIndex + 1;
      if (!currentUser) return;
      if (nextIndex < practiceExercises.length) {
        setPracticeIndex(nextIndex);
        // persist progress (user is now at next step)
        await persistUserProgress(currentUser.id, sessionNumber, nextIndex);
        // also reflect on user object and participants list for crash recovery display
        setCurrentUser((prev) =>
          prev ? { ...prev, practiceIndex: nextIndex } : prev,
        );
        try {
          const idx = participants.findIndex((p) => p.id === currentUser.id);
          if (idx >= 0) participants[idx].practiceIndex = nextIndex;
        } catch (e) {
          // ignore if participants not mutable
        }
      } else {
        // persist metric backups and then advance session
        await persistUserMetricsLocally(currentUser.id);
        const prev = currentUser;
        const newCount = (prev.sessionCount || 1) + 1;
        // update in-memory participants list for consistency
        try {
          const idx = participants.findIndex((p) => p.id === prev.id);
          if (idx >= 0) {
            participants[idx].sessionCount = newCount;
            participants[idx].practiceIndex = 0;
          }
        } catch (e) {
          // ignore if participants not mutable
        }
        // update current user and persist new progress (start of next session)
        setCurrentUser({ ...prev, sessionCount: newCount, practiceIndex: 0 });
        await persistUserProgress(prev.id, newCount, 0);
        setScreen(AppScreen.Dashboard);
      }
    };
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AppHeader
          title={getScreenTitle(screen)}
          user={currentUser!}
          backgroundColor="#2563EB"
          onExit={exitHandler}
          onHome={() => {
            setDemoIndex(0);
            setPracticeIndex(0);
            setDemoCongratsVisible(false);
            setFinalDemoVisible(false);
            setStatsVisible(false);
            setScreen(AppScreen.Dashboard);
          }}
          onStats={() => setStatsVisible(true)}
        />
        <Exercise
          exercise={exerciseToUse}
          mode={mode as any}
          user={currentUser!}
          onComplete={(metrics) => {
            // attach session / step metadata so stored metrics are ready for DB upload
            const augmented = {
              ...metrics,
              session: (exerciseToUse.session ?? sessionNumber) as number,
              step: (exerciseToUse.step ?? practiceIndex + 1) as number,
            } as ExerciseMetrics & { session?: number; step?: number };
            recordMetrics(augmented);
            if (isDemo) {
              handleDemoComplete();
            } else {
              void handlePracticeComplete();
            }
          }}
          onExit={() => {
            setDemoIndex(0);
            setPracticeIndex(0);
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
                <Text style={styles.modalLine}>
                  התרגיל הבא יופיע בעוד {demoCountdown} שניות
                </Text>
                <Image
                  source={finishOwl}
                  style={styles.modalOwl}
                  resizeMode="contain"
                />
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
                <Image
                  source={wellDoneOwl}
                  style={styles.modalOwl}
                  resizeMode="contain"
                />
              </View>
            </View>
          </Modal>
        )}
        <StatsModal
          visible={statsVisible}
          onClose={() => setStatsVisible(false)}
          metrics={metricsForUser}
        />
      </SafeAreaView>
    );
  }

  const handleNavigate = async (target: AppScreen) => {
    // enforce participant group access rules:
    // Group.Mediated (1) => only ExerciseMediated
    // Group.Training (0) => only ExerciseTraining
    if (target === AppScreen.ExerciseMediated) {
      if (!currentUser) return;
      if (currentUser.group !== Group.Mediated) return;
    }
    if (target === AppScreen.ExerciseTraining) {
      if (!currentUser) return;
      if (currentUser.group !== Group.Training) return;
    }
    // if navigating to an exercise screen, try to restore progress for this user
    if (
      (target === AppScreen.ExerciseTraining ||
        target === AppScreen.ExerciseMediated) &&
      currentUser
    ) {
      const prog = await loadUserProgress(currentUser.id);
      if (prog) {
        // restore sessionCount and practiceIndex
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                sessionCount: prog.sessionCount,
                practiceIndex: prog.stepIndex || 0,
              }
            : prev,
        );
        setPracticeIndex(prog.stepIndex || 0);
      } else {
        // ensure starting at beginning of session
        setPracticeIndex(currentUser.practiceIndex ?? 0);
      }
    }
    setScreen(target);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <DashboardShell
        user={currentUser!}
        currentScreen={screen}
        title={getScreenTitle(screen)}
        onNavigate={handleNavigate}
        onLogout={() => {
          setScreen(AppScreen.Login);
          setCurrentUser(null);
          setLoginError("");
          setStatsVisible(false);
        }}
        onShowStats={() => setStatsVisible(true)}
      >
        <View style={styles.content}>{renderDashboardContent()}</View>
      </DashboardShell>
      <StatsModal
        visible={statsVisible}
        onClose={() => setStatsVisible(false)}
        metrics={userMetrics[currentUser!.id] || []}
      />
      <Modal
        visible={researcherMetricsVisible}
        transparent
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.statsCard}>
            <Text style={styles.modalTitle}>Metrics per participant</Text>
            <ScrollView style={{ maxHeight: 360 }}>
              {participants.map((p) => {
                const arr = researcherMetrics[p.id] || [];
                return (
                  <View key={p.id} style={styles.statsRow}>
                    <Text style={styles.statsRowTitle}>
                      {p.firstName} {p.lastName} ({p.id})
                    </Text>
                    <Text style={styles.statsRowText}>
                      Records: {arr.length}
                    </Text>
                    <View
                      style={{ flexDirection: "row", gap: 8, marginTop: 6 }}
                    >
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedResearcherId(p.id);
                          setSelectedResearcherJsonVisible(true);
                        }}
                        style={[
                          styles.completeButton,
                          styles.completeButtonRaised,
                        ]}
                      >
                        <Text style={styles.completeButtonText}>View JSON</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={async () => {
                          // quick reload for this participant
                          try {
                            const raw = await AsyncStorage.getItem(
                              METRICS_KEY(p.id),
                            );
                            const arr = raw
                              ? (JSON.parse(raw) as ExerciseMetrics[])
                              : [];
                            setResearcherMetrics((prev) => ({
                              ...prev,
                              [p.id]: arr,
                            }));
                          } catch (e) {
                            console.warn(
                              "Failed to reload metrics for",
                              p.id,
                              e,
                            );
                          }
                        }}
                        style={[
                          styles.completeButton,
                          styles.completeButtonOutlined,
                          { marginLeft: 8 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.completeButtonText,
                            { color: "#1f2937" },
                          ]}
                        >
                          Refresh
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
            {Object.keys(researcherMetrics).length === 0 && (
              <Text style={[styles.modalLine, { marginTop: 8 }]}>
                No persisted metrics found. Make sure participants completed
                steps first.
              </Text>
            )}
            <TouchableOpacity
              onPress={() => setResearcherMetricsVisible(false)}
              style={[
                styles.completeButton,
                styles.completeButtonRaised,
                { marginTop: 12 },
              ]}
            >
              <Text style={styles.completeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal
        visible={selectedResearcherJsonVisible}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.statsCard, { maxHeight: 520 }]}>
            <Text style={styles.modalTitle}>Participant JSON</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={styles.modalLine}>
                {selectedResearcherId
                  ? JSON.stringify(
                      researcherMetrics[selectedResearcherId] || [],
                      null,
                      2,
                    )
                  : "No data"}
              </Text>
            </ScrollView>
            <TouchableOpacity
              onPress={() => setSelectedResearcherJsonVisible(false)}
              style={[
                styles.completeButton,
                styles.completeButtonRaised,
                { marginTop: 12 },
              ]}
            >
              <Text style={styles.completeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const StatsModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  metrics: ExerciseMetrics[];
}> = ({ visible, onClose, metrics }) => {
  const avg = (arr: number[]) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  const responseTimes = metrics
    .map((m) => m.responseTimeMs)
    .filter((v): v is number => v !== null);
  const taskDurations = metrics.map((m) => m.taskDurationMs);
  const moves = metrics.map((m) => m.moveCount);
  const formatBoard = (board: ExerciseMetrics["userBoard"]) => {
    return Object.entries(board)
      .map(([cellId, cell]) => {
        const items = Object.values(cell.slots || {})
          .map((c) => `${c.color}${c.size}`)
          .join(",");
        return `${cellId}:${items || "-"}`;
      })
      .join(" | ");
  };
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.statsCard}>
          <Text style={styles.modalTitle}>סטטיסטיקה</Text>
          {metrics.length === 0 ? (
            <Text style={styles.modalLine}>אין נתונים עדיין.</Text>
          ) : (
            <View style={{ maxHeight: 360 }}>
              <Text style={styles.modalLine}>
                מספר תרגילים: {metrics.length}
              </Text>
              <Text style={styles.modalLine}>
                ממוצע זמן תגובה: {avg(responseTimes).toFixed(0)} מ"ש
              </Text>
              <Text style={styles.modalLine}>
                ממוצע משך תרגיל: {(avg(taskDurations) / 1000).toFixed(1)} שניות
              </Text>
              <Text style={styles.modalLine}>
                ממוצע תנועות: {avg(moves).toFixed(1)}
              </Text>
              <View style={styles.statsList}>
                <ScrollView>
                  {metrics
                    .slice()
                    .reverse()
                    .map((m, idx) => (
                      <View key={idx} style={styles.statsRow}>
                        <Text style={styles.statsRowTitle}>
                          {m.exerciseId} ({m.mode})
                        </Text>
                        <Text style={styles.statsRowText}>
                          RT: {m.responseTimeMs ?? "-"} ms | Dur:{" "}
                          {(m.taskDurationMs / 1000).toFixed(1)}s | Moves:{" "}
                          {m.moveCount}
                        </Text>
                        <Text style={styles.statsRowText}>
                          Abs: {m.absoluteScore} | Dim: C
                          {m.dimensionScores.color} S{m.dimensionScores.size} N
                          {m.dimensionScores.number} L
                          {m.dimensionScores.location} | Success:{" "}
                          {m.successRate.toFixed(0)}%
                        </Text>
                        <Text style={styles.statsRowText}>
                          Board4: {formatBoard(m.userBoard)}
                        </Text>
                        <Text style={styles.statsRowText}>
                          Target: {formatBoard(m.targetBoard)}
                        </Text>
                      </View>
                    ))}
                </ScrollView>
              </View>
            </View>
          )}
          <TouchableOpacity
            onPress={onClose}
            style={[
              styles.completeButton,
              styles.completeButtonRaised,
              { marginTop: 12 },
            ]}
          >
            <Text style={styles.completeButtonText}>סגור</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  content: { flex: 1 },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#444",
  },
  dashboardContainer: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  dashboardCenter: {
    alignItems: "center",
    justifyContent: "center",
  },
  dashboardTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: "#1f2937",
    textAlign: "center",
  },
  dashboardSubtitle: {
    fontSize: 16,
    color: "#4b5563",
    marginBottom: 20,
    textAlign: "center",
  },
  dashboardRowCenter: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
    gap: 28,
  },
  dashboardCardHero: {
    alignItems: "center",
    width: 220,
  },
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
  dashboardLogoHero: {
    width: 100,
    height: 100,
  },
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
  dashboardHeroTitleRed: {
    color: "#b91c1c",
  },
  dashboardHeroSubtitleRed: {
    color: "#b91c1c",
  },
  dashboardFooter: {
    marginTop: 40,
    color: "#4b5563",
    fontSize: 14,
    fontFamily: "serif",
  },
  avatarContainer: {
    padding: 16,
  },
  avatarTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 16,
    textAlign: "center",
  },
  avatarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  avatarItem: {
    width: "23%",
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarItemActive: {
    borderColor: "#22c55e",
    backgroundColor: "#f0fdf4",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    resizeMode: "contain",
  },
  avatarButtonsRow: {
    marginTop: 20,
    flexDirection: "row",
    justifyContent: "center",
  },
  avatarButton: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 12,
    minWidth: 120,
    alignItems: "center",
    marginHorizontal: 6,
  },
  avatarButtonPrimary: {
    backgroundColor: "#f87171",
  },
  avatarButtonSecondary: {
    backgroundColor: "#e5e7eb",
  },
  avatarButtonTextPrimary: {
    color: "#fff",
    fontWeight: "700",
  },
  avatarButtonTextSecondary: {
    color: "#4b5563",
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 10,
    color: "#111827",
  },
  modalLine: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    textAlign: "center",
    marginBottom: 6,
  },
  modalOwl: {
    width: 120,
    height: 140,
    marginTop: 10,
  },
  statsCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: "stretch",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 8,
  },
  statsList: {
    marginTop: 10,
    maxHeight: 300,
  },
  statsRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  statsRowTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  statsRowText: {
    fontSize: 14,
    color: "#374151",
  },
  completeButton: {
    backgroundColor: "#2E7D32",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  completeButtonRaised: {
    transform: [{ translateY: -2 }],
  },
  completeButtonOutlined: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  completeButtonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
