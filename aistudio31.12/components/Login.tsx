import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Brain } from 'lucide-react';
import { SYSTEM_USERS } from '../constants';

interface LoginProps {
  onLoginSuccess: () => void;
  onResearcherLogin: () => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess, onResearcherLogin }) => {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogin = () => {
    setError('');
    const user = SYSTEM_USERS.find(u => u.id === userId);
    
    if (!user) {
        setError('המשתמש אינו קיים במערכת. ליצירת משתמש חדש יש לפנות לאחראי על המערכת.');
        return;
    }

    if (user.password !== password) {
        setError('פרטי המזהה או הסיסמה אינם נכונים.');
        return;
    }

    if (user.status !== 'Active') {
        setError('סטטוס המשתמש לא פעיל. לא ניתן להיכנס למערכת.');
        return;
    }

    // Success
    onLoginSuccess();
  };

  const formatDate = (date: Date) => {
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    const h = date.getHours().toString().padStart(2, '0');
    const min = date.getMinutes().toString().padStart(2, '0');
    return `${d}/${m}/${y} ${h}:${min}`;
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
        <h1 className="text-2xl font-bold text-gray-800 absolute left-1/2 transform -translate-x-1/2">כניסה למערכת</h1>
        <div className="text-gray-700 font-mono text-lg" dir="ltr">
            {formatDate(currentTime)}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-2xl space-y-8">
            
            {/* User ID Field */}
            <div className="flex items-center justify-center gap-4">
                <label className="text-xl text-gray-800 min-w-[120px]">מזהה משתמש</label>
                <div className="relative">
                    <input 
                        type="text" 
                        value={userId}
                        onChange={(e) => setUserId(e.target.value)}
                        className="border border-gray-300 rounded-lg px-4 py-2 w-64 text-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                        placeholder=""
                    />
                    <div className="text-gray-500 text-sm mt-1 text-center">(חמש ספרות אחרונות של ת.ז)</div>
                </div>
            </div>

            {/* Password Field */}
            <div className="flex items-center justify-center gap-4">
                <label className="text-xl text-gray-800 min-w-[120px]">סיסמה</label>
                <div className="relative">
                    <div className="relative">
                        <input 
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="border border-gray-300 rounded-lg px-4 py-2 w-64 text-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                        />
                    </div>
                    <button 
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-blue-600 underline text-sm mt-1 block w-full text-right"
                    >
                        הצג סיסמה
                    </button>
                </div>
                 <button 
                    onClick={handleLogin}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-6 py-2 rounded-lg text-lg font-medium transition-colors"
                 >
                    אימות
                </button>
            </div>
            
            {/* Error Message Display */}
            {error && (
                <div className="text-red-600 font-bold text-center mt-4">
                    {error}
                </div>
            )}

        </div>

        {/* Bottom Buttons */}
        <div className="mt-24 flex gap-6">
            <button 
                onClick={onResearcherLogin}
                className="bg-[#EEEEEE] hover:bg-gray-200 text-gray-600 px-12 py-3 rounded-lg text-xl font-bold shadow-sm border border-gray-300 transition-colors"
            >
                ניהול
            </button>
            <button className="bg-[#EEEEEE] hover:bg-gray-200 text-gray-600 px-12 py-3 rounded-lg text-xl font-bold shadow-sm border border-gray-300 transition-colors">
                מבחנים
            </button>
            <button className="bg-[#FF5252] hover:bg-red-500 text-white px-12 py-3 rounded-lg text-xl font-bold shadow-md transition-colors">
                ביטול
            </button>
        </div>
      </div>
    </div>
  );
};