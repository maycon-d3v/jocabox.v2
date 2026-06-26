import { useState } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, Navigate } from 'react-router-dom';
import AvatarSelector from './components/AvatarSelector';
import AdminArea from './components/AdminArea';
import './index.css';

import KidsArea from './components/KidsArea';

import ProfileManager from './components/ProfileManager';

import { Settings } from 'lucide-react';

// Wrapper para a tela inicial para injetar o botão de Admin e gerenciar navegação
function Home() {
  const navigate = useNavigate();

  return (
    <div style={{ position: 'relative', minHeight: '100vh', width: '100%' }}>
      {/* Botão escondidinho pros Pais entrarem na área de Gestão */}
      <button 
        onClick={() => navigate('/admin')}
        style={{
          position: 'absolute',
          top: '20px',
          right: '20px',
          opacity: 0.1, // Quase invisível pro Joca não clicar
          padding: '10px',
          zIndex: 999,
          background: 'transparent',
          border: 'none',
          color: 'white',
          cursor: 'pointer'
        }}
      >
        <Settings size={24} />
      </button>
      
      <ProfileManager onLogin={() => navigate('/joca')} />
    </div>
  );
}

function AdminWrapper() {
  const navigate = useNavigate();
  return <AdminArea onBack={() => navigate('/')} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <main style={{ minHeight: '100vh', width: '100%' }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<AdminWrapper />} />
          <Route path="/joca" element={<KidsArea />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
