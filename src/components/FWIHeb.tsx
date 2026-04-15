import { AVPlaybackStatus, ResizeMode, Video } from 'expo-av';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { CubeColor, Diagnosis, FWIGridCell, FWIHebQuestionStatistic, FWIHebSessionStatistic, FWIPhase, FWIQuestion, FWIQuestionResult, FWIShapeType, FWISize, FWITestResult, Gender, User } from '../../packages/types';
import { computeCorrectAnswers, getCorrectAnswers, isQuestionSolvable } from './FWI-solver';
import { FWIGrid } from './FWIGrid';

// Demo video
const demoVideo = require('../assets/videos/temp-FWI-demo.mp4');

interface FWIHebProps {
  user: User;
  questions: Array<Omit<FWIQuestion, 'grid' | 'correctAnswerIds'>>;
  onComplete: (result: FWITestResult) => void;
  onExit: () => void;
  onQuestionMetric?: (metric: FWIHebQuestionStatistic) => void | Promise<void>;
  onSessionSummary?: (summary: FWIHebSessionStatistic) => void | Promise<void>;
}

// Instruction duration matrix (seconds) based on diagnosis and word count
const INSTRUCTION_DURATION: Record<number, Record<Diagnosis, number>> = {
  // Questions 1-3 (1-6 words)
  1: { [Diagnosis.NONE]: 1.5, [Diagnosis.ADHD]: 5, [Diagnosis.SLD_RD]: 7, [Diagnosis.SLD_WD]: 7, [Diagnosis.DCD]: 7, [Diagnosis.ASD]: 2, [Diagnosis.IDD]: 10 },
  2: { [Diagnosis.NONE]: 1.5, [Diagnosis.ADHD]: 5, [Diagnosis.SLD_RD]: 7, [Diagnosis.SLD_WD]: 7, [Diagnosis.DCD]: 7, [Diagnosis.ASD]: 2, [Diagnosis.IDD]: 10 },
  3: { [Diagnosis.NONE]: 1.5, [Diagnosis.ADHD]: 5, [Diagnosis.SLD_RD]: 7, [Diagnosis.SLD_WD]: 7, [Diagnosis.DCD]: 7, [Diagnosis.ASD]: 2, [Diagnosis.IDD]: 10 },
  // Questions 4-6 (7-9 words)
  4: { [Diagnosis.NONE]: 3, [Diagnosis.ADHD]: 8, [Diagnosis.SLD_RD]: 16, [Diagnosis.SLD_WD]: 16, [Diagnosis.DCD]: 16, [Diagnosis.ASD]: 4, [Diagnosis.IDD]: 15 },
  5: { [Diagnosis.NONE]: 3, [Diagnosis.ADHD]: 8, [Diagnosis.SLD_RD]: 16, [Diagnosis.SLD_WD]: 16, [Diagnosis.DCD]: 16, [Diagnosis.ASD]: 4, [Diagnosis.IDD]: 15 },
  6: { [Diagnosis.NONE]: 3, [Diagnosis.ADHD]: 8, [Diagnosis.SLD_RD]: 16, [Diagnosis.SLD_WD]: 16, [Diagnosis.DCD]: 16, [Diagnosis.ASD]: 4, [Diagnosis.IDD]: 15 },
  // Questions 7-10 (10-11 words)
  7: { [Diagnosis.NONE]: 4, [Diagnosis.ADHD]: 10, [Diagnosis.SLD_RD]: 20, [Diagnosis.SLD_WD]: 20, [Diagnosis.DCD]: 20, [Diagnosis.ASD]: 5, [Diagnosis.IDD]: 20 },
  8: { [Diagnosis.NONE]: 4, [Diagnosis.ADHD]: 10, [Diagnosis.SLD_RD]: 20, [Diagnosis.SLD_WD]: 20, [Diagnosis.DCD]: 20, [Diagnosis.ASD]: 5, [Diagnosis.IDD]: 20 },
  9: { [Diagnosis.NONE]: 4, [Diagnosis.ADHD]: 10, [Diagnosis.SLD_RD]: 20, [Diagnosis.SLD_WD]: 20, [Diagnosis.DCD]: 20, [Diagnosis.ASD]: 5, [Diagnosis.IDD]: 20 },
  10: { [Diagnosis.NONE]: 4, [Diagnosis.ADHD]: 10, [Diagnosis.SLD_RD]: 20, [Diagnosis.SLD_WD]: 20, [Diagnosis.DCD]: 20, [Diagnosis.ASD]: 5, [Diagnosis.IDD]: 20 },
};

// Generate randomized grid for a question - ensures required shapes exist
const generateRandomGrid = (questionId: string): FWIGridCell[] => {
  const shapes: FWIShapeType[] = ['triangle', 'square', 'circle'];
  const colors: CubeColor[] = [CubeColor.Red, CubeColor.Blue, CubeColor.Yellow];
  const sizes: FWISize[] = ['big', 'small'];
  const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
  const rows = [1, 2, 3];
  
  const grid: FWIGridCell[] = [];
  
  // First, generate a fully random grid
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < cols.length; c++) {
      grid.push({
        id: `${cols[c]}${rows[r]}`,
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        color: colors[Math.floor(Math.random() * colors.length)],
        size: sizes[Math.floor(Math.random() * sizes.length)],
        row: rows[r],
        col: c + 1,
      });
    }
  }
  
  // Then, ensure certain shapes exist based on question requirements
  const ensureShapeExists = (shape: FWIShapeType, color?: CubeColor, size?: FWISize) => {
    const exists = grid.some(c => 
      c.shape === shape && 
      (color === undefined || c.color === color) &&
      (size === undefined || c.size === size)
    );
    if (!exists) {
      // Replace a random cell with the required shape
      const randomIdx = Math.floor(Math.random() * grid.length);
      grid[randomIdx].shape = shape;
      if (color !== undefined) grid[randomIdx].color = color;
      if (size !== undefined) grid[randomIdx].size = size;
    }
  };

  const ensureShapeCount = (
    targetCount: number,
    shape: FWIShapeType,
    color?: CubeColor,
    size?: FWISize,
  ) => {
    const matches = () =>
      grid.filter(
        (c) =>
          c.shape === shape &&
          (color === undefined || c.color === color) &&
          (size === undefined || c.size === size),
      );

    while (matches().length < targetCount) {
      const candidates = grid.filter(
        (c) =>
          !(c.shape === shape &&
            (color === undefined || c.color === color) &&
            (size === undefined || c.size === size)),
      );
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      if (!chosen) break;
      chosen.shape = shape;
      if (color !== undefined) chosen.color = color;
      if (size !== undefined) chosen.size = size;
    }
  };

  const ensureExactShapeCount = (
    exactCount: number,
    shape: FWIShapeType,
    color?: CubeColor,
    size?: FWISize,
  ) => {
    const isMatch = (c: FWIGridCell) =>
      c.shape === shape &&
      (color === undefined || c.color === color) &&
      (size === undefined || c.size === size);

    let matches = grid.filter(isMatch);

    while (matches.length < exactCount) {
      const candidates = grid.filter((c) => !isMatch(c));
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      if (!chosen) break;
      chosen.shape = shape;
      if (color !== undefined) chosen.color = color;
      if (size !== undefined) chosen.size = size;
      matches = grid.filter(isMatch);
    }

    while (matches.length > exactCount) {
      const chosen = matches[Math.floor(Math.random() * matches.length)];
      if (!chosen) break;

      const nextShapeOptions = shapes.filter((s) => s !== shape);
      const nextColorOptions = color === undefined ? colors : colors.filter((c) => c !== color);
      const nextSizeOptions = size === undefined ? sizes : sizes.filter((s) => s !== size);

      chosen.shape = nextShapeOptions[Math.floor(Math.random() * nextShapeOptions.length)] ?? 'square';
      chosen.color = nextColorOptions[Math.floor(Math.random() * nextColorOptions.length)] ?? CubeColor.Blue;
      chosen.size = nextSizeOptions[Math.floor(Math.random() * nextSizeOptions.length)] ?? 'big';

      matches = grid.filter(isMatch);
    }
  };
  
  // Ensure required shapes exist based on question
  switch (questionId) {
    case 'fwi-1': // All triangles
      ensureShapeExists('triangle');
      ensureShapeExists('triangle');
      break;
    case 'fwi-2': // Red triangles
      ensureShapeExists('triangle', CubeColor.Red);
      break;
    case 'fwi-3': // Big blue square
      ensureShapeExists('square', CubeColor.Blue, 'big');
      break;
    case 'fwi-4': // Small yellow circle + big red triangle
      ensureShapeExists('circle', CubeColor.Yellow, 'small');
      ensureShapeExists('triangle', CubeColor.Red, 'big');
      break;
    case 'fwi-5': // Squares (but not small yellow)
      ensureShapeExists('square', CubeColor.Red);
      ensureShapeExists('square', CubeColor.Blue);
      break;
    case 'fwi-6': // Not blue shapes
      ensureShapeExists('triangle', CubeColor.Red);
      ensureShapeExists('circle', CubeColor.Yellow);
      break;
    case 'fwi-7': // Big circles + small triangles
      ensureShapeExists('circle', undefined, 'big');
      ensureShapeExists('triangle', undefined, 'small');
      break;
    case 'fwi-8': // 2 red triangles + small blue circle
      ensureExactShapeCount(2, 'triangle', CubeColor.Red);
      ensureShapeCount(1, 'circle', CubeColor.Blue, 'small');
      break;
    case 'fwi-9': // Big red + small yellow
      ensureShapeExists('triangle', CubeColor.Red, 'big');
      ensureShapeExists('circle', CubeColor.Yellow, 'small');
      break;
    case 'fwi-10': // Not circle and not red
      if (!grid.some((c) => c.shape !== 'circle' && c.color !== CubeColor.Red)) {
        const randomIdx = Math.floor(Math.random() * grid.length);
        grid[randomIdx].shape = 'square';
        grid[randomIdx].color = CubeColor.Blue;
      }
      break;
  }
  
  return grid;
};

const genderizedWelcome = (user: User): string => {
  switch (user.gender) {
    case Gender.Male:
      return "ברוך הבא";
    case Gender.Female:
      return "ברוכה הבאה";
    default:
      return "ברוכים הבאים";
  }
};

// Get greeting text based on gender
const getGreeting = (user: User): string => {
  const name = user.firstName;
  var welcome: string;
  switch (user.gender) {
    case Gender.Male:
      welcome = "ברוך הבא"; 
      break;
    case Gender.Female:
      welcome = "ברוכה הבאה"; 
      break;
    default:
      welcome = "ברוכים הבאים"; 
      break;
  }
  return `${name}, ${genderizedWelcome(user)} לאתגר הצורות! לפני שנתחיל, נעבור על הסבר קצר כדי להבין איך משחקים.`;
};

// Get instruction text based on gender
const getInstruction = (question: Omit<FWIQuestion, 'grid' | 'correctAnswerIds'>, gender: Gender): string => {
  switch (gender) {
    case Gender.Male:
      return question.instructionMale;
    case Gender.Female:
      return question.instructionFemale;
    default:
      return question.instructionOther;
  }
};

// Get second chance message based on gender
const getSecondChanceMessage = (gender: Gender): string => {
  switch (gender) {
    case Gender.Male:
      return 'פסס... משהו בתשובה שלך לא מתאים להוראה. בוא נסה שוב.';
    case Gender.Female:
      return 'פסס... משהו בתשובה שלך לא מתאים להוראה. בואי נסי שוב.';
    default:
      return 'פסס... משהו בתשובה שלך לא מתאים להוראה. ננסה שוב.';
  }
};

export const FWIHeb: React.FC<FWIHebProps> = ({ user, questions, onComplete, onExit, onQuestionMetric, onSessionSummary }) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [phase, setPhase] = useState<FWIPhase>('opening');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedCells, setSelectedCells] = useState<string[]>([]);
  const [showInstruction, setShowInstruction] = useState(true);
  const [currentGrid, setCurrentGrid] = useState<FWIGridCell[]>([]);
  const [correctAnswers, setCorrectAnswers] = useState<string[]>([]);
  const [isSecondAttempt, setIsSecondAttempt] = useState(false);
  const [questionResults, setQuestionResults] = useState<FWIQuestionResult[]>([]);
  
  const testStartTime = useRef<number>(Date.now());
  const questionStartTime = useRef<number>(0);
  const attemptStartTime = useRef<number>(0);
  const accumulatedAttemptDurationMs = useRef<number>(0);
  const firstSelectionTime = useRef<number | null>(null);
  const sessionSummarySent = useRef<boolean>(false);
  const totalTestTime = 8 * 60 * 1000; // 8 minutes in ms
  
  const videoRef = useRef<Video>(null);
  const demoVideoUri =
    Platform.OS === 'web'
      ? typeof demoVideo === 'string'
        ? demoVideo
        : (demoVideo as any)?.uri ?? (demoVideo as any)?.default ?? ''
      : '';
  const demoVideoMaxWidth = Math.min(Math.max(windowWidth - 48, 260), 1100);
  const demoVideoMaxHeight = Math.min(Math.max(windowHeight - 260, 180), 620);
  const demoVideoWidth = Math.min(demoVideoMaxWidth, (demoVideoMaxHeight * 16) / 9);
  const demoVideoHeight = demoVideoWidth / (16 / 9);

  const questionBank = questions;

  // Get current question base data
  const currentQuestionBase = questionBank[questionIndex];

  // Initialize question with randomized grid
  const initializeQuestion = useCallback((index: number) => {
    const baseQuestion = questionBank[index];
    if (!baseQuestion) {
      return;
    }
    const grid = generateRandomGrid(baseQuestion.id);
    const answers = getCorrectAnswers(baseQuestion.id, grid);
    let solvable = isQuestionSolvable(baseQuestion.id, grid);
    
    // Ensure there's at least one correct answer; regenerate if needed
    let attempts = 0;
    let finalGrid = grid;
    let finalAnswers = answers;
    
    while ((!solvable || finalAnswers.length === 0) && attempts < 20) {
      const newGrid = generateRandomGrid(baseQuestion.id);
      const nextSolvable = isQuestionSolvable(baseQuestion.id, newGrid);
      const nextAnswers = getCorrectAnswers(baseQuestion.id, newGrid);
      if (nextSolvable && nextAnswers.length > 0) {
        finalGrid = newGrid;
        finalAnswers = nextAnswers;
        solvable = true;
        break;
      }
      attempts++;
    }
    
    setCurrentGrid(finalGrid);
    setCorrectAnswers(finalAnswers);
    
    setSelectedCells([]);
    setShowInstruction(true);
    firstSelectionTime.current = null;
    accumulatedAttemptDurationMs.current = 0;
    const now = Date.now();
    questionStartTime.current = now;
    attemptStartTime.current = now;
  }, [questionBank]);

  // Opening screen timer (15 seconds)
  useEffect(() => {
    if (phase === 'opening') {
      const timer = setTimeout(() => setPhase('howToPlay'), 15000);
      return () => clearTimeout(timer);
    }
  }, [phase]);

  // Completion screen timer (10 seconds)
  useEffect(() => {
    if (phase !== 'completion') {
      return;
    }

    if (sessionSummarySent.current) {
      return;
    }

    sessionSummarySent.current = true;

    const questionCount = questionResults.length;
    const totalScore = questionResults.reduce((sum, r) => sum + r.score, 0);
    const totalDurationMs = questionResults.reduce((sum, r) => sum + Math.max(0, Number(r.taskDurationMs || 0)), 0);
    const personalAverageAccuracy = questionCount > 0 ? totalScore / questionCount : 0;
    const averageStepDurationMs = questionCount > 0 ? totalDurationMs / questionCount : 0;

    const summary: FWIHebSessionStatistic = {
      totalScore,
      questionCount,
      personalAverageAccuracy,
      averageStepDurationMs,
    };

    if (onSessionSummary) {
      void onSessionSummary(summary);
    }
  }, [phase, questionResults, onSessionSummary]);

  useEffect(() => {
    if (phase === 'completion') {
      const timer = setTimeout(() => {
        const endTime = Date.now();
        const result: FWITestResult = {
          testId: `fwi-${user.id}-${Date.now()}`,
          userId: user.id,
          sessionNumber: (user.sessionCount || 1) <= 1 ? 1 : 2,
          startTime: testStartTime.current,
          endTime,
          totalDurationMs: endTime - testStartTime.current,
          totalScore: questionResults.reduce((sum, r) => sum + r.score, 0),
          questionResults,
          status: 'Completed',
          timedOut: false,
        };
        onComplete(result);
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, [phase, questionResults, user, onComplete]);

  // Fixation screen timer (1 second)
  useEffect(() => {
    if (phase === 'fixation') {
      sessionSummarySent.current = false;
      const timer = setTimeout(() => {
        initializeQuestion(questionIndex);
        setPhase('question');
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [phase, questionIndex, initializeQuestion]);

  // Instruction visibility timer
  useEffect(() => {
    if (phase === 'question' && showInstruction && currentQuestionBase) {
      const diagnosis = user.diagnoses?.[0] ?? Diagnosis.NONE;
      const questionNum = questionIndex + 1;
      let duration = (INSTRUCTION_DURATION[questionNum]?.[diagnosis] ?? 5) * 1000;
      
      // Add 1 second if this is a second attempt
      if (isSecondAttempt) {
        duration += 1000;
      }
      
      const timer = setTimeout(() => setShowInstruction(false), duration);
      return () => clearTimeout(timer);
    }
  }, [phase, showInstruction, currentQuestionBase, questionIndex, user.diagnoses, isSecondAttempt]);

  const handleCellToggle = (cellId: string) => {
    if (firstSelectionTime.current === null) {
      firstSelectionTime.current = Date.now();
    }
    
    setSelectedCells(prev => {
      if (prev.includes(cellId)) {
        return prev.filter(id => id !== cellId);
      } else {
        return [...prev, cellId];
      }
    });
  };

  const checkAnswer = (): boolean => {
    if (!currentQuestionBase || correctAnswers.length === 0) return false;

    // Validate against the full question grid; partial subsets must not pass.
    const result = computeCorrectAnswers(
      currentQuestionBase.id,
      currentGrid,
      selectedCells,
      currentQuestionBase.requiresOrder
    );
    
    // result: -1 = unsolvable, 0 = incorrect, 1 = correct
    return result === 1;
  };

  const handleSubmit = () => {
    if (!currentQuestionBase || selectedCells.length === 0) return;
    
    const isCorrect = checkAnswer();
    const now = Date.now();
    const attemptDurationMs = Math.max(0, now - attemptStartTime.current);
    
    if (!isCorrect && !isSecondAttempt) {
      // First attempt failed - give second chance
      accumulatedAttemptDurationMs.current += attemptDurationMs;
      setIsSecondAttempt(true);
      setPhase('secondChance');
      return;
    }

    const totalExerciseDurationMs = accumulatedAttemptDurationMs.current + attemptDurationMs;
    const responseTimeMs = firstSelectionTime.current
      ? Math.max(0, firstSelectionTime.current - questionStartTime.current)
      : 0;
    const score: 0 | 1 | 2 = isCorrect ? (isSecondAttempt ? 1 : 2) : 0;
    const succeededOnAttempt: 0 | 1 | 2 = isCorrect ? (isSecondAttempt ? 2 : 1) : 0;
    
    // Record result
    const result: FWIQuestionResult = {
      questionId: currentQuestionBase.id,
      responseTimeMs,
      taskDurationMs: totalExerciseDurationMs,
      selectedIds: [...selectedCells],
      correctIds: correctAnswers,
      score,
      usedSecondChance: isSecondAttempt,
      timestamp: now,
    };

    const metric: FWIHebQuestionStatistic = {
      fwiStep: questionIndex + 1,
      responseTimeMs,
      exerciseDurationMs: totalExerciseDurationMs,
      score,
      succeededOnAttempt,
    };

    if (onQuestionMetric) {
      void onQuestionMetric(metric);
    }
    
    setQuestionResults(prev => [...prev, result]);
    setIsSecondAttempt(false);
    
    // Check if timed out or last question
    const timedOut = now - testStartTime.current >= totalTestTime;
    
    if (questionIndex >= questionBank.length - 1 || timedOut) {
      setPhase('completion');
    } else {
      setQuestionIndex(prev => prev + 1);
      setPhase('fixation');
    }
  };

  const handleSecondChanceRetry = () => {
    setSelectedCells([]);
    setShowInstruction(true);
    attemptStartTime.current = Date.now();
    setPhase('question');
  };

  // Render different phases
  const renderPhase = () => {
    switch (phase) {
      case 'opening':
        return (
          <TouchableOpacity style={styles.openingContainer} onPress={() => setPhase('howToPlay')}>

            <View style={styles.openingContent}>
              <Text style={styles.participantName}>{user.firstName}</Text>
              <Text style={styles.welcomeLarge}>{genderizedWelcome(user)} לאתגר הצורות!</Text>
              <Text style={styles.openingSubtitle}>לפני שנתחיל, נעבור על הסבר קצר כדי להבין איך משחקים.</Text>
            </View>

            <View style={styles.openingFooter}>
              <View style={styles.footerLeft}>
                <Image source={require('../assets/images/reallogo.png')} style={styles.footerLogo} />
                <View style={styles.footerBrand}>
                  <Text style={styles.footerBrandName}>CogniMentor</Text>
                  <Text style={styles.footerBrandSub}>FWI-Heb: Following Written Instructions (Hebrew)</Text>
                </View>
              </View>

              <Text style={styles.footerCopyright}>All Rights Reserved ©</Text>

              <View style={styles.footerRight}>
                <Image source={require('../assets/images/main1.png')} style={styles.dynamicImage} />
                <Text style={styles.dynamicAssessmentText}>Dynamic Assessment</Text>
                <Text style={styles.professorText}>David Tzuriel Prof.</Text>
              </View>
            </View>
          </TouchableOpacity>
        );
      
      case 'howToPlay':
        return (
          <View style={styles.howToPlayContainer}>
            <View style={styles.howToPlayContent}>
              <Text style={styles.titleText}>איך משחקים?</Text>
              <View style={styles.stepsContainer}>
                <Text style={styles.stepText}>1. קוראים את ההוראה שמופיעה למעלה.</Text>
                <Text style={styles.stepText}>2. מסמנים את הצורות המתאימות בלוח.</Text>
                <Text style={styles.stepText}>3. לוחצים על כפתור "סיימתי".</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.arrowButton} onPress={() => setPhase('demo')}>
              <Text style={styles.arrowButtonText}>המשך</Text>
            </TouchableOpacity>
          </View>
        );
      
      case 'demo':
        return (
          <View style={styles.centeredContainer}>
            <Text style={styles.titleText}>צפו בהדגמה</Text>
            <View style={styles.videoContainer}>
              {Platform.OS === 'web'
                ? React.createElement('video', {
                    src: demoVideoUri,
                    autoPlay: true,
                    playsInline: true,
                    controls: false,
                    onEnded: () => setPhase('transition'),
                    style: {
                      width: demoVideoWidth,
                      height: demoVideoHeight,
                      maxWidth: '100%',
                      maxHeight: '100%',
                      display: 'block',
                      objectFit: 'contain',
                      backgroundColor: '#000',
                    },
                  })
                : (
                  <Video
                    ref={videoRef}
                    source={demoVideo}
                    style={[
                      styles.video,
                      { width: demoVideoWidth, height: demoVideoHeight },
                    ]}
                    resizeMode={ResizeMode.CONTAIN}
                    shouldPlay
                    isLooping={false}
                    onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
                      if (status.isLoaded && status.didJustFinish) {
                        setPhase('transition');
                      }
                    }}
                  />
                )}
            </View>
            <TouchableOpacity style={styles.skipButton} onPress={() => setPhase('transition')}>
              <Text style={styles.skipButtonText}>דלג</Text>
            </TouchableOpacity>
          </View>
        );
      
      case 'transition':
        return (
          <View style={styles.centeredContainer}>
            <Text style={styles.titleText}>מוכנים להתחיל?</Text>
            <Text style={styles.subtitleText}>אם יש לכם שאלות, זה הזמן לשאול.</Text>
            <TouchableOpacity style={styles.startButton} onPress={() => {
              testStartTime.current = Date.now();
              initializeQuestion(0);
              setPhase('question');
            }}>
              <Text style={styles.startButtonText}>התחל</Text>
            </TouchableOpacity>
          </View>
        );
      
      case 'fixation':
        return (
          <View style={styles.centeredContainer}>
            <Text style={styles.fixationText}>+</Text>
          </View>
        );
      
      case 'question':
        if (!currentQuestionBase) return null;
        return (
          <View style={styles.questionContainer}>
            <View style={styles.instructionContainer}>
              {showInstruction ? (
                <Text style={styles.instructionText}>
                  {getInstruction(currentQuestionBase, user.gender)}
                </Text>
              ) : ""}
            </View>
            
            <View style={styles.gridWrapper}>
              <FWIGrid
                cells={currentGrid}
                selectedIds={selectedCells}
                onCellPress={handleCellToggle}
              />
            </View>
            
            <View style={styles.bottomPanel}>
              <TouchableOpacity
                style={[styles.submitButton, selectedCells.length === 0 && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={selectedCells.length === 0}
              >
                <Text style={styles.submitButtonText}>סיימתי</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      
      case 'secondChance':
        return (
          <View style={styles.centeredContainer}>
            <Text style={styles.secondChanceText}>{getSecondChanceMessage(user.gender)}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={handleSecondChanceRetry}>
              <Text style={styles.retryButtonText}>רוצה לנסות שוב</Text>
            </TouchableOpacity>
          </View>
        );
      
      case 'completion':
        return (
          <View style={styles.centeredContainer}>
            <Text style={styles.completionTitle}>כל הכבוד!</Text>
            <Text style={styles.completionText}>סיימת את אתגר הצורות!</Text>
            <Text style={styles.completionText}>נתראה במפגש הבא</Text>
          </View>
        );
      
      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      {renderPhase()}
      
      {/* Navigation buttons for non-test phases */}
      {(phase === 'opening' || phase === 'demo' || phase === 'transition')}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  greetingText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1f2937',
    textAlign: 'center',
    lineHeight: 42,
  },
  titleText: {
    fontSize: 36, // Increased font size
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 24,
  },
  subtitleText: {
    fontSize: 18,
    color: '#4b5563',
    marginBottom: 32,
    textAlign: 'center',
  },
  stepsContainer: {
    alignItems: 'flex-end',
    marginBottom: 32,
  },
  stepText: {
    fontSize: 22,
    color: '#374151',
    marginVertical: 8,
    textAlign: 'right',
  },
  continueButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 12,
  },
  continueButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
  videoContainer: {
    width: '100%',
    backgroundColor: '#000',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: {
    maxWidth: '100%',
    maxHeight: '100%',
  },
  skipButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  skipButtonText: {
    color: '#6b7280',
    fontSize: 16,
  },
  startButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 64,
    paddingVertical: 18,
    borderRadius: 12,
  },
  startButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
  },
  fixationText: {
    fontSize: 72,
    fontWeight: '700',
    color: '#1f2937',
  },
  questionContainer: {
    flex: 1,
  },
  instructionContainer: {
    minHeight: 80,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#E3F2FD',
  },
  instructionText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1565C0',
    textAlign: 'center',
  },
  instructionHiddenText: {
    fontSize: 18,
    color: '#6b7280',
    textAlign: 'center',
  },
  gridWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
    width: '100%',
  },
  bottomPanel: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f3f4f6',
  },
  submitButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 10,
  },
  submitButtonDisabled: {
    backgroundColor: '#9e9e9e',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
  secondChanceText: {
    fontSize: 24,
    color: '#ef4444',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 36,
  },
  retryButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  completionTitle: {
    fontSize: 48,
    fontWeight: '700',
    color: '#4CAF50',
    marginBottom: 16,
  },
  completionText: {
    fontSize: 24,
    color: '#374151',
    marginVertical: 8,
  },
  navButtons: {
    position: 'absolute',
    bottom: 24,
    left: 24,
    flexDirection: 'row',
  },
  backButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  howToPlayContainer: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'space-between',
    paddingBottom: 40,
  },
  howToPlayContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  arrowButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    marginLeft: 24,
    alignSelf: 'flex-start',
  },
  arrowButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  openingContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    height: 64,
    backgroundColor: '#9b59b6',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: 12,
  },
  headerSide: {
    width: 48,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
  },
  openingContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  participantName: {
    fontSize: 26,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 12,
  },
  welcomeLarge: {
    fontSize: 28,
    fontWeight: '900',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 14,
  },
  openingSubtitle: {
    fontSize: 20,
    color: '#374151',
    textAlign: 'center',
  },
  openingFooter: {
    height: 80,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  footerLogoText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '700',
  },
  footerCopyright: {
    fontSize: 12,
    color: '#9ca3af',
  },
  dynamicImage: {
    width: 100,
    height: 100,
    resizeMode: 'contain',
    alignSelf: 'center',
    marginBottom: 8,
  },
  dynamicAssessmentText: {
    fontSize: 20,
    fontWeight: '700',
    color: 'red', // Changed color to red
    textAlign: 'center',
    marginTop: 8,
  },
  professorText: {
    fontSize: 16, // Smaller font size
    color: '#4b5563',
    textAlign: 'center',
    marginTop: 4,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerLogo: {
    width: 46,
    height: 46,
    resizeMode: 'contain',
    marginRight: 8,
  },
  footerBrand: {
    flexDirection: 'column',
  },
  footerBrandName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  footerBrandSub: {
    fontSize: 12,
    color: '#6b7280',
  },
  footerRight: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
