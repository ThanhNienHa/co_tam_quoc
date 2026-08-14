param(
    [Parameter(Mandatory = $true)]
    [string]$BuildDataRoot,
    [string]$RecoveredRoot = (Join-Path $PSScriptRoot '..\recovered-runtime')
)

$source = (Resolve-Path -LiteralPath $RecoveredRoot).Path
$destination = Join-Path (Resolve-Path -LiteralPath $BuildDataRoot).Path 'assets'
New-Item -ItemType Directory -Path $destination -Force | Out-Null

foreach ($bundle in Get-ChildItem -LiteralPath $source -Directory) {
    $target = Join-Path $destination $bundle.Name
    New-Item -ItemType Directory -Path $target -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $bundle.FullName '*') -Destination $target -Recurse -Force
}

Write-Host "Recovered runtime bundles synced to $destination"
