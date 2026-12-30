# engram-365 for Windows (PowerShell). ASCII only: Windows PowerShell 5.1 misreads UTF-8 without BOM.
#   irm https://raw.githubusercontent.com/Ri4ards2006/engram-365/main/scripts/install.ps1 | iex
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    $base = if ($env:ENGRAM_URL) { $env:ENGRAM_URL } else { 'https://github.com/Ri4ards2006/engram-365/releases/latest/download' }
    # PROCESSOR_ARCHITEW6432 is set when a 32-bit shell runs on 64-bit Windows.
    $cpu = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
    $arch = switch ($cpu) { 'AMD64' { 'amd64' } 'ARM64' { 'arm64' } default { throw "Nicht unterstuetzt: $cpu" } }
    $file = "engram_windows_$arch.zip"
    $dir = Join-Path $env:LOCALAPPDATA 'Programs\engram-365'
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid())
    New-Item -ItemType Directory $tmp | Out-Null
    try {
        Write-Host "Lade $file"
        Invoke-WebRequest -UseBasicParsing "$base/$file" -OutFile "$tmp\$file"
        Invoke-WebRequest -UseBasicParsing "$base/checksums.txt" -OutFile "$tmp\checksums.txt"
        $line = Get-Content "$tmp\checksums.txt" | Where-Object { $_.EndsWith("  $file") }
        $got = (Get-FileHash "$tmp\$file" -Algorithm SHA256).Hash
        if (-not $line -or $line.Split(' ')[0] -ne $got) { throw 'Pruefsumme stimmt nicht, Abbruch.' }

        Expand-Archive "$tmp\$file" "$tmp\out"
        New-Item -ItemType Directory -Force $dir | Out-Null
        try { Copy-Item "$tmp\out\engram.exe" $dir -Force }
        catch { throw 'engram laeuft noch. Bitte erst beenden, dann erneut installieren.' }
    }
    finally { Remove-Item -Recurse -Force $tmp }

    $path = [Environment]::GetEnvironmentVariable('Path', 'User')
    if (($path -split ';') -notcontains $dir) {
        [Environment]::SetEnvironmentVariable('Path', (@($path, $dir) | Where-Object { $_ }) -join ';', 'User')
    }
    if (($env:Path -split ';') -notcontains $dir) { $env:Path += ";$dir" }

    $link = Join-Path ([Environment]::GetFolderPath('Programs')) 'engram-365.lnk'
    $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
    $shortcut.TargetPath = "$dir\engram.exe"
    $shortcut.Save()

    Write-Host "Installiert: $(& "$dir\engram.exe" -version)"
    Write-Host 'Starten mit: engram (oder ueber das Startmenue)'
}
