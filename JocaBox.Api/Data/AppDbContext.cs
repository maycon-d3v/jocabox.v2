using Microsoft.EntityFrameworkCore;
using JocaBox.Api.Models;

namespace JocaBox.Api.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<VideoItem> Videos { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<VideoItem>().HasKey(v => v.Id);
            modelBuilder.Entity<VideoItem>().HasIndex(v => v.YoutubeId).IsUnique();
        }
    }
}
