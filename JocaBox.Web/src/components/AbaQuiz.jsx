import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import './AbaQuiz.css';

// Ícones com paleta de cores Anti-Hiperestímulo (Baixa saturação, tons terrosos/pastéis)
const ITEM_POOL = [
  { id: 'car', icon: 'fa-solid fa-car-side', color: '#d97777', letter: 'C' }, // Vermelho suave
  { id: 'plane', icon: 'fa-solid fa-plane', color: '#6a8caf', letter: 'A' }, // Azul suave
  { id: 'apple', icon: 'fa-solid fa-apple-whole', color: '#88b082', letter: 'M' }, // Verde Sálvia
  { id: 'star', icon: 'fa-solid fa-star', color: '#d1b964', letter: 'E' }, // Amarelo mostarda
  { id: 'heart', icon: 'fa-solid fa-heart', color: '#d488a9', letter: 'C' }, // Rosa antigo
  { id: 'cat', icon: 'fa-solid fa-cat', color: '#d69765', letter: 'G' }, // Laranja pêssego
  { id: 'dog', icon: 'fa-solid fa-dog', color: '#9782b8', letter: 'C' }, // Roxo lavanda
  { id: 'fish', icon: 'fa-solid fa-fish', color: '#6babc2', letter: 'P' } // Azul piscina fosco
];

const QUIZ_TYPES = ['shadows', 'colors', 'letters'];

export default function AbaQuiz({ onSuccess, onPreSuccess, onCancel }) {
  const [quizType, setQuizType] = useState('shadows');
  const [targets, setTargets] = useState([]);
  const [options, setOptions] = useState([]);
  const [matchedIds, setMatchedIds] = useState([]);
  
  const [draggedItem, setDraggedItem] = useState(null);
  const dragCloneRef = useRef(null);
  const dragPosRef = useRef({ x: 0, y: 0 });
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorShake, setErrorShake] = useState(false);
  
  const overlayRef = useRef(null);

  // PREVENIR SCROLL AO ARRASTAR
  useEffect(() => {
    const preventScroll = (e) => {
      e.preventDefault();
    };
    const overlay = overlayRef.current;
    if (overlay) {
      overlay.addEventListener('touchmove', preventScroll, { passive: false });
      return () => overlay.removeEventListener('touchmove', preventScroll);
    }
  }, []);

  // --- GERADOR DE SONS TERAPÊUTICOS ---
  const playSound = (type) => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      if (type === 'success') {
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.type = 'square';
          osc.frequency.value = freq;
          const startTime = ctx.currentTime + (i * 0.1);
          const stopTime = startTime + 0.2;
          gain.gain.setValueAtTime(0, startTime);
          gain.gain.linearRampToValueAtTime(0.3, startTime + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.01, stopTime);
          osc.start(startTime);
          osc.stop(stopTime);
        });
      } else if (type === 'error') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, ctx.currentTime);
        osc.frequency.setValueAtTime(110, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.4);
      }
    } catch (e) {
      console.warn("Navegador não suporta sons sintéticos", e);
    }
  };

  useEffect(() => {
    // Sorteia o tipo de jogo!
    const qType = QUIZ_TYPES[Math.floor(Math.random() * QUIZ_TYPES.length)];
    setQuizType(qType);

    // Sorteia nível: 1 alvo ou 2 alvos
    const numTargets = Math.random() > 0.5 ? 2 : 1;
    const shuffled = [...ITEM_POOL].sort(() => Math.random() - 0.5);
    
    // Para 'letters' e 'colors', precisamos evitar confusões de características repetidas
    const t = [];
    for (const item of shuffled) {
      if (qType === 'letters') {
         if (!t.some(x => x.letter === item.letter)) t.push(item);
      } else if (qType === 'colors') {
         if (!t.some(x => x.color === item.color)) t.push(item);
      } else {
         t.push(item);
      }
      if (t.length === numTargets) break;
    }
    
    // Distrações (sempre queremos opções extras)
    const numDistractions = numTargets === 1 ? 2 : 2; 
    const opts = [...t];
    for (const item of shuffled) {
      if (qType === 'letters') {
         if (!opts.some(o => o.letter === item.letter)) opts.push(item);
      } else if (qType === 'colors') {
         if (!opts.some(o => o.color === item.color)) opts.push(item);
      } else {
         if (!opts.some(o => o.id === item.id)) opts.push(item);
      }
      if (opts.length === numTargets + numDistractions) break;
    }
    opts.sort(() => Math.random() - 0.5);
    
    setTargets(t);
    setOptions(opts);
  }, []);

  // --- EVENT HANDLERS ---
  const handleDragStart = (e, item) => {
    if(e.cancelable) e.preventDefault(); 
    setDraggedItem(item);
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    dragPosRef.current = { x: clientX, y: clientY };
    if (dragCloneRef.current) {
      dragCloneRef.current.style.transform = `translate3d(${clientX}px, ${clientY}px, 0) translate(-50%, -50%) scale(1.1)`;
    }
  };

  const handleDragMove = (e) => {
    if (!draggedItem) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    dragPosRef.current = { x: clientX, y: clientY };
    if (dragCloneRef.current) {
      dragCloneRef.current.style.transform = `translate3d(${clientX}px, ${clientY}px, 0) translate(-50%, -50%) scale(1.1)`;
    }
  };

  const handleDragEnd = (e) => {
    if (!draggedItem) return;
    
    const clientX = dragPosRef.current.x;
    const clientY = dragPosRef.current.y;
    
    let droppedOnTargetId = null;
    let hitAnyDropzone = false;

    targets.forEach(target => {
      if (matchedIds.includes(target.id)) return; // Já foi preenchido
      
      const dropzone = document.getElementById(`dropzone-${target.id}`);
      if (dropzone) {
        const rect = dropzone.getBoundingClientRect();
        if (
          clientX > rect.left && clientX < rect.right &&
          clientY > rect.top && clientY < rect.bottom
        ) {
          hitAnyDropzone = true;
          if (draggedItem.id === target.id) {
            droppedOnTargetId = target.id;
          }
        }
      }
    });

    if (droppedOnTargetId) {
      playSound('success');
      const newMatched = [...matchedIds, droppedOnTargetId];
      setMatchedIds(newMatched);
      if (newMatched.length === targets.length) {
        setIsSuccess(true);
        if (onPreSuccess) onPreSuccess();
        setTimeout(() => onSuccess(), 800); // 800ms para bater o timer do Safari (1000ms) e permitir Autoplay!
      }
    } else if (hitAnyDropzone) {
      playSound('error');
      setErrorShake(true);
      setTimeout(() => setErrorShake(false), 800);
    }
    
    setDraggedItem(null);
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      if (draggedItem) handleDragEnd();
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    window.addEventListener('touchend', handleGlobalMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      window.removeEventListener('touchend', handleGlobalMouseUp);
    };
  });

  return (
    <div 
      className="aba-quiz-overlay animate-fade-in"
      ref={overlayRef}
      onMouseMove={handleDragMove}
    >
      <div className="aba-quiz-box animate-pop-in">
        
        <div className="aba-header">
          {isSuccess ? (
            <h1 className="aba-success-text">MUITO BEM! 🎉</h1>
          ) : (
            <h1>
              {quizType === 'colors' && "Arraste para a cor certa!"}
              {quizType === 'shadows' && "Arraste para a sombra!"}
              {quizType === 'letters' && "Qual é a primeira letra?"}
            </h1>
          )}
        </div>

        {/* ÁREA DE DROP (MÚLTIPLAS SOMBRAS/CORES/LETRAS) */}
        <div className="aba-drop-area">
          {targets.map(target => {
            const isMatched = matchedIds.includes(target.id);
            let dropzoneStyle = {};
            if (isMatched) {
              dropzoneStyle = { color: target.color, borderColor: target.color };
            } else if (quizType === 'colors') {
              dropzoneStyle = { backgroundColor: target.color, borderColor: target.color, color: 'transparent' };
            }

            return (
              <div 
                key={target.id}
                id={`dropzone-${target.id}`}
                className={`aba-silhouette ${errorShake && !isMatched ? 'shake-error' : ''} ${isMatched ? 'success-pop' : ''} ${quizType === 'colors' && !isMatched ? 'aba-color-drop' : ''}`}
                style={dropzoneStyle}
              >
                {quizType === 'letters' && !isMatched ? (
                  <span style={{ fontSize: '4rem', fontWeight: '900', color: '#94a3b8' }}>{target.letter}</span>
                ) : (
                  <i className={target.icon} style={quizType === 'colors' && !isMatched ? {opacity: 0} : {}}></i>
                )}
              </div>
            );
          })}
        </div>

        {/* PEÇAS PARA ARRASTAR */}
        <div className="aba-pieces-area">
          {options.map((item, i) => {
            const isMatched = matchedIds.includes(item.id);
            if (isMatched) {
              return <div key={i} className="aba-piece hidden-piece" />;
            }
            return (
              <div 
                key={i}
                className={`aba-piece ${draggedItem?.id === item.id ? 'dragging-ghost' : ''}`}
                onMouseDown={(e) => handleDragStart(e, item)}
                onTouchStart={(e) => handleDragStart(e, item)}
                onTouchMove={handleDragMove}
                onTouchEnd={handleDragEnd}
              >
                <i className={item.icon} style={{ color: item.color }}></i>
              </div>
            );
          })}
        </div>

        {!isSuccess && (
          <button className="aba-cancel-btn" onClick={onCancel}>
            <X size={32} />
          </button>
        )}
      </div>

      {/* O CLONE FANTASMA QUE SEGUE O DEDO - Sempre renderizado para otimização do Ref */}
      <div 
        className="aba-drag-clone"
        ref={dragCloneRef}
        style={{ display: draggedItem ? 'flex' : 'none' }}
      >
        {draggedItem && <i className={draggedItem.icon} style={{ color: draggedItem.color }}></i>}
      </div>
    </div>
  );
}
