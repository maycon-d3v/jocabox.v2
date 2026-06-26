import React, { useState, useEffect } from 'react';
import './ProfileManager.css';

import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';

const AVATAR_COUNT = 25;
const avatars = Array.from({ length: AVATAR_COUNT }, (_, i) => `/assets/Camada ${i + 1}.png`);

export default function ProfileManager({ onLogin }) {
  const [profiles, setProfiles] = useState([]);
  const [isCreating, setIsCreating] = useState(false);
  
  // States for creation
  const [name, setName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(avatars[0]);

  useEffect(() => {
    // Check if there is already an active profile
    const active = localStorage.getItem('jocabox_active_profile');
    if (active) {
      onLogin(); // User already logged in, redirect!
      return;
    }

    // Load existing profiles
    const savedProfiles = JSON.parse(localStorage.getItem('jocabox_profiles') || '[]');
    setProfiles(savedProfiles);

    if (savedProfiles.length === 0) {
      setIsCreating(true);
    }
  }, [onLogin]);

  const handleCreate = (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newProfile = {
      id: Date.now().toString(),
      name: name.trim(),
      avatar: selectedAvatar
    };

    const updated = [...profiles, newProfile];
    setProfiles(updated);
    localStorage.setItem('jocabox_profiles', JSON.stringify(updated));
    localStorage.setItem('jocabox_active_profile', JSON.stringify(newProfile));
    
    setIsCreating(false);
    setName('');
    onLogin();
  };

  const handleSelectProfile = (profile) => {
    localStorage.setItem('jocabox_active_profile', JSON.stringify(profile));
    onLogin();
  };

  const [dragStartX, setDragStartX] = useState(null);

  const handleDragStart = (clientX) => {
    setDragStartX(clientX);
  };

  const handleDragMove = (clientX) => {
    if (dragStartX === null) return;
    
    const delta = clientX - dragStartX;
    const n = avatars.length;
    
    // Troca de avatar a cada 60px arrastados (infinito)
    if (delta < -60) {
      const nextIdx = (avatars.indexOf(selectedAvatar) + 1) % n;
      setSelectedAvatar(avatars[nextIdx]);
      setDragStartX(clientX); 
    } else if (delta > 60) {
      const prevIdx = (avatars.indexOf(selectedAvatar) - 1 + n) % n;
      setSelectedAvatar(avatars[prevIdx]);
      setDragStartX(clientX);
    }
  };

  const handleDragEnd = () => {
    setDragStartX(null);
  };

  if (isCreating) {
    return (
      <div className="profile-manager-container animate-fade-in">
        <h1 className="profile-title">Criar Perfil do Explorador</h1>
        
        <form onSubmit={handleCreate} className="profile-create-form">
          <input 
            type="text" 
            placeholder="Qual o seu nome?" 
            value={name} 
            onChange={(e) => setName(e.target.value)}
            className="profile-name-input"
            autoFocus
            required
          />

          <h2 className="avatar-subtitle">Escolha seu Avatar (Arraste para o lado):</h2>
          
          <div 
            className="avatar-coverflow-wrapper"
            onMouseDown={(e) => handleDragStart(e.clientX)}
            onMouseMove={(e) => handleDragMove(e.clientX)}
            onMouseUp={handleDragEnd}
            onMouseLeave={handleDragEnd}
            onTouchStart={(e) => handleDragStart(e.touches[0].clientX)}
            onTouchMove={(e) => handleDragMove(e.touches[0].clientX)}
            onTouchEnd={handleDragEnd}
            style={{ cursor: dragStartX !== null ? 'grabbing' : 'grab' }}
          >
            <button 
              type="button" 
              className="coverflow-arrow left" 
              onClick={() => setSelectedAvatar(avatars[(avatars.indexOf(selectedAvatar) - 1 + avatars.length) % avatars.length])}
            >
              <ChevronLeft size={32} />
            </button>
            
            <div className="avatar-coverflow-container">
              {avatars.map((avatar, index) => {
                const currentIndex = avatars.indexOf(selectedAvatar);
                const n = avatars.length;
                
                // Matemática de loop infinito (caminho mais curto)
                let distance = (index - currentIndex) % n;
                if (distance > n / 2) distance -= n;
                if (distance < -n / 2) distance += n;

                const absDistance = Math.abs(distance);
                const isActive = distance === 0;
                
                // Renderiza só os 4 mais próximos pra otimizar o DOM
                if (absDistance > 4) return null;

                const scale = isActive ? 1 : Math.max(0.4, 1 - absDistance * 0.2);
                const translateX = distance * 100; // um pouco mais de espaçamento
                const rotateY = distance * -25; 
                const zIndex = 100 - absDistance;
                const opacity = isActive ? 1 : Math.max(0, 0.7 - absDistance * 0.2);
                const blur = isActive ? 'none' : `blur(${absDistance * 1.5}px)`;

                return (
                  <img 
                    key={index} 
                    src={avatar} 
                    alt={`Avatar ${index + 1}`} 
                    className="profile-avatar-option coverflow-item"
                    style={{
                      transform: `translateX(${translateX}px) scale(${scale}) perspective(600px) rotateY(${rotateY}deg)`,
                      zIndex: zIndex,
                      opacity: opacity,
                      filter: blur,
                      pointerEvents: 'none' 
                    }}
                  />
                );
              })}
            </div>

            <button 
              type="button" 
              className="coverflow-arrow right" 
              onClick={() => setSelectedAvatar(avatars[(avatars.indexOf(selectedAvatar) + 1) % avatars.length])}
            >
              <ChevronRight size={32} />
            </button>
          </div>

          <div className="profile-actions">
            {profiles.length > 0 && (
              <button type="button" className="profile-cancel-btn" onClick={() => setIsCreating(false)}>
                Cancelar
              </button>
            )}
            <button type="submit" className="profile-save-btn" disabled={!name.trim()}>
              Criar Perfil
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="profile-manager-container animate-fade-in">
      <h1 className="profile-title">Quem está assistindo?</h1>
      
      <div className="profiles-list">
        {profiles.map(profile => (
          <div key={profile.id} className="profile-card" onClick={() => handleSelectProfile(profile)}>
            <img src={profile.avatar} alt={profile.name} className="profile-avatar" />
            <h3 className="profile-name">{profile.name}</h3>
          </div>
        ))}

        <div className="profile-card add-profile" onClick={() => setIsCreating(true)}>
          <div className="add-icon"><Plus size={32} /></div>
          <h3 className="profile-name">Novo Perfil</h3>
        </div>
      </div>
    </div>
  );
}
