param(
    [string]$Creator = 'C:\ProgramData\cocos\editors\Creator\3.8.8\CocosCreator.exe',
    [string]$BuildPath = (Join-Path $PSScriptRoot '..\build-windows-release')
)

$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$resolvedBuild = if ([IO.Path]::IsPathRooted($BuildPath)) {
    [IO.Path]::GetFullPath($BuildPath)
} else {
    [IO.Path]::GetFullPath((Join-Path $project $BuildPath))
}
$logPath = Join-Path $project 'temp\build-windows.log'
$configPath = Join-Path $PSScriptRoot 'windows-build-config.json'
New-Item -ItemType Directory -Path (Split-Path -Parent $resolvedBuild) -Force | Out-Null
New-Item -ItemType Directory -Path (Split-Path -Parent $logPath) -Force | Out-Null

if (-not (Test-Path -LiteralPath $Creator)) {
    throw "Khong tim thay Cocos Creator: $Creator"
}
if (-not (Test-Path -LiteralPath $configPath)) {
    throw "Khong tim thay profile Windows: $configPath"
}

$buildStarted = Get-Date
$args = @(
    '--project', $project,
    '--build', "configPath=$configPath;buildPath=$resolvedBuild"
)

Write-Host "Dang build Song Phe Windows x64..."
Write-Host "Project: $project"
Write-Host "Output:  $resolvedBuild"
& $Creator @args 2>&1 | Tee-Object -FilePath $logPath
$exitCode = $LASTEXITCODE
if ($exitCode -ne 36) {
    Write-Warning "Cocos tra ve ma $exitCode. Xem log: $logPath"
    exit $exitCode
}

$compileConfig = Get-ChildItem -LiteralPath $resolvedBuild -Filter 'cocos.compile.config.json' -File -Recurse -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
$runtimeBinary = Get-ChildItem -LiteralPath $resolvedBuild -Filter 'song-phe-chien-truong-binh-luan.exe' -File -Recurse -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
if (-not $compileConfig -or -not $runtimeBinary -or $compileConfig.LastWriteTime -lt $buildStarted -or $runtimeBinary.LastWriteTime -lt $buildStarted) {
    throw "Cocos khong tao duoc binary Windows moi; kiem tra $logPath"
}
$compiled = Get-Content -Raw -LiteralPath $compileConfig.FullName | ConvertFrom-Json
if ($compiled.platform -ne 'windows' -or $compiled.packages.windows.targetPlatform -ne 'x64') {
    throw "Build output khong phai Windows x64: $($compileConfig.FullName)"
}

Write-Host "Build Windows thanh cong: $resolvedBuild"
