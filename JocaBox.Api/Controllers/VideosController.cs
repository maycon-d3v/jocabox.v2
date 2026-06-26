using Microsoft.AspNetCore.Mvc;
using JocaBox.Api.Services;
using JocaBox.Api.Data;
using System.Threading.Tasks;
using System;

namespace JocaBox.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class VideosController : ControllerBase
    {
        private readonly VideoDownloadService _videoService;

        public VideosController(VideoDownloadService videoService)
        {
            _videoService = videoService;
        }

        [HttpGet("search")]
        public async Task<IActionResult> Search([FromQuery] string query, [FromQuery] int page = 1, [FromServices] AppDbContext db = null)
        {
            if (string.IsNullOrWhiteSpace(query))
                return BadRequest("A busca não pode ser vazia.");

            try
            {
                var results = await _videoService.SearchVideosAsync(query, page);
                
                var downloadedIds = db != null 
                    ? System.Linq.Enumerable.ToList(db.Videos.Select(v => v.YoutubeId)) 
                    : new System.Collections.Generic.List<string>();

                var mapped = System.Linq.Enumerable.Select(results, v => new {
                    id = v.ID,
                    title = v.Title,
                    duration = v.Duration,
                    thumbnails = v.Thumbnails,
                    isDownloaded = downloadedIds.Contains(v.ID)
                });

                return Ok(mapped);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { erro = ex.Message });
            }
        }

        [HttpGet("{videoId}/progress")]
        public IActionResult GetProgress(string videoId)
        {
            var progress = _videoService.GetProgress(videoId);
            return Ok(new { progress });
        }

        [HttpPost("download")]
        public async Task<IActionResult> Download([FromQuery] string url, [FromQuery] string category, [FromServices] AppDbContext db, System.Threading.CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(url))
                return BadRequest("URL inválida.");

            try
            {
                // Extrai o ID do YouTube da URL
                var uri = new Uri(url);
                var queryDict = Microsoft.AspNetCore.WebUtilities.QueryHelpers.ParseQuery(uri.Query);
                var videoId = queryDict.ContainsKey("v") ? queryDict["v"].ToString() : "UNKNOWN";

                // Baixa o arquivo físico via yt-dlp informando o ID para a barra de progresso
                var resultPath = await _videoService.DownloadVideoAsync(videoId, url, ct);
                
                // Puxa as infos detalhadas do yt-dlp para gravar no banco (Thumb, Título, Duração)
                var info = await _videoService.GetVideoInfoAsync(url, ct);

                var videoItem = new JocaBox.Api.Models.VideoItem
                {
                    YoutubeId = videoId,
                    Title = info.Title,
                    ThumbnailUrl = info.Thumbnail,
                    DurationSeconds = info.Duration ?? 0,
                    Category = category ?? "Geral",
                    LocalFilePath = resultPath
                };

                db.Videos.Add(videoItem);
                await db.SaveChangesAsync();

                return Ok(new { message = "Download concluído e salvo no banco!", path = resultPath });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { erro = ex.Message });
            }
        }

        [HttpGet]
        public IActionResult GetAll([FromServices] AppDbContext db)
        {
            var videos = System.Linq.Enumerable.ToList(System.Linq.Queryable.OrderByDescending(db.Videos, v => v.Id));
            return Ok(videos);
        }

        [HttpGet("stream/{id}")]
        public IActionResult StreamVideo(int id, [FromServices] AppDbContext db)
        {
            var video = db.Videos.Find(id);
            if (video == null) return NotFound("Vídeo não encontrado no banco.");
            
            // Pega só o nome do arquivo (ex: "video.mp4") ignorando se o banco gravou "C:\..." ou "/app/..."
            // OBS: Path.GetFileName no Linux não entende caminhos do Windows (G:\), então forçamos um Split
            var fileName = video.LocalFilePath.Replace('\\', '/').Split('/').Last();
            // Reconstrói o caminho baseado no diretório atual (seja ele Windows ou Docker/Linux)
            var currentVideosDir = System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "DownloadedVideos");
            var fullPath = System.IO.Path.Combine(currentVideosDir, fileName);

            if (!System.IO.File.Exists(fullPath)) 
            {
                // Fallback: O nome do arquivo pode ter sofrido corrupção de encoding no banco (ex: "Cão" virou "C?o").
                // O yt-dlp sempre salva o YoutubeId no final do arquivo: "Título [ID].ext"
                var dir = System.IO.Path.GetDirectoryName(fullPath);
                if (System.IO.Directory.Exists(dir))
                {
                    var possibleFiles = System.IO.Directory.GetFiles(dir, $"*[{video.YoutubeId}].*");
                    if (possibleFiles.Length > 0)
                    {
                        fullPath = possibleFiles[0];
                        // Corrige no banco para as próximas vezes
                        video.LocalFilePath = fullPath;
                        db.SaveChanges();
                    }
                    else
                    {
                        return NotFound("Arquivo físico não encontrado nem pelo ID.");
                    }
                }
                else
                {
                    return NotFound("Diretório de vídeos não encontrado.");
                }
            }

            var ext = System.IO.Path.GetExtension(fullPath).ToLower();
            var contentType = ext == ".webm" ? "video/webm" : "video/mp4";
            
            return PhysicalFile(fullPath, contentType, enableRangeProcessing: true);
        }
        [HttpGet("migrate-webm")]
        public async Task<IActionResult> MigrateWebm([FromServices] AppDbContext db, System.Threading.CancellationToken ct)
        {
            var videosToMigrate = System.Linq.Enumerable.ToList(db.Videos.Where(v => v.LocalFilePath.EndsWith(".webm")));
            var results = new System.Collections.Generic.List<string>();

            foreach (var v in videosToMigrate)
            {
                try
                {
                    // 1. Apaga o WebM antigo (tenta apagar tanto o path absoluto que salvou, ou na pasta atual)
                    var fileName = v.LocalFilePath.Replace('\\', '/').Split('/').Last();
                    var currentDir = System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "DownloadedVideos");
                    var fullPath = System.IO.Path.Combine(currentDir, fileName);
                    
                    if (System.IO.File.Exists(fullPath))
                    {
                        System.IO.File.Delete(fullPath);
                    }
                    else if (System.IO.File.Exists(v.LocalFilePath))
                    {
                        System.IO.File.Delete(v.LocalFilePath);
                    }

                    // 2. Baixa novamente (o serviço já foi atualizado para forçar MP4)
                    var url = $"https://www.youtube.com/watch?v={v.YoutubeId}";
                    var newPath = await _videoService.DownloadVideoAsync(v.YoutubeId, url, ct);

                    // 3. Atualiza o banco
                    v.LocalFilePath = newPath;
                    results.Add($"Migrado: {v.Title} -> {newPath}");
                }
                catch (Exception ex)
                {
                    results.Add($"Erro em {v.Title}: {ex.Message}");
                }
            }

            await db.SaveChangesAsync(ct);
            return Ok(new { message = $"Processados {videosToMigrate.Count} vídeos.", details = results });
        }
    }
}
