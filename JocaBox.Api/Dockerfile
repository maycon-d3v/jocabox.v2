# Stage 1: Build the .NET API
FROM mcr.microsoft.com/dotnet/sdk:6.0 AS build
WORKDIR /src
# Copy csproj and restore dependencies
COPY ["JocaBox.Api.csproj", "./"]
RUN dotnet restore "JocaBox.Api.csproj"
# Copy everything else and build
COPY . .
RUN dotnet publish "JocaBox.Api.csproj" -c Release -o /app/publish

# Stage 2: Serve the API
FROM mcr.microsoft.com/dotnet/aspnet:6.0 AS final
WORKDIR /app
COPY --from=build /app/publish .

# O usuário vai gerenciar os downloads pelo Windows Host.
# O container só precisa servir os arquivos já baixados e a API.
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

ENTRYPOINT ["dotnet", "JocaBox.Api.dll"]
