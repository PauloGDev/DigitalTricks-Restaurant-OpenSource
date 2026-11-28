$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '../frontend')
& npm.cmd run dev -- --mode demo --host 127.0.0.1 --port 5173 --strictPort
exit $LASTEXITCODE
