import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

interface EmotionGaugeProps {
  gender: number;
  onComplete: () => void;
  onBack: () => void;
}

const QUESTIONS = [
  { id: 1, text: "בזמן המפגש אני מרגיש/ה שאני נהנה/ת" },
  { id: 2, text: "בזמן המפגש אני מרגיש/ה שאני די דואג/ת" },
  { id: 3, text: "בזמן המפגש אני מרגיש/ה שיש לי עניין" },
  { id: 4, text: "בזמן המפגש אני מרגיש/ה שאני בשליטה" },
  { id: 5, text: "בזמן המפגש אני מרגיש/ה שיש לי תחושת נחיתות" },
  { id: 6, text: "בזמן המפגש אני מרגיש/ה שאני בטוח/ה בעצמי" },
  { id: 7, text: "בזמן המפגש אני מרגיש/ה שאני לחוץ/ה" },
  { id: 8, text: "בזמן המפגש אני מרגיש/ה שאני כועס/ת" },
];

export const EmotionGauge: React.FC<EmotionGaugeProps> = ({ gender, onComplete, onBack }) => {
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const handleRating = (rating: number) => {
    setAnswers(prev => ({ ...prev, [QUESTIONS[currentQIndex].id]: rating }));
  };

  const currentQ = QUESTIONS[currentQIndex];
  const currentAnswer = answers[currentQ.id];

  const handleNext = () => {
      if (currentQIndex < QUESTIONS.length - 1) {
          setCurrentQIndex(prev => prev + 1);
      } else {
          onComplete();
      }
  };

  const handlePrev = () => {
      if (currentQIndex > 0) {
          setCurrentQIndex(prev => prev - 1);
      } else {
          onBack();
      }
  };

  return (
    <div className="h-full bg-[#E0F7FA] p-8 flex flex-col items-center">
        {/* Header */}
        <div className="w-full flex justify-between items-center mb-8">
             <div className="flex items-center gap-2">
                 <div className="w-10 h-10 bg-white rounded-full overflow-hidden">
                     <img src="https://api.dicebear.com/7.x/fun-emoji/svg?seed=Owl" alt="owl" />
                 </div>
                 <span className="font-bold text-gray-700">לירון אפרתי</span>
             </div>
             <h1 className="text-2xl font-bold">מד רגשות</h1>
             <div className="text-gray-600" dir="ltr">16/10/2025 12:04</div>
        </div>

        {/* Question Area */}
        <div className="flex-1 w-full max-w-4xl bg-white rounded-2xl shadow-xl p-8 flex flex-col">
            
            <h2 className="text-2xl font-bold text-right mb-12 text-gray-800">
                {currentQ.id}. {currentQ.text}
            </h2>

            {/* Scale Table */}
            <div className="grid grid-cols-5 gap-4 text-center mb-12">
                {/* Labels */}
                <div className="flex flex-col items-center gap-2">
                    <span className="font-bold text-lg">כלל לא</span>
                    <span className="text-sm text-gray-500">מאפיין אותי</span>
                    <span className="font-bold text-xl mt-2">1</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                    <span className="font-bold text-lg">לא</span>
                    <span className="text-sm text-gray-500">מאפיין אותי</span>
                    <span className="font-bold text-xl mt-2">2</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                    <span className="font-bold text-lg">מאפיין אותי</span>
                    <span className="text-sm text-gray-500">במידה מועטה</span>
                    <span className="font-bold text-xl mt-2">3</span>
                </div>
                 <div className="flex flex-col items-center gap-2">
                    <span className="font-bold text-lg">מאפיין אותי</span>
                    <span className="text-sm text-gray-500">במידה בינונית</span>
                    <span className="font-bold text-xl mt-2">4</span>
                </div>
                 <div className="flex flex-col items-center gap-2">
                    <span className="font-bold text-lg">די</span>
                    <span className="text-sm text-gray-500">מאפיין אותי</span>
                    <span className="font-bold text-xl mt-2">5</span>
                </div>
                
                {/* Radio Buttons */}
                {[1, 2, 3, 4, 5].map(num => (
                    <div key={num} className="flex justify-center mt-4">
                        <button
                            onClick={() => handleRating(num)}
                            className={`
                                w-8 h-8 rounded-full border-2 border-gray-400 flex items-center justify-center transition-all
                                ${currentAnswer === num ? 'bg-black border-black' : 'hover:border-gray-600'}
                            `}
                        >
                            {currentAnswer === num && <div className="w-3 h-3 bg-white rounded-full" />}
                        </button>
                    </div>
                ))}
            </div>

            {/* Navigation Buttons - Swapped order for RTL: Back (Right) -> Next (Left) */}
            <div className="mt-auto flex justify-between items-center">
                 
                 <button 
                    onClick={handlePrev}
                    className="flex items-center gap-2 bg-[#FF8A80] hover:bg-red-400 text-white px-8 py-2 rounded-r-full font-bold relative"
                     style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 15% 50%)', paddingLeft: '2rem' }}
                 >
                     חזור
                 </button>

                 <button 
                    onClick={handleNext}
                    disabled={!currentAnswer}
                    className={`
                        flex items-center gap-2 px-8 py-2 rounded-l-full text-white font-bold transition-all relative
                        ${currentAnswer ? 'bg-[#00C853] hover:bg-green-600' : 'bg-gray-300 cursor-not-allowed'}
                    `}
                    style={{ clipPath: 'polygon(0% 0%, 100% 0%, 85% 50%, 100% 100%, 0% 100%)', paddingRight: '2rem' }}
                 >
                     {currentQIndex === QUESTIONS.length - 1 ? 'להגיש' : 'המשך'}
                 </button>
            </div>
        </div>
    </div>
  );
};