import React from "react";
import { useRouter } from "expo-router";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { appStyles } from "../../App.styles";
import { useAppSession } from "../../router/state/AppSessionContext";
import { sendJsonRequest } from "../../services/apiClient";
import { updatePasswordStyles as styles } from "../../styles/components/updatePassword";

const SERVER_CODE_CURRENT_MISMATCH = "PASSWORD_CURRENT_MISMATCH";
const SERVER_CODE_POLICY_INVALID = "PASSWORD_POLICY_INVALID";

const hasNoTripleRepeat = (value: string) => !/(.)\1\1/.test(value);

const resolveRuleColor = (
  startedTyping: boolean,
  passed: boolean,
  baseStyle: {
    color: string;
  },
) => {
  if (!startedTyping) {
    return baseStyle;
  }

  return passed ? styles.rulePass : styles.ruleFail;
};

export default function UpdatePasswordRoute() {
  const app = useAppSession();
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showNewPassword, setShowNewPassword] = React.useState(false);
  const [historyRuleState, setHistoryRuleState] = React.useState<
    "neutral" | "pass" | "fail"
  >("neutral");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const identity = React.useMemo(() => {
    if (app.passwordResetIdentity) {
      return app.passwordResetIdentity;
    }

    if (app.currentUser) {
      return {
        id: String(app.currentUser.id ?? ""),
        firstName: String(app.currentUser.firstName ?? ""),
        lastName: String(app.currentUser.lastName ?? ""),
      };
    }

    return null;
  }, [app.currentUser, app.passwordResetIdentity]);

  const idDigits = React.useMemo(() => {
    if (!identity?.id) {
      return new Set<string>();
    }

    return new Set((identity.id.match(/\d/g) || []).map(String));
  }, [identity?.id]);

  const checks = React.useMemo(() => {
    const hasLower = /[a-z]/.test(newPassword);
    const hasUpper = /[A-Z]/.test(newPassword);
    const hasDigit = /\d/.test(newPassword);
    const hasSpecial = /[#@$&]/.test(newPassword);
    const containsBlockedDigit = Array.from(newPassword).some(
      (char) => idDigits.has(char),
    );

    return {
      minLength: newPassword.length >= 6,
      hasLowercase: hasLower,
      hasUppercase: hasUpper,
      hasDigit: hasDigit,
      hasSpecial: hasSpecial,
      noUserIdDigit: !containsBlockedDigit,
      noTripleRepeat: hasNoTripleRepeat(newPassword),
      confirmMatch: confirmPassword.length > 0 && confirmPassword === newPassword,
    };
  }, [confirmPassword, idDigits, newPassword]);

  const startedTypingNewPassword = newPassword.length > 0;
  const canSave =
    Boolean(identity?.id) &&
    currentPassword.length > 0 &&
    checks.minLength &&
    checks.hasLowercase &&
    checks.hasUppercase &&
    checks.hasDigit &&
    checks.hasSpecial &&
    checks.noUserIdDigit &&
    checks.noTripleRepeat &&
    checks.confirmMatch &&
    !isSubmitting;

  React.useEffect(() => {
    setHistoryRuleState("neutral");
  }, [newPassword]);

  const handleCancel = () => {
    router.replace("/login");
  };

  const handleSave = async () => {
    if (!identity || !canSave) {
      return;
    }

    try {
      setIsSubmitting(true);

      const result = await sendJsonRequest("/auth/update-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: identity.id,
          firstName: identity.firstName,
          lastName: identity.lastName,
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const historySatisfied =
        typeof result.payload?.historyRuleSatisfied === "boolean"
          ? result.payload.historyRuleSatisfied
          : null;

      if (historySatisfied === true) {
        setHistoryRuleState("pass");
      }
      if (historySatisfied === false) {
        setHistoryRuleState("fail");
      }

      if (!result.response.ok) {
        const code = String(result.payload?.code ?? "");

        if (code === SERVER_CODE_CURRENT_MISMATCH) {
          Alert.alert("שגיאה", "הסיסמה שהזנת אינה נכונה");
          return;
        }

        if (code === SERVER_CODE_POLICY_INVALID) {
          const reason = String(result.payload?.reason ?? "סיבה לא ידועה");
          Alert.alert(
            "שגיאה",
            `הסיסמה החדשה אינה עומדת הכללים, ${reason}`,
          );
          return;
        }

        Alert.alert("שגיאה", String(result.payload?.error ?? "עדכון הסיסמה נכשל"));
        return;
      }

      setHistoryRuleState("pass");
      app.setPasswordResetIdentity(null);
      app.setLoginError("");
      app.setLoginErrorCode(null);

      Alert.alert("הצלחה", "הסיסמה עודכנה בהצלחה");
      router.replace("/login");
    } catch (error) {
      console.warn("update password request failed", error);
      Alert.alert("שגיאה", "עדכון הסיסמה נכשל, נסו שוב");
    } finally {
      setIsSubmitting(false);
    }
  };

  const historyRuleStyle =
    historyRuleState === "pass"
      ? styles.rulePass
      : historyRuleState === "fail"
      ? styles.ruleFail
      : styles.ruleNeutral;

  if (!identity) {
    return (
      <SafeAreaView style={appStyles.container}>
        <View style={styles.root}>
          <View style={styles.inner}>
            <Text style={styles.fallbackText}>
              לא נמצאו פרטי משתמש לעדכון סיסמה. יש להתחבר מחדש.
            </Text>
            <TouchableOpacity onPress={handleCancel} style={styles.singleButton}>
              <Text style={styles.buttonLabel}>חזרה לכניסה</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={appStyles.container}>
      <ScrollView contentContainerStyle={styles.root}>
        <View style={styles.inner}>
          <Text style={styles.title}>עדכון סיסמה</Text>
          <Text style={styles.subtitle}>יש למלא את כל השדות לפני שמירה</Text>

          <View style={styles.formRow}>
            <Text style={styles.label}>מזהה משתמש</Text>
            <TextInput
              editable={false}
              value={identity.id}
              style={[styles.input, styles.readOnlyInput]}
            />
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>שם פרטי</Text>
            <TextInput
              editable={false}
              value={identity.firstName}
              style={[styles.input, styles.readOnlyInput]}
            />
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>שם משפחה</Text>
            <TextInput
              editable={false}
              value={identity.lastName}
              style={[styles.input, styles.readOnlyInput]}
            />
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>סיסמה נוכחית</Text>
            <TextInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              style={styles.input}
              secureTextEntry
              placeholder="הקלידו סיסמה נוכחית"
              placeholderTextColor="#94a3b8"
            />
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>סיסמה חדשה</Text>
            <View style={styles.passwordRow}>
              <TouchableOpacity
                onPress={() => setShowNewPassword((prev) => !prev)}
                style={styles.toggleButton}
              >
                <Text style={styles.toggleButtonText}>
                  {showNewPassword ? "הסתר סיסמה" : "הצג סיסמה"}
                </Text>
              </TouchableOpacity>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                style={[styles.input, styles.passwordInput]}
                secureTextEntry={!showNewPassword}
                placeholder="הקלידו סיסמה חדשה"
                placeholderTextColor="#94a3b8"
              />
            </View>
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>אימות הסיסמה</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              style={styles.input}
              secureTextEntry
              placeholder="הקלידו אימות סיסמה"
              placeholderTextColor="#94a3b8"
            />
          </View>

          <View style={styles.rulesContainer}>
            <Text style={[styles.ruleText, resolveRuleColor(startedTypingNewPassword, checks.minLength, styles.ruleNeutral)]}>
              הסיסמה צריכה לכלול לפחות 6 תווים באנגלית
            </Text>
            <Text style={[styles.ruleText, resolveRuleColor(startedTypingNewPassword, checks.hasLowercase, styles.ruleNeutral)]}>
              • לכלול לפחות אות קטנה אחת
            </Text>
            <Text style={[styles.ruleText, resolveRuleColor(startedTypingNewPassword, checks.hasUppercase, styles.ruleNeutral)]}>
              • לכלול לפחות אות גדולה אחת
            </Text>
            <Text style={[styles.ruleText, resolveRuleColor(startedTypingNewPassword, checks.hasSpecial, styles.ruleNeutral)]}>
              • לכלול לפחות סימן מיוחד אחד (# @ $ &)
            </Text>
            <Text style={[styles.ruleText, resolveRuleColor(startedTypingNewPassword, checks.hasDigit, styles.ruleNeutral)]}>
              • לכלול לפחות סיפרה אחת
            </Text>
            <Text style={[styles.ruleText, resolveRuleColor(startedTypingNewPassword, checks.noUserIdDigit, styles.ruleNeutral)]}>
              אין להכיל ספרה ממזהה המשתמש.
            </Text>
            <Text style={[styles.ruleText, resolveRuleColor(startedTypingNewPassword, checks.noTripleRepeat, styles.ruleNeutral)]}>
              כל תו יוכל לחזור עד פעמיים ברציפות
            </Text>
            <Text style={[styles.ruleText, historyRuleStyle]}>
              לא ניתן להשתמש בסיסמה שהייתה בשימוש בעבר.
            </Text>
            <Text style={[styles.ruleText, resolveRuleColor(startedTypingNewPassword, checks.confirmMatch, styles.ruleNeutral)]}>
              יש להזין גם בשדה "אימות סיסמה" את הסיסמה החדשה
            </Text>
          </View>

          <View style={styles.buttonsRow}>
            <TouchableOpacity
              onPress={handleSave}
              disabled={!canSave}
              style={[
                styles.saveButton,
                canSave ? styles.saveButtonEnabled : styles.saveButtonDisabled,
              ]}
            >
              <Text style={styles.buttonLabel}>{isSubmitting ? "שומר..." : "שמירה"}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleCancel} style={styles.cancelButton}>
              <Text style={styles.buttonLabel}>ביטול</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
