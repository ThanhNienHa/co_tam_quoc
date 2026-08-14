param(
    [string]$Node = 'C:\Program Files\nodejs\node.exe',
    [string]$Tsc = 'C:\ProgramData\cocos\editors\Creator\3.8.8\resources\app.asar.unpacked\node_modules\typescript\lib\tsc.js',
    [string]$Project = (Join-Path $PSScriptRoot '..\tsconfig.json')
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $Node)) {
    throw "Khong tim thay Node.js: $Node"
}
if (-not (Test-Path -LiteralPath $Tsc)) {
    throw "Khong tim thay TypeScript cua Cocos Creator 3.8.8: $Tsc"
}
if (-not (Test-Path -LiteralPath $Project)) {
    throw "Khong tim thay tsconfig: $Project"
}

& $Node $Tsc --project $Project --noEmit
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

Write-Output "Cocos TypeScript diagnostics passed: $Project"
