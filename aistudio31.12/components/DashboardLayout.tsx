import React from 'react';
import { User, AppScreen } from '../types';
import { LayoutGrid, PlayCircle, GraduationCap, Thermometer, UserCircle, Power, FileText, MonitorPlay } from 'lucide-react';

interface DashboardLayoutProps {
  user: User;
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ user, currentScreen, onNavigate, onLogout, children }) => {
  const NavItem = ({ screen, label, icon, active }: any) => (
    <button
      onClick={() => onNavigate(screen)}
      className={`w-full flex flex-col items-center justify-center p-3 mb-2 rounded-xl transition-all
        ${active ? 'bg-[#00BCD4] text-white shadow-lg scale-105' : 'bg-[#4DD0E1] text-white hover:bg-[#26C6DA] hover:scale-105'}
      `}
    >
      <div className="mb-1">{icon}</div>
      <span className="text-sm font-bold text-center leading-tight">{label}</span>
    </button>
  );

  const formatDate = () => {
    // DD/MM/YYYY
    const d = new Date();
    return `${d.getDate().toString().padStart(2,'0')}/${(d.getMonth()+1).toString().padStart(2,'0')}/${d.getFullYear()}`;
  }

  return (
    <div className="min-h-screen bg-white flex flex-col" dir="rtl">
      {/* Header */}
      <div className="bg-[#B2EBF2] h-14 flex justify-between items-center px-6 shadow-sm z-10">
        <div className="flex items-center gap-4">
           {/* Logo placeholder */}
           <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white">
                    <span className="text-yellow-400 text-xs">🧠</span>
                </div>
                <span className="font-bold text-gray-700">CogniMentor</span>
           </div>
           <div className="text-gray-600 font-mono text-sm mr-8">
               {formatDate()}
           </div>
        </div>
        <div className="font-bold text-xl text-gray-800">
           [{user.firstName} {user.lastName}] כניסה למבחנים
        </div>
        <div className="w-8">
             {/* Spacer for centering logic if needed */}
             <div className="w-8 h-8 bg-gray-200 rounded-full overflow-hidden border border-white">
                 <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.avatarId || 'Felix'}`} />
             </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
         {/* Main Content */}
         <div className="flex-1 bg-white relative overflow-auto">
            {children}
         </div>

         {/* Sidebar (Right side in RTL, but physically visual right) */}
         {/* In RTL flex-row, first item is right. Wait, standard flex row RTL means first item is Right. 
             So let's put sidebar first in code for RTL layout.
         */}
      </div>
      
      {/* 
        Correction: The provided code uses standard HTML structure. 
        In dir="rtl", "flex-row" places the first child on the right. 
        However, usually sidebar is navigational. 
        Let's adjust the structure above to put sidebar first.
      */}
    </div>
  );
};

// Re-exporting with the sidebar actually implemented correctly
export const DashboardShell: React.FC<DashboardLayoutProps> = ({ user, currentScreen, onNavigate, onLogout, children }) => {
    const NavItem = ({ screen, label, icon, color = "bg-[#4DD0E1]" }: any) => {
        const isActive = currentScreen === screen;
        return (
            <button
            onClick={() => onNavigate(screen)}
            className={`w-28 h-24 flex flex-col items-center justify-center p-2 mb-3 rounded-xl transition-all shadow-md
                ${isActive ? 'bg-[#00ACC1] ring-4 ring-[#B2EBF2]' : color}
                text-white hover:opacity-90 active:scale-95
            `}
            >
            <div className="mb-2 transform scale-125">{icon}</div>
            <span className="text-xs font-bold text-center leading-tight whitespace-pre-wrap">{label}</span>
            </button>
        );
    };

    const formatDate = () => {
        const d = new Date();
        return `${d.getDate().toString().padStart(2,'0')}/${(d.getMonth()+1).toString().padStart(2,'0')}/${d.getFullYear()}`;
    }

    return (
        <div className="h-screen bg-white flex flex-col font-sans" dir="rtl">
             {/* Header */}
            <div className="bg-[#B2EBF2] h-16 shrink-0 flex justify-between items-center px-6 shadow-sm z-20">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center overflow-hidden">
                                <span className="text-yellow-400 text-lg">🧠</span>
                            </div>
                            <span className="font-bold text-gray-800">CogniMentor</span>
                    </div>
                    <div className="text-gray-800 font-mono ml-4">
                        {formatDate()}
                    </div>
                </div>

                <div className="font-bold text-2xl text-gray-800 absolute left-1/2 transform -translate-x-1/2">
                    כניסה למבחנים
                </div>
                
                <div className="flex items-center gap-2">
                    <span className="font-bold text-lg">[{user.firstName} {user.lastName}]</span>
                     <div className="w-10 h-10 bg-white rounded-full overflow-hidden border-2 border-white shadow-sm">
                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.avatarId || 'Felix'}`} className="w-full h-full" />
                    </div>
                </div>
            </div>

            <div className="flex flex-1 overflow-hidden">
                 {/* Sidebar - Placed first for RTL (Right side) */}
                 <div className="w-36 bg-[#80DEEA] flex flex-col items-center py-6 overflow-y-auto shadow-inner z-10 shrink-0">
                    <NavItem 
                        screen={AppScreen.ExerciseDemo} 
                        label="הדגמה" 
                        icon={<MonitorPlay size={32} />} 
                        color="bg-[#00BCD4]"
                    />
                    <NavItem 
                        screen={AppScreen.ExerciseMediated} 
                        label="אימון מתווך" 
                        icon={<GraduationCap size={32} />} 
                         color="bg-[#26C6DA]"
                    />
                    <NavItem 
                        screen={AppScreen.ExerciseTraining} 
                        label="אימון" 
                        icon={<LayoutGrid size={32} />} 
                        color="bg-[#0097A7]"
                    />
                     <NavItem 
                        screen={AppScreen.EmotionGauge} 
                        label="מד רגשות" 
                        icon={<Thermometer size={32} />} 
                        color="bg-[#EC407A]"
                    />
                     <NavItem 
                        screen={-1} 
                        label="מבחן FWI-Heb" 
                        icon={<FileText size={32} />} 
                        color="bg-[#F57C00]"
                    />
                     <NavItem 
                        screen={AppScreen.AvatarSelection} 
                        label="בחירת אווטר" 
                        icon={<UserCircle size={32} />} 
                        color="bg-[#0288D1]"
                    />
                    
                    <div className="mt-auto">
                        <button
                            onClick={onLogout}
                            className="w-28 h-16 bg-[#546E7A] text-white rounded-xl flex flex-col items-center justify-center shadow-md hover:bg-[#455A64]"
                        >
                            <Power size={24} className="mb-1 text-red-400" />
                            <span className="text-xs font-bold">התנתקות</span>
                        </button>
                    </div>
                 </div>

                 {/* Main Content Area */}
                 <div className="flex-1 bg-white relative overflow-hidden flex flex-col">
                    {children}
                 </div>
            </div>
        </div>
    );
}
