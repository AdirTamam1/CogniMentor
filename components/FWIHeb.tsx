import { AVPlaybackStatus, ResizeMode, Video } from 'expo-av';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CubeColor, Diagnosis, FWIGridCell, FWIPhase, FWIQuestion, FWIQuestionResult, FWIShapeType, FWISize, FWITestResult, Gender, User } from '../types';
import { FWIGrid } from './FWIGrid';

// Demo video
const demoVideo = require('../assets/videos/temp-FWI-demo.mp4');

interface FWIHebProps {
  user: User;
  onComplete: (result: FWITestResult) => void;
  onExit: () => void;
}

// Instruction duration matrix (seconds) based on diagnosis and word count
const INSTRUCTION_DURATION: Record<number, Record<Diagnosis, number>> = {
  // Questions 1-3 (1-6 words)
  1: { [Diagnosis.None]: 1.5, [Diagnosis.ADHD]: 5, [Diagnosis.SLD_RD]: 7, [Diagnosis.SLD_WD]: 7, [Diagnosis.DCD]: 7, [Diagnosis.ASD]: 2, [Diagnosis.IDD]: 10, [Diagnosis.Comorbid]: 12 },
  2: { [Diagnosis.None]: 1.5, [Diagnosis.ADHD]: 5, [Diagnosis.SLD_RD]: 7, [Diagnosis.SLD_WD]: 7, [Diagnosis.DCD]: 7, [Diagnosis.ASD]: 2, [Diagnosis.IDD]: 10, [Diagnosis.Comorbid]: 12 },
  3: { [Diagnosis.None]: 1.5, [Diagnosis.ADHD]: 5, [Diagnosis.SLD_RD]: 7, [Diagnosis.SLD_WD]: 7, [Diagnosis.DCD]: 7, [Diagnosis.ASD]: 2, [Diagnosis.IDD]: 10, [Diagnosis.Comorbid]: 12 },
  // Questions 4-6 (7-9 words)
  4: { [Diagnosis.None]: 3, [Diagnosis.ADHD]: 8, [Diagnosis.SLD_RD]: 16, [Diagnosis.SLD_WD]: 16, [Diagnosis.DCD]: 16, [Diagnosis.ASD]: 4, [Diagnosis.IDD]: 15, [Diagnosis.Comorbid]: 14 },
  5: { [Diagnosis.None]: 3, [Diagnosis.ADHD]: 8, [Diagnosis.SLD_RD]: 16, [Diagnosis.SLD_WD]: 16, [Diagnosis.DCD]: 16, [Diagnosis.ASD]: 4, [Diagnosis.IDD]: 15, [Diagnosis.Comorbid]: 14 },
  6: { [Diagnosis.None]: 3, [Diagnosis.ADHD]: 8, [Diagnosis.SLD_RD]: 16, [Diagnosis.SLD_WD]: 16, [Diagnosis.DCD]: 16, [Diagnosis.ASD]: 4, [Diagnosis.IDD]: 15, [Diagnosis.Comorbid]: 14 },
  // Questions 7-10 (10-11 words)
  7: { [Diagnosis.None]: 4, [Diagnosis.ADHD]: 10, [Diagnosis.SLD_RD]: 20, [Diagnosis.SLD_WD]: 20, [Diagnosis.DCD]: 20, [Diagnosis.ASD]: 5, [Diagnosis.IDD]: 20, [Diagnosis.Comorbid]: 30 },
  8: { [Diagnosis.None]: 4, [Diagnosis.ADHD]: 10, [Diagnosis.SLD_RD]: 20, [Diagnosis.SLD_WD]: 20, [Diagnosis.DCD]: 20, [Diagnosis.ASD]: 5, [Diagnosis.IDD]: 20, [Diagnosis.Comorbid]: 30 },
  9: { [Diagnosis.None]: 4, [Diagnosis.ADHD]: 10, [Diagnosis.SLD_RD]: 20, [Diagnosis.SLD_WD]: 20, [Diagnosis.DCD]: 20, [Diagnosis.ASD]: 5, [Diagnosis.IDD]: 20, [Diagnosis.Comorbid]: 30 },
  10: { [Diagnosis.None]: 4, [Diagnosis.ADHD]: 10, [Diagnosis.SLD_RD]: 20, [Diagnosis.SLD_WD]: 20, [Diagnosis.DCD]: 20, [Diagnosis.ASD]: 5, [Diagnosis.IDD]: 20, [Diagnosis.Comorbid]: 30 },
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
      ensureShapeExists('triangle', CubeColor.Red);
      ensureShapeExists('triangle', CubeColor.Red);
      ensureShapeExists('circle', CubeColor.Blue, 'small');
      break;
    case 'fwi-9': // Big red + small yellow
      ensureShapeExists('triangle', CubeColor.Red, 'big');
      ensureShapeExists('circle', CubeColor.Yellow, 'small');
      break;
    case 'fwi-10': // Not circle and not red
      ensureShapeExists('square', CubeColor.Blue);
      ensureShapeExists('triangle', CubeColor.Yellow);
      break;
  }
  
  return grid;
};

// The 10 FWI-Heb questions
const FWI_QUESTIONS: Omit<FWIQuestion, 'grid' | 'correctAnswerIds'>[] = [
  {
    id: 'fwi-1',
    instruction: 'סמן/י את כל המשולשים.',
    instructionMale: 'סמן את כל המשולשים.',
    instructionFemale: 'סמני את כל המשולשים.',
    instructionOther: 'סמנו את כל המשולשים.',
  },
  {
    id: 'fwi-2',
    instruction: 'סמן/י את כל המשולשים האדומים.',
    instructionMale: 'סמן את כל המשולשים האדומים.',
    instructionFemale: 'סמני את כל המשולשים האדומים.',
    instructionOther: 'סמנו את כל המשולשים האדומים.',
  },
  {
    id: 'fwi-3',
    instruction: 'סמן/י את הריבוע הכחול הגדול.',
    instructionMale: 'סמן את הריבוע הכחול הגדול.',
    instructionFemale: 'סמני את הריבוע הכחול הגדול.',
    instructionOther: 'סמנו את הריבוע הכחול הגדול.',
  },
  {
    id: 'fwi-4',
    instruction: 'סמן/י את העיגול הצהוב הקטן, ואחריו את המשולש האדום הגדול.',
    instructionMale: 'סמן את העיגול הצהוב הקטן, ואחריו סמן את המשולש האדום הגדול.',
    instructionFemale: 'סמני את העיגול הצהוב הקטן, ואחריו סמני את המשולש האדום הגדול.',
    instructionOther: 'סמנו את העיגול הצהוב הקטן, ואחריו סמנו את המשולש האדום הגדול.',
    requiresOrder: true,
  },
  {
    id: 'fwi-5',
    instruction: 'סמן/י את כל הריבועים, חוץ מהריבוע הצהוב הקטן.',
    instructionMale: 'סמן את כל הריבועים, חוץ מהריבוע הצהוב הקטן.',
    instructionFemale: 'סמני את כל הריבועים, חוץ מהריבוע הצהוב הקטן.',
    instructionOther: 'סמנו את כל הריבועים, חוץ מהריבוע הצהוב הקטן.',
  },
  {
    id: 'fwi-6',
    instruction: 'סמן/י את כל הצורות שאינן בצבע כחול.',
    instructionMale: 'סמן את כל הצורות שאינן בצבע כחול.',
    instructionFemale: 'סמני את כל הצורות שאינן בצבע כחול.',
    instructionOther: 'סמנו את כל הצורות שאינן בצבע כחול.',
  },
  {
    id: 'fwi-7',
    instruction: 'סמן/י את כל העיגולים הגדולים ואחר כך את כל המשולשים הקטנים.',
    instructionMale: 'סמן את כל העיגולים הגדולים ואחר כך את כל המשולשים הקטנים.',
    instructionFemale: 'סמני את כל העיגולים הגדולים ואחר כך את כל המשולשים הקטנים.',
    instructionOther: 'סמנו את כל העיגולים הגדולים ואחר כך את כל המשולשים הקטנים.',
    requiresOrder: true,
  },
  {
    id: 'fwi-8',
    instruction: 'סמן/י בדיוק שני משולשים אדומים ואת העיגול הכחול הקטן.',
    instructionMale: 'סמן בדיוק שני משולשים אדומים ואת העיגול הכחול הקטן.',
    instructionFemale: 'סמני בדיוק שני משולשים אדומים ואת העיגול הכחול הקטן.',
    instructionOther: 'סמנו בדיוק שני משולשים אדומים ואת העיגול הכחול הקטן.',
  },
  {
    id: 'fwi-9',
    instruction: 'סמן/י את הצורות האדומות הגדולות ואחר כך את הצורות הצהובות הקטנות.',
    instructionMale: 'סמן את הצורות האדומות הגדולות ואחר כך את הצורות הצהובות הקטנות.',
    instructionFemale: 'סמני את הצורות האדומות הגדולות ואחר כך את הצורות הצהובות הקטנות.',
    instructionOther: 'סמנו את הצורות האדומות הגדולות ואחר כך את הצורות הצהובות הקטנות.',
    requiresOrder: true,
  },
  {
    id: 'fwi-10',
    instruction: 'סמן/י את כל הצורות שהן לא עיגול וגם לא בצבע אדום.',
    instructionMale: 'סמן את כל הצורות שהן לא עיגול וגם לא בצבע אדום.',
    instructionFemale: 'סמני את כל הצורות שהן לא עיגול וגם לא בצבע אדום.',
    instructionOther: 'סמנו את כל הצורות שהן לא עיגול וגם לא בצבע אדום.',
  },
];

// Compute correct answers based on question and grid
const computeCorrectAnswers = (questionId: string, grid: FWIGridCell[]): string[] => {
  switch (questionId) {
    case 'fwi-1': // All triangles
      return grid.filter(c => c.shape === 'triangle').map(c => c.id);
    case 'fwi-2': // All red triangles
      return grid.filter(c => c.shape === 'triangle' && c.color === CubeColor.Red).map(c => c.id);
    case 'fwi-3': // Big blue square
      return grid.filter(c => c.shape === 'square' && c.color === CubeColor.Blue && c.size === 'big').map(c => c.id);
    case 'fwi-4': // Small yellow circle, then big red triangle (order matters)
      const smallYellowCircle = grid.filter(c => c.shape === 'circle' && c.color === CubeColor.Yellow && c.size === 'small').map(c => c.id);
      const bigRedTriangle = grid.filter(c => c.shape === 'triangle' && c.color === CubeColor.Red && c.size === 'big').map(c => c.id);
      return [...smallYellowCircle, ...bigRedTriangle];
    case 'fwi-5': // All squares except small yellow square
      return grid.filter(c => c.shape === 'square' && !(c.color === CubeColor.Yellow && c.size === 'small')).map(c => c.id);
    case 'fwi-6': // All shapes not blue
      return grid.filter(c => c.color !== CubeColor.Blue).map(c => c.id);
    case 'fwi-7': // Big circles then small triangles (order matters)
      const bigCircles = grid.filter(c => c.shape === 'circle' && c.size === 'big').map(c => c.id);
      const smallTriangles = grid.filter(c => c.shape === 'triangle' && c.size === 'small').map(c => c.id);
      return [...bigCircles, ...smallTriangles];
    case 'fwi-8': // Exactly 2 red triangles + small blue circle
      const redTriangles = grid.filter(c => c.shape === 'triangle' && c.color === CubeColor.Red).map(c => c.id).slice(0, 2);
      const smallBlueCircle = grid.filter(c => c.shape === 'circle' && c.color === CubeColor.Blue && c.size === 'small').map(c => c.id);
      return [...redTriangles, ...smallBlueCircle];
    case 'fwi-9': // Big red shapes then small yellow shapes (order matters)
      const bigRed = grid.filter(c => c.color === CubeColor.Red && c.size === 'big').map(c => c.id);
      const smallYellow = grid.filter(c => c.color === CubeColor.Yellow && c.size === 'small').map(c => c.id);
      return [...bigRed, ...smallYellow];
    case 'fwi-10': // Not circle AND not red
      return grid.filter(c => c.shape !== 'circle' && c.color !== CubeColor.Red).map(c => c.id);
    default:
      return [];
  }
};

// Get greeting text based on gender
const getGreeting = (user: User): string => {
  const name = user.firstName;
  switch (user.gender) {
    case Gender.Male:
      return `${name}, ברוך הבא לאתגר הצורות! לפני שנתחיל, נעבור על הסבר קצר כדי להבין איך משחקים.`;
    case Gender.Female:
      return `${name}, ברוכה הבאה לאתגר הצורות! לפני שנתחיל, נעבור על הסבר קצר כדי להבין איך משחקים.`;
    default:
      return `${name}, ברוכים הבאים לאתגר הצורות! לפני שנתחיל, נעבור על הסבר קצר כדי להבין איך משחקים.`;
  }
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

export const FWIHeb: React.FC<FWIHebProps> = ({ user, onComplete, onExit }) => {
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
  const firstSelectionTime = useRef<number | null>(null);
  const totalTestTime = 8 * 60 * 1000; // 8 minutes in ms
  
  const videoRef = useRef<Video>(null);

  // Get current question base data
  const currentQuestionBase = FWI_QUESTIONS[questionIndex];

  // Initialize question with randomized grid
  const initializeQuestion = useCallback((index: number) => {
    const baseQuestion = FWI_QUESTIONS[index];
    const grid = generateRandomGrid(baseQuestion.id);
    const answers = computeCorrectAnswers(baseQuestion.id, grid);
    
    // Ensure there's at least one correct answer; regenerate if needed
    if (answers.length === 0) {
      const newGrid = generateRandomGrid(baseQuestion.id);
      const newAnswers = computeCorrectAnswers(baseQuestion.id, newGrid);
      setCurrentGrid(newGrid);
      setCorrectAnswers(newAnswers);
    } else {
      setCurrentGrid(grid);
      setCorrectAnswers(answers);
    }
    
    setSelectedCells([]);
    setShowInstruction(true);
    firstSelectionTime.current = null;
    questionStartTime.current = Date.now();
  }, []);

  // Opening screen timer (15 seconds)
  useEffect(() => {
    if (phase === 'opening') {
      const timer = setTimeout(() => setPhase('howToPlay'), 15000);
      return () => clearTimeout(timer);
    }
  }, [phase]);

  // Completion screen timer (10 seconds)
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
      const diagnosis = user.diagnosis ?? Diagnosis.None;
      const questionNum = questionIndex + 1;
      let duration = (INSTRUCTION_DURATION[questionNum]?.[diagnosis] ?? 5) * 1000;
      
      // Add 1 second if this is a second attempt
      if (isSecondAttempt) {
        duration += 1000;
      }
      
      const timer = setTimeout(() => setShowInstruction(false), duration);
      return () => clearTimeout(timer);
    }
  }, [phase, showInstruction, currentQuestionBase, questionIndex, user.diagnosis, isSecondAttempt]);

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
    
    const selected = selectedCells;
    
    if (currentQuestionBase.requiresOrder) {
      // For ordered questions, check exact sequence
      if (selected.length !== correctAnswers.length) return false;
      return selected.every((id, idx) => correctAnswers[idx] === id);
    } else {
      // For unordered, check set equality
      if (selected.length !== correctAnswers.length) return false;
      return selected.every(id => correctAnswers.includes(id)) && correctAnswers.every(id => selected.includes(id));
    }
  };

  const handleSubmit = () => {
    if (!currentQuestionBase || selectedCells.length === 0) return;
    
    const isCorrect = checkAnswer();
    const now = Date.now();
    
    if (!isCorrect && !isSecondAttempt) {
      // First attempt failed - give second chance
      setIsSecondAttempt(true);
      setPhase('secondChance');
      return;
    }
    
    // Record result
    const result: FWIQuestionResult = {
      questionId: currentQuestionBase.id,
      responseTimeMs: firstSelectionTime.current ? firstSelectionTime.current - questionStartTime.current : 0,
      taskDurationMs: now - questionStartTime.current,
      selectedIds: [...selectedCells],
      correctIds: correctAnswers,
      score: isCorrect ? (isSecondAttempt ? 1 : 2) : 0,
      usedSecondChance: isSecondAttempt,
      timestamp: now,
    };
    
    setQuestionResults(prev => [...prev, result]);
    setIsSecondAttempt(false);
    
    // Check if timed out or last question
    const timedOut = now - testStartTime.current >= totalTestTime;
    
    if (questionIndex >= FWI_QUESTIONS.length - 1 || timedOut) {
      setPhase('completion');
    } else {
      setQuestionIndex(prev => prev + 1);
      setPhase('fixation');
    }
  };

  const handleSecondChanceRetry = () => {
    setSelectedCells([]);
    setShowInstruction(true);
    setPhase('question');
  };

  // Render different phases
  const renderPhase = () => {
    switch (phase) {
      case 'opening':
        return (
          <View style={styles.centeredContainer}>
            <Text style={styles.greetingText}>{getGreeting(user)}</Text>
          </View>
        );
      
      case 'howToPlay':
        return (
          <View style={styles.centeredContainer}>
            <Text style={styles.titleText}>איך משחקים?</Text>
            <View style={styles.stepsContainer}>
              <Text style={styles.stepText}>1. קוראים את ההוראה שמופיעה למעלה.</Text>
              <Text style={styles.stepText}>2. מסמנים את הצורות המתאימות בלוח.</Text>
              <Text style={styles.stepText}>3. לוחצים על כפתור "סיימתי".</Text>
            </View>
            <TouchableOpacity style={styles.continueButton} onPress={() => setPhase('demo')}>
              <Text style={styles.continueButtonText}>המשך</Text>
            </TouchableOpacity>
          </View>
        );
      
      case 'demo':
        return (
          <View style={styles.centeredContainer}>
            <Text style={styles.titleText}>צפו בהדגמה</Text>
            <View style={styles.videoContainer}>
              <Video
                ref={videoRef}
                source={demoVideo}
                style={styles.video}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay
                isLooping={false}
                onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
                  if (status.isLoaded && status.didJustFinish) {
                    setPhase('transition');
                  }
                }}
              />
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
              ) : (
                <Text style={styles.instructionHiddenText}>שאלה {questionIndex + 1} מתוך 10</Text>
              )}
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
      {(phase === 'opening' || phase === 'howToPlay' || phase === 'demo' || phase === 'transition') && (
        <View style={styles.navButtons}>
          <TouchableOpacity style={styles.backButton} onPress={onExit}>
            <Text style={styles.backButtonText}>חזור</Text>
          </TouchableOpacity>
        </View>
      )}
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
    fontSize: 32,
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
    width: '80%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 24,
  },
  video: {
    width: '100%',
    height: '100%',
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
    padding: 16,
  },
  bottomPanel: {
    flexDirection: 'row',
    justifyContent: 'center',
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
});
