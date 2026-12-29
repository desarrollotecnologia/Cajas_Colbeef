$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $raiz "backend"
$node = "C:\Program Files\nodejs\node.exe"
if (-not (Test-Path $node)) { $node = "node" }

function ProcesosCajas {
  Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object {
    $_.CommandLine -match 'Beef_box\\backend\\src\\server\.js'
  }
}

foreach ($proceso in @(ProcesosCajas)) {
  Stop-Process -Id $proceso.ProcessId -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Seconds 2

if (-not @(ProcesosCajas)) {
  Start-Process -FilePath $node -ArgumentList "`"$backend\src\server.js`"" -WorkingDirectory $backend -WindowStyle Hidden
  Start-Sleep -Seconds 2
}

try {
  $respuesta = Invoke-WebRequest -Uri "http://127.0.0.1:3002/" -UseBasicParsing -TimeoutSec 8
  if ($respuesta.StatusCode -ge 200 -and $respuesta.StatusCode -lt 500) { exit 0 }
} catch {
  exit 1
}
exit 1
