param(
    [string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function New-RoundedPath([float]$X, [float]$Y, [float]$Width, [float]$Height, [float]$Radius) {
    $path = [Drawing.Drawing2D.GraphicsPath]::new()
    $diameter = $Radius * 2
    $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
    $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
    $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
    $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
    $path.CloseFigure()
    return $path
}

function Draw-ImageWithAlpha(
    [Drawing.Graphics]$Graphics,
    [Drawing.Image]$Image,
    [Drawing.Rectangle]$Destination,
    [Drawing.Rectangle]$Source,
    [float]$Alpha
) {
    $attributes = [Drawing.Imaging.ImageAttributes]::new()
    $matrix = [Drawing.Imaging.ColorMatrix]::new()
    $matrix.Matrix33 = $Alpha
    $attributes.SetColorMatrix($matrix)
    $Graphics.DrawImage($Image, $Destination, $Source.X, $Source.Y, $Source.Width, $Source.Height, [Drawing.GraphicsUnit]::Pixel, $attributes)
    $attributes.Dispose()
}

$sourceRoot = Join-Path $ProjectRoot 'assets\resources\ui\recovered'
$outputRoot = Join-Path $ProjectRoot 'assets\resources\ui'
$backdropPath = Join-Path $sourceRoot 'BattleBackdrop.png'
$versusPath = Join-Path $sourceRoot 'BattleVersus.png'
$outputPath = Join-Path $outputRoot 'BattleBoardPhone.png'
$manifestPath = Join-Path $outputRoot 'battle-board-source.json'

$width = 630
$height = 810
$cellSize = 90
$bitmap = [Drawing.Bitmap]::new($width, $height, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality

try {
    $baseBrush = [Drawing.Drawing2D.LinearGradientBrush]::new(
        [Drawing.Rectangle]::new(0, 0, $width, $height),
        [Drawing.Color]::FromArgb(255, 11, 34, 55),
        [Drawing.Color]::FromArgb(255, 4, 12, 22),
        90.0
    )
    $graphics.FillRectangle($baseBrush, 0, 0, $width, $height)
    $baseBrush.Dispose()

    $backdrop = [Drawing.Image]::FromFile($backdropPath)
    try {
        for ($y = 0; $y -lt $height; $y += 420) {
            for ($x = 0; $x -lt $width; $x += 180) {
                Draw-ImageWithAlpha $graphics $backdrop ([Drawing.Rectangle]::new($x, $y, 180, 420)) ([Drawing.Rectangle]::new(0, 0, $backdrop.Width, $backdrop.Height)) 0.18
            }
        }
    }
    finally {
        $backdrop.Dispose()
    }

    $versus = [Drawing.Bitmap]::new($versusPath)
    try {
        $versus.RotateFlip([Drawing.RotateFlipType]::RotateNoneFlipX)
        $sourceWidth = [Math]::Round($width * $versus.Height / $height)
        $sourceX = [Math]::Round(($versus.Width - $sourceWidth) / 2)
        Draw-ImageWithAlpha $graphics $versus ([Drawing.Rectangle]::new(0, 0, $width, $height)) ([Drawing.Rectangle]::new($sourceX, 0, $sourceWidth, $versus.Height)) 0.64
    }
    finally {
        $versus.Dispose()
    }

    $veil = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(76, 0, 9, 18))
    $graphics.FillRectangle($veil, 0, 0, $width, $height)
    $veil.Dispose()

    $random = [Random]::new(7319)
    for ($index = 0; $index -lt 80; $index += 1) {
        $sparkX = $random.Next(8, $width - 8)
        $sparkY = $random.Next(8, $height - 8)
        $sparkRadius = $random.Next(1, 4)
        $sparkColor = if ($sparkX -lt $width / 2) {
            [Drawing.Color]::FromArgb($random.Next(14, 36), 86, 203, 255)
        }
        else {
            [Drawing.Color]::FromArgb($random.Next(14, 36), 255, 91, 123)
        }
        $sparkBrush = [Drawing.SolidBrush]::new($sparkColor)
        $graphics.FillEllipse($sparkBrush, $sparkX - $sparkRadius, $sparkY - $sparkRadius, $sparkRadius * 2, $sparkRadius * 2)
        $sparkBrush.Dispose()
    }

    for ($row = 0; $row -lt 9; $row += 1) {
        for ($column = 0; $column -lt 7; $column += 1) {
            $x = $column * $cellSize + 3
            $y = $row * $cellSize + 3
            $alternate = (($row + $column) % 2) -eq 0
            if ($column -le 1) {
                $fill = if ($alternate) { [Drawing.Color]::FromArgb(44, 31, 126, 194) } else { [Drawing.Color]::FromArgb(35, 13, 88, 153) }
                $stroke = [Drawing.Color]::FromArgb(92, 86, 195, 255)
            }
            elseif ($column -ge 5) {
                $fill = if ($alternate) { [Drawing.Color]::FromArgb(44, 165, 40, 67) } else { [Drawing.Color]::FromArgb(35, 119, 28, 51) }
                $stroke = [Drawing.Color]::FromArgb(92, 255, 102, 132)
            }
            else {
                $fill = if ($alternate) { [Drawing.Color]::FromArgb(30, 48, 73, 91) } else { [Drawing.Color]::FromArgb(24, 18, 38, 55) }
                $stroke = [Drawing.Color]::FromArgb(52, 169, 203, 225)
            }
            $tilePath = New-RoundedPath $x $y 84 84 10
            $tileBrush = [Drawing.SolidBrush]::new($fill)
            $tilePen = [Drawing.Pen]::new($stroke, 1.4)
            $graphics.FillPath($tileBrush, $tilePath)
            $graphics.DrawPath($tilePen, $tilePath)
            $tilePen.Dispose()
            $tileBrush.Dispose()
            $tilePath.Dispose()
        }
    }

    $riverBrush = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(38, 76, 222, 238))
    $riverPoints = [Drawing.Point[]]@(
        [Drawing.Point]::new(286, 0),
        [Drawing.Point]::new(353, 0),
        [Drawing.Point]::new(337, 188),
        [Drawing.Point]::new(363, 392),
        [Drawing.Point]::new(325, 590),
        [Drawing.Point]::new(344, 810),
        [Drawing.Point]::new(278, 810),
        [Drawing.Point]::new(295, 602),
        [Drawing.Point]::new(270, 398),
        [Drawing.Point]::new(304, 191)
    )
    $graphics.FillPolygon($riverBrush, $riverPoints)
    $riverBrush.Dispose()

    $lanePen = [Drawing.Pen]::new([Drawing.Color]::FromArgb(105, 255, 207, 79), 2.0)
    foreach ($laneY in @(225, 495, 765)) {
        $graphics.DrawLine($lanePen, 9, $laneY, $width - 9, $laneY)
    }
    $lanePen.Dispose()

    $blueEdge = [Drawing.Pen]::new([Drawing.Color]::FromArgb(190, 70, 191, 255), 5.0)
    $redEdge = [Drawing.Pen]::new([Drawing.Color]::FromArgb(190, 255, 81, 111), 5.0)
    $graphics.DrawLine($blueEdge, 3, 18, 3, $height - 18)
    $graphics.DrawLine($redEdge, $width - 4, 18, $width - 4, $height - 18)
    $blueEdge.Dispose()
    $redEdge.Dispose()

    $bitmap.Save($outputPath, [Drawing.Imaging.ImageFormat]::Png)
}
finally {
    $graphics.Dispose()
    $bitmap.Dispose()
}

$manifest = [ordered]@{
    key = 'phone-board'
    file = 'assets/resources/ui/BattleBoardPhone.png'
    width = $width
    height = $height
    sources = @(
        'assets/resources/ui/recovered/BattleBackdrop.png',
        'assets/resources/ui/recovered/BattleVersus.png'
    )
    note = 'Derived portrait board texture composed only from recovered APK UI artwork.'
}
[IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 5), [Text.UTF8Encoding]::new($false))
Write-Output ($manifest | ConvertTo-Json -Depth 5)
