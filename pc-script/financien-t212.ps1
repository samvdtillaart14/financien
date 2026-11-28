<#
  Huishoudfinanciën: Trading 212 automatisch bijwerken (Windows PowerShell 5.1, niets extra nodig).

  Gebruik:
    .\financien-t212.ps1 -Instellen   eenmalig: sleutels en koppelcode invullen (worden versleuteld voor jouw Windows-account bewaard)
    .\financien-t212.ps1 -Plannen     elk uur en bij inloggen automatisch draaien (Taakplanner)
    .\financien-t212.ps1              nu één keer bijwerken
    .\financien-t212.ps1 -Stoppen     de geplande taak weghalen
    .\financien-t212.ps1 -Vergeten    alle opgeslagen sleutels van deze pc wissen

  Wat het doet: leest met je Trading 212-sleutel (alleen lezen) je account en posities, versleutelt de stand met de
  openbare sleutel uit de koppelcode en zet die in je eigen geheime Gist (bestand t212.enc.json). Alleen de app kan
  hem openen. Het script kent je sync-wachtwoord niet en kan je andere gegevens niet lezen.
#>
[CmdletBinding()]
param([switch]$Instellen, [switch]$Plannen, [switch]$Stoppen, [switch]$Vergeten, [switch]$Stil,
  # GitHub Actions: sleutels uit omgevingsvariabelen (T212_KEY, T212_SECRET, GIST_TOKEN, T212_KOPPELCODE),
  # en het logboek bevat nooit bedragen of posities (de logs van een openbare repo zijn openbaar).
  [switch]$CI,
  # Alleen voor testen: stand uit een JSON-bestand in plaats van Trading 212, koppelcode los, uitkomst naar een bestand in plaats van de Gist.
  [string]$TestStand, [string]$TestKoppelcode, [string]$TestUitvoer)

$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSVersion.Major -lt 6) { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 }
$Basis = $env:LOCALAPPDATA; if (-not $Basis) { $Basis = [IO.Path]::GetTempPath() }
$Map = Join-Path $Basis 'financien-t212'
$Config = Join-Path $Map 'config.xml'
$Log = Join-Path $Map 'log.txt'
$TaakNaam = 'Financien Trading 212 bijwerken'
$T212 = 'https://live.trading212.com/api/v0'
$GistBestand = 't212.enc.json'

function Schrijf([string]$tekst) {
  $regel = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $tekst
  if ($CI) { Write-Host $tekst; return }
  if (-not (Test-Path $Map)) { New-Item -ItemType Directory -Path $Map | Out-Null }
  Add-Content -Path $Log -Value $regel -Encoding UTF8
  if ((Get-Item $Log).Length -gt 200KB) { Get-Content $Log -Tail 500 | Set-Content $Log -Encoding UTF8 }
  if (-not $Stil) { Write-Host $tekst }
}
function NaarTekst([Security.SecureString]$s) {
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}
function B64u-Naar-Bytes([string]$s) {
  $s = $s.Replace('-', '+').Replace('_', '/'); switch ($s.Length % 4) { 2 { $s += '==' } 3 { $s += '=' } }
  [Convert]::FromBase64String($s)
}
function Lees-Koppelcode([string]$code) {
  $code = $code.Trim()
  if (-not $code.StartsWith('FT212.')) { throw 'Dit is geen koppelcode uit de app (die begint met FT212.).' }
  $j = [Text.Encoding]::UTF8.GetString((B64u-Naar-Bytes $code.Substring(6))) | ConvertFrom-Json
  if ($j.v -ne 1 -or -not $j.g -or -not $j.n -or -not $j.e) { throw 'De koppelcode is onvolledig.' }
  $j
}

# ---------- uitschakelen / wissen ----------
if ($Stoppen) {
  if (Get-ScheduledTask -TaskName $TaakNaam -ErrorAction SilentlyContinue) { Unregister-ScheduledTask -TaskName $TaakNaam -Confirm:$false; Write-Host 'Geplande taak verwijderd.' } else { Write-Host 'Er was geen geplande taak.' }
  return
}
if ($Vergeten) {
  if (Test-Path $Config) { Remove-Item $Config -Force; Write-Host 'Opgeslagen sleutels van deze pc gewist.' } else { Write-Host 'Er waren geen opgeslagen sleutels.' }
  Write-Host 'Trek de sleutel ook in bij Trading 212 (Instellingen > API) als je hem niet meer gebruikt.'
  return
}

# ---------- instellen ----------
if ($Instellen) {
  Write-Host ''
  Write-Host 'Trading 212: maak in de app een API-sleutel met ALLEEN leesrechten (Account data en Portfolio; geen Orders).'
  Write-Host 'Beperk hem als het kan tot het IP-adres van je thuisverbinding.'
  $key = NaarTekst (Read-Host 'Trading 212 API-sleutel (API key)' -AsSecureString)
  $secret = NaarTekst (Read-Host 'Trading 212 API-secret' -AsSecureString)
  Write-Host ''
  Write-Host 'GitHub: gebruik een token met alleen het recht Gists (lezen en schrijven), zoals in de app.'
  $gh = NaarTekst (Read-Host 'GitHub-token' -AsSecureString)
  Write-Host ''
  Write-Host 'Koppelcode: in de app via het tandwieltje > Trading 212 automatisch bijwerken > Koppelcode tonen.'
  $code = Read-Host 'Koppelcode (begint met FT212.)'
  $k = Lees-Koppelcode $code
  if (-not (Test-Path $Map)) { New-Item -ItemType Directory -Path $Map | Out-Null }
  # Export-Clixml beveiligt SecureStrings met Windows DPAPI: alleen jouw account op deze pc kan ze lezen.
  [pscustomobject]@{
    Key = ConvertTo-SecureString $key -AsPlainText -Force
    Secret = ConvertTo-SecureString $secret -AsPlainText -Force
    GitHub = ConvertTo-SecureString $gh -AsPlainText -Force
    Koppelcode = $code.Trim()
  } | Export-Clixml -Path $Config
  $key = $secret = $gh = $null
  Write-Host "Opgeslagen in $Config (versleuteld voor jouw Windows-account). Gist: $($k.g)"
  Write-Host 'Test nu één keer met:  .\financien-t212.ps1'
  return
}

# ---------- plannen ----------
if ($Plannen) {
  if (-not (Test-Path $Config)) { throw 'Draai eerst .\financien-t212.ps1 -Instellen' }
  $pad = $MyInvocation.MyCommand.Path
  $actie = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$pad`" -Stil"
  $elkUur = New-ScheduledTaskTrigger -Once -At (Get-Date).Date.AddHours((Get-Date).Hour + 1) -RepetitionInterval (New-TimeSpan -Hours 1)
  $inlog = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
  $inst = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
  $wie = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $TaakNaam -Action $actie -Trigger @($elkUur, $inlog) -Settings $inst -Principal $wie -Description 'Zet je Trading 212-stand versleuteld in je Gist voor de Huishoudfinanciën-app.' -Force | Out-Null
  Write-Host "Gepland: elk uur en bij inloggen (taak '$TaakNaam'). Logboek: $Log"
  return
}

# ---------- bijwerken ----------
if ($CI) {
  if (-not ($env:T212_KEY -and $env:T212_SECRET -and $env:GIST_TOKEN -and $env:T212_KOPPELCODE)) { Write-Host 'Niet ingesteld: zet T212_KEY, T212_SECRET, GIST_TOKEN en T212_KOPPELCODE bij Settings > Secrets and variables > Actions.'; exit 0 }
} elseif (-not $TestStand -and -not (Test-Path $Config)) { throw 'Draai eerst .\financien-t212.ps1 -Instellen' }
try {
 if ($TestStand) {
  $k = Lees-Koppelcode $TestKoppelcode
  $stand = Get-Content -Raw -Encoding UTF8 $TestStand | ConvertFrom-Json
  $posities = @($stand.posities)
 } else {
  if ($CI) {
    $c = [pscustomobject]@{ Key = (ConvertTo-SecureString $env:T212_KEY -AsPlainText -Force); Secret = (ConvertTo-SecureString $env:T212_SECRET -AsPlainText -Force); GitHub = (ConvertTo-SecureString $env:GIST_TOKEN -AsPlainText -Force); Koppelcode = $env:T212_KOPPELCODE }
  } else { $c = Import-Clixml -Path $Config }
  $k = Lees-Koppelcode $c.Koppelcode
  $auth = 'Basic ' + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes((NaarTekst $c.Key) + ':' + (NaarTekst $c.Secret)))
  $t212h = @{ Authorization = $auth; Accept = 'application/json' }
  function T212([string]$pad) {
    for ($poging = 0; ; $poging++) {
      try { return Invoke-RestMethod -Uri ($T212 + $pad) -Headers $t212h -Method Get -TimeoutSec 30 }
      catch {
        $code = $null; if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
        if ($code -eq 429 -and $poging -lt 3) { Start-Sleep -Seconds (6 * ($poging + 1)); continue }
        if ($code -eq 401) { throw 'Trading 212 weigert de sleutel (401). Klopt de sleutel en het secret? Draai -Instellen opnieuw.' }
        if ($code -eq 403) { throw "Trading 212: de sleutel mist een leesrecht voor $pad (403). Geef Account data en Portfolio." }
        throw
      }
    }
  }

  $sum = T212 '/equity/account/summary'
  Start-Sleep -Milliseconds 1100
  $pos = @(T212 '/equity/positions')

  # Pie-namen (optioneel; deze endpoints zijn bij Trading 212 'deprecated' en vragen het recht pies:read)
  $pieVan = @{}
  try {
    Start-Sleep -Milliseconds 1100
    foreach ($p in @(T212 '/equity/pies')) {
      Start-Sleep -Seconds 5
      $d = T212 "/equity/pies/$($p.id)"
      foreach ($i in @($d.instruments)) { if ($i.ticker) { $pieVan[$i.ticker] = $d.settings.name } }
    }
  } catch { Schrijf "Pies niet gelezen (geen probleem)." }

  $nl = [Globalization.CultureInfo]::GetCultureInfo('nl-NL')
  $posities = New-Object System.Collections.ArrayList
  foreach ($p in $pos) {
    $q = [double]$p.quantity; if ($q -le 0) { continue }
    $w = [double]$p.walletImpact.currentValue; $wi = [double]$p.walletImpact.unrealizedProfitLoss
    $naam = [string]$p.instrument.name; if (-not $naam) { $naam = [string]$p.instrument.ticker }
    $inPie = [double]$p.quantityInPies
    $pie = $pieVan[[string]$p.instrument.ticker]; if (-not $pie) { $pie = 'Pie' }
    $delen = @()
    if ($inPie -gt 0) { $delen += ,@($pie, $inPie) }
    if ($q - $inPie -gt 1e-9) { $delen += ,@($null, ($q - $inPie)) }
    foreach ($d in $delen) {
      $f = $d[1] / $q
      $st = $d[1].ToString('0.####', $nl)
      $r = [ordered]@{ naam = "$naam ($st st.)"; waarde = [math]::Round($w * $f, 2); winst = [math]::Round($wi * $f, 2) }
      if ($d[0]) { $r.pie = $d[0] }
      [void]$posities.Add([pscustomobject]$r)
    }
  }

  $inv = $sum.investments; $cash = $sum.cash
  $rendement = [double]$inv.unrealizedProfitLoss + [double]$inv.realizedProfitLoss
  $totaal = [double]$sum.totalValue
  $netto = $totaal - $rendement
  $nu = if ($CI) { [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, 'Europe/Amsterdam') } else { Get-Date }
  $stand = [ordered]@{
    datum = $nu.ToString('yyyy-MM-dd'); tijd = $nu.ToString('HH:mm'); valuta = [string]$sum.currency
    beleggingen = [math]::Round([double]$inv.currentValue, 2)
    spaargeld = [math]::Round([double]$cash.availableToTrade + [double]$cash.inPies, 2)
    posities = $posities
    account = [ordered]@{ waarde = [math]::Round($totaal, 2); rendement = [math]::Round($rendement, 2); rendement_pct = $(if ($netto -gt 0) { [math]::Round($rendement / $netto * 100, 2) } else { 0 }); netto_stortingen = [math]::Round($netto, 2) }
  }
 }
  $json = $stand | ConvertTo-Json -Depth 6 -Compress
  $plain = [Text.Encoding]::UTF8.GetBytes($json)

  # ---------- versleutelen: RSA-OAEP-SHA256 voor de sleutels, AES-256-CBC + HMAC-SHA256 voor de inhoud ----------
  $rnd = [Security.Cryptography.RandomNumberGenerator]::Create()
  $keys = New-Object byte[] 64; $rnd.GetBytes($keys)
  $iv = New-Object byte[] 16; $rnd.GetBytes($iv)
  $aes = [Security.Cryptography.Aes]::Create(); $aes.KeySize = 256; $aes.Mode = 'CBC'; $aes.Padding = 'PKCS7'
  $aes.Key = [byte[]]$keys[0..31]; $aes.IV = $iv
  $ct = $aes.CreateEncryptor().TransformFinalBlock($plain, 0, $plain.Length)
  $hmac = New-Object Security.Cryptography.HMACSHA256 (,[byte[]]$keys[32..63])
  $mac = $hmac.ComputeHash([byte[]]($iv + $ct))
  # Windows PowerShell 5.1 needs RSACng for OAEP-SHA256; PowerShell 7 (also on Linux) has it in RSA.Create().
  $rsa = if ($PSVersionTable.PSVersion.Major -lt 6) { New-Object Security.Cryptography.RSACng } else { [Security.Cryptography.RSA]::Create() }
  $par = New-Object Security.Cryptography.RSAParameters
  $par.Modulus = B64u-Naar-Bytes $k.n; $par.Exponent = B64u-Naar-Bytes $k.e
  $rsa.ImportParameters($par)
  $ek = $rsa.Encrypt($keys, [Security.Cryptography.RSAEncryptionPadding]::OaepSHA256)
  $at = [long]([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
  $box = [ordered]@{ v = 1; alg = 'RSA-OAEP-256+A256CBC-HS256'; at = $at; k = [Convert]::ToBase64String($ek); iv = [Convert]::ToBase64String($iv); ct = [Convert]::ToBase64String($ct); mac = [Convert]::ToBase64String($mac) }
  [Array]::Clear($keys, 0, $keys.Length)

  if ($TestUitvoer) { [IO.File]::WriteAllText($TestUitvoer, ($box | ConvertTo-Json -Compress)); Schrijf "Test: versleutelde stand weggeschreven naar $TestUitvoer"; return }
  # ---------- in de Gist zetten (alleen ons eigen bestand; de rest blijft staan) ----------
  $body = @{ files = @{ $GistBestand = @{ content = ($box | ConvertTo-Json -Compress) } } } | ConvertTo-Json -Depth 5 -Compress
  $ghh = @{ Authorization = 'Bearer ' + (NaarTekst $c.GitHub); Accept = 'application/vnd.github+json'; 'X-GitHub-Api-Version' = '2022-11-28'; 'User-Agent' = 'financien-t212' }
  try { Invoke-RestMethod -Uri "https://api.github.com/gists/$($k.g)" -Method Patch -Headers $ghh -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 30 | Out-Null }
  catch {
    $code = $null; if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    if ($code -eq 401) { throw 'GitHub-token ongeldig of verlopen. Draai -Instellen opnieuw.' }
    if ($code -eq 404) { throw 'Gist niet gevonden. Maak in de app een nieuwe koppelcode en draai -Instellen opnieuw.' }
    throw
  }
  if ($CI) { Schrijf ("Bijgewerkt om {0:HH:mm} UTC." -f (Get-Date).ToUniversalTime()) } else { Schrijf ("Bijgewerkt: {0} posities, beleggingen {1} {2}, cash {3}." -f $posities.Count, ([double]$stand.beleggingen).ToString('N2', $nl), $stand.valuta, ([double]$stand.spaargeld).ToString('N2', $nl)) }
} catch {
  Schrijf "FOUT: $($_.Exception.Message)"
  exit 1
}
