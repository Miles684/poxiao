$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$zip = Join-Path $root 'release\Dawn-1.0.0-Windows-x64.zip'
$readme = Join-Path $root 'README.md'

if (-not (Test-Path -LiteralPath $zip)) {
    throw "Client archive not found: $zip"
}

$installDir = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'DawnStudio'
$desktop = [Environment]::GetFolderPath('Desktop')
$programs = Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs'
$appName = "$([char]0x7834)$([char]0x6653)"
$exe = Join-Path $installDir 'Dawn.exe'
$desktopShortcut = Join-Path $desktop ($appName + '.lnk')
$startShortcut = Join-Path $programs ($appName + '.lnk')

Write-Host "Installing to: $installDir"
if (Test-Path -LiteralPath $installDir) {
    Remove-Item -LiteralPath $installDir -Recurse -Force
}
New-Item -ItemType Directory -Path $installDir -Force | Out-Null

Write-Host "Extracting client files..."
Expand-Archive -LiteralPath $zip -DestinationPath $installDir -Force

if (-not (Test-Path -LiteralPath $exe)) {
    throw "Extraction failed: Dawn.exe was not found"
}
Copy-Item -LiteralPath $readme -Destination (Join-Path $installDir 'README.md') -Force

$shell = New-Object -ComObject WScript.Shell
foreach ($shortcutPath in @($desktopShortcut, $startShortcut)) {
    $shortcut = $shell.CreateShortcut($shortcutPath)
    $shortcut.TargetPath = $exe
    $shortcut.WorkingDirectory = $installDir
    $shortcut.IconLocation = "$exe,0"
    $shortcut.Description = 'Dawn Studio - AI screenplay and storyboard desktop client'
    $shortcut.Save()
}

$size = (Get-ChildItem -LiteralPath $installDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
Write-Host "Installed executable: $exe"
Write-Host "Desktop shortcut: $desktopShortcut"
Write-Host "Start menu shortcut: $startShortcut"
Write-Host ("Installed size: {0:N1} MB" -f ($size / 1MB))
Write-Host "Desktop shortcut target: $($shell.CreateShortcut($desktopShortcut).TargetPath)"
