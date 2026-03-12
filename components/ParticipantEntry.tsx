import React, { useEffect, useMemo, useState } from "react";
import {
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { Group, User } from "../types";

interface Props {
  participants: User[];
  currentOperator?: User | null;
  avatars?: Array<{ id: string; src: string }>;
  onRefreshParticipants?: () => Promise<User[]>;
  onEnter: (user: User) => void | Promise<void>;
  onCancel: () => void;
  onManageParticipants: () => void;
  onOpenFidelityIntervention: () => void;
  onToggleMediation: (shouldStart: boolean) => Promise<boolean>;
  onLoadMediationStatus: () => Promise<boolean>;
}

const defaultAvatar = require("../assets/images/no_pro.png");
const brandLogo = require("../assets/images/reallogo.png");

export const ParticipantEntry: React.FC<Props> = ({
  participants,
  currentOperator,
  avatars,
  onRefreshParticipants,
  onEnter,
  onCancel,
  onManageParticipants,
  onOpenFidelityIntervention,
  onToggleMediation,
  onLoadMediationStatus,
}) => {
  const CLICK_GUARD_MS = 750;
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [participantId, setParticipantId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [verifiedUser, setVerifiedUser] = useState<User | null>(null);
  const [verifyError, setVerifyError] = useState("");
  const [subgroupWarning, setSubgroupWarning] = useState("");
  const [isMediationActive, setIsMediationActive] = useState(false);
  const [isMediationLoading, setIsMediationLoading] = useState(false);
  const [mediationError, setMediationError] = useState("");
  const [fidelityValidationError, setFidelityValidationError] = useState("");
  const [entryValidationError, setEntryValidationError] = useState("");
  const [buttonLocks, setButtonLocks] = useState<Record<string, boolean>>({});

  const clearInlineErrors = () => {
    setVerifyError("");
    setEntryValidationError("");
    setFidelityValidationError("");
    setMediationError("");
  };

  const getActiveInlineError = () =>
    verifyError || entryValidationError || fidelityValidationError || mediationError;

  const isButtonLocked = (key: string) => Boolean(buttonLocks[key]);

  const runWithClickGuard = (key: string, action: () => void | Promise<void>) => {
    let lockAcquired = false;

    setButtonLocks((prev) => {
      if (prev[key]) return prev;
      lockAcquired = true;
      return { ...prev, [key]: true };
    });

    if (!lockAcquired) {
      return;
    }

    setTimeout(() => {
      setButtonLocks((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, CLICK_GUARD_MS);

    void action();
  };

  useEffect(() => {
    let cancelled = false;

    const loadStatus = async () => {
      try {
        const isActive = await onLoadMediationStatus();
        if (!cancelled) {
          setIsMediationActive(Boolean(isActive));
        }
      } catch {
        if (!cancelled) {
          setIsMediationActive(false);
          setMediationError("טעינת סטטוס תיווך נכשלה");
        }
      }
    };

    void loadStatus();

    return () => {
      cancelled = true;
    };
  }, [onLoadMediationStatus]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleVerify = async () => {
    clearInlineErrors();

    let latestParticipants = participants;
    if (onRefreshParticipants) {
      try {
        latestParticipants = await onRefreshParticipants();
      } catch {
        latestParticipants = participants;
      }
    }

    const user = latestParticipants.find(
      (u) => u.participantId === participantId.trim(),
    );
    if (user) {
      setFirstName(user.firstName);
      setLastName(user.lastName);
      setVerifiedUser(user);
      clearInlineErrors();

      const participantSubgroup = Number(user.subgroup);
      const operatorLastSubgroup = Number(currentOperator?.lastSubgroup);
      const hasParticipantSubgroup = Number.isInteger(participantSubgroup);
      const hasOperatorLastSubgroup = Number.isInteger(operatorLastSubgroup);

      if (
        hasParticipantSubgroup &&
        (hasOperatorLastSubgroup && (operatorLastSubgroup !== participantSubgroup))
      ) {
        setSubgroupWarning(
          "משתתף זה בקבוצה אחרת מהאחרונה של המתווך המחובר",
        );
      } else {
        setSubgroupWarning("");
      }
    } else {
      setVerifiedUser(null);
      clearInlineErrors();
      setVerifyError("פרטי המשתמש אינם קיימים במערכת");
      setSubgroupWarning("");
      setIsMediationActive(false);
    }
  };

  const handleEnter = () => {
    clearInlineErrors();

    if (!verifiedUser) {
      setEntryValidationError("יש לבחור משתמש להכניס");
      return;
    }

    void onEnter(verifiedUser);
  };

  const getFidelityBlockingMessage = (sourceParticipants: User[]) => {
    const currentOperatorLastSubgroup = Number(currentOperator?.lastSubgroup);
    const hasOperatorLastSubgroup = Number.isInteger(currentOperatorLastSubgroup);

    if (!hasOperatorLastSubgroup) {
      return "ניתן למלא את השאלון רק לאחר המפגש ורק פעם אחת";
    }

    const hasActiveParticipantInSubgroup = sourceParticipants.some((participant) => {
      const participantSubgroup = Number(participant.subgroup);
      if (!Number.isInteger(participantSubgroup)) return false;
      if (participantSubgroup !== currentOperatorLastSubgroup) return false;

      const status = String(participant.status ?? "").trim().toLowerCase();
      return status === "active";
    });

    return hasActiveParticipantInSubgroup
      ? "ניתן למלא את השאלון רק לאחר המפגש ורק פעם אחת"
      : null;
  };

  const handleOpenFidelityIntervention = async () => {
    clearInlineErrors();

    let latestParticipants = participants;
    if (onRefreshParticipants) {
      try {
        latestParticipants = await onRefreshParticipants();
      } catch {
        latestParticipants = participants;
      }
    }

    const blockingMessage = getFidelityBlockingMessage(latestParticipants);
    if (blockingMessage) {
      setFidelityValidationError(blockingMessage);
      return;
    }

    onOpenFidelityIntervention();
  };

  const handleToggleMediation = async () => {
    clearInlineErrors();

    if (isStartMediationDisabled) {
      setMediationError("קודם יש להכניס משתתפים על מנת לתווך אותם");
      return;
    }

    setIsMediationLoading(true);
    setMediationError("");
    try {
      const nextActive = await onToggleMediation(!isMediationActive);
      setIsMediationActive(Boolean(nextActive));
    } catch {
      setMediationError("פעולת תיווך נכשלה");
    } finally {
      setIsMediationLoading(false);
    }
  };

  const verifiedAvatarUri = (() => {
    if (!verifiedUser?.avatarId) return null;
    const source = avatars?.find(
      (avatar) => String(avatar.id) === String(verifiedUser.avatarId),
    )?.src;
    if (!source) return null;
    return source.replace("/svg", "/png");
  })();

  const connectedPlayers = useMemo(() => {
    const operatorLastSubgroup = Number(currentOperator?.lastSubgroup);
    if (!Number.isInteger(operatorLastSubgroup)) return [];

    return participants.filter((participant) => {
      const participantSubgroup = Number(participant.subgroup);
      if (!Number.isInteger(participantSubgroup)) return false;
      if (participantSubgroup !== operatorLastSubgroup) return false;

      const status = String(participant.status ?? "").trim().toLowerCase();
      return status === "active";
    });
  }, [participants, currentOperator?.lastSubgroup]);

  const hasResearchGroupConnectedPlayer = useMemo(
    () => connectedPlayers.some((participant) => participant.group === Group.Mediated),
    [connectedPlayers],
  );

  const isStartMediationDisabled =
    !isMediationActive && !hasResearchGroupConnectedPlayer;

  const isFidelityButtonDisabled = Boolean(getFidelityBlockingMessage(participants));

  const getParticipantAvatarSource = (participant: User) => {
    const source = avatars?.find(
      (avatar) => String(avatar.id) === String(participant.avatarId),
    )?.src;

    if (source) {
      return { uri: source.replace("/svg", "/png") };
    }

    return defaultAvatar;
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.brandCircle}>
            <Image
              source={brandLogo}
              style={styles.brandLogo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.brandText}>CogniMentor</Text>
        </View>
        <Text style={styles.headerTitle}>הפעלת משתתפים</Text>
        <Text style={styles.headerDate}>
          {currentTime.toLocaleString("en-GB", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.mainContent}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              {verifiedAvatarUri ? (
                <Image
                  source={{ uri: verifiedAvatarUri }}
                  style={styles.avatarImage}
                  resizeMode="contain"
                />
              ) : (
                <Image
                  source={defaultAvatar}
                  style={styles.avatarImage}
                  resizeMode="contain"
                />
              )}
            </View>
          </View>

          <View style={styles.form}>
            <View style={styles.row}>
              <Text style={styles.label}>מזהה משתתף</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  value={participantId}
                  onChangeText={(text) => {
                    setParticipantId(text);
                    setVerifiedUser(null);
                    setVerifyError("");
                    setSubgroupWarning("");
                    clearInlineErrors();
                  }}
                  style={styles.input}
                  keyboardType="number-pad"
                  maxLength={5}
                  returnKeyType="go"
                  onSubmitEditing={() => {
                    if (verifiedUser) {
                      handleEnter();
                    } else {
                      void handleVerify();
                    }
                  }}
                />
              </View>
              <Text style={styles.helperText}>(חמש ספרות אחרונות של ת.ז)</Text>
            </View>

            <View style={[styles.row, styles.namesRow]}>
              <TouchableOpacity
                onPress={() => {
                  runWithClickGuard("verify", handleVerify);
                }}
                disabled={isButtonLocked("verify")}
                style={styles.verifyButton}
              >
                <Text style={styles.verifyText}>אימות פרטים</Text>
              </TouchableOpacity>
              <View style={styles.nameField}>
                <Text style={styles.nameLabel}>שם משפחה</Text>
                <TextInput
                  value={lastName}
                  onChangeText={(text) => {
                    setLastName(text);
                    setVerifiedUser(null);
                    setVerifyError("");
                    setSubgroupWarning("");
                    clearInlineErrors();
                  }}
                  style={styles.input}
                  editable={false}
                />
              </View>
              <View style={styles.nameField}>
                <Text style={styles.nameLabel}>שם פרטי</Text>
                <TextInput
                  value={firstName}
                  onChangeText={(text) => {
                    setFirstName(text);
                    setVerifiedUser(null);
                    setVerifyError("");
                    setSubgroupWarning("");
                    clearInlineErrors();
                  }}
                  style={styles.input}
                  editable={false}
                />
              </View>
            </View>

            {verifiedUser && !verifyError && (
              <Text style={styles.successText}>
                המשתמש קיים במערכת ניתן להיכנס כעת
              </Text>
            )}

            {!!subgroupWarning && (
              <Text style={styles.warningText}>{subgroupWarning}</Text>
            )}

            <View style={styles.mediationErrorSlot}>
              {!!getActiveInlineError() && (
                <Text style={styles.errorText}>
                  {getActiveInlineError()}
                </Text>
              )}
            </View>

            {verifiedUser && verifiedUser.group !== Group.Mediated && (
              <Text style={styles.helperStatusText}>
                תיווך זמין רק למשתתפים בקבוצת תיווך
              </Text>
            )}

          </View>
        </View>

        <View style={styles.footerButtons}>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              false && styles.primaryButtonDisabled,
            ]}
            onPress={() => {
              runWithClickGuard("manage-participants", async () => {
                onManageParticipants();
              });
            }}
            disabled={isButtonLocked("manage-participants")}
          >
            <Text style={styles.manageText}>ניהול משתתפים</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.fidelityButton,
              isFidelityButtonDisabled && styles.primaryButtonDisabled,
            ]}
            disabled={isButtonLocked("fidelity")}
            onPress={() => {
              runWithClickGuard("fidelity", handleOpenFidelityIntervention);
            }}
          >
            <Text
              style={[
                styles.fidelityText,
                isFidelityButtonDisabled && styles.primaryTextDisabled,
              ]}
            >
              שאלון fidelity
            </Text>
          </TouchableOpacity>
  
          <TouchableOpacity
            onPress={() => {
              runWithClickGuard("mediation", handleToggleMediation);
            }}
            disabled={isMediationLoading || isButtonLocked("mediation")}
            style={[
              styles.mediationButton,
              isMediationActive
                ? styles.mediationButtonStop
                : styles.mediationButtonStart,
              (isMediationLoading || isStartMediationDisabled) &&
              styles.primaryButtonDisabled,
            ]}
          >
            <Text style={[
              styles.mediationText,
              (isMediationLoading || isStartMediationDisabled) &&
              styles.primaryTextDisabled
              ]}>
              {isMediationLoading
                ? "טוען..."
                : isMediationActive
                  ? "הפסק תיווך"
                  : "התחל תיווך"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              runWithClickGuard("enter", async () => {
                handleEnter();
              });
            }}
            disabled={isButtonLocked("enter")}
            style={[
              styles.primaryButton,
              !verifiedUser && styles.primaryButtonDisabled,
            ]}
          >
            <Text
              style={[
                styles.primaryText,
                !verifiedUser && styles.primaryTextDisabled,
              ]}
            >
              כניסה
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              runWithClickGuard("cancel", async () => {
                onCancel();
              });
            }}
            disabled={isButtonLocked("cancel")}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelText}>התנתקות</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.connectedPlayersSection}>
          <Text style={styles.connectedPlayersTitle}>שחקנים מחוברים בקבוצתנו</Text>

          <View style={styles.connectedPlayersHeaderRow}>
            <Text style={[styles.connectedPlayersHeaderCell, styles.avatarCell]}>
              
            </Text>
            <Text style={[styles.connectedPlayersHeaderCell, styles.firstNameCell]}>
              שם פרטי
            </Text>
            <Text style={[styles.connectedPlayersHeaderCell, styles.lastNameCell]}>
              שם משפחה
            </Text>
          </View>

          {connectedPlayers.map((participant) => (
            <View
              key={String(participant.participantId ?? participant.id)}
              style={styles.connectedPlayersDataRow}
            >
              <View style={[styles.connectedPlayersDataCell, styles.avatarCell]}>
                <Image
                  source={getParticipantAvatarSource(participant)}
                  style={styles.connectedPlayerAvatar}
                  resizeMode="contain"
                />
              </View>
              <Text style={[styles.connectedPlayersDataCell, styles.firstNameCell]}>
                {participant.firstName || "-"}
              </Text>
              <Text style={[styles.connectedPlayersDataCell, styles.lastNameCell]}>
                {participant.lastName || "-"}
              </Text>
            </View>
          ))}

          {connectedPlayers.length === 0 && (
            <Text style={styles.connectedPlayersEmptyText}>אין שחקנים מחוברים כרגע</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  header: {
    backgroundColor: "#B2EBF2",
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: { flexDirection: "row", alignItems: "center" },
  brandCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
    marginRight: 8,
  },
  brandLogo: { width: "100%", height: "100%" },
  brandText: { fontWeight: "700", fontSize: 18, color: "#111827" },
  headerTitle: {
    position: "absolute",
    left: "50%",
    transform: [{ translateX: -110 }],
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  headerDate: { fontFamily: "monospace", fontSize: 16, color: "#374151" },
  body: { padding: 16 },
  mainContent: {
    flexDirection: "row",
    width: "100%",
    alignItems: "flex-start",
  },
  avatarWrapper: { width: "25%", alignItems: "center", paddingTop: 20 },
  avatarCircle: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: "#f3f4f6",
    borderWidth: 2,
    borderColor: "#e5e7eb",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: { width: "100%", height: "100%", borderRadius: 64 },
  avatarPlaceholder: { fontSize: 48, color: "#9ca3af" },
  form: { width: "75%" },
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginBottom: 14,
    gap: 10,
  },
  label: { fontSize: 18, minWidth: 120 },
  inputContainer: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 16,
    textAlign: "right",
    backgroundColor: "#fff",
  },
  helperText: { fontSize: 12, color: "#6b7280", textAlign: "center" },
  namesRow: { marginTop: 8, flexDirection: "row", gap: 10 },
  nameField: { flex: 1, marginHorizontal: 6 },
  nameLabel: { fontSize: 16 },
  verifyRow: { marginTop: 10 },
  verifyButton: {
    backgroundColor: "#90cdf4",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignSelf: "center",
    marginLeft: 16,
    marginTop: 20,
  },
  verifyText: { fontWeight: "700", color: "#1f2937" },
  errorText: { color: "#dc2626", fontWeight: "700", marginTop: 8 },
  warningText: { color: "#b45309", fontWeight: "700", marginTop: 8 },
  mediationErrorSlot: {
    minHeight: 30,
    justifyContent: "flex-start",
  },
  successText: {
    color: "#16a34a",
    fontWeight: "700",
    marginTop: 8,
    textAlign: "right",
  },
  helperStatusText: {
    color: "#374151",
    marginTop: 6,
    textAlign: "right",
    fontSize: 13,
  },
  footerButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 20,
    marginTop: 24,
  },
  connectedPlayersSection: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#fff",
  },
  connectedPlayersTitle: {
    textAlign: "right",
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#f3f4f6",
  },
  connectedPlayersHeaderRow: {
    flexDirection: "row-reverse",
    borderTopWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#eef2ff",
  },
  connectedPlayersDataRow: {
    flexDirection: "row-reverse",
    borderTopWidth: 1,
    borderColor: "#e5e7eb",
  },
  connectedPlayersHeaderCell: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    textAlign: "right",
    fontWeight: "700",
    color: "#1f2937",
    borderLeftWidth: 1,
    borderColor: "#e5e7eb",
  },
  connectedPlayersDataCell: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    textAlign: "right",
    color: "#111827",
    borderLeftWidth: 1,
    borderColor: "#e5e7eb",
    justifyContent: "center",
    alignItems: "flex-end",
  },
  avatarCell: {
    width: 90,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: 0,
  },
  firstNameCell: {
    flex: 1,
  },
  lastNameCell: {
    flex: 1,
  },
  connectedPlayerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  connectedPlayersEmptyText: {
    textAlign: "center",
    color: "#6b7280",
    paddingVertical: 14,
    fontWeight: "600",
  },
  manageButton: {
    backgroundColor: "#16a34a",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  manageText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  fidelityButton: {
    backgroundColor: "#7e57c2",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  fidelityText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  mediationButton: {
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 12,
  },
  mediationButtonStart: {
    backgroundColor: "#2563eb",
  },
  mediationButtonStop: {
    backgroundColor: "#f59e0b",
  },
  mediationText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  primaryButton: {
    backgroundColor: "#00C853",
    paddingVertical: 12,
    paddingHorizontal: 26,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 2,
  },
  primaryButtonDisabled: { backgroundColor: "#EEEEEE" },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  primaryTextDisabled: { color: "#9ca3af" },
  cancelButton: {
    backgroundColor: "#FF5252",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  cancelText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
