import React, { useState } from 'react';
import { MOCK_USERS } from '../constants';
import { User, Gender, Group } from '../types';
import { ArrowUpDown, Search, Calendar } from 'lucide-react';

export const Researcher: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  // We use MOCK_USERS as the initial source. In a real app, this would be state initialized from an API.
  const [users] = useState<User[]>(MOCK_USERS);
  
  // Table state
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  
  const toggleSelection = (id: string) => {
      setSelectedUserIds(prev => 
          prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]
      );
  };

  const getGenderString = (g: Gender) => g === Gender.Male ? 'זכר' : g === Gender.Female ? 'נקבה' : 'אחר';
  const getGroupString = (g: Group) => g === Group.Experimental ? 'ניסוי' : g === Group.Control ? 'ביקורת' : 'ללא שיוך';
  const getStatusString = (s: string) => s === 'Active' ? 'פעיל' : 'לא פעיל';

  return (
    <div className="min-h-screen bg-gray-50 p-6 font-sans" dir="rtl">
        {/* Top Bar with Date */}
        <div className="text-gray-500 text-sm mb-2 w-full text-right" dir="ltr">
             <span className="float-right" dir="rtl">14:45 25-05-2025</span>
        </div>

        <div className="flex justify-between items-center mb-6">
            <h1 className="text-3xl font-bold text-gray-800">ניהול משתמשים</h1>
        </div>

        {/* Table Card */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px]">
                    <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                            {/* Column Headers */}
                            {[
                                { label: 'סטטוס', sortable: true },
                                { label: 'סוג קבוצה', sortable: true },
                                { label: 'תאריך עדכון אחרון', sortable: true },
                                { label: 'תאריך הקמה', sortable: true },
                                { label: 'עיר', sortable: true },
                                { label: 'בית ספר', sortable: true },
                                { label: 'מגדר', sortable: true },
                                { label: 'מזהה', sortable: true },
                            ].map((col, idx) => (
                                <th key={idx} className="p-4 text-right text-gray-600 font-bold text-sm whitespace-nowrap">
                                    <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                                        {col.sortable && <ArrowUpDown size={14} className="text-gray-400" />}
                                        {col.label}
                                    </div>
                                </th>
                            ))}
                        </tr>
                        {/* Filter Row */}
                        <tr className="bg-white border-b border-gray-200">
                             <td className="p-2">
                                <select className="w-full border rounded px-2 py-1 text-sm bg-white focus:ring-2 focus:ring-blue-100 outline-none">
                                    <option>הכל</option>
                                    <option>פעיל</option>
                                    <option>לא פעיל</option>
                                </select>
                             </td>
                             <td className="p-2">
                                <select className="w-full border rounded px-2 py-1 text-sm bg-white focus:ring-2 focus:ring-blue-100 outline-none">
                                    <option>הכל</option>
                                    <option>ניסוי</option>
                                    <option>ביקורת</option>
                                </select>
                             </td>
                             <td className="p-2">
                                 <div className="relative">
                                    <input type="text" placeholder="mm / dd / yyyy" className="w-full border rounded px-2 py-1 text-sm pr-8" />
                                    <Calendar size={14} className="absolute left-2 top-2 text-gray-400" />
                                 </div>
                             </td>
                             <td className="p-2">
                                <div className="relative">
                                    <input type="text" placeholder="mm / dd / yyyy" className="w-full border rounded px-2 py-1 text-sm pr-8" />
                                    <Calendar size={14} className="absolute left-2 top-2 text-gray-400" />
                                 </div>
                             </td>
                             <td className="p-2">
                                <input type="text" placeholder="סנן לפי עיר" className="w-full border rounded px-2 py-1 text-sm focus:ring-2 focus:ring-blue-100 outline-none" />
                             </td>
                             <td className="p-2">
                                <input type="text" placeholder="סנן לפי בית ספר" className="w-full border rounded px-2 py-1 text-sm focus:ring-2 focus:ring-blue-100 outline-none" />
                             </td>
                             <td className="p-2">
                                <select className="w-full border rounded px-2 py-1 text-sm bg-white focus:ring-2 focus:ring-blue-100 outline-none">
                                    <option>הכל</option>
                                    <option>זכר</option>
                                    <option>נקבה</option>
                                </select>
                             </td>
                             <td className="p-2">
                                <input type="text" placeholder="סנן לפי מזהה" className="w-full border rounded px-2 py-1 text-sm focus:ring-2 focus:ring-blue-100 outline-none" />
                             </td>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {users.map((user) => (
                            <tr key={user.id} className="hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => toggleSelection(user.id)}>
                                <td className={`p-4 font-bold text-sm ${user.status === 'Active' ? 'text-green-600' : 'text-red-500'}`}>
                                    {getStatusString(user.status)}
                                </td>
                                <td className="p-4 text-gray-800 text-sm">{getGroupString(user.group)}</td>
                                <td className="p-4 text-gray-600 text-sm ltr text-right">{user.updatedAt}</td>
                                <td className="p-4 text-gray-600 text-sm ltr text-right">{user.createdAt}</td>
                                <td className="p-4 text-gray-800 text-sm">{user.city}</td>
                                <td className="p-4 text-gray-800 text-sm">{user.school}</td>
                                <td className="p-4 text-gray-800 text-sm">{getGenderString(user.gender)}</td>
                                <td className="p-4 text-gray-800 font-mono text-sm">{user.id}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-8 flex gap-4 justify-between items-center">
             <div className="flex gap-4">
                <button className="bg-[#DC3545] hover:bg-red-700 text-white px-8 py-3 rounded shadow-md font-bold transition-colors">
                    מחיקת משתמש קיים
                </button>
                <button className="bg-[#FFC107] hover:bg-yellow-500 text-gray-900 px-8 py-3 rounded shadow-md font-bold transition-colors">
                    עדכון פרטים למשתמש קיים
                </button>
             </div>
             
             <button className="bg-[#0D6EFD] hover:bg-blue-700 text-white px-8 py-3 rounded shadow-md font-bold transition-colors">
                 הקמת משתמש חדש
             </button>
        </div>

        {/* Footer / Close */}
        <div className="mt-12 flex justify-center">
            <button 
                onClick={onBack}
                className="bg-[#6C757D] hover:bg-gray-600 text-white px-12 py-2 rounded shadow-sm font-bold transition-colors"
            >
                סגור
            </button>
        </div>
    </div>
  );
};