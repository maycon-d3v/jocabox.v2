import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, X, Frown, LogOut, RefreshCw } from 'lucide-react';
import AbaQuiz from './AbaQuiz';
import './KidsArea.css';

// Hook genérico para Drag to Scroll (Mouse e Touch)
const useDragScroll = () => {
  const ref = useRef(null);
  const isDown = useRef(false);
  const startX = useRef(0);
  const scrollLeft = useRef(0);

  const onMouseDown = (e) => {
    isDown.current = true;
    startX.current = e.pageX - ref.current.offsetLeft;
    scrollLeft.current = ref.current.scrollLeft;
    ref.current.style.cursor = 'grabbing';
  };
  const onMouseLeave = () => {
    isDown.current = false;
    if(ref.current) ref.current.style.cursor = 'grab';
  };
  const onMouseUp = () => {
    isDown.current = false;
    if(ref.current) ref.current.style.cursor = 'grab';
  };
  const onMouseMove = (e) => {
    if (!isDown.current) return;
    e.preventDefault(); // previne seleção de texto
    const x = e.pageX - ref.current.offsetLeft;
    const walk = (x - startX.current) * 1.5; 
    ref.current.scrollLeft = scrollLeft.current - walk;
  };

  return {
    ref,
    onMouseDown, onMouseLeave, onMouseUp, onMouseMove,
    style: { cursor: 'grab' }
  };
};

export default function KidsArea() {
  const navigate = useNavigate();
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Controle de Tabs e Busca
  const [activeTab, setActiveTab] = useState('home');
  const [searchQuery, setSearchQuery] = useState('');

  // Controle do Player
  const [playingVideo, setPlayingVideo] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showControls, setShowControls] = useState(true);
  const [autoPlayCountdown, setAutoPlayCountdown] = useState(null);
  
  // Sistema de Créditos e Quiz
  const [videoCredits, setVideoCredits] = useState(() => {
    return JSON.parse(localStorage.getItem('jocabox_video_credits') || '{}');
  });
  const [showQuiz, setShowQuiz] = useState(false);
  const [pendingVideo, setPendingVideo] = useState(null);

  // Pull to refresh (Swipe to refresh PWA)
  const [isPulling, setIsPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState(0);
  const pullStartY = useRef(null);

  const handleTouchStart = (e) => {
    if (window.scrollY <= 10 || document.documentElement.scrollTop <= 10) {
      pullStartY.current = e.touches[0].clientY;
    } else {
      pullStartY.current = null;
    }
  };

  const handleTouchMove = (e) => {
    if (pullStartY.current === null) return;
    const y = e.touches[0].clientY;
    const diff = y - pullStartY.current;
    
    // Se o usuário está puxando para baixo no topo
    if (diff > 0 && (window.scrollY <= 10 || document.documentElement.scrollTop <= 10)) {
      setIsPulling(true);
      // Calcula quantos pixels a tela inteira vai descer (limite de 80px)
      setPullProgress(Math.min(diff * 0.4, 80)); 
    }
  };

  const handleTouchEnd = () => {
    if (isPulling && pullProgress >= 60) { 
      setLoading(true);
      fetchVideos();
    }
    setIsPulling(false);
    setPullProgress(0);
    pullStartY.current = null;
  };

  const videoRef = useRef(null);
  const controlsTimeoutRef = useRef(null);

  // Perfil
  const activeProfile = JSON.parse(localStorage.getItem('jocabox_active_profile') || '{}');

  useEffect(() => {
    localStorage.setItem('jocabox_video_credits', JSON.stringify(videoCredits));
  }, [videoCredits]);

  useEffect(() => {
    fetchVideos();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (showQuiz) {
      if (videoRef.current) {
        videoRef.current.pause();
      }
    }
  }, [showQuiz]);

  // Força o play programaticamente para lidar com o bloqueio do Safari
  useEffect(() => {
    if (playingVideo && videoRef.current) {
      videoRef.current.play().catch(err => {
        console.warn("Autoplay bloqueado pelo Safari:", err);
        setIsPaused(true);
      });
    }
  }, [playingVideo]);

  // Lógica do Auto-Play Visível
  useEffect(() => {
    if (autoPlayCountdown === null) return;
    
    if (autoPlayCountdown === 0) {
      const currentIndex = videos.findIndex(v => v.id === playingVideo?.id);
      if (currentIndex >= 0) {
        const nextIndex = (currentIndex + 1) % videos.length;
        handlePlayVideo(videos[nextIndex]);
      }
      setAutoPlayCountdown(null);
      return;
    }

    const timer = setTimeout(() => {
      setAutoPlayCountdown(prev => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [autoPlayCountdown, playingVideo, videos]);

  const resetControlsTimeout = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused && !showQuiz) {
        setShowControls(false);
      }
    }, 3500);
  };

  useEffect(() => {
    if (isPaused) {
      setShowControls(true);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    } else {
      resetControlsTimeout();
    }
  }, [isPaused]);

  // ... (shuffle array func and fetchVideos)
  const shuffleArray = (array) => {
    let newArray = [...array];
    for (let i = newArray.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
  };

  const fetchVideos = async () => {
    try {
      const minDelay = new Promise(resolve => setTimeout(resolve, 1000)); // Pelo menos 1 segundo pra ver o loader
      const fetchPromise = fetch('/api/videos');
      
      const [res] = await Promise.all([fetchPromise, minDelay]);
      
      if (res.ok) {
        const data = await res.json();
        setVideos(shuffleArray(data)); // EMBARALHAR OS VÍDEOS!
        setVisibleCount(24); // Reseta a paginação ao recarregar
      }
    } catch (e) {
      console.error("Erro ao carregar vídeos", e);
    } finally {
      setLoading(false);
    }
  };

  const handlePlayVideo = (video, bypassCreditCheck = false) => {
    setAutoPlayCountdown(null); // Cancela qualquer auto-play pendente

    const currentVideoCredits = videoCredits[video.id] || 0;

    // O bypass é pra quando a criança acabou de acertar o quiz
    if (currentVideoCredits > 0 || bypassCreditCheck) {
      if (!bypassCreditCheck) {
        setVideoCredits(prev => ({
          ...prev,
          [video.id]: currentVideoCredits - 1
        }));
      }
      setPlayingVideo(video);
      setIsPaused(false);
      setProgress(0);
      resetControlsTimeout();
      
      // FORÇA O PLAY SINCRONO COM O CLIQUE (VITAL PRO iOS E REUSO DE DOM)
      if (videoRef.current) {
        videoRef.current.src = `/api/videos/stream/${video.id}`;
        videoRef.current.play().catch(e => console.warn("Play manual bloqueado:", e));
      }
    } else {
      // Sem créditos para este vídeo!
      setPendingVideo(video);
      setShowQuiz(true);
    }
  };

  const handleClosePlayer = () => {
    setAutoPlayCountdown(null);
    setPlayingVideo(null);
    setIsPaused(false);
    setProgress(0);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    
    // MATA O VÍDEO (Já que estamos reusando a mesma tag <video>)
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.src = '';
    }
  };

  const handleVideoEnded = () => {
    setIsPaused(true);
    setShowControls(true);
    setAutoPlayCountdown(5); // Inicia contagem regressiva visível de 5 segundos
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      setAutoPlayCountdown(null); // Se der play de novo (replay), cancela o contador
      videoRef.current.play();
    } else {
      videoRef.current.pause();
    }
  };

  const handleVideoTouch = (e) => {
    // Se os controles estão escondidos, apenas acorde eles sem pausar o vídeo!
    if (!showControls) {
      resetControlsTimeout();
    } else {
      togglePlay();
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const p = (videoRef.current.currentTime / videoRef.current.duration) * 100;
    setProgress(p || 0);
  };

  const handleSeek = (e) => {
    if (!videoRef.current) return;
    setAutoPlayCountdown(null); // Cancela o contador se mexer na barra
    const newTime = (e.target.value / 100) * videoRef.current.duration;
    videoRef.current.currentTime = newTime;
    setProgress(e.target.value);
    resetControlsTimeout(); // Acorda ao arrastar o dedo
  };

  const handleLogout = () => {
    localStorage.removeItem('jocabox_active_profile');
    navigate('/');
  };

  // Normalizador para busca sem acento
  const normalizeString = (str) => {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  };

  const filteredVideos = videos.filter(v => {
    if (!searchQuery) return true;
    return normalizeString(v.title).includes(normalizeString(searchQuery));
  });

  // Agrupamento por canais
  const channels = {};
  filteredVideos.forEach(v => {
    const cat = v.category || 'Outros';
    if (!channels[cat]) channels[cat] = [];
    channels[cat].push(v);
  });

  // Controle de paginação infinita (Scroll inteligente)
  const [visibleCount, setVisibleCount] = useState(24);
  const loaderRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        setVisibleCount(prev => Math.min(prev + 12, filteredVideos.length));
      }
    }, { rootMargin: '800px' });
    
    if (loaderRef.current) {
      observer.observe(loaderRef.current);
    }
    
    return () => observer.disconnect();
  }, [filteredVideos.length]);

  // Instâncias do drag to scroll
  const overlayScroll = useDragScroll();

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return "0:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Helper para renderizar os cards dos vídeos para não repetir código
  const renderVideoCard = (video) => {
    const durationText = formatTime(video.durationSeconds);
    
    return (
      <div 
        key={video.id} 
        className="kids-video-card"
        onClick={() => handlePlayVideo(video)}
      >
        <div className="kids-thumb-wrapper">
          <img src={video.thumbnailUrl} alt={video.title} loading="lazy" draggable="false" />
          {durationText && <span className="kids-duration">{durationText}</span>}
          
          <div className="video-face-credits" title="Quantas vezes pode assistir">
            {[1, 2, 3].map(slot => {
              const currentC = Math.min(videoCredits[video.id] || 0, 3);
              return (
                <img 
                  key={slot}
                  src={activeProfile.avatar || '/assets/Camada 1.png'} 
                  alt="Jocas" 
                  className={`kids-credit-avatar-img ${slot <= currentC ? 'active' : 'empty'}`} 
                />
              );
            })}
          </div>

          <div className="play-icon"><Play size={24} fill="currentColor" /></div>
        </div>
        <h3 className="kids-video-title">{video.title}</h3>
      </div>
    );
  };

  const suggestions = playingVideo ? videos.filter(v => v.id !== playingVideo.id).slice(0, 15) : [];

  return (
    <>
      {loading && (
        <div className="kids-loading-overlay animate-fade-in">
          <div className="kids-loading-content">
            <RefreshCw size={50} color="var(--primary)" className="spin-animation" />
            <h2 style={{ color: 'var(--text-main)', marginTop: '10px' }}>Preparando a diversão...</h2>
          </div>
        </div>
      )}

      {/* --- TELA DE PLAYER EM TELA CHEIA (Sempre montado para o videoRef existir) --- */}
      <div 
        className={`kids-fullscreen-player animate-fade-in ${!showControls ? 'hide-cursor' : ''}`}
        style={{ display: playingVideo ? 'flex' : 'none' }}
        onMouseMove={resetControlsTimeout}
        onTouchStart={resetControlsTimeout}
      >
        <video 
          ref={videoRef}
          className="main-video" 
          poster={playingVideo?.thumbnailUrl || ''}
          onPause={() => setIsPaused(true)}
          onPlay={() => setIsPaused(false)}
          onEnded={handleVideoEnded}
          onTimeUpdate={handleTimeUpdate}
          onClick={handleVideoTouch}
          playsInline
          autoPlay
          src={playingVideo ? `/api/videos/stream/${playingVideo.id}` : ''}
        >
          Seu navegador não suporta vídeos HTML5.
        </video>

        <button className="close-player-btn" onClick={handleClosePlayer}>
          <X size={32} />
        </button>

        {autoPlayCountdown !== null && autoPlayCountdown > 0 && (
          <div className="autoplay-badge animate-fade-in">
            Próximo vídeo em {autoPlayCountdown}...
          </div>
        )}

        <div className={`custom-video-controls ${isPaused ? 'paused' : ''} ${!showControls ? 'hidden' : ''}`}>
          <button className="small-play-pause-btn" onClick={togglePlay} title={isPaused ? "Play" : "Pause"}>
            {isPaused ? <Play size={24} fill="currentColor" /> : <Pause size={24} fill="currentColor" />}
          </button>
          <div className="time-display">
            {formatTime(videoRef.current?.currentTime || 0)}
          </div>
          <input 
            type="range" 
            min="0" 
            max="100" 
            value={progress} 
            onChange={handleSeek}
            className="kid-progress-slider"
            style={{
              background: `linear-gradient(to right, var(--accent) calc(${progress}% + ${12 - (progress / 100) * 24}px), rgba(255,255,255,0.3) 0)`
            }}
          />
          <div className="time-display">
            {formatTime(videoRef.current?.duration || playingVideo?.durationSeconds || 0)}
          </div>
        </div>

        <div className={`suggestions-overlay ${isPaused ? 'show' : ''}`}>
          <h2 className="suggestions-title">Quer assistir outra coisa?</h2>
          
          <div className="suggestions-scroll" {...overlayScroll}>
            {suggestions.map(vid => renderVideoCard(vid))}
          </div>
        </div>
      </div>

      {/* --- TELA DE GALERIA --- */}
      <div 
        className="kids-gallery-container animate-fade-in" 
        style={{ 
          display: playingVideo ? 'none' : 'flex',
          transform: `translate3d(0, ${isPulling ? pullProgress : 0}px, 0)`,
          transition: isPulling ? 'none' : 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        
        {/* PULL TO REFRESH INDICATOR ABSOLUTO */}
        <div 
           className="pull-to-refresh-indicator-absolute"
           style={{ opacity: isPulling ? Math.min(pullProgress / 40, 1) : 0 }}
        >
           <RefreshCw size={28} style={{ transform: `rotate(${pullProgress * 5}deg)` }} />
        </div>

        {/* Nova Topbar */}
        <div className="kids-topbar">
          
          <div className="kids-logo-area">
            <img src="/assets/jocabox-icon.png" alt="JocaBox" className="kids-logo-img" />
          </div>

          <div className="kids-tabs-area">
            <button className={`kids-tab-btn ${activeTab === 'home' ? 'active' : ''}`} onClick={() => { setActiveTab('home'); window.scrollTo(0, 0); setVisibleCount(24); }}>
              HOME
            </button>
            <button className={`kids-tab-btn ${activeTab === 'canais' ? 'active' : ''}`} onClick={() => { setActiveTab('canais'); window.scrollTo(0, 0); }}>
              CANAIS
            </button>
          </div>

          <div className="kids-right-area">
            <input 
              type="text" 
              className="kids-search-bar" 
              placeholder="Pesquisar..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            
            <div className="kids-profile-badge" onClick={handleLogout} title="Trocar Perfil">
              <span className="kids-profile-name">{activeProfile.name || 'Joca'}</span>
              <img src={activeProfile.avatar || '/assets/Camada 1.png'} alt="Perfil" className="kids-profile-img" />
            </div>
          </div>

        </div>

        <div className="kids-grid-wrapper">
          {filteredVideos.length === 0 ? (
            <div className="kids-no-results">
              <Frown size={64} style={{ marginBottom: '20px', color: '#64748b' }} />
              <h2>Nenhum vídeo encontrado para "{searchQuery}"</h2>
            </div>
          ) : (
            <>
              {activeTab === 'home' && (
                <div className="kids-grid">
                  {filteredVideos.slice(0, visibleCount).map(video => renderVideoCard(video))}
                </div>
              )}

              {activeTab === 'canais' && (
                <div className="kids-channels-view">
                  {Object.keys(channels).map(channelName => {
                    return <ChannelRow key={channelName} channelName={channelName} videos={channels[channelName]} renderVideoCard={renderVideoCard} />;
                  })}
                </div>
              )}
              <div ref={loaderRef} style={{ height: '20px' }}></div>
            </>
          )}
        </div>
      </div>
      
      {/* OVERLAY DO QUIZ */}
      {showQuiz && (
        <AbaQuiz 
           onPreSuccess={() => {
              if (pendingVideo && videoRef.current) {
                 videoRef.current.src = `/api/videos/stream/${pendingVideo.id}`;
                 videoRef.current.play().catch(e => console.warn("PreSuccess play blocked:", e));
              }
           }}
           onSuccess={() => {
              if (pendingVideo) {
                setVideoCredits(prev => ({
                  ...prev,
                  [pendingVideo.id]: Math.min((prev[pendingVideo.id] || 0) + 3, 3) 
                }));
                const v = pendingVideo;
                setPendingVideo(null);
                setShowQuiz(false);
                setPlayingVideo(v);
                setIsPaused(false);
              }
           }}
           onCancel={() => { 
              setShowQuiz(false); 
              setPendingVideo(null); 
           }}
        />
      )}
    </>
  );
}

// Subcomponente para as linhas de canal (Para instanciar o hook de drag individualmente)
function ChannelRow({ channelName, videos, renderVideoCard }) {
  const scrollHook = useDragScroll();
  return (
    <div className="kids-channel-row">
      <h2 className="kids-channel-title">{channelName}</h2>
      <div className="kids-channel-scroll-container" {...scrollHook}>
        <div className="kids-channel-items">
          {videos.map(v => renderVideoCard(v))}
        </div>
      </div>
    </div>
  );
}
