$ErrorActionPreference = 'Stop'
$root = 'D:\EducationalData\project-show\cool-coding\godzilla-ds41f'
$build = Join-Path $root '.build'
$three = 'D:\EducationalData\project-show\cool-coding\gardon-glm53f\vendor\three-r160.global.min.js'

$threeSrc = [System.IO.File]::ReadAllText($three)

$parts = @('p1_core.js','p2_mecha.js','p3_kaiju.js','p4_fx.js')
$js = ''
foreach ($p in $parts) {
  $js += "`n/* ---------- " + $p + " ---------- */`n"
  $js += [System.IO.File]::ReadAllText((Join-Path $build $p))
}

$head = @'
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>暴风雨海面 · 危险流浪者大战哥斯拉</title>
<style>
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    overflow: hidden;
    background: #070d15;
    -webkit-tap-highlight-color: transparent;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: grab;
  }
  canvas:active { cursor: grabbing; }
</style>
</head>
<body>
<!-- three.js r160 (inlined) -->
<script>
'@

$mid = @'
</script>
<script>
'@

$tail = @'
</script>
</body>
</html>
'@

$out = $head + $threeSrc + $mid + "`n(function () {`n'use strict';`n" + $js + "`n})();`n" + $tail
$dest = Join-Path $root 'index.html'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($dest, $out, $utf8)

Write-Output ("built: " + $dest)
Write-Output ("size: " + [Math]::Round((Get-Item $dest).Length / 1024, 1) + " KB")
