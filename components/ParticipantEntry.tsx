import React, { useState } from 'react';
import { SafeAreaView, View, Text, StyleSheet, TextInput, TouchableOpacity, Image, ScrollView, Alert } from 'react-native';
import { User, Gender, Group } from '../types';

interface Props {
  participants: User[];
  onEnter: (user: User) => void;
  onCancel: () => void;
}

export const ParticipantEntry: React.FC<Props> = ({ participants, onEnter, onCancel }) => {
  const [participantId, setParticipantId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [verifiedUser, setVerifiedUser] = useState<User | null>(null);

  const handleVerify = () => {
    const user = participants.find((u) => u.id === participantId.trim());
    if (user) {
      setFirstName(user.firstName);
      setLastName(user.lastName);
      setVerifiedUser(user);
    } else {
      if (participantId && firstName && lastName) {
        const now = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
        const newUser: User = {
          id: participantId.trim(),
          firstName,
          lastName,
          gender: Gender.Male,
          group: Group.Experimental,
          school: 'יהודה הנשיא',
          city: 'רמת השרון',
          avatarId: '01',
          sessionCount: 0,
          status: 'Active',
          createdAt: now,
          updatedAt: now,
        };
        setVerifiedUser(newUser);
      } else {
        Alert.alert('שגיאה', 'נא להזין מזהה קיים או למלא גם שם פרטי וגם משפחה.');
      }
    }
  };

  const handleEnter = () => {
    if (verifiedUser) {
      onEnter(verifiedUser);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.brandCircle}>
            <Text style={styles.brandEmoji}>🧠</Text>
          </View>
          <Text style={styles.brandText}>CogniMentor</Text>
        </View>
        <Text style={styles.headerTitle}>הכנסת משתתף למבחנים</Text>
        <Text style={styles.headerDate}>DD/MM/YYYY HH:MM</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.mainContent}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              {verifiedUser && verifiedUser.avatarId ? (
                <Image source={{ uri: `https://api.dicebear.com/7.x/avataaars/png?seed=${verifiedUser.avatarId}` }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarPlaceholder}>🙂</Text>
              )}
            </View>
          </View>

          <View style={styles.form}>
            <View style={styles.row}>
              <Text style={styles.label}>מזהה משתתף</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  value={participantId}
                  onChangeText={setParticipantId}
                  style={styles.input}
                  keyboardType="number-pad"
                />
                <Text style={styles.helperText}>(חמש ספרות אחרונות של ת.ז)</Text>
              </View>
            </View>

            <View style={[styles.row, styles.namesRow]}>
              <View style={styles.nameField}>
                <Text style={styles.nameLabel}>שם פרטי</Text>
                <TextInput value={firstName} onChangeText={setFirstName} style={styles.input} />
              </View>
              <View style={styles.nameField}>
                <Text style={styles.nameLabel}>שם משפחה</Text>
                <TextInput value={lastName} onChangeText={setLastName} style={styles.input} />
              </View>
            </View>

            <View style={styles.verifyRow}>
              <TouchableOpacity onPress={handleVerify} style={styles.verifyButton}>
                <Text style={styles.verifyText}>אימות פרטים</Text>
              </TouchableOpacity>
            </View>

            {verifiedUser && (
              <View style={styles.verifiedCard}>
                <View style={styles.verifiedRow}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeLabel}>מגדר</Text>
                    <Text>{verifiedUser.gender === Gender.Female ? 'נקבה' : 'זכר'}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeLabel}>קבוצה</Text>
                    <Text>{verifiedUser.group}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeLabel}>תת קבוצה</Text>
                    <Text>002</Text>
                  </View>
                </View>

                <View style={styles.verifiedRow}>
                  <Text style={styles.badgeLabel}>בית ספר</Text>
                  <Text style={styles.valueBox}>{verifiedUser.school}</Text>
                </View>

                <View style={styles.verifiedRow}>
                  <Text style={styles.badgeLabel}>עיר</Text>
                  <Text style={styles.valueBox}>{verifiedUser.city}</Text>
                </View>

                <Text style={styles.confirmText}>יש לוודא, פרטי המשתתף נכונים?</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.footerButtons}>
          <TouchableOpacity style={styles.disabledButton} disabled>
            <Text style={styles.disabledText}>ניהול משתתפים</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleEnter} disabled={!verifiedUser} style={[styles.primaryButton, !verifiedUser && styles.primaryButtonDisabled]}>
            <Text style={[styles.primaryText, !verifiedUser && styles.primaryTextDisabled]}>כניסה</Text>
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
  root: { flex: 1, backgroundColor: '#fff' },
  header: {
    backgroundColor: '#B2EBF2',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  brandCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  brandEmoji: { fontSize: 18 },
  brandText: { fontWeight: '700', fontSize: 18, color: '#111827' },
  headerTitle: { position: 'absolute', left: '50%', transform: [{ translateX: -110 }], fontSize: 20, fontWeight: '700', color: '#111827' },
  headerDate: { fontFamily: 'monospace', fontSize: 16, color: '#374151' },
  body: { padding: 16 },
  mainContent: { flexDirection: 'row', width: '100%', alignItems: 'flex-start' },
  avatarWrapper: { width: '25%', alignItems: 'center', paddingTop: 20 },
  avatarCircle: { width: 128, height: 128, borderRadius: 64, backgroundColor: '#f3f4f6', borderWidth: 2, borderColor: '#e5e7eb', alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: '100%', height: '100%', borderRadius: 64 },
  avatarPlaceholder: { fontSize: 48, color: '#9ca3af' },
  form: { width: '75%' },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  label: { fontSize: 18, minWidth: 120 },
  inputContainer: { flex: 1 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, fontSize: 16, textAlign: 'right' },
  helperText: { fontSize: 12, color: '#6b7280', marginTop: 6, textAlign: 'center' },
  namesRow: { marginTop: 8 },
  nameField: { flex: 1, marginHorizontal: 6 },
  nameLabel: { fontSize: 16 },
  verifyRow: { marginTop: 10 },
  verifyButton: { backgroundColor: '#90cdf4', paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10, alignSelf: 'flex-start' },
  verifyText: { fontWeight: '700', color: '#1f2937' },
  verifiedCard: { backgroundColor: '#fff', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', marginTop: 8 },
  verifiedRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, marginRight: 8 },
  badgeLabel: { fontWeight: '700', minWidth: 60 },
  valueBox: { borderWidth: 1, borderColor: '#e5e7eb', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, minWidth: 160, textAlign: 'right' },
  confirmText: { textAlign: 'center', color: '#d97706', fontWeight: '700', fontSize: 16, backgroundColor: '#fef3c7', padding: 8, borderRadius: 8 },
  footerButtons: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 20, marginTop: 24 },
  disabledButton: { backgroundColor: '#EEEEEE', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, borderWidth: 1, borderColor: '#d1d5db' },
  disabledText: { color: '#9ca3af', fontSize: 16, fontWeight: '700' },
  primaryButton: { backgroundColor: '#00C853', paddingVertical: 12, paddingHorizontal: 26, borderRadius: 12, shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2, elevation: 2 },
  primaryButtonDisabled: { backgroundColor: '#EEEEEE' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  primaryTextDisabled: { color: '#9ca3af' },
  cancelButton: { backgroundColor: '#FF5252', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 },
  cancelText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
