param(
    [string]$Creator = 'C:\ProgramData\cocos\editors\Creator\3.8.8\CocosCreator.exe',
    [string]$BuildPath = (Join-Path $PSScriptRoot '..\build\web-desktop')
)

$project = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$resolvedBuild = if ([IO.Path]::IsPathRooted($BuildPath)) {
    [IO.Path]::GetFullPath($BuildPath)
} else {
    [IO.Path]::GetFullPath((Join-Path $project $BuildPath))
}
$logPath = Join-Path $project 'temp\build-web.log'
$configPath = Join-Path $PSScriptRoot 'web-build-config.json'
New-Item -ItemType Directory -Path (Split-Path -Parent $resolvedBuild) -Force | Out-Null
New-Item -ItemType Directory -Path (Split-Path -Parent $logPath) -Force | Out-Null

if (-not (Test-Path -LiteralPath $Creator)) {
    throw "Không tìm thấy Cocos Creator: $Creator"
}

$args = @(
    '--project', $project,
    '--build', "configPath=$configPath;buildPath=$resolvedBuild"
)

Write-Host "Đang build Song Phe Web Desktop..."
Write-Host "Project: $project"
Write-Host "Output:  $resolvedBuild"
& $Creator @args 2>&1 | Tee-Object -FilePath $logPath
$exitCode = $LASTEXITCODE
if ($exitCode -ne 36) {
    Write-Warning "Cocos trả mã $exitCode. Xem log: $logPath"
    exit $exitCode
}

Write-Host "Build thành công: $resolvedBuild"
