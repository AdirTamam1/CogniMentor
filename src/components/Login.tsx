import React, { useState } from 'react';
import { Image, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LoginRequest } from '../../packages/types';
import { loginStyles } from '../styles/components/login';
import { loginHe } from '../localization/he/login';
import { PASSWORD_EXPIRED_CODE } from '../hooks/useSessionController';

interface LoginProps {
  onLogin: (request: LoginRequest) => void;
  errorMessage?: string;
  errorCode?: string | null;
  onPasswordExpiredPress?: () => void;
}

const brandLogo = require('../assets/images/reallogo.png');

export const Login: React.FC<LoginProps> = ({
  onLogin,
  errorMessage,
  errorCode,
  onPasswordExpiredPress,
}) => {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');

  const showPasswordExpiredLink =
    Boolean(errorMessage) &&
    errorCode === PASSWORD_EXPIRED_CODE &&
    typeof onPasswordExpiredPress === 'function';

  const canSubmit = userId.trim().length > 0 && password.trim().length > 0;

  const handleLogin = () => {
    if (!canSubmit) {
      return;
    }
    onLogin({ userId: userId.trim(), password: password.trim() });
  };

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <View style={styles.inner}>
        <View style={styles.panelHeader}>
          <View style={styles.brandCircle}>
            <Image source={brandLogo} style={styles.brandLogo} resizeMode="contain" />
          </View>
          <Text style={styles.title}>מחקר CogniMentor</Text>
        </View>

        {/* <Text style={styles.multiGenderHebrewSubtitle}>מורה יקר׌, ברוכ׌ הבא׌ למחקר CogniMentor.</Text> */}
        <Text style={styles.subtitle}>מורה יקר\ה, ברוך\כה הבא\ה למחקר CogniMentor.</Text>
        <Text style={styles.subtitle}>לכניסה למערכת יש להזין מזהה משתמש וסיסמה:</Text>

        <View style={styles.formRow}>
          <Text style={styles.label}>מזהה משתמש</Text>
          <TextInput value={userId} onChangeText={setUserId} style={[styles.input, { textAlign: 'right' }]} placeholder="הקלידו מזהה" placeholderTextColor="#94a3b8" />
        </View>
        <View style={styles.formRow}>
          <Text style={styles.label}>סיסמה</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            style={[styles.input, { textAlign: 'right' }]}
            placeholder="הקלידו סיסמה"
            placeholderTextColor="#94a3b8"
            secureTextEntry
            returnKeyType="go"
            onSubmitEditing={handleLogin}
          />
        </View>

        {!!errorMessage &&
          (showPasswordExpiredLink ? (
            <View style={styles.errorLinkContainer}>
              <Text style={{ textAlign: 'right' }}>
                <Text style={{ color: '#dc2626', fontWeight: 'bold' }}>תוקף הסיסמה פג! </Text>
                <Text
                  onPress={onPasswordExpiredPress}
                  style={styles.errorLink}
                >
                  יצירת סיסמה חדשה
                </Text>
              </Text>
            </View>
          ) : (
            <Text style={styles.error}>{errorMessage}</Text>
          ))}

        <TouchableOpacity
          onPress={handleLogin}
          style={[styles.loginButton, !canSubmit && styles.loginButtonDisabled]}
          disabled={!canSubmit}
        >
          <Text style={styles.loginLabel}>כניסה</Text>
        </TouchableOpacity>

        <Text style={styles.betaNote}>המחקר לקבוצה סגורה. לקבלת משתמש יש לפנות למנהלי הניסוי.</Text>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          {/* <View style={{ padding: 10, backgroundColor: '#f1f5f9', borderRadius: 8 }}>
            <Text style={{ color: '#0284c7', fontWeight: '600' }}>{paddedLink('שכחת סיסמא? פנה למנהל הניסוי')}</Text>
          </View> */}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = loginStyles;
