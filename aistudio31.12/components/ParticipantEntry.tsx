import React, { useState } from 'react';
import { Brain, User as UserIcon } from 'lucide-react';
import { User, Gender } from '../types';
import { MOCK_USERS } from '../constants';

interface ParticipantEntryProps {
  onEnter: (user: User) => void;
  onCancel: () => void;
}

export const ParticipantEntry: React.FC<ParticipantEntryProps> = ({ onEnter, onCancel }) => {
  const [participantId, setParticipantId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [foundUser, setFoundUser] = useState<User | null>(null);

  const handleVerify = () => {
    // In a real app, this would fetch from backend
    // For mock, we check if ID exists or we simulate "found" if verify is clicked with data
    const user = MOCK_USERS.find(u => u.id === participantId);
    if (user) {
        setFoundUser(user);
        setFirstName(user.firstName);
        setLastName(user.lastName);
        setIsVerified(true);
    } else {
        // Allow manual entry simulation for demo
        if (participantId && firstName && lastName) {
             const newUser: User = {
                id: participantId,
                firstName,
                lastName,
                gender: 1, // Default mock
                group: 1,
                school: 'יהודה הנשיא',
                city: 'רמת השרון',
                sessionCount: 0,
                avatarId: '01',
                status: 'Active',
                createdAt: new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
                updatedAt: new Date().toLocaleDateString('en-GB').replace(/\//g, '-')
             };
             setFoundUser(newUser);
             setIsVerified(true);
        } else {
             alert('נא למלא פרטים או להזין מזהה קיים (12345)');
        }
    }
  };

  const handleEnter = () => {
      if (foundUser) {
          onEnter(foundUser);
      }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans" dir="rtl">
      {/* Header */}
      <div className="bg-[#B2EBF2] p-4 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-3">
           <div className="w-10 h-10 bg-black rounded-full flex items-center justify-center text-white overflow-hidden">
             <Brain size={24} className="text-yellow-400" />
          </div>
          <span className="font-bold text-lg text-gray-800">CogniMentor</span>
        </div>
        <h1 className="text-2xl font-bold text-gray-800 absolute left-1/2 transform -translate-x-1/2">הכנסת משתתף למבחנים</h1>
        <div className="text-gray-700 font-mono text-lg" dir="ltr">DD/MM/YYYY HH:MM</div>
      </div>

      <div className="flex-1 flex flex-col items-center p-12">
        <div className="flex w-full max-w-5xl">
            {/* Avatar Placeholder - First Child (Right in RTL) */}
            <div className="w-1/4 flex justify-center items-start pt-10">
                 <div className="w-32 h-32 bg-gray-100 rounded-full flex items-center justify-center border-2 border-gray-200">
                    {foundUser && foundUser.avatarId ? (
                         <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${foundUser.avatarId}`} className="w-full h-full rounded-full" />
                    ) : (
                        <UserIcon size={64} className="text-gray-300" />
                    )}
                 </div>
            </div>

            {/* Form - Second Child (Left in RTL) */}
            <div className="w-3/4 space-y-6">
                
                {/* ID Row */}
                {/* justify-start aligns to the right (Start in RTL), towards the Avatar */}
                <div className="flex items-center justify-start gap-4">
                     <label className="text-xl min-w-[120px]">מזהה משתתף</label>
                     <div className="relative w-48">
                         <input 
                            value={participantId}
                            onChange={(e) => setParticipantId(e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2 w-full text-center text-lg" 
                        />
                        <div className="text-xs text-gray-500 absolute top-full right-0 mt-1 w-full text-center">(חמש ספרות אחרונות של ת.ז)</div>
                     </div>
                </div>

                {/* Name Row */}
                <div className="flex items-center justify-start gap-4 mt-6">
                     <div className="flex gap-4">
                        {/* First Name First (Right) */}
                        <div className="flex items-center gap-2">
                             <label>שם פרטי</label>
                             <input 
                                value={firstName}
                                onChange={(e) => setFirstName(e.target.value)}
                                className="border border-gray-300 rounded px-3 py-2 w-40 text-right" 
                             />
                        </div>
                        {/* Last Name Second (Left) */}
                        <div className="flex items-center gap-2">
                             <label>שם משפחה</label>
                             <input 
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                                className="border border-gray-300 rounded px-3 py-2 w-40 text-right" 
                            />
                        </div>
                     </div>
                </div>
                
                {/* Verify Button Row */}
                <div className="flex justify-start mt-4 mb-8">
                     <button 
                        onClick={handleVerify}
                        className="bg-blue-300 hover:bg-blue-400 text-gray-800 px-6 py-2 rounded font-bold shadow-sm"
                     >
                        אימות פרטים
                     </button>
                </div>

                {/* Verified Details */}
                {isVerified && (
                    <div className="bg-white p-4 space-y-4 animate-in fade-in slide-in-from-top-4 duration-500">
                        <div className="flex justify-start gap-8 items-center">
                            <div className="flex items-center gap-2 border rounded px-2 py-1 bg-white">
                                <label className="font-bold">מגדר</label>
                                <span>{foundUser?.gender === 1 ? 'זכר' : 'נקבה'}</span>
                            </div>
                            <div className="flex items-center gap-2 border rounded px-2 py-1 bg-white">
                                <label className="font-bold">קבוצה</label>
                                <span>{foundUser?.group}</span>
                            </div>
                            <div className="flex items-center gap-2 border rounded px-2 py-1 bg-white">
                                <label className="font-bold">תת קבוצה</label>
                                <span>002</span>
                            </div>
                        </div>

                        <div className="flex justify-start gap-8 items-center">
                            <div className="flex items-center gap-2">
                                <label className="font-bold min-w-[80px]">בית ספר</label>
                                <span className="border rounded px-4 py-2 w-64 text-right bg-white">{foundUser?.school}</span>
                            </div>
                        </div>

                        <div className="flex justify-start gap-8 items-center">
                             <div className="flex items-center gap-2">
                                <label className="font-bold min-w-[80px]">עיר</label>
                                <span className="border rounded px-4 py-2 w-64 text-right bg-white">{foundUser?.city}</span>
                            </div>
                        </div>

                        <div className="text-yellow-600 font-bold text-center mt-4 text-xl bg-yellow-50 p-2">
                            יש לוודא, פרטי המשתתף נכונים?
                        </div>
                    </div>
                )}
            </div>
        </div>

        {/* Footer Buttons */}
        <div className="mt-auto w-full flex justify-between px-20 pb-10">
             <button 
                className="bg-[#EEEEEE] text-gray-400 px-16 py-3 rounded-lg text-xl font-bold shadow-sm border"
                disabled
            >
                ניהול משתתפים
            </button>

            <button 
                onClick={handleEnter}
                disabled={!isVerified}
                className={`${isVerified ? 'bg-[#00C853] hover:bg-green-600 text-white' : 'bg-[#EEEEEE] text-gray-400'} px-16 py-3 rounded-lg text-xl font-bold shadow-md transition-colors`}
            >
                כניסה
            </button>
            
            <button 
                onClick={onCancel}
                className="bg-[#FF5252] hover:bg-red-500 text-white px-16 py-3 rounded-lg text-xl font-bold shadow-md"
            >
                ביטול
            </button>
        </div>
      </div>
    </div>
  );
};