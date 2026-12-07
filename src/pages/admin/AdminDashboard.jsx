import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../../components/ThemeToggle';

import AdminOverview from './AdminOverview';
import AdminQA from './AdminQA';
import AdminUsers from './AdminUsers';
import AdminAdmission from './AdminAdmission';
import AdminGuide from './AdminGuide';
import AdminAnnouncements from './AdminAnnouncements';
import AdminRecommendations from './AdminRecommendations';
import AdminPayments from './AdminPayments';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const tabs = [
    { id: 'dashboard', icon: 'dashboard', label: 'Dashboard', component: <AdminOverview onNavigate={setActiveTab} /> },
    { id: 'users', icon: 'group', label: 'User Management', component: <AdminUsers /> },
    { id: 'payments', icon: 'payments', label: 'Payments', component: <AdminPayments /> },
    { id: 'qa', icon: 'quiz', label: 'Q/A Management', component: <AdminQA /> },
    { id: 'admission', icon: 'school', label: 'Admission Counselling', component: <AdminAdmission /> },
    { id: 'guide', icon: 'support_agent', label: 'Guide Counselling', component: <AdminGuide /> },
    { id: 'recommendations', icon: 'star', label: 'Recommendations', component: <AdminRecommendations /> },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleTabChange = (id) => {
    setActiveTab(id);
    setSidebarOpen(false);
  };

  return (
    <div className="bg-[var(--surface)] text-[var(--on-surface)] font-['Inter'] min-h-screen flex flex-col md:flex-row overflow-hidden">

      {/* Mobile top bar */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-[var(--surface-low)] border-b border-on-surface/5 z-40 sticky top-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-primary-container to-primary rounded-lg flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>school</span>
          </div>
          <div>
            <span className="text-on-surface font-bold text-sm">NEET Prep</span>
            <span className="text-on-surface/50 text-[10px] uppercase tracking-widest ml-2">Admin</span>
          </div>
        </div>
        <button onClick={() => setSidebarOpen(o => !o)} className="p-2 rounded-lg border-0 bg-transparent text-on-surface/60 hover:bg-surface-container-high">
          <span className="material-symbols-outlined">{sidebarOpen ? 'close' : 'menu'}</span>
        </button>
      </div>

      {/* Backdrop overlay on mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed top-0 left-0 h-full w-64 z-50 bg-[var(--surface-low)] shadow-xl shadow-black/10 dark:shadow-black/60 flex flex-col p-6 font-['Space_Grotesk'] tracking-tight
        transition-transform duration-300
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        md:translate-x-0 md:static md:h-screen md:flex-shrink-0
      `}>
        <div className="mb-10 flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-primary-container to-primary rounded-xl flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary" style={{ fontVariationSettings: "'FILL' 1" }}>school</span>
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tighter text-on-surface">NEET Prep</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-on-surface/50 font-bold">Admin Console</p>
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg border-0 bg-transparent transition-all duration-300 text-left ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-red-600/20 to-transparent text-[#EF4444] font-bold scale-95'
                  : 'text-on-surface/50 hover:text-on-surface hover:bg-surface-container-high/50'
              }`}
            >
              <span className="material-symbols-outlined">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
          <button
            onClick={() => navigate('/dashboard')}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border-0 bg-transparent transition-all duration-300 text-left text-on-surface/50 hover:text-on-surface hover:bg-surface-container-high/50"
          >
            <span className="material-symbols-outlined">exit_to_app</span>
            <span>Exit Admin</span>
          </button>
          <ThemeToggle variant="row" />
        </nav>

        <div className="mt-auto pt-6 border-t border-on-surface/5 flex items-center gap-3 cursor-pointer" onClick={handleLogout}>
          <div className="w-10 h-10 rounded-full border-2 border-primary-container/30 bg-surface-container-highest flex items-center justify-center font-bold text-on-surface uppercase">
            {user?.name?.[0] || 'A'}
          </div>
          <div className="overflow-hidden">
            <p className="text-sm font-bold text-on-surface truncate">{user?.name || 'Admin User'}</p>
            <p className="text-xs text-on-surface/50 truncate text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 transition-colors">Logout</p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--surface)]">
        {tabs.find((t) => t.id === activeTab)?.component}
      </main>
    </div>
  );
}
