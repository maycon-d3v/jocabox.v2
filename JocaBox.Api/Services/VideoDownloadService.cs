using System;
using System.IO;
using System.Threading.Tasks;
using YoutubeDLSharp;
using YoutubeDLSharp.Options;
using YoutubeDLSharp.Metadata;

namespace JocaBox.Api.Services
{
    public class VideoDownloadService
    {
        private readonly YoutubeDL _ytdl;
        private readonly string _videosDirectory;

        public VideoDownloadService()
        {
            // Set up paths for yt-dlp and ffmpeg
            var baseDir = AppDomain.CurrentDomain.BaseDirectory;
            _videosDirectory = Path.Combine(baseDir, "DownloadedVideos");
            
            if (!Directory.Exists(_videosDirectory))
            {
                Directory.CreateDirectory(_videosDirectory);
            }

            _ytdl = new YoutubeDL
            {
                YoutubeDLPath = Path.Combine(baseDir, "yt-dlp.exe"),
                FFmpegPath = Path.Combine(baseDir, "ffmpeg.exe"),
                OutputFolder = _videosDirectory,
            };
        }

        public async Task InitializeAsync()
        {
            // Pula a inicialização do yt-dlp se estiver no Linux (Docker), 
            // pois o usuário informou que fará o download localmente no Windows.
            if (!System.Runtime.InteropServices.RuntimeInformation.IsOSPlatform(System.Runtime.InteropServices.OSPlatform.Windows))
                return;

            // Automatically download yt-dlp and ffmpeg binaries if they don't exist!
            if (!File.Exists(_ytdl.YoutubeDLPath))
            {
                await YoutubeDLSharp.Utils.DownloadYtDlp(AppDomain.CurrentDomain.BaseDirectory);
            }
            if (!File.Exists(_ytdl.FFmpegPath))
            {
                await YoutubeDLSharp.Utils.DownloadFFmpeg(AppDomain.CurrentDomain.BaseDirectory);
            }
        }

        // 1. Pesquisar / Obter Informações (Metadata + Thumbnails)
        public async Task<YoutubeDLSharp.Metadata.VideoData> GetVideoInfoAsync(string url, System.Threading.CancellationToken ct = default)
        {
            var options = new OptionSet();
            var cookiePath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "youtube_cookies.txt");
            if (File.Exists(cookiePath))
            {
                options.AddCustomOption("--cookies", $"\"{cookiePath}\"");
                options.AddCustomOption("--js-runtimes", "node");
            }
            else
            {
                options.AddCustomOption("--extractor-args", "youtube:player_client=android");
            }

            var res = await _ytdl.RunVideoDataFetch(url, overrideOptions: options, ct: ct);
            if (!res.Success)
                throw new Exception($"Erro ao buscar informações: {string.Join(", ", res.ErrorOutput)}");

            return res.Data;
        }

        private readonly System.Collections.Concurrent.ConcurrentDictionary<string, float> _downloadProgress = new();

        public float GetProgress(string videoId)
        {
            if (_downloadProgress.TryGetValue(videoId, out float progress))
                return progress;
            return 0f;
        }

        // 2. Baixar o Vídeo
        public async Task<string> DownloadVideoAsync(string videoId, string url, System.Threading.CancellationToken ct = default)
        {
            var options = new OptionSet();
            var cookiePath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "youtube_cookies.txt");
            if (File.Exists(cookiePath))
            {
                options.Format = "bestvideo[ext=mp4][height<=720]+bestaudio[ext=m4a]/best[ext=mp4][height<=720]/best[ext=mp4]";
                options.AddCustomOption("--merge-output-format", "mp4");
                options.AddCustomOption("--extractor-args", "youtube:formats=duplicate");
                options.AddCustomOption("--cookies", $"\"{cookiePath}\"");
                options.AddCustomOption("--js-runtimes", "node");
            }
            else
            {
                options.Format = "bestvideo[ext=mp4][height<=720]+bestaudio[ext=m4a]/best[ext=mp4][height<=720]/best[ext=mp4]";
                options.AddCustomOption("--merge-output-format", "mp4");
                options.AddCustomOption("--extractor-args", "youtube:player_client=android");
            }

            var progress = new Progress<YoutubeDLSharp.DownloadProgress>(p => 
            {
                _downloadProgress[videoId] = p.Progress;
            });

            _downloadProgress[videoId] = 0f; // Inicializa
            var res = await _ytdl.RunVideoDownload(url, overrideOptions: options, progress: progress, ct: ct);
            
            if (!res.Success)
            {
                var errorOutput = string.Join(" ", res.ErrorOutput);
                if (errorOutput.Contains("403"))
                {
                    // Fallback to android client 360p if SABR fails
                    var fallbackOptions = new OptionSet()
                    {
                        Format = "best[ext=mp4][height<=360]/best[ext=mp4]",
                    };
                    fallbackOptions.AddCustomOption("--merge-output-format", "mp4");
                    fallbackOptions.AddCustomOption("--extractor-args", "youtube:player_client=android");
                    
                    res = await _ytdl.RunVideoDownload(url, overrideOptions: fallbackOptions, progress: progress, ct: ct);
                    if (!res.Success)
                    {
                        _downloadProgress.TryRemove(videoId, out _);
                        throw new Exception($"Erro no download (Fallback também falhou): {string.Join(", ", res.ErrorOutput)}");
                    }
                }
                else
                {
                    _downloadProgress.TryRemove(videoId, out _);
                    throw new Exception($"Erro no download: {errorOutput}");
                }
            }

            _downloadProgress.TryRemove(videoId, out _); // Limpa ao terminar
            return res.Data; // Retorna o caminho do arquivo físico salvo
        }

        // 3. Pesquisar Vídeos (Paginado para o Infinity Scroll)
        public async Task<YoutubeDLSharp.Metadata.VideoData[]> SearchVideosAsync(string query, int page = 1, int resultsPerPage = 10)
        {
            // Calcula o start e end para a paginação
            int start = ((page - 1) * resultsPerPage) + 1;
            int end = page * resultsPerPage;

            // yt-dlp suporta paginação em buscas
            var options = new OptionSet()
            {
                PlaylistItems = $"{start}-{end}",
                FlatPlaylist = true // Apenas traz metadados leves (Título, ID, Thumb, Duração), sem demorar parseando vídeo a vídeo
            };

            // A sintaxe ytsearch tenta trazer todos os resultados ou um número limite
            var searchStr = $"ytsearch{end}:{query}";
            
            var res = await _ytdl.RunVideoDataFetch(searchStr, overrideOptions: options);
            
            if (!res.Success)
                throw new Exception($"Erro na busca: {string.Join(", ", res.ErrorOutput)}");

            // Quando fazemos uma busca, o yt-dlp retorna um objeto do tipo "Playlist" onde os vídeos estão em "Entries"
            return res.Data.Entries;
        }
    }
}
