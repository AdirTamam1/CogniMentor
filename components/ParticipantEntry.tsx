import React, { useEffect, useState } from "react";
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
  avatars?: Array<{ id: string; src: string }>;
  onRefreshParticipants?: () => Promise<User[]>;
  onEnter: (user: User) => void | Promise<void>;
  onCancel: () => void;
  onManageParticipants: () => void;
  onToggleMediation: (shouldStart: boolean) => Promise<boolean>;
  onLoadMediationStatus: () => Promise<boolean>;
}

const defaultAvatar = require("../assets/images/no_pro.png");
const brandLogo = require("../assets/images/reallogo.png");

export const ParticipantEntry: React.FC<Props> = ({
  participants,
  avatars,
  onRefreshParticipants,
  onEnter,
  onCancel,
  onManageParticipants,
  onToggleMediation,
  onLoadMediationStatus,
}) => {
  const [participantId, setParticipantId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [verifiedUser, setVerifiedUser] = useState<User | null>(null);
  const [verifyError, setVerifyError] = useState("");
  const [isMediationActive, setIsMediationActive] = useState(false);
  const [isMediationLoading, setIsMediationLoading] = useState(false);
  const [mediationError, setMediationError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadStatus = async () => {
      setIsMediationLoading(true);
      setMediationError("");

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
      } finally {
        if (!cancelled) {
          setIsMediationLoading(false);
        }
      }
    };

    void loadStatus();

    return () => {
      cancelled = true;
    };
  }, [onLoadMediationStatus]);

  const handleVerify = async () => {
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
      setVerifyError("");
      setMediationError("");
    } else {
      setVerifiedUser(null);
      setVerifyError("פרטי המשתמש אינם קיימים במערכת");
      setMediationError("");
      setIsMediationActive(false);
    }
  };

  const handleEnter = () => {
    if (verifiedUser) {
      void onEnter(verifiedUser);
    }
  };

  const handleToggleMediation = async () => {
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
        <Text style={styles.headerTitle}>הכנסת משתתף למבחנים</Text>
        <Text style={styles.headerDate}>{new Date().toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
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
                  void handleVerify();
                }}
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
                  }}
                  style={styles.input}
                  editable={false}
                />
              </View>
            </View>

            {!!verifyError && (
              <Text style={styles.errorText}>{verifyError}</Text>
            )}

            {verifiedUser && !verifyError && (
              <Text style={styles.successText}>
                המשתמש קיים במערכת ניתן להיכנס כעת
              </Text>
            )}

            {!!mediationError && (
              <Text style={styles.errorText}>{mediationError}</Text>
            )}

            {verifiedUser && verifiedUser.group !== Group.Mediated && (
              <Text style={styles.helperStatusText}>
                תיווך זמין רק למשתתפים בקבוצת תיווך
              </Text>
            )}

            <Text style={styles.helperStatusText}>
              הכפתור מפעיל/מפסיק תיווך לכל המשתתפים שחוברו ע״י המשתמש הנוכחי
            </Text>
          </View>
        </View>

        <View style={styles.footerButtons}>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              false && styles.primaryButtonDisabled,
            ]}
            onPress={onManageParticipants}
          >
            <Text style={styles.manageText}>ניהול משתתפים</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => void handleToggleMediation()}
            disabled={isMediationLoading}
            style={[
              styles.mediationButton,
              isMediationActive
                ? styles.mediationButtonStop
                : styles.mediationButtonStart,
              isMediationLoading && styles.primaryButtonDisabled,
            ]}
          >
            <Text style={styles.mediationText}>
              {isMediationLoading
                ? "טוען..."
                : isMediationActive
                  ? "הפסק תיווך"
                  : "התחל תיווך"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleEnter}
            disabled={!verifiedUser}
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

          <TouchableOpacity onPress={onCancel} style={styles.cancelButton}>
            <Text style={styles.cancelText}>ביטול</Text>
          </TouchableOpacity>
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
  manageButton: {
    backgroundColor: "#16a34a",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  manageText: { color: "#fff", fontWeight: "700", fontSize: 16 },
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
