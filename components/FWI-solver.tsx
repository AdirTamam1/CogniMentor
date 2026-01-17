import { CubeColor, FWIGridCell } from '../types';

// Helper function to compute the correct answers for a given question
const getCorrectAnswersForQuestion = (questionId: string, grid: FWIGridCell[]): string[] => {
  switch (questionId) {
    case 'fwi-1': // All triangles
      return grid.filter(c => c.shape === 'triangle').map(c => c.id);
    case 'fwi-2': // All red triangles
      return grid.filter(c => c.shape === 'triangle' && c.color === CubeColor.Red).map(c => c.id);
    case 'fwi-3': // Big blue square
      return grid.filter(c => c.shape === 'square' && c.color === CubeColor.Blue && c.size === 'big').map(c => c.id);
    case 'fwi-4': // Small yellow circles, then big red triangles (order matters)
      const smallYellowCircles = grid.filter(c => c.shape === 'circle' && c.color === CubeColor.Yellow && c.size === 'small').map(c => c.id);
      const bigRedTriangles = grid.filter(c => c.shape === 'triangle' && c.color === CubeColor.Red && c.size === 'big').map(c => c.id);
      return [...smallYellowCircles, ...bigRedTriangles];
    case 'fwi-5': // All squares except small yellow squares
      return grid.filter(c => c.shape === 'square' && !(c.color === CubeColor.Yellow && c.size === 'small')).map(c => c.id);
    case 'fwi-6': // All shapes not blue
      return grid.filter(c => c.color !== CubeColor.Blue).map(c => c.id);
    case 'fwi-7': // Big circles then small triangles (order matters)
      const bigCircles = grid.filter(c => c.shape === 'circle' && c.size === 'big').map(c => c.id);
      const smallTriangles = grid.filter(c => c.shape === 'triangle' && c.size === 'small').map(c => c.id);
      return [...bigCircles, ...smallTriangles];
    case 'fwi-8': // Exactly 2 red triangles + small blue circles
      const redTriangles = grid.filter(c => c.shape === 'triangle' && c.color === CubeColor.Red).map(c => c.id).slice(0, 2);
      const smallBlueCircles = grid.filter(c => c.shape === 'circle' && c.color === CubeColor.Blue && c.size === 'small').map(c => c.id);
      return [...redTriangles, ...smallBlueCircles];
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

/**
 * Validates a suggested solution for a given FWI question.
 * @param questionId - The ID of the question (e.g., 'fwi-1')
 * @param grid - The grid of cells for the question
 * @param suggestedSolution - The user's suggested solution (array of cell IDs)
 * @param requiresOrder - Whether the question requires a specific order
 * @returns -1 if unsolvable, 1 if correct, 0 if incorrect
 */
export const computeCorrectAnswers = (
  questionId: string,
  grid: FWIGridCell[],
  suggestedSolution: string[],
  requiresOrder: boolean = false
): number => {
  // First, compute the correct answers for this question
  const correctAnswers = getCorrectAnswersForQuestion(questionId, grid);
  
  // Check if the grid is unsolvable (no correct answers exist)
  if (correctAnswers.length === 0) {
    return -1;
  }
  
  // Check if the suggested solution matches the correct answers
  if (requiresOrder) {
    // For ordered questions, check exact sequence
    if (suggestedSolution.length !== correctAnswers.length) return 0;
    const isCorrect = suggestedSolution.every((id, idx) => correctAnswers[idx] === id);
    return isCorrect ? 1 : 0;
  } else {
    // For unordered questions, check set equality
    if (suggestedSolution.length !== correctAnswers.length) return 0;
    const isCorrect = suggestedSolution.every(id => correctAnswers.includes(id)) && 
                      correctAnswers.every(id => suggestedSolution.includes(id));
    return isCorrect ? 1 : 0;
  }
};

// Export the helper function for use in initialization
export const getCorrectAnswers = getCorrectAnswersForQuestion;

export default computeCorrectAnswers;
