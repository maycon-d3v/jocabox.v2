import React, { useState } from 'react';
import './AvatarSelector.css';

// Using a predefined array of avatars based on the assets folder
const AVATAR_COUNT = 25;
const avatars = Array.from({ length: AVATAR_COUNT }, (_, i) => `/assets/Camada ${i + 1}.png`);

export default function AvatarSelector({ onSelectAvatar }) {
  const [selected, setSelected] = useState(null);

  const handleSelect = (avatar) => {
    setSelected(avatar);
    // Add a slight delay before triggering the next screen for a smooth UX
    setTimeout(() => {
      onSelectAvatar(avatar);
    }, 600);
  };

  return (
    <div className="avatar-container animate-pop-in">
      <h1 className="avatar-title">Quem está assistindo?</h1>
      
      <div className="avatar-grid">
        {avatars.map((avatar, index) => (
          <button 
            key={index} 
            className={`avatar-card ${selected === avatar ? 'selected' : ''}`}
            onClick={() => handleSelect(avatar)}
          >
            <img src={avatar} alt={`Avatar ${index + 1}`} className="avatar-img" />
          </button>
        ))}
      </div>
    </div>
  );
}
