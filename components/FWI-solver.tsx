import { CubeColor, FWIGridCell } from '../types';

export const computeCorrectAnswers = (questionId: string, grid: FWIGridCell[]): string[] => {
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

export default computeCorrectAnswers;
