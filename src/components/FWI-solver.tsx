import { CubeColor, FWIGridCell } from '../../packages/types';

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
      const redTriangles = grid.filter(c => c.shape === 'triangle' && c.color === CubeColor.Red).map(c => c.id);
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

const isExactOrderedMatch = (suggestedSolution: string[], correctAnswers: string[]) => {
  if (suggestedSolution.length !== correctAnswers.length) return false;
  return suggestedSolution.every((id, idx) => correctAnswers[idx] === id);
};

const isExactUnorderedMatch = (suggestedSolution: string[], correctAnswers: string[]) => {
  if (suggestedSolution.length !== correctAnswers.length) return false;

  const selectedIds = new Set(suggestedSolution);
  const requiredIds = new Set(correctAnswers);

  // Reject duplicates and enforce full set equality.
  if (selectedIds.size !== suggestedSolution.length) return false;
  if (requiredIds.size !== correctAnswers.length) return false;
  if (selectedIds.size !== requiredIds.size) return false;

  for (const id of selectedIds) {
    if (!requiredIds.has(id)) return false;
  }

  return true;
};

export const isQuestionSolvable = (questionId: string, grid: FWIGridCell[]): boolean => {
  if (questionId === 'fwi-8') {
    const redTriangles = grid.filter(c => c.shape === 'triangle' && c.color === CubeColor.Red).length;
    const smallBlueCircles = grid.filter(c => c.shape === 'circle' && c.color === CubeColor.Blue && c.size === 'small').length;
    return redTriangles === 2 && smallBlueCircles >= 1;
  }

  if (questionId === 'fwi-10') {
    const selectable = grid.filter(c => c.shape !== 'circle' && c.color !== CubeColor.Red).length;
    return selectable > 0;
  }

  return getCorrectAnswersForQuestion(questionId, grid).length > 0;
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
  if (!isQuestionSolvable(questionId, grid)) {
    return -1;
  }

  // First, compute the correct answers for this question
  const correctAnswers = getCorrectAnswersForQuestion(questionId, grid);
  
  // Check if the grid is unsolvable (no correct answers exist)
  if (correctAnswers.length === 0) {
    return -1;
  }
  
  // Check if the suggested solution matches the correct answers
  if (requiresOrder) {
    // For ordered questions, require exact full sequence.
    return isExactOrderedMatch(suggestedSolution, correctAnswers) ? 1 : 0;
  } else {
    // For unordered questions, require exact full set (no partials, no extras).
    return isExactUnorderedMatch(suggestedSolution, correctAnswers) ? 1 : 0;
  }
};

// Export the helper function for use in initialization
export const getCorrectAnswers = getCorrectAnswersForQuestion;

export default computeCorrectAnswers;
