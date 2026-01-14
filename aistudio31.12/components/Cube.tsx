import React from 'react';
import { Cube as CubeType, CubeColor } from '../types';

interface CubeProps {
  cube: CubeType;
  className?: string;
  onClick?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
}

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: 'bg-[#D32F2F]', // Red
  [CubeColor.Blue]: 'bg-[#1976D2]', // Blue
  [CubeColor.Yellow]: 'bg-[#FBC02D]', // Yellow
  [CubeColor.Green]: 'bg-[#388E3C]', // Green
};

// Relative sizes using percentages to fit within the slot container
const sizeMap: Record<number, string> = {
  1: 'w-[55%] h-[55%] text-[0.6rem]',
  2: 'w-[70%] h-[70%] text-[0.7rem]',
  3: 'w-[85%] h-[85%] text-[0.8rem]',
  4: 'w-full h-full text-[0.9rem]',
};

export const Cube: React.FC<CubeProps> = ({ cube, className = '', onClick, draggable, onDragStart }) => {
  return (
    <div
      className={`
        ${colorMap[cube.color]} 
        ${sizeMap[cube.size]} 
        flex items-center justify-center text-white font-bold shadow-sm select-none rounded-[2px]
        ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}
        ${className}
      `}
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
    >
      {/* Removed number display if it's not in the design, but keeping for now as it aids debugging/clarity. 
          The design images usually show solid blocks or blocks with textures. 
          The previous code had numbers. I'll keep them small. */}
      {cube.size}
    </div>
  );
};