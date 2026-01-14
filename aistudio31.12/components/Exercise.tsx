import React, { useState, useMemo } from 'react';
import { Exercise as ExerciseType, BoardState, Cube as CubeType, CubeColor, DragItem } from '../types';
import { Board } from './Board';
import { Cube } from './Cube';
import { Brain } from 'lucide-react';

interface ExerciseProps {
  exercise: ExerciseType;
  mode: 'demo' | 'training' | 'mediated';
  onComplete: (metrics: any) => void;
  onExit: () => void;
}

export const Exercise: React.FC<ExerciseProps> = ({ exercise, mode, onComplete, onExit }) => {
  const [board4State, setBoard4State] = useState<BoardState>({});
  const [startTime] = useState(Date.now());
  const [showFeedback, setShowFeedback] = useState<'success' | 'failure' | null>(null);

  // Bank Data - Reversed for horizontal mirroring (Right aligned)
  const bankOrder = [CubeColor.Green, CubeColor.Yellow, CubeColor.Blue, CubeColor.Red];
  const bankSizes = [1, 2, 3, 4] as const;

  // Calculate used cubes
  const usedCubes = useMemo(() => {
      const counts: Record<string, number> = {};
      Object.values(board4State).forEach(cell => {
          if (!cell || !cell.slots) return;
          Object.values(cell.slots).forEach(cube => {
               if (cube) {
                   const key = `${cube.color}-${cube.size}`;
                   counts[key] = (counts[key] || 0) + 1;
               }
          });
      });
      return counts;
  }, [board4State]);

  const handleDropOnBoard = (cellId: number, slotId: number, item: DragItem) => {
    setBoard4State(prev => {
      const newState = { ...prev };
      
      // If moving within board, remove from source first
      if (item.type === 'move' && item.sourceCellId !== undefined && item.sourceSlotId !== undefined) {
         if (newState[item.sourceCellId] && newState[item.sourceCellId].slots) {
             const newSourceSlots = { ...newState[item.sourceCellId].slots };
             delete newSourceSlots[item.sourceSlotId];
             newState[item.sourceCellId] = { ...newState[item.sourceCellId], slots: newSourceSlots };
         }
      }

      // Add to destination
      const destCell = newState[cellId] || { slots: {} };
      const destSlots = { ...destCell.slots };
      
      // Assign new cube (overwrite if exists)
      destSlots[slotId] = { ...item.cube, id: Math.random().toString(36) };
      
      newState[cellId] = { ...destCell, slots: destSlots };
      return newState;
    });
  };

  const handleDropOutsideBoard = (e: React.DragEvent) => {
      e.preventDefault();
      try {
          const data = e.dataTransfer.getData('dragItem');
          if (data) {
              const item: DragItem = JSON.parse(data);
              // Only handle moves from board (removing them)
              if (item.type === 'move' && item.sourceCellId !== undefined && item.sourceSlotId !== undefined) {
                  setBoard4State(prev => {
                      const newState = { ...prev };
                      if (newState[item.sourceCellId] && newState[item.sourceCellId].slots) {
                          const newSourceSlots = { ...newState[item.sourceCellId].slots };
                          delete newSourceSlots[item.sourceSlotId];
                          newState[item.sourceCellId] = { ...newState[item.sourceCellId], slots: newSourceSlots };
                      }
                      return newState;
                  });
              }
          }
      } catch (err) {
          console.error("Error removing cube", err);
      }
  };

  const checkSolution = () => {
    const target = exercise.targetBoard;
    let isCorrect = true;
    
    // Check all 8 cells
    for (let i = 1; i <= 8; i++) {
        const targetSlots = target[i]?.slots || {};
        const userSlots = board4State[i]?.slots || {};
        
        // Compare slots 0-3
        for (let s = 0; s < 4; s++) {
            const tCube = targetSlots[s];
            const uCube = userSlots[s];
            
            if (!tCube && !uCube) continue;
            if (!tCube || !uCube) {
                isCorrect = false; 
                break;
            }
            if (tCube.color !== uCube.color || tCube.size !== uCube.size) {
                isCorrect = false;
                break;
            }
        }
        if (!isCorrect) break;
    }

    const isEmpty = Object.values(board4State).every(cell => Object.keys(cell.slots || {}).length === 0);
    if (isEmpty) return;

    if (isCorrect) {
      setShowFeedback('success');
      setTimeout(() => {
        onComplete({
            duration: (Date.now() - startTime) / 1000,
            correct: true
        });
      }, 2000);
    } else {
        setShowFeedback('failure');
        setTimeout(() => setShowFeedback(null), 1500);
    }
  };

  return (
    <div 
        className="flex flex-col h-screen bg-white font-sans overflow-hidden" 
        dir="rtl"
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
        onDrop={handleDropOutsideBoard}
    >
        {/* Header */}
        <div className="bg-[#B2EBF2] px-6 py-2 flex justify-between items-center shadow-sm h-14 shrink-0 z-20 relative">
             {/* RIGHT SIDE: User (Mirrored from Left, with Avatar on edge) */}
             <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-full border-2 border-white shadow-sm overflow-hidden bg-white">
                     <img src="https://api.dicebear.com/7.x/fun-emoji/svg?seed=Monster" alt="avatar" />
                 </div>
                 <div className="text-right leading-tight">
                     <div className="font-bold text-gray-800 text-sm">דוד ישראלי</div>
                 </div>
             </div>

             <div className="absolute left-1/2 transform -translate-x-1/2 text-2xl font-bold text-gray-900 tracking-wide">
                 {mode === 'demo' ? 'תרגילי הדגמה' : mode === 'mediated' ? 'תרגילי אימון מתווך' : 'תרגילי אימון'}
             </div>

             {/* LEFT SIDE: Logo/Exit (Mirrored from Right, with Logo on edge) */}
             <div className="flex items-center gap-6">
                <button 
                    onClick={onExit}
                    className="flex flex-col items-center justify-center text-gray-700 hover:text-red-600 transition-colors"
                >
                    <img src="https://api.iconify.design/noto:handshake.svg" className="w-6 h-6" alt="handshake" />
                    <span className="text-[10px] font-bold leading-none mt-1">סיום תיווך</span>
                </button>
                <div className="flex items-center gap-2">
                     <span className="font-bold text-gray-800 text-lg">CogniMentor</span>
                     <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white">
                         <Brain size={18} className="text-yellow-400" />
                     </div>
                </div>
             </div>
        </div>

        {/* Exercise Info Bar - Aligned Right */}
        <div className="w-full text-right px-6 py-1 text-sm text-gray-500 bg-white">
             מספר תרגיל : 02-05-26
        </div>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col relative">
            
            {/* Boards Area (Untouched) */}
            <div className="flex-1 flex items-center justify-center bg-white overflow-hidden pb-4 w-full">
                <div className="flex items-center justify-center gap-2 px-2 w-full origin-center">
                    
                    {/* Board 1 */}
                    <Board id={1} state={exercise.boards[0]} readOnly={true} />

                    {/* Arrow 1 */}
                    <div className="text-[#D32F2F] shrink-0 w-[2%] flex justify-center mt-8">
                        <svg width="50%" viewBox="0 0 22 54" fill="none" className="max-w-[20px]">
                            <path d="M-1.91871e-05 26.4115L21.1203 -0.000202991L20.5888 53.2395L-1.91871e-05 26.4115Z" fill="#B51818"/>
                        </svg>
                    </div>

                    {/* Board 2 */}
                    <Board id={2} state={exercise.boards[1]} readOnly={true} />

                    {/* Arrow 2 */}
                    <div className="text-[#D32F2F] shrink-0 w-[2%] flex justify-center mt-8">
                        <svg width="50%" viewBox="0 0 22 54" fill="none" className="max-w-[20px]">
                            <path d="M-1.91871e-05 26.4115L21.1203 -0.000202991L20.5888 53.2395L-1.91871e-05 26.4115Z" fill="#B51818"/>
                        </svg>
                    </div>

                    {/* Board 3 */}
                    <Board id={3} state={exercise.boards[2]} readOnly={true} />

                    {/* Arrow 3 */}
                    <div className="text-[#D32F2F] shrink-0 w-[2%] flex justify-center mt-8">
                        <svg width="50%" viewBox="0 0 22 54" fill="none" className="max-w-[20px]">
                            <path d="M-1.91871e-05 26.4115L21.1203 -0.000202991L20.5888 53.2395L-1.91871e-05 26.4115Z" fill="#B51818"/>
                        </svg>
                    </div>

                    {/* Board 4 (Target) */}
                    <Board 
                        id={4} 
                        state={board4State} 
                        readOnly={false} 
                        onDropCube={handleDropOnBoard}
                        isTarget={true}
                    />
                </div>
            </div>

            {/* Bottom Controls & Bank */}
            <div 
                className="h-32 bg-white flex items-end justify-between px-6 pb-4 relative z-10 border-t border-gray-100"
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
            >
                {/* Bank of Shapes and Finish Button Container */}
                <div className="flex w-full items-end justify-between">
                    
                    {/* Bank of Shapes - Placed at Start (Right in RTL) */}
                    <div className="flex flex-col items-start">
                        <h1 className="font-bold text-base mb-1 text-black self-start">בנק צורות</h1>
                        <div className="flex gap-[1.05vw] self-start">
                            {bankOrder.map((color) => (
                                <div key={color} className="flex gap-[1.05vw] items-end">
                                    {bankSizes.map(size => {
                                        const key = `${color}-${size}`;
                                        const count = usedCubes[key] || 0;
                                        const isExhausted = count >= 4;
                                        const cube: CubeType = { id: `bank-${color}-${size}`, color, size };
                                        
                                        // Calculate dynamic size to match visual size (eliminating double gap)
                                        const baseSize = 5; // vw
                                        const sizePercentages: Record<number, number> = {
                                            1: 0.55,
                                            2: 0.70,
                                            3: 0.85,
                                            4: 1.00
                                        };
                                        const actualSize = baseSize * sizePercentages[size];
                                        
                                        return (
                                            <div key={size} className="flex flex-col items-center gap-1 justify-end">
                                                 <div 
                                                    draggable={!isExhausted}
                                                    onDragStart={(e) => {
                                                        const item: DragItem = { type: 'new', cube };
                                                        e.dataTransfer.setData('dragItem', JSON.stringify(item));
                                                    }}
                                                    style={{ width: `${actualSize}vw`, height: `${actualSize}vw` }}
                                                    className={`
                                                        transition-all 
                                                        ${isExhausted 
                                                            ? 'opacity-20 cursor-not-allowed grayscale' 
                                                            : 'cursor-pointer hover:-translate-y-1'
                                                        }
                                                        flex items-end justify-start
                                                    `}
                                                 >
                                                     {/* Cube forced to fill container, container provides the specific size */}
                                                     <Cube cube={cube} className="!w-full !h-full" />
                                                 </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Finish Button - Placed at End (Left in RTL) */}
                    <div className="mb-2">
                         <button 
                            onClick={checkSolution}
                            className="bg-[#2E7D32] hover:bg-[#1B5E20] text-white text-lg font-bold px-8 py-2 rounded shadow-md transition-transform active:scale-95 whitespace-nowrap"
                        >
                            סיימתי
                        </button>
                    </div>

                </div>
            </div>
        </div>

        {/* Feedback Modal */}
        {showFeedback && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50">
            <div className="bg-white p-10 rounded-3xl shadow-2xl flex flex-col items-center max-w-lg text-center animate-in zoom-in-95 duration-200">
                {showFeedback === 'success' ? (
                    <>
                        <h2 className="text-4xl font-bold text-gray-800 mb-4">כל הכבוד!</h2>
                        <p className="text-xl text-gray-600 mb-8">סיימת את התרגיל.</p>
                        <div className="w-32 h-32 mb-4">
                             <img src="https://api.dicebear.com/7.x/fun-emoji/svg?seed=Owl" alt="Owl" className="w-full h-full" />
                        </div>
                        <p className="text-gray-500">התרגיל הבא יופיע בעוד 2 שניות</p>
                    </>
                ) : (
                    <>
                        <h2 className="text-4xl font-bold text-red-600 mb-4">נסה שוב</h2>
                        <p className="text-xl text-gray-600 mb-8">הפתרון אינו תואם לכלל</p>
                    </>
                )}
            </div>
        </div>
      )}
    </div>
  );
};