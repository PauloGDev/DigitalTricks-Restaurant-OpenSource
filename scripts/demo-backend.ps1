$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '../restaurante')
& .\mvnw.cmd spring-boot:run '-Dspring-boot.run.profiles=demo'
exit $LASTEXITCODE
