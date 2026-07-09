import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Image,
    SafeAreaView,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { Group, User } from "../../packages/types";
import {
  findAvatarById,
  getAvatarImageUriFromSource,
  normalizeAvatarId,
} from "../../packages/avatarHelpers";
import { participantEntryStyles } from '../styles/components/participantEntry';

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
  const buttonLocksRef = useRef<Record<string, boolean>>({});

  const clearInlineErrors = () => {
    setVerifyError("");
    setEntryValidationError("");
    setFidelityValidationError("");
    setMediationError("");
  };

  const getActiveInlineError = () =>
    verifyError || entryValidationError || fidelityValidationError || mediationError;

  const getOperatorLastParticipantIds = () => {
    if (!Array.isArray(currentOperator?.lastSubgroup)) {
      return [];
    }

    return currentOperator.lastSubgroup
      .map((value) => String(value ?? "").trim())
      .filter(Boolean);
  };

  const isButtonLocked = (key: string) => Boolean(buttonLocks[key]);

  const runWithClickGuard = (key: string, action: () => void | Promise<void>) => {
    if (buttonLocksRef.current[key]) {
      return;
    }

    buttonLocksRef.current[key] = true;
    setButtonLocks((prev) => ({ ...prev, [key]: true }));

    setTimeout(() => {
      delete buttonLocksRef.current[key];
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
      setSubgroupWarning("");
    } else {
      setVerifiedUser(null);
      clearInlineErrors();
      setVerifyError("פרטי המשתתף שהוזנו אינם קיימים במערכת");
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
    const operatorLastParticipantIds = getOperatorLastParticipantIds();
    if (operatorLastParticipantIds.length === 0) {
      return "ניתן למלא את השאלון רק לאחר המפגש ורק פעם אחת";
    }

    const trackedParticipantIds = new Set(operatorLastParticipantIds);

    const hasActiveTrackedParticipant = sourceParticipants.some((participant) => {
      const candidateParticipantId = String(participant.participantId ?? "").trim();
      if (!candidateParticipantId) return false;
      if (!trackedParticipantIds.has(candidateParticipantId)) return false;

      const status = String(participant.status ?? "").trim().toLowerCase();
      return status === "active";
    });

    return hasActiveTrackedParticipant
      ? null
      : "ניתן למלא את השאלון רק לאחר המפגש ורק פעם אחת";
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
      setMediationError("קודם יש להכניס מתאמנים על מנת לתווך אותם");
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
    const verifiedAvatarId = normalizeAvatarId(
      (verifiedUser as any)?.avatarId ?? (verifiedUser as any)?.avatar,
    );
    if (!verifiedAvatarId) return null;

    const source = findAvatarById(avatars, verifiedAvatarId)?.src;
    return getAvatarImageUriFromSource(source);
  })();

  const connectedPlayers = useMemo(() => {
    const trackedParticipantIds = new Set(getOperatorLastParticipantIds());
    if (trackedParticipantIds.size === 0) return [];

    return participants.filter((participant) => {
      const candidateParticipantId = String(participant.participantId ?? "").trim();
      if (!candidateParticipantId) return false;
      if (!trackedParticipantIds.has(candidateParticipantId)) return false;
      if (participant.group !== Group.Mediated) return false;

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
    const avatarId = normalizeAvatarId(
      (participant as any)?.avatarId ?? (participant as any)?.avatar,
    );

    const source = findAvatarById(avatars, avatarId)?.src;
    const imageUri = getAvatarImageUriFromSource(source);

    if (imageUri) {
      return { uri: imageUri };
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
        <Text style={styles.headerTitle}>הפעלת מתאמנים</Text>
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

      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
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
              <Text style={styles.label}>מזהה מתאמן</Text>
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
                אנא בדוק שפרטי המשתתף נכונים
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
          </View>
        </View>

        <View style={styles.footerButtons}>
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

const styles = participantEntryStyles;
