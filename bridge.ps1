param([Parameter(Mandatory=$true)][string]$Username)
$ErrorActionPreference = "Stop"
$Username = $Username.Trim().TrimStart("@")
$Backstage = "https://thaty-overlays-production.up.railway.app"
$Token = "Eqj0HNLRM9T_F6SA5GYnNI-VDWh7-VrdukqkmKh7CZt4wBBuytR4ImFm7whayJHe"
$Headers = @{ "x-event-token" = $Token }
$Supporters = @{}
$Likes = @{}
function Send-Backstage([string]$Path, $Body) {
  $json = $Body | ConvertTo-Json -Depth 12 -Compress
  Invoke-RestMethod -Uri ($Backstage + $Path) -Method Post -Headers $Headers -ContentType "application/json" -Body $json | Out-Null
}
function Publish-Ranks {
  $topSupporters = @($Supporters.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 3 | ForEach-Object { @{ name=$_.Key } })
  $topLikes = @($Likes.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 3 | ForEach-Object { @{ name=$_.Key; likes=[int]$_.Value } })
  Send-Backstage "/api/tiktok/event" @{ type="supporters"; top=$topSupporters }
  Send-Backstage "/api/tiktok/event" @{ type="likes"; top=$topLikes }
}
$state = Invoke-RestMethod -Uri ($Backstage + "/api/state")
$totalDiamonds = [double]$state.diamonds.total
$dailyDiamonds = [double]$state.dailyGoal.total
Write-Host "Base carregada: $totalDiamonds diamantes. Iniciando ponte local..." -ForegroundColor Cyan
while ($true) {
  $ws = [System.Net.WebSockets.ClientWebSocket]::new()
  try {
    $encoded = [Uri]::EscapeDataString($Username)
    $uri = [Uri]("ws://127.0.0.1:8080/ws?username=$encoded&replay=1")
    $ws.ConnectAsync($uri,[Threading.CancellationToken]::None).GetAwaiter().GetResult()
    Send-Backstage "/api/tiktok/local-status" @{ username=$Username; connected=$true }
    Write-Host "Conectado ao TikLive local. Aguardando presentes e curtidas..." -ForegroundColor Green
    while ($ws.State -eq [System.Net.WebSockets.WebSocketState]::Open) {
      $buffer = New-Object byte[] 16384
      $builder = [System.Text.StringBuilder]::new()
      do {
        $segment = [ArraySegment[byte]]::new($buffer)
        $result = $ws.ReceiveAsync($segment,[Threading.CancellationToken]::None).GetAwaiter().GetResult()
        if ($result.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) { break }
        [void]$builder.Append([System.Text.Encoding]::UTF8.GetString($buffer,0,$result.Count))
      } while (-not $result.EndOfMessage)
      if ($result.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) { break }
      $packet = $builder.ToString() | ConvertFrom-Json
      if ($packet.type -eq "status") {
        $isLive = $packet.status.state -eq "live"
        Send-Backstage "/api/tiktok/local-status" @{ username=$Username; connected=$isLive }
        continue
      }
      if ($packet.type -ne "event") { continue }
      $event = $packet.event
      $name = [string]$event.user.nickname
      if (-not $name) { $name = [string]$event.user.uniqueId }
      if (-not $name) { $name = "Pessoa" }
      if ($event.type -eq "gift" -and -not $event.streaking) {
        $amount = [double]$event.totalDiamonds
        if (-not $amount) { $amount = [double]$event.diamondCount * [Math]::Max(1,[double]$event.repeatCount) }
        if ($amount -gt 0) {
          $totalDiamonds += $amount; $dailyDiamonds += $amount
          $Supporters[$name] = [double]($Supporters[$name]) + $amount
          Send-Backstage "/api/tiktok/event" @{ type="diamonds"; total=$totalDiamonds; dailyTotal=$dailyDiamonds }
          Publish-Ranks
          Write-Host "Presente de $name : +$amount diamantes" -ForegroundColor Yellow
        }
      } elseif ($event.type -eq "like") {
        $amount = [double]$event.likeCount
        if ($amount -lt 1) { $amount = 1 }
        $Likes[$name] = [double]($Likes[$name]) + $amount
        Publish-Ranks
      } elseif ($event.type -eq "streamEnd") {
        Send-Backstage "/api/tiktok/local-status" @{ username=$Username; connected=$false }
      }
    }
  } catch {
    Write-Host ("Ponte aguardando/reconectando: " + $_.Exception.Message) -ForegroundColor DarkYellow
  } finally {
    try { $ws.Dispose() } catch {}
    try { Send-Backstage "/api/tiktok/local-status" @{ username=$Username; connected=$false } } catch {}
  }
  Write-Host "Tentando novamente em 5 segundos..." -ForegroundColor DarkYellow
  Start-Sleep -Seconds 5
}
