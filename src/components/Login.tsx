import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LoginRequest } from '../../packages/types';

interface LoginProps {
  onLogin: (request: LoginRequest) => void;
  errorMessage?: string;
}

const paddedLink = (label: string) => label;
const brandLogo = require('../assets/images/reallogo.png');

export const Login: React.FC<LoginProps> = ({ onLogin, errorMessage }) => {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');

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

        <Text style={styles.multiGenderHebrewSubtitle}>מורה יקר׌, ברוכ׌ הבא׌ למחקר CogniMentor.</Text>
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

        {!!errorMessage && <Text style={styles.error}>{errorMessage}</Text>}

        <TouchableOpacity
          onPress={handleLogin}
          style={[styles.loginButton, !canSubmit && styles.loginButtonDisabled]}
          disabled={!canSubmit}
        >
          <Text style={styles.loginLabel}>כניסה</Text>
        </TouchableOpacity>

        <Text style={styles.betaNote}>המחקר לקבוצה סגורה.  לקבלת משתמש יש לפנות למנהלי הניסוי.</Text>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          {/* <View style={{ padding: 10, backgroundColor: '#f1f5f9', borderRadius: 8 }}>
            <Text style={{ color: '#0284c7', fontWeight: '600' }}>{paddedLink('שכחת סיסמא? פנה למנהל הניסוי')}</Text>
          </View> */}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: {
    flexGrow: 1,
    backgroundColor: '#e5f6fd',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  inner: {
    backgroundColor: '#fff',
    width: '100%',
    maxWidth: 420,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 10,
    elevation: 3,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  brandCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    padding: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
  },
  brandLogo: { width: '100%', height: '100%' },
  title: { fontSize: 18, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 14, color: '#111827', marginBottom: 6, textAlign: 'right' },
  multiGenderHebrewSubtitle: {fontFamily: "AlefMultiGndr-Regular", fontSize: 14, color: '#111827', marginBottom: 6, textAlign: 'right' },
  formRow: { marginBottom: 10 },
  label: { fontWeight: '700', marginBottom: 4, color: '#1f2937', textAlign: 'right' },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#111827',
  },
  loginButton: {
    backgroundColor: '#00bcd4',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 12,
  },
  loginButtonDisabled: {
    opacity: 0.5,
  },
  loginLabel: { color: '#fff', fontWeight: '700', fontSize: 16 },
  linksRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 12 },
  link: { color: '#0284c7', fontWeight: '600' },
  error: { color: '#dc2626', marginBottom: 8, textAlign: 'right' },
  betaNote: { fontSize: 12, color: '#6b7280', textAlign: 'center', marginBottom: 12 },
});
