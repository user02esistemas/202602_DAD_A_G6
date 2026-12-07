param(
    [switch]$ApplySchema
)

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$composeFile = Join-Path $root "docker-compose.yml"

Write-Host "Iniciando SQL Server en localhost:1443..." -ForegroundColor Cyan
$runningSql = docker ps --filter "name=^/sql_server$" --format "{{.Names}}"
if ($runningSql -ne "sql_server") {
    docker compose -f $composeFile up -d
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo iniciar SQL Server con Docker Compose."
    }
} else {
    Write-Host "SQL Server ya está en ejecución; se conserva el contenedor y sus datos actuales." -ForegroundColor Green
}

$deadline = (Get-Date).AddSeconds(90)
$sqlReady = $false
while (-not $sqlReady -and (Get-Date) -lt $deadline) {
    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $client.Connect("127.0.0.1", 1443)
        $sqlReady = $true
    } catch {
        Start-Sleep -Seconds 2
    } finally {
        $client.Dispose()
    }
}
if (-not $sqlReady) {
    throw "SQL Server no respondió en localhost:1443 dentro de 90 segundos."
}

$apiCommand = "Set-Location '$root\farmacore-api'; `$env:PORT='4010'; npm run db:generate; if (`$LASTEXITCODE -ne 0) { throw 'No se pudo generar Prisma Client.' }; "
if ($ApplySchema) {
    $apiCommand += "npm run db:push; if (`$LASTEXITCODE -ne 0) { throw 'No se pudo aplicar el esquema.' }; npm run seed; if (`$LASTEXITCODE -ne 0) { throw 'No se pudo cargar el seed.' }; "
}
$apiCommand += "npm run dev"

Start-Process pwsh -ArgumentList @("-NoExit", "-Command", $apiCommand)
Start-Process pwsh -ArgumentList @(
    "-NoExit", "-Command",
    "Set-Location '$root\farmacore-api'; npm run documents-dev"
)
Start-Process pwsh -ArgumentList @(
    "-NoExit", "-Command",
    "Set-Location '$root\farmacore-web'; npm run dev -- --host 0.0.0.0 --port 5183"
)
Start-Process pwsh -ArgumentList @(
    "-NoExit", "-Command",
    "Set-Location '$root\farmacore-mobile'; npm run dev -- --host 0.0.0.0 --port 5184"
)

Write-Host "Servicios lanzados:" -ForegroundColor Green
Write-Host " - SQL Server: localhost:1443"
Write-Host " - API:        http://localhost:4010/api/health"
Write-Host " - API v1:     http://localhost:4010/api/v1/health"
Write-Host " - Documentos: http://127.0.0.1:4011/health (solo local)"
Write-Host " - Web:        http://localhost:5183"
Write-Host " - Móvil:      http://localhost:5184"
if (-not $ApplySchema) {
    Write-Host "Para crear/actualizar el esquema y cargar demo data: .\scripts\start-all.ps1 -ApplySchema" -ForegroundColor Yellow
}
