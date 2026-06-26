import React, { useState, useRef, useEffect } from 'react';
import './AdminArea.css';

const QueueItem = ({ video, cancelDownload }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let interval;
    if (video.status === 'downloading') {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`/api/videos/${video.id}/progress`);
          if (res.ok) {
            const data = await res.json();
            if (data.progress !== undefined) {
              // YoutubeDLSharp às vezes retorna 0-1, e às vezes 0-100 direto do console
              const percent = data.progress <= 1 && data.progress > 0 ? data.progress * 100 : data.progress;
              setProgress(percent);
            }
          }
        } catch (e) {}
      }, 500); // Check every 500ms since files are small and fast
    } else if (video.status === 'completed') {
      setProgress(100);
    }
    return () => clearInterval(interval);
  }, [video.status, video.id]);

  return (
    <div className="queue-item">
      <img src={video.thumbnail} alt="thumb" />
      <div className="queue-info">
        <span className="queue-title">{video.title}</span>
        
        {video.status === 'downloading' && (
          <div className="progress-bar-container">
             <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
          </div>
        )}

        <span className={`queue-status status-${video.status}`}>
          {video.status === 'pending' && 'Aguardando...'}
          {video.status === 'downloading' && `⏳ Baixando... ${progress.toFixed(0)}%`}
          {video.status === 'completed' && '✅ Concluído'}
          {video.status === 'error' && '❌ Erro'}
        </span>
      </div>
      {video.status !== 'completed' && (
        <button className="cancel-btn" onClick={() => cancelDownload(video.id)}>✕</button>
      )}
    </div>
  );
};

export default function AdminArea({ onBack }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selectedVideos, setSelectedVideos] = useState([]);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);

  // Fila de Downloads e Drawer
  const [downloadQueue, setDownloadQueue] = useState([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const abortControllers = useRef({});

  const handleSearch = async (e, loadMore = false) => {
    if (e) e.preventDefault();
    if (!query) return;

    setLoading(true);
    const currentPage = loadMore ? page + 1 : 1;
    
    try {
      const response = await fetch(`/api/videos/search?query=${query}&page=${currentPage}`);
      const apiData = await response.json();
      
      if (!response.ok) throw new Error(apiData.erro || "Erro interno na API");
      
      const data = apiData.map(v => ({
        id: v.id,
        title: v.title,
        duration: v.duration ? new Date(v.duration * 1000).toISOString().substring(14, 19) : '--:--',
        thumbnail: v.thumbnails && v.thumbnails.length > 0 ? v.thumbnails[v.thumbnails.length - 1].url : 'https://via.placeholder.com/320x180',
        isDownloaded: v.isDownloaded
      }));

      if (loadMore) {
        const novosVideos = data.filter(nv => !results.find(r => r.id === nv.id));
        setResults(prev => [...prev, ...novosVideos]);
        setPage(currentPage);
      } else {
        setResults(data);
        setPage(1);
        setSelectedVideos([]);
      }
    } catch (error) {
      console.error("Erro ao buscar vídeos:", error);
      alert("Erro: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (video) => {
    if (selectedVideos.find(v => v.id === video.id)) {
      setSelectedVideos(selectedVideos.filter(v => v.id !== video.id));
    } else {
      setSelectedVideos([...selectedVideos, video]);
    }
  };

  const processDownload = async (video) => {
    setDownloadQueue(q => q.map(v => v.id === video.id ? { ...v, status: 'downloading' } : v));
    
    const controller = new AbortController();
    abortControllers.current[video.id] = controller;

    try {
      const url = `https://www.youtube.com/watch?v=${video.id}`;
      const response = await fetch(`/api/videos/download?url=${encodeURIComponent(url)}&category=${encodeURIComponent(video.category)}`, {
        method: 'POST',
        signal: controller.signal
      });
      
      if (!response.ok) throw new Error("Falha no download");
      
      setDownloadQueue(q => q.map(v => v.id === video.id ? { ...v, status: 'completed' } : v));
    } catch (e) {
      if (e.name === 'AbortError') {
         setDownloadQueue(q => q.filter(v => v.id !== video.id));
      } else {
         setDownloadQueue(q => q.map(v => v.id === video.id ? { ...v, status: 'error' } : v));
      }
    } finally {
      delete abortControllers.current[video.id];
    }
  };

  // Processador sequencial de fila de downloads
  const isProcessingQueue = useRef(false);

  useEffect(() => {
    const processNext = async () => {
      if (isProcessingQueue.current) return;
      
      const nextItem = downloadQueue.find(v => v.status === 'pending');
      if (!nextItem) return;

      isProcessingQueue.current = true;
      await processDownload(nextItem);
      isProcessingQueue.current = false;
    };

    processNext();
  }, [downloadQueue]);

  const handleDownload = () => {
    if (!category) {
      alert("Por favor, digite o nome da Categoria!");
      return;
    }
    
    const newItems = selectedVideos.map(v => ({ ...v, category, status: 'pending' }));
    
    setDownloadQueue(prev => [...prev, ...newItems]);
    setIsDrawerOpen(true);
    setSelectedVideos([]);
    setCategory('');
  };

  const cancelDownload = (videoId) => {
    const item = downloadQueue.find(v => v.id === videoId);
    if (!item) return;

    if (item.status === 'downloading') {
      if (abortControllers.current[videoId]) {
        abortControllers.current[videoId].abort();
      }
    } else {
      setDownloadQueue(q => q.filter(v => v.id !== videoId));
    }
  };

  return (
    <>
      <div className="admin-container animate-pop-in">
        <header className="admin-header">
          <button className="back-btn" onClick={onBack}>← Voltar</button>
          <h2>Área dos Pais (Gestão de Vídeos)</h2>
          
          <button className="drawer-toggle-btn" onClick={() => setIsDrawerOpen(!isDrawerOpen)}>
            Fila de Downloads ({downloadQueue.filter(v => v.status === 'downloading' || v.status === 'pending').length})
          </button>
        </header>

        <form className="search-bar" onSubmit={(e) => handleSearch(e, false)}>
          <input 
            type="text" 
            placeholder="Ex: Show da Luna, Bita, Mundo Bita..." 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" disabled={loading}>
            Buscar
          </button>
        </form>

        <div className="results-grid">
          {results.map((video) => {
            const isSelected = selectedVideos.find(v => v.id === video.id);
            return (
              <div 
                key={video.id} 
                className={`video-card ${isSelected ? 'selected' : ''} ${video.isDownloaded ? 'downloaded' : ''}`}
                onClick={() => toggleSelection(video)}
              >
                <div className="thumbnail-wrapper">
                  <img src={video.thumbnail} alt={video.title} loading="lazy" />
                  <span className="duration-badge">{video.duration}</span>
                  {video.isDownloaded && <div className="downloaded-badge">Já Baixado</div>}
                  {isSelected && <div className="selection-overlay">✓</div>}
                </div>
                <h3 className="video-title">{video.title}</h3>
              </div>
            );
          })}
        </div>

        {results.length > 0 && (
          <div className="load-more-container">
            <button className="load-more-btn" onClick={() => handleSearch(null, true)} disabled={loading}>
              Carregar Mais
            </button>
          </div>
        )}
      </div>

      {/* Floating Bar para Download em Lote FORA do admin-container */}
      {selectedVideos.length > 0 && (
        <div className="floating-action-bar animate-pop-in">
          <div className="selection-info">
            <span className="count-badge">{selectedVideos.length}</span>
            <span>vídeos selecionados</span>
          </div>
          
          <div className="download-actions">
            <input 
              type="text" 
              placeholder="Categoria (ex: Peppa)" 
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="category-input"
            />
            <button className="download-btn" onClick={handleDownload}>
              ⬇ Baixar Todos
            </button>
          </div>
        </div>
      )}

      {/* Preloader Premium */}
      {loading && (
        <div className="loader-overlay animate-pop-in">
          <div className="loader-spinner"></div>
          <div className="loader-text">Procurando vídeos incríveis...</div>
        </div>
      )}

      {/* Drawer de Downloads */}
      <div className={`download-drawer ${isDrawerOpen ? 'open' : ''}`}>
        <div className="drawer-header">
          <h3>Fila de Downloads</h3>
          <button onClick={() => setIsDrawerOpen(false)}>✕</button>
        </div>
        <div className="drawer-content">
          {downloadQueue.length === 0 ? (
            <p className="empty-drawer">Nenhum download na fila.</p>
          ) : (
            downloadQueue.map(video => (
              <QueueItem key={video.id} video={video} cancelDownload={cancelDownload} />
            ))
          )}
        </div>
      </div>
    </>
  );
}
