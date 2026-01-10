import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export const Researcher: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const sections = [
    { title: 'ממשקים', content: '• ממשקי משתתף ומתווך\n• מצבי תרגול שונים\n• מדידת רגשות בזמן אמת' },
    { title: 'נתוני למידה', content: '• ביצועי משתתף בתרגילים\n• בחירות אבטאר\n• התקדמות לפי מצב רגש' },
    { title: 'דוחות', content: '• ייצוא נתוני אימון\n• מעקב הצלחות שיחות' },
  ];

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>מסך החוקר</Text>
        <Text style={styles.subtitle}>חקר ביצועי המשתתף והמערכת</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>למה משמש מסך זה?</Text>
        <Text style={styles.cardBody}>
          במסך החוקר ניתן לצפות בנתוני התרגילים, מצב רגשי של המשתתפים, ובחירות האבטרים.
          גרסת מובייל מציגה סקירה אינפורמטיבית ללא עורך נתונים מלא.
        </Text>
      </View>

      <View style={styles.accordion}>
        {sections.map((section, idx) => {
          const isOpen = openIndex === idx;
          return (
            <View key={section.title} style={styles.accordionItem}>
              <TouchableOpacity style={styles.accordionHeader} onPress={() => setOpenIndex(isOpen ? null : idx)}>
                <Text style={styles.accordionTitle}>{section.title}</Text>
                <Text style={styles.accordionIcon}>{isOpen ? '−' : '+'}</Text>
              </TouchableOpacity>
              {isOpen && (
                <View style={styles.accordionContent}>
                  <Text style={styles.accordionText}>{section.content}</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, padding: 16, backgroundColor: '#fff', gap: 12 },
  header: { gap: 4 },
  title: { fontSize: 20, fontWeight: '700', color: '#111827' },
  subtitle: { color: '#4b5563' },
  card: { backgroundColor: '#f3f4f6', padding: 14, borderRadius: 12 },
  cardTitle: { fontWeight: '700', marginBottom: 6, color: '#111827' },
  cardBody: { color: '#374151', lineHeight: 20 },
  accordion: { gap: 10 },
  accordionItem: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, overflow: 'hidden' },
  accordionHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: '#f9fafb' },
  accordionTitle: { fontWeight: '700', color: '#111827' },
  accordionIcon: { fontWeight: '700', color: '#6b7280' },
  accordionContent: { paddingHorizontal: 12 },
  accordionText: { color: '#374151', paddingVertical: 10, lineHeight: 20 },
});
