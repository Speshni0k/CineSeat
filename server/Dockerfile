# Build: docker build -t cineseat-api server
# Run:   docker run -p 8080:8080 -e ConnectionStrings__DefaultConnection="..." -e Jwt__Key="..." cineseat-api
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY CineSeat.Api/CineSeat.Api.csproj CineSeat.Api/
RUN dotnet restore CineSeat.Api/CineSeat.Api.csproj -r linux-x64 -p:PublishReadyToRun=true
COPY CineSeat.Api/ CineSeat.Api/
# ReadyToRun: compiled ahead of time, so a cold start on a sleeping free instance is quicker.
RUN dotnet publish CineSeat.Api/CineSeat.Api.csproj -c Release -r linux-x64 --self-contained false -p:PublishReadyToRun=true -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
# The host's proxy terminates HTTPS and forwards the real scheme and client IP.
ENV ASPNETCORE_HTTP_PORTS=8080 \
    Proxy__Trusted=true
EXPOSE 8080
# Run as the image's non-root user.
USER $APP_UID
ENTRYPOINT ["dotnet", "CineSeat.Api.dll"]
