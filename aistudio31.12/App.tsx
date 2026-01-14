import React, { useState } from 'react';
import { User, AppScreen, Gender, Group } from './types';
import { MOCK_USERS, MOCK_EXERCISES, AVATARS } from './constants';
import { Exercise } from './components/Exercise';
import { EmotionGauge } from './components/EmotionGauge';
import { Researcher } from './components/Researcher';
import { DashboardShell } from './components/DashboardLayout';
import { Login } from './components/Login';
import { ParticipantEntry } from './components/ParticipantEntry';

const App: React.FC = () => {
  const [screen, setScreen] = useState<AppScreen>(AppScreen.ExerciseTraining); //todo remove, quick toggle for developing
//   const [screen, setScreen] = useState<AppScreen>(AppScreen.Login);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Default mock user for testing dashboard if needed
  const defaultUser = MOCK_USERS[0];

  const handleLoginSuccess = () => {
      // Go to participant entry flow
      setScreen(AppScreen.ParticipantEntry);
  };

  const handleParticipantEnter = (user: User) => {
      setCurrentUser(user);
      setScreen(AppScreen.Dashboard);
  };

  const handleLogout = () => {
      setCurrentUser(null);
      setScreen(AppScreen.Login);
  };

  // Screen Switching Logic (Full Screen Apps)
  if (screen === AppScreen.Login) {
      return <Login onLoginSuccess={handleLoginSuccess} onResearcherLogin={() => setScreen(AppScreen.ResearcherDashboard)} />;
  }

  if (screen === AppScreen.ResearcherDashboard) {
      return <Researcher onBack={() => setScreen(AppScreen.Login)} />;
  }

  if (screen === AppScreen.ParticipantEntry) {
      return <ParticipantEntry onEnter={handleParticipantEnter} onCancel={() => setScreen(AppScreen.Login)} />;
  }

  // Exercise Screens - Rendered Standalone (Full Screen)
  if (screen === AppScreen.ExerciseDemo) {
      return <Exercise 
                exercise={MOCK_EXERCISES[0]} 
                mode="demo" 
                onComplete={() => setScreen(AppScreen.Dashboard)}
                onExit={() => setScreen(AppScreen.Dashboard)}
             />;
  }

  if (screen === AppScreen.ExerciseTraining) {
      return <Exercise 
                exercise={MOCK_EXERCISES[1]} 
                mode="training" 
                onComplete={() => setScreen(AppScreen.Dashboard)}
                onExit={() => setScreen(AppScreen.Dashboard)}
             />;
  }

  if (screen === AppScreen.ExerciseMediated) {
      return <Exercise 
                exercise={MOCK_EXERCISES[0]} 
                mode="mediated" 
                onComplete={() => setScreen(AppScreen.Dashboard)}
                onExit={() => setScreen(AppScreen.Dashboard)}
             />;
  }

  // Dashboard Content Logic
  const renderDashboardContent = () => {
      if (!currentUser) {
          // Fallback or dev convenience
          return <div>Loading...</div>;
      }

      switch (screen) {
          case AppScreen.Dashboard:
              return (
                  <div className="flex-1 flex flex-col items-center p-10 h-full">
                        <div className="flex-1 flex flex-col items-center justify-center text-center">
                            <h1 className="text-4xl font-bold text-gray-800 mb-4">
                                {currentUser!.firstName}, {currentUser!.gender === Gender.Female ? 'ברוכה הבאה' : 'ברוך הבא'} ל-CogniMentor!
                            </h1>
                            <p className="text-xl text-gray-600 mb-12">
                                {currentUser!.gender === Gender.Female ? 'בחרי' : 'בחר'} את הפעילות הרצויה מתוך סרגל הניווט שבצידו הימני של המסך
                            </p>
                            
                            <div className="flex gap-20 justify-center items-center">
                                <div className="flex flex-col items-center">
                                     <div className="w-32 h-32 bg-white rounded-full flex items-center justify-center mb-4 shadow-sm">
                                         <span className="text-5xl">🌷</span>
                                    </div>
                                    <span className="font-bold text-red-500 text-lg">Dynamic Assessment</span>
                                    <span className="text-sm text-red-500">David Tzuriel Prof.</span>
                                </div>
                                
                                <div className="flex flex-col items-center">
                                    <div className="w-32 h-32 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                         <span className="text-5xl">🧠</span>
                                    </div>
                                    <span className="font-bold text-xl">CogniMentor</span>
                                    <span className="text-sm text-gray-500">Computerized Mediated Visuospatial Working Memory Training</span>
                                </div>
                            </div>
                        </div>
                        <div className="mt-auto text-gray-400 text-sm font-sans">
                            All Rights Reserved ©
                        </div>
                  </div>
              );
          case AppScreen.EmotionGauge:
              return <EmotionGauge 
                        gender={currentUser!.gender}
                        onComplete={() => setScreen(AppScreen.Dashboard)}
                        onBack={() => setScreen(AppScreen.Dashboard)}
                     />;
          case AppScreen.AvatarSelection:
              return (
                  <div className="p-8 h-full overflow-y-auto">
                      <h2 className="text-2xl font-bold mb-6 text-center">בחירת אווטר</h2>
                      <div className="grid grid-cols-4 gap-6">
                          {AVATARS.map(av => (
                              <div 
                                key={av.id}
                                onClick={() => {
                                    setCurrentUser({...currentUser!, avatarId: av.id});
                                    setScreen(AppScreen.Dashboard);
                                }}
                                className={`
                                    cursor-pointer rounded-full p-4 border-4 transition-all hover:scale-105
                                    ${currentUser!.avatarId === av.id ? 'border-green-500 bg-green-50' : 'border-gray-200 bg-white'}
                                `}
                              >
                                  <img src={av.src} alt="Avatar" className="w-full h-full object-contain" />
                              </div>
                          ))}
                      </div>
                      <div className="mt-8 flex justify-center gap-4">
                          <button onClick={() => setScreen(AppScreen.Dashboard)} className="bg-red-400 text-white px-8 py-2 rounded font-bold">ביטול</button>
                          <button onClick={() => setScreen(AppScreen.Dashboard)} className="bg-gray-200 text-gray-600 px-8 py-2 rounded font-bold">שמירה</button>
                      </div>
                  </div>
              );
          default:
              return <div>Screen not implemented</div>;
      }
  };

  // Dashboard Wrapper
  return (
      <DashboardShell 
        user={currentUser!} 
        currentScreen={screen} 
        onNavigate={setScreen} 
        onLogout={handleLogout}
      >
          {renderDashboardContent()}
      </DashboardShell>
  );
};

export default App;