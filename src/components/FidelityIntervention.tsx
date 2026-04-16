import React, { useEffect, useState } from 'react';
import { Image, SafeAreaView, View, Text, TouchableOpacity } from 'react-native';
import { fidelityInterventionStyles } from '../styles/components/fidelityIntervention';

const owlImg = require('../assets/images/ya3.png');

type FidelityInterventionProps = {
  onComplete: (answers: Record<number, number>) => void;
  onBack?: () => void;
};

const QUESTIONS = [
  { id: 1, text: 'באיזו מידה התמקדת בהכוונת הקבוצה לעקוב אחר השינויים שהתרחשו בתרגיל?' },
  { id: 2, text: 'באיזו מידה תיווכת לקבוצה את הצורך לעקוב אחר כל מימד באופן אינדיבידואלי בתרגיל?  (כלומר, ניתוח שינויים של כל מימד).' },
  { id: 3, text: 'באיזו מידה ביקשת מהקבוצה לשים לב לכל המימדים הרלוונטיים הדרושים לפתרון הבעיה ולבדוק שהוא/היא לא שכח/ה אף אחד מהם? (למשל, "האם התייחסנו לכל הממדים?").' },
  { id: 4, text: 'באיזו מידה ביקשת מהקבוצה לסכם מה עליו לעשות לפני שהוא פותר את הבעיה (למשל, התנהגות מסכמת)?' },
  { id: 5, text: 'באיזו מידה ביקשת מהקבוצה לבטא תהליכים בקול? (הקבוצה צריך לשאול את עצמו שאלות חיוניות / נחוצות).' },
  { id: 6, text: 'באיזו מידה עודדת תיווך עצמי (הקבוצה צריך לשאול את עצמו שאלות חיוניות / נחוצות).' },
  { id: 7, text: 'באיזו מידה מיקדת את הקבוצה כדי להוביל את תהליך פתרון הבעיות באופן עצמאי?' },
  { id: 8, text: 'באיזו מידה הפעלת את הקבוצה לחשיבה היפותטית?' },
  { id: 9, text: 'באיזו מידה תיווכת לקבוצה את החשיבות של זיהוי העיקרון העומד בבסיס הבעיה?' },
  { id: 10, text: 'באיזו מידה תיווכת לקבוצה תחושת מסוגלות?' },
  { id: 11, text: 'באיזו מידה פירשת לקבוצה את יכולתו להצליח?' },
  { id: 12, text: 'באיזו מידה תיווכת לקבוצה כדי לרסן התנהגות אימפולסיבית?' },
  { id: 13, text: 'באיזו מידה תיווכת לקבוצה התנהגות שיטתית של פתרון בעיות?' },
];

const SCALE_OPTIONS = [
  { value: 5, title: 'מאפיין אותי במידה רבה מאד' },
  { value: 4, title: 'די מאפיין אותי' },
  { value: 3, title: 'מאפיין אותי במידה בינונית' },
  { value: 2, title: 'מאפיין אותי במידה מועטה' },
  { value: 1, title: 'כלל לא מאפיין אותי' },
];

export const FidelityIntervention: React.FC<FidelityInterventionProps> = ({ onComplete, onBack }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  const current = QUESTIONS[currentIndex];
  const currentAnswer = answers[current.id];

  const handleSelect = (value: number) => {
    setAnswers((prev) => ({ ...prev, [current.id]: value }));
  };

  const handleNext = () => {
    if (!currentAnswer) return;
    if (currentIndex === QUESTIONS.length - 1) {
      setShowSubmitModal(true);
      return;
    }
    setCurrentIndex((idx) => idx + 1);
  };

  const handlePrev = () => {
    if (currentIndex === 0) {
      onBack?.();
      return;
    }
    setCurrentIndex((idx) => Math.max(0, idx - 1));
  };

  useEffect(() => {
    if (showSubmitModal) return;

    const maybeWindow = globalThis as {
      addEventListener?: (type: string, listener: (event: any) => void) => void;
      removeEventListener?: (type: string, listener: (event: any) => void) => void;
    };

    if (!maybeWindow.addEventListener || !maybeWindow.removeEventListener) return;

    const handleKeyDown = (event: any) => {
      const key = event?.key;

      if (key >= '1' && key <= '5') {
        handleSelect(Number(key));
        event.preventDefault?.();
        return;
      }

      if (key === 'Enter' || key === ' ' || key === 'Spacebar' || key === 'Space') {
        handleNext();
        event.preventDefault?.();
      }
    };

    maybeWindow.addEventListener('keydown', handleKeyDown);
    return () => maybeWindow.removeEventListener?.('keydown', handleKeyDown);
  }, [showSubmitModal, currentAnswer, currentIndex]);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.question}>{`${current.id}. ${current.text}`}</Text>

        <View style={styles.scaleRow}>
          {SCALE_OPTIONS.map((opt) => (
            <View key={opt.value} style={styles.scaleItem}>
              <View style={styles.scaleTitleWrap}>
                <Text style={styles.scaleTitle}>{opt.title}</Text>
              </View>
              <TouchableOpacity
                onPress={() => handleSelect(opt.value)}
                style={[styles.radio, currentAnswer === opt.value && styles.radioActive]}
              >
                {currentAnswer === opt.value && <View style={styles.radioDot} />}
              </TouchableOpacity>
              <Text style={styles.scaleNumber}>{opt.value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            onPress={handleNext}
            disabled={!currentAnswer}
            style={[styles.actionButton, currentAnswer ? styles.nextButtonActive : styles.nextButtonDisabled]}
          >
            <Text style={[styles.nextText, !currentAnswer && styles.disabledText]}>
              {currentIndex === QUESTIONS.length - 1 ? 'להגיש' : 'המשך'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handlePrev} style={[styles.actionButton, styles.backButton]}>
            <Text style={styles.backText}>חזור</Text>
          </TouchableOpacity>
        </View>
      </View>

      {showSubmitModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>כל הכבוד! השאלון הושלם.</Text>
            <Text style={styles.modalSubtitle}>בלחיצה על סיום התשובות יישמרו במערכת.</Text>
            <Image source={owlImg} style={styles.modalOwl} resizeMode="contain" />

            <TouchableOpacity
              style={[styles.modalButton, styles.modalButtonPrimary]}
              onPress={() => {
                setShowSubmitModal(false);
                onComplete(answers);
              }}
            >
              <Text style={styles.modalButtonText}>סיום</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalButton, styles.modalButtonSecondary]}
              onPress={() => setShowSubmitModal(false)}
            >
              <Text style={styles.modalButtonSecondaryText}>חזרה לשאלות</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = fidelityInterventionStyles;
