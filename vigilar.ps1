param([switch]$Reiniciar)

$ErrorActionPreference = "Continue"
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $raiz "backend"
$datos = Join-Path $backend "data"
$bitacora = Join-Path $datos "vigilante.log"
$node = "C:\Program Files\nodejs\node.exe"
if (-not (Test-Path $node)) { $node = "node" }
$laragon = "C:\laragon\laragon.exe"
$nginxDir = "C:\laragon\bin\nginx\nginx-1.27.3"
$apache = "C:\laragon\bin\apache\httpd-2.4.62-240904-win64-VS17\bin\httpd.exe"
$mysql = "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqld.exe"
$mysqlIni = "C:\laragon\bin\mysql\mysql-8.4.3-winx64\my.ini"
$pagina = "http://127.0.0.1:3002/"

function Anotar([string]$mensaje) {
  New-Item -ItemType Directory -Force -Path $datos | Out-Null
  $linea = "{0} {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $mensaje
  Add-Content -Path $bitacora -Value $linea -Encoding utf8
  Write-Output $linea
}

function PuertoAbierto([int]$puerto) {
  $cliente = New-Object System.Net.Sockets.TcpClient
  try {
    $conexion = $cliente.BeginConnect("127.0.0.1", $puerto, $null, $null)
    $abrio = $conexion.AsyncWaitHandle.WaitOne(1500, $false) -and $cliente.Connected
    return $abrio
  } catch {
    return $false
  } finally {
    $cliente.Close()
  }
}

function Procesos([string]$nombre, [string]$ruta) {
  Get-CimInstance Win32_Process -Filter "Name = '$nombre'" | Where-Object {
    -not $ruta -or ($_.ExecutablePath -like "$ruta*")
  }
}

function ProcesosPrograma {
  Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object {
    $_.CommandLine -match 'Beef_box\\backend\\src\\server\.js'
  }
}

function PaginaResponde {
  try {
    $respuesta = Invoke-WebRequest -Uri $pagina -UseBasicParsing -TimeoutSec 5
    return $respuesta.StatusCode -ge 200 -and $respuesta.StatusCode -lt 500
  } catch {
    return $false
  }
}

function IniciarPrograma {
  if (ProcesosPrograma) { return }
  Anotar "Iniciando el programa."
  Start-Process -FilePath $node -ArgumentList "`"$backend\src\server.js`"" -WorkingDirectory $backend -WindowStyle Hidden
}

function DetenerPrograma {
  $procesos = @(ProcesosPrograma)
  foreach ($proceso in $procesos) {
    Anotar "Deteniendo el programa (pid $($proceso.ProcessId))."
    Stop-Process -Id $proceso.ProcessId -Force -ErrorAction SilentlyContinue
  }
  if ($procesos.Count) { Start-Sleep -Seconds 1 }
}

function AsegurarLaragon {
  if (-not (Procesos "laragon.exe" "C:\laragon")) {
    if (Test-Path $laragon) {
      Anotar "Laragon no esta en ejecucion. Lo inicio."
      Start-Process -FilePath $laragon
      Start-Sleep -Seconds 12
    } else {
      Anotar "No encontre laragon.exe."
    }
  }
  if (-not (Procesos "nginx.exe" "C:\laragon") -and (Test-Path "$nginxDir\nginx.exe")) {
    Anotar "Nginx de Laragon esta caido. Lo inicio."
    Start-Process -FilePath "$nginxDir\nginx.exe" -WorkingDirectory $nginxDir -WindowStyle Hidden
  }
  if (-not (Procesos "httpd.exe" "C:\laragon") -and (Test-Path $apache)) {
    Anotar "Apache de Laragon esta caido. Lo inicio."
    Start-Process -FilePath $apache -WorkingDirectory (Split-Path $apache) -WindowStyle Hidden
  }
  if (-not (PuertoAbierto 3306)) {
    Anotar "MySQL no responde en el puerto 3306. Intento levantarlo."
    Start-Process -FilePath "net.exe" -ArgumentList "start MySQL80" -WindowStyle Hidden -Wait
    Start-Sleep -Seconds 3
    if (-not (PuertoAbierto 3306) -and (Test-Path $mysql)) {
      Start-Process -FilePath $mysql -ArgumentList "--defaults-file=`"$mysqlIni`"" -WorkingDirectory (Split-Path $mysql) -WindowStyle Hidden
    }
  }
}

function VigilanteActivo {
  $yo = $PID
  @(Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe' OR Name = 'pwsh.exe'") | Where-Object {
    $_.ProcessId -ne $yo -and $_.CommandLine -match 'vigilar\.ps1' -and $_.CommandLine -notmatch '-Reiniciar'
  }
}

if ($Reiniciar) {
  DetenerPrograma
  AsegurarLaragon
  IniciarPrograma
  $activo = @(VigilanteActivo)
  if (-not $activo.Count) {
    Start-Process -FilePath "cmd.exe" -ArgumentList "/c `"$raiz\vigilar.bat`"" -WorkingDirectory $raiz -WindowStyle Minimized
    Anotar "Vigilante iniciado junto con el reinicio."
  }
  exit 0
}

if (@(VigilanteActivo).Count) {
  Anotar "Ya hay un vigilante en ejecucion."
  exit 0
}

Anotar "Vigilante en marcha."
$fallos = 0
while ($true) {
  AsegurarLaragon
  if (PaginaResponde) {
    $fallos = 0
  } else {
    $fallos++
    $vivos = @(ProcesosPrograma)
    if ($vivos.Count -and $fallos -ge 2) {
      Anotar "El programa no responde. Lo reinicio."
      DetenerPrograma
      $fallos = 0
    }
    IniciarPrograma
  }
  Start-Sleep -Seconds 15
}
