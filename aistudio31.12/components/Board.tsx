import React from 'react';
import { BoardState, Cube as CubeType, DragItem } from '../types';
import { Cube } from './Cube';

interface BoardProps {
  id: number;
  state: BoardState;
  readOnly?: boolean;
  onDropCube?: (cellId: number, slotId: number, item: DragItem) => void;
  isTarget?: boolean;
}

// 1 2 3
// 8 X 4
// 7 6 5
const gridMapping = [
  { cellId: 1, row: 0, col: 0 },
  { cellId: 2, row: 0, col: 1 },
  { cellId: 3, row: 0, col: 2 },
  { cellId: 8, row: 1, col: 0 },
  { cellId: -1, row: 1, col: 1 }, // Center
  { cellId: 4, row: 1, col: 2 },
  { cellId: 7, row: 2, col: 0 },
  { cellId: 6, row: 2, col: 1 },
  { cellId: 5, row: 2, col: 2 },
];

// Slots: 0:TL, 1:TR, 2:BL, 3:BR
const slotMapping = [0, 1, 2, 3];

export const Board: React.FC<BoardProps> = ({ id, state, readOnly = true, onDropCube, isTarget = false }) => {
  
  const handleDragOver = (e: React.DragEvent) => {
    if (!readOnly) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    }
  };

  const handleDrop = (e: React.DragEvent, cellId: number, slotId: number) => {
    if (readOnly || !onDropCube) return;
    e.preventDefault();
    e.stopPropagation(); // Prevent bubbling if any
    try {
      const data = e.dataTransfer.getData('dragItem');
      if (data) {
        const item: DragItem = JSON.parse(data);
        onDropCube(cellId, slotId, item);
      }
    } catch (err) {
      console.error("Invalid drop data", err);
    }
  };

  const handleDragStart = (e: React.DragEvent, cellId: number, slotId: number, cube: CubeType) => {
      if (readOnly) return;
      const item: DragItem = {
          type: 'move',
          cube,
          sourceCellId: cellId,
          sourceSlotId: slotId
      };
      e.dataTransfer.setData('dragItem', JSON.stringify(item));
      e.dataTransfer.effectAllowed = 'move';
  };
  
  return (
    <div className="flex flex-col items-center">
      <div className="font-bold text-xl mb-1 text-gray-900 leading-tight">{`לוח ${id}`}</div>
      
      {/* Outer Wooden Frame */}
      <div className={`
        p-2 rounded-xl border border-[#5D4037] shadow-xl flex items-center justify-center relative
      `}
      style={{
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.3), inset 0 2px 4px rgba(255,255,255,0.2)',
          width: 'min(22vw, calc(100vh - 18rem))',
          height: 'min(22vw, calc(100vh - 18rem))',
          backgroundImage: isTarget ? "url('/assets/dark-wood.png')" : "url('/assets/light-wood.png')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundColor: isTarget ? '#795548' : '#C19A6B' 
      }}
      >
          {/* Inner Grid Area - 3x3 */}
          <div className="grid grid-cols-3 grid-rows-3 gap-1 w-full h-full">
            {gridMapping.map(({ cellId }) => {
                if (cellId === -1) {
                    // Center Cell
                    return (
                        <div 
                            key="center" 
                            className="w-full h-full rounded shadow-inner"
                        />
                    );
                }

                const cellContent = state[cellId];
                
                return (
                    <div
                        key={cellId}
                        // Changed to bg-black and added gap-[1px] for black borders between quarters
                        className="w-full h-full bg-black rounded overflow-hidden grid grid-cols-2 grid-rows-2 gap-[1px]"
                        style={{
                            boxShadow: 'inset 3px 3px 6px rgba(0, 0, 0, 0.2), inset -1px -1px 2px rgba(255,255,255,0.5)'
                        }}
                    >
                        {slotMapping.map(slotId => {
                            const cube = cellContent?.slots[slotId];
                            
                            return (
                                <div
                                    key={slotId}
                                    onDragOver={handleDragOver}
                                    onDrop={(e) => handleDrop(e, cellId, slotId)}
                                    // Set bg-[#FCFCFC] here for the slots themselves
                                    className={`
                                        flex items-center justify-center w-full h-full relative bg-[#FCFCFC]
                                        ${!readOnly ? 'hover:bg-gray-100' : ''}
                                    `}
                                >
                                    {/* Dashed lines removed as we now have black borders via gap */}
                                    
                                    {cube && (
                                        <Cube 
                                            cube={cube} 
                                            draggable={!readOnly}
                                            onDragStart={(e) => handleDragStart(e, cellId, slotId, cube)}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                );
            })}
          </div>
      </div>
    </div>
  );
};