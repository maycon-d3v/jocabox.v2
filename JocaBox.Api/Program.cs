using Microsoft.EntityFrameworkCore;
using JocaBox.Api.Data;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Register SQLite Database
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite("Data Source=jocabox.db"));

// Register Video Service
builder.Services.AddSingleton<JocaBox.Api.Services.VideoDownloadService>();

// Configure CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactApp", policy =>
    {
        policy.SetIsOriginAllowed(origin => new Uri(origin).Host == "localhost")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();

// Initialize the Video Service (Downloads yt-dlp/ffmpeg if not present) and Database
using (var scope = app.Services.CreateScope())
{
    var videoService = scope.ServiceProvider.GetRequiredService<JocaBox.Api.Services.VideoDownloadService>();
    await videoService.InitializeAsync();

    var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    dbContext.Database.EnsureCreated();
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("AllowReactApp"); // MUST be before Authorization and HTTPS redirect
// app.UseHttpsRedirection(); // Comentado para evitar erro de CORS ao redirecionar localhost HTTP para HTTPS

app.UseAuthorization();
app.MapControllers();
app.Run();
