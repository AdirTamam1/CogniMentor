import React, { useEffect, useState } from 'react';
import {  Image, SafeAreaView, StyleSheet, View, Text, TouchableOpacity} from 'react-native';
import { Gender, User } from '../../packages/types';

const owlImg = require('../assets/images/ya1.png');
const owlImg2 = require('../assets/images/ya2.png');
const owlImg3 = require('../assets/images/ya3.png');

interface EmotionGaugeProps {
  gender: Gender;
  user: User;
  onComplete: (answers: Record<number, number>) => void;
  onBack?: () => void;
}

const QUESTIONS = [
  {
    id: 1,
    maleText: 'בזמן המפגש אני מרגיש שאני נהנה',
    femaleText: 'בזמן המפגש אני מרגישה שאני נהנית',
  },
  {
    id: 2,
    maleText: 'בזמן המפגש אני מרגיש שאני די דואג',
    femaleText: 'בזמן המפגש אני מרגישה שאני די דואגת',
  },
  {
    id: 3,
    maleText: 'בזמן המפגש אני מרגיש שיש לי עניין',
    femaleText: 'בזמן המפגש אני מרגישה שיש לי עניין',
  },
  {
    id: 4,
    maleText: 'בזמן המפגש אני מרגיש שאני בשליטה',
    femaleText: 'בזמן המפגש אני מרגישה שאני בשליטה',
  },
  {
    id: 5,
    maleText: 'בזמן המפגש אני מרגיש שיש לי תחושת נחיתות',
    femaleText: 'בזמן המפגש אני מרגישה שיש לי תחושת נחיתות',
  },
  {
    id: 6,
    maleText: 'בזמן המפגש אני מרגיש שאני בטוח בעצמי',
    femaleText: 'בזמן המפגש אני מרגישה שאני בטוחה בעצמי',
  },
  {
    id: 7,
    maleText: 'בזמן המפגש אני מרגיש שאני לחוץ',
    femaleText: 'בזמן המפגש אני מרגישה שאני לחוצה',
  },
  {
    id: 8,
    maleText: 'בזמן המפגש אני מרגיש שאני כועס',
    femaleText: 'בזמן המפגש אני מרגישה שאני כועסת',
  },
  {
    id: 9,
    maleText: 'בזמן המפגש אני מרגיש שאני מתבייש',
    femaleText: 'בזמן המפגש אני מרגישה שאני מתביישת',
  },
  {
    id: 10,
    maleText: 'בזמן המפגש אני מרגיש שאני מאותגר',
    femaleText: 'בזמן המפגש אני מרגישה שאני מאותגרת',
  },
  {
    id: 11,
    maleText: 'בזמן המפגש אני מרגיש שאני מתוסכל',
    femaleText: 'בזמן המפגש אני מרגישה שאני מתוסכלת',
  },
  {
    id: 12,
    maleText: 'בזמן המפגש אני מרגיש שנעים לי',
    femaleText: 'בזמן המפגש אני מרגישה שנעים לי',
  },
];

const SCALE_OPTIONS = [
  { value: 5, title: 'מאפיין אותי במידה רבה מאד'},
  { value: 4, title: 'די מאפיין אותי' },
  { value: 3, title: 'מאפיין אותי במידה בינונית' },
  { value: 2, title: 'מאפיין אותי במידה מועטה' },
  { value: 1, title: 'כלל לא מאפיין אותי' },
];

export const EmotionGauge: React.FC<EmotionGaugeProps> = ({ gender, user, onComplete, onBack }) => {
  const [stage, setStage] = useState<'intro' | 'info' | 'questions'>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  const current = QUESTIONS[currentIndex];
  const currentQuestionText = gender === Gender.Female ? current.femaleText : current.maleText;
  const currentAnswer = answers[current.id];

  const handleSelect = (value: number) => {
    setAnswers((prev) => ({ ...prev, [current.id]: value }));
  };

  const handleNext = () => {
    if (!currentAnswer) return;
    if (currentIndex === QUESTIONS.length - 1) {
      setShowSubmitModal(true);
    } else {
      setCurrentIndex((idx) => idx + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex === 0) {
      setStage('info');
      return;
    }
    setCurrentIndex((idx) => Math.max(0, idx - 1));
  };

  useEffect(() => {
    if (stage !== 'questions' || showSubmitModal) return;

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
  }, [stage, showSubmitModal, currentAnswer, currentIndex]);

  const greeting = gender === Gender.Female ? 'ברוכה' : 'ברוך';
  const welcoming = gender === Gender.Female ? 'הבאה' : 'הבא';
  const participantName = `${user.firstName} ${user.lastName}`.trim();
const fallbackParticipant = gender === Gender.Female ? 'שם המשתתפת' : 'שם המשתתף';
  const displayName = participantName || fallbackParticipant;

  const readVerb = gender === Gender.Female ? 'קראי' : 'קרא';
  const markVerb = gender === Gender.Female ? 'סמני' : 'סמן';
  const attentionTitle = gender === Gender.Female ? 'שימי לב!' : 'שים לב!';
  const sadFeeling = gender === Gender.Female ? 'עצובה' : 'עצוב';
  const scaredFeeling = gender === Gender.Female ? 'פוחדת' : 'פוחד';
  const frustratedFeeling = gender === Gender.Female ? 'מתוסכלת' : 'מתוסכל'

  if (stage === 'intro') {
    return (
      <SafeAreaView style={styles.rootIntro}>
        <View style={styles.introContainer}>
          <View style={styles.introRow}>
            <Image source={owlImg} style={styles.owl} resizeMode="contain" />

            <View style={styles.introTextWrap}>
              <Text style={styles.greetingLine}>{`${displayName}, ${greeting} ${welcoming} למד הרגשות`}</Text>
              <Text style={styles.introLine}>לפניך רשימת משפטים שמאתארים רגשות שאולי הרגשת במפגש שלנו היום.</Text>
              <Text style={styles.introLine}>
                <Text style={styles.calloutRed}>{readVerb} </Text>
                כל משפט ו
                <Text style={styles.calloutRed}>{markVerb} </Text>
                את <Text style={styles.calloutPurple}>המספר</Text> הכי טוב שמתאר את מה ש
                <Text style={styles.calloutRed}>הרגשת</Text> במהלך המפגש:
              </Text>

              <View style={styles.legendList}>
                <Text style={styles.legendLine}>
                  <Text style={styles.legendIndex}>(1) </Text>
                  <Text style={styles.legendBase}>כלל לא מאפיין אותי </Text>
                  <Text style={[styles.legendHighlight, styles.legendPurple1]}>(בכלל לא הרגשתי ככה)</Text>
                </Text>
                <Text style={styles.legendLine}>
                  <Text style={styles.legendIndex}>(2) </Text>
                  <Text style={styles.legendBase}>מאפיין אותי במידה מועטה </Text>
                  <Text style={[styles.legendHighlight, styles.legendTeal]}>(קצת הרגשתי ככה)</Text>
                </Text>
                <Text style={styles.legendLine}>
                  <Text style={styles.legendIndex}>(3) </Text>
                  <Text style={styles.legendBase}>מאפיין אותי במידה בינונית </Text>
                  <Text style={[styles.legendHighlight, styles.legendMagenta]}>(חלק מהזמן הרגשתי ככה)</Text>
                </Text>
                <Text style={styles.legendLine}>
                  <Text style={styles.legendIndex}>(4) </Text>
                  <Text style={styles.legendBase}>די מאפיין אותי </Text>
                  <Text style={[styles.legendHighlight, styles.legendBlue]}>(רוב הזמן הרגשתי ככה)</Text>
                </Text>
                <Text style={styles.legendLine}>
                  <Text style={styles.legendIndex}>(5) </Text>
                  <Text style={styles.legendBase}>מאפיין אותי במידה רבה מאוד </Text>
                  <Text style={[styles.legendHighlight, styles.legendOrange]}>(ככה הרגשתי כל הזמן)</Text>
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.actionsIntro}>
            <TouchableOpacity onPress={() => setStage('info')} style={[styles.actionButton, styles.nextButtonActive, styles.nextButtonShiftLeft]}>
              <Text style={styles.nextText}>המשך</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (stage === 'info') {
    return (
      <SafeAreaView style={styles.rootIntro}>
        <View style={styles.introContainer}>
          <View style={styles.introRow}>
            <Image source={owlImg2} style={styles.owlInfo} resizeMode="contain" />

            <View style={styles.introTextWrap}>
              <Text style={styles.infoTitle}>{attentionTitle}</Text>
              <Text style={styles.introLine}>אין כאן תשובות "נכונות" או "לא נכונות".</Text>
              <Text style={styles.introLine}>
                אנחנו פשוט רוצים לדעת באמת איך הרגשת במפגש. כל רגש הוא מבורך, גם אם הוא הרגשת
                <Text style={styles.calloutRed}> {sadFeeling}</Text>,
                <Text style={styles.calloutRed}> {scaredFeeling}</Text> או
                <Text style={styles.calloutRed}> {frustratedFeeling}</Text>.
              </Text>
              <Text style={styles.introLine}>לפעמים יש לנו רגשות נעימים ולפעמים פחות נעימים, וזה בסדר.</Text>
              <Text style={styles.introLine}>התשובות האמיתיות שלך יעזרו לנו מאוד!</Text>
            </View>
          </View>

          <View style={styles.actionsBetween}>
            <TouchableOpacity
              onPress={() => setStage('questions')}
              style={[styles.actionButton, styles.nextButtonActive, styles.nextButtonShiftLeft]}
            >
              <Text style={styles.nextText}>המשך</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setStage('intro')}
              style={[styles.actionButton, styles.backButtonBetween, styles.backButtonShiftRight]}
            >
              <Text style={styles.backText}>חזור</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
      <Text style={styles.question}>{`${current.id}. ${currentQuestionText}`}</Text>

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
            <Text style={styles.modalTitle}>כל הכבוד ענית על כל השאלות!</Text>
            <Text style={styles.modalSubtitle}>נשאר רק להגיש את השאלון וסיימת!</Text>
            <Text style={styles.modalBody}>יש ללחוץ על הכפתור הירוק</Text>

            <Image source={owlImg3} style={styles.modalOwl} resizeMode="contain" />

            <TouchableOpacity
              style={[styles.modalButton, styles.modalButtonPrimary]}
              onPress={() => {
                setShowSubmitModal(false);
                onComplete(answers);
              }}
            >
              <Text style={styles.modalButtonText}>הבנתי, רוצה להגיש</Text>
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

const styles = StyleSheet.create({
  rootIntro: { flex: 1, backgroundColor: '#ffffff' },
  root: { flex: 1, backgroundColor: '#ffffff', padding: 16 },
  card: { flex: 1, backgroundColor: '#fff', borderRadius: 18, padding: 16, shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 4 },
  question: { fontSize: 20, fontWeight: '700', textAlign: 'right', marginBottom: 20, color: '#111827' },
  scaleRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  scaleItem: { alignItems: 'center', flex: 1, marginHorizontal: 4 },
  scaleTitleWrap: { minHeight: 70, width: '100%', justifyContent: 'flex-start', alignItems: 'center', paddingTop: 4 },
  scaleTitle: { fontWeight: '700', color: '#111827', textAlign: 'center', width: '88%' },
  radio: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: '#9ca3af', alignItems: 'center', justifyContent: 'center' },
  radioActive: { borderColor: '#111827', backgroundColor: '#111827' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#fff' },
  scaleNumber: { marginTop: 8, fontWeight: '700', fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 'auto' },
  actionButton: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10 },
  nextButtonDisabled: { backgroundColor: '#d5d9df' },
  nextButtonActive: { backgroundColor: '#00C853' },
  backButton: { backgroundColor: '#FF8A80' },
  nextText: { color: '#111827', fontWeight: '700', fontSize: 16 },
  backText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  actionDisabled: { backgroundColor: '#d1d5db' },
  disabledText: { color: '#6b7280' },
  introContainer: { flex: 1, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12 },
  introRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 0, marginBottom: 14, justifyContent: 'flex-start' },
  introTextWrap: { flex: 1, gap: 8, paddingTop: 8, maxWidth: '70%' },
  greetingLine: { fontSize: 22, fontWeight: '700', color: '#0f172a', textAlign: 'right' },
  introLine: { fontSize: 18, color: '#0f172a', marginBottom: 2, lineHeight: 26, textAlign: 'right' },
  legendList: { marginTop: 10, gap: 6 },
  legendLine: { fontSize: 18, color: '#0f172a', lineHeight: 26, textAlign: 'right' },
  legendIndex: { fontWeight: '700', color: '#0f172a' },
  legendBase: { color: '#0f172a', fontWeight: '700' },
  legendHighlight: { fontWeight: '700' },
  legendPurple1: { color: '#7e22ce' },
  legendTeal: { color: '#009f9a' },
  legendMagenta: { color: '#d946ef' },
  legendBlue: { color: '#1d4ed8' },
  legendOrange: { color: '#e67e22' },
  owl: { width: 170, height: 190, transform: [{ scaleX: -1 }, { translateX: -28 }] },
  owlInfo: { width: 170, height: 190, marginLeft: 12 },
  actionsIntro: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', marginTop: 'auto', paddingHorizontal: 16, width: '100%' },
  actionsBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingHorizontal: 16, width: '100%' },
  backButtonBetween: { backgroundColor: '#FF8A80' },
  actionsIntroLeft: { alignSelf: 'flex-start' },
  calloutRed: { color: '#c62828', fontWeight: '700' },
  calloutPurple: { color: '#8e24aa', fontWeight: '700' },
  infoTitle: { fontSize: 22, fontWeight: '700', color: '#0f172a', textAlign: 'right', marginBottom: 8 },
  nextButtonShiftLeft: { marginLeft: -8 },
  backButtonShiftRight: { marginRight: -8 },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '92%',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 8,
  },
  modalTitle: { fontSize: 22, fontWeight: '700', color: '#111827', textAlign: 'center', marginBottom: 8 },
  modalSubtitle: { fontSize: 18, fontWeight: '700', color: '#111827', textAlign: 'center', marginBottom: 8 },
  modalBody: { fontSize: 16, color: '#111827', textAlign: 'center', marginBottom: 12 },
  modalOwl: { width: 140, height: 160, marginVertical: 10 },
  modalButton: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  modalButtonPrimary: { backgroundColor: '#00C853' },
  modalButtonSecondary: { backgroundColor: '#e5e7eb' },
  modalButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  modalButtonSecondaryText: { color: '#374151', fontWeight: '700', fontSize: 16 },
});
