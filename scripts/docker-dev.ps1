param(
    [Parameter(Position=0)]
    [string]$Command = "help",

    [Parameter(Position=1)]
    [string]$Service = ""
)

# Use a fixed project name to avoid issues with Chinese directory names
$PROJECT = "shopping-agent"

function Show-Usage {
    Write-Host "Shopping Agent - Docker Dev Management" -ForegroundColor Blue
    Write-Host "Usage: .\docker-dev.ps1 [command] [service]"
    Write-Host "Commands: start, stop, restart, status, logs, init, health"
}

function Test-Docker {
    try { docker info | Out-Null }
    catch { Write-Host "Error: Docker is not running"; exit 1 }
}

if ($Command -eq "start") {
    Test-Docker
    docker-compose -p $PROJECT up -d
    Write-Host "Services started (Project: $PROJECT)" -ForegroundColor Green
}
elseif ($Command -eq "stop") {
    docker-compose -p $PROJECT down
    Write-Host "Services stopped" -ForegroundColor Green
}
elseif ($Command -eq "init") {
    Write-Host "Initializing DB..."
    docker-compose -p $PROJECT exec -T auth-service pnpm prisma migrate deploy
    Write-Host "Database initialized" -ForegroundColor Green
}
elseif ($Command -eq "status" -or $Command -eq "health") {
    docker-compose -p $PROJECT ps
}
elseif ($Command -eq "logs") {
    if ($Service) { docker-compose -p $PROJECT logs -f $Service }
    else { docker-compose -p $PROJECT logs -f }
}
else {
    Show-Usage
}
