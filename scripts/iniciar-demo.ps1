$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$logDir = Join-Path $projectRoot '.local-run'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
foreach ($service in @(@{Name='backend';Port=8080}, @{Name='frontend';Port=5173})) {
    if (Get-NetTCPConnection -LocalPort $service.Port -State Listen -ErrorAction SilentlyContinue) {
        Write-Host "Porta $($service.Port) ocupada; $($service.Name) nao foi iniciado novamente."
        continue
    }
    $script = Join-Path $PSScriptRoot "demo-$($service.Name).ps1"
    $process = Start-Process powershell.exe -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File', ('"' + $script + '"')) -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logDir "$($service.Name).log") -RedirectStandardError (Join-Path $logDir "$($service.Name).err.log")
    $process.Id | Set-Content (Join-Path $logDir "$($service.Name).pid")
    Write-Host "$($service.Name) iniciando (processo $($process.Id))."
}
Write-Host 'Abra http://localhost:5173 apos a inicializacao. Logs em .local-run.'
