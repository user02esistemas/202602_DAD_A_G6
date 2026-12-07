param(
    [string]$DatabaseUrl,
    [string]$Server = "localhost,1443",
    [string]$ContainerName = "sql_server",
    [string]$BackupDirectory = (Join-Path $env:USERPROFILE "sqldata")
)

$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$envFile = Join-Path $root "farmacore-api\.env"

if (-not $DatabaseUrl) {
    if (-not (Test-Path $envFile)) {
        throw "No se encontró farmacore-api/.env. Proporciona -DatabaseUrl."
    }
    $databaseLine = Get-Content $envFile |
        Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } |
        Select-Object -First 1
    if (-not $databaseLine) {
        throw "DATABASE_URL no está configurado en farmacore-api/.env."
    }
    $DatabaseUrl = ($databaseLine -split "=", 2)[1].Trim().Trim('"').Trim("'")
}

$databaseMatch = [regex]::Match($DatabaseUrl, '(?:^|;)database=([^;]+)', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
$userMatch = [regex]::Match($DatabaseUrl, '(?:^|;)user=([^;]+)', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
$passwordMatch = [regex]::Match($DatabaseUrl, '(?:^|;)password=([^;]+)', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
if (-not $databaseMatch.Success -or $databaseMatch.Groups[1].Value -notmatch '^[A-Za-z0-9_-]{1,128}$') {
    throw "No se pudo identificar un nombre de base de datos seguro en DATABASE_URL."
}
if (-not $userMatch.Success -or -not $passwordMatch.Success) {
    throw "DATABASE_URL debe incluir user y password para usar este script."
}

$container = docker inspect --format '{{.State.Running}}' $ContainerName 2>$null
if ($LASTEXITCODE -ne 0 -or $container -ne "true") {
    throw "El contenedor SQL Server '$ContainerName' no está en ejecución."
}

$backupDirectoryPath = [System.IO.Path]::GetFullPath($BackupDirectory)
New-Item -ItemType Directory -Path $backupDirectoryPath -Force | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupName = "{0}-before-changes-{1}.bak" -f $databaseMatch.Groups[1].Value, $timestamp
$backupPath = Join-Path $backupDirectoryPath $backupName
if (Test-Path $backupPath) {
    throw "El archivo de respaldo ya existe: $backupPath"
}

$containerBackupPath = "/var/opt/mssql/data/$backupName"
$databaseName = $databaseMatch.Groups[1].Value
$sql = "BACKUP DATABASE [$databaseName] TO DISK=N'$containerBackupPath' WITH COPY_ONLY, COMPRESSION, CHECKSUM; RESTORE VERIFYONLY FROM DISK=N'$containerBackupPath' WITH CHECKSUM;"
$env:SQLCMDPASSWORD = $passwordMatch.Groups[1].Value
try {
    & sqlcmd -b -C -S $Server -U $userMatch.Groups[1].Value -d master -Q $sql
    if ($LASTEXITCODE -ne 0) {
        throw "SQL Server no pudo crear y verificar la copia de seguridad."
    }
} finally {
    Remove-Item Env:\SQLCMDPASSWORD -ErrorAction SilentlyContinue
}

if (-not (Test-Path $backupPath)) {
    throw "SQL Server informó éxito, pero no se encontró el archivo en $backupPath. Verifica el volumen de Docker y usa -BackupDirectory."
}

Get-Item $backupPath | Select-Object FullName, Length, LastWriteTime
