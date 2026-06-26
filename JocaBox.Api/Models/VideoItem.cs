using System;

namespace JocaBox.Api.Models
{
    public class VideoItem
    {
        public int Id { get; set; }
        public string YoutubeId { get; set; }
        public string Title { get; set; }
        public string Category { get; set; }
        public string ThumbnailUrl { get; set; }
        public string LocalFilePath { get; set; }
        public double DurationSeconds { get; set; }
        public DateTime DownloadedAt { get; set; } = DateTime.UtcNow;
    }
}
