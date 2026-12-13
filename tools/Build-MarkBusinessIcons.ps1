param([string]$Showroom,[string]$Accounting)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
foreach($app in 'showroom','accounting'){
  $src=if($app -eq 'showroom'){$Showroom}else{$Accounting}
  if(!$src){continue}
  [IO.Directory]::CreateDirectory((Join-Path (Get-Location) $app))|Out-Null
  $flutter="flutter/mark$app"
  $img=[Drawing.Bitmap]::new($src)
  Write-Output "$app $($img.Width) x $($img.Height) $($img.PixelFormat) $($img.GetPixel(0,0).A)"
  # Allow a single alpha rounding unit on exported PNGs and check every corner.
  foreach($x in 0,($img.Width-1)){
    foreach($y in 0,($img.Height-1)){
      if($img.GetPixel($x,$y).A -gt 1){$img.Dispose(); throw 'Icon must be transparent'}
    }
  }
  # Drop near-invisible alpha quantization noise before the launcher resamples it.
  # Keep every other alpha value, including the antialiased contour.
  $bounds=[Drawing.Rectangle]::new(0,0,$img.Width,$img.Height)
  $bits=$img.LockBits($bounds,[Drawing.Imaging.ImageLockMode]::ReadWrite,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $normalized=$false
  try {
    if($bits.Stride -le 0){throw 'Unsupported bitmap row order'}
    $pixels=[byte[]]::new($bits.Stride*$bits.Height)
    [Runtime.InteropServices.Marshal]::Copy($bits.Scan0,$pixels,0,$pixels.Length)
    for($i=3;$i -lt $pixels.Length;$i+=4){
      if($pixels[$i] -eq 1){$pixels[$i]=0; $normalized=$true}
    }
    if($normalized){[Runtime.InteropServices.Marshal]::Copy($pixels,0,$bits.Scan0,$pixels.Length)}
  } finally {$img.UnlockBits($bits)}
  $master=Join-Path (Get-Location) "$app/mark.png"
  if([IO.Path]::GetFullPath($src) -ne $master){
    if($normalized){$img.Save($master,[Drawing.Imaging.ImageFormat]::Png)}
    else {Copy-Item -LiteralPath $src -Destination $master -Force}
  }
  function Write-AppIcon([int]$size,[string]$dest,[bool]$opaque){
    $format=if($opaque){[Drawing.Imaging.PixelFormat]::Format24bppRgb}else{[Drawing.Imaging.PixelFormat]::Format32bppArgb}
    $icon=[Drawing.Bitmap]::new($size,$size,$format)
    $draw=[Drawing.Graphics]::FromImage($icon)
    if($opaque){$draw.Clear([Drawing.Color]::FromArgb(245,246,248))}
    $draw.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $draw.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $factor=$size/[Math]::Max($img.Width,$img.Height)
    $w=[int]($img.Width*$factor); $h=[int]($img.Height*$factor)
    $draw.DrawImage($img,[int](($size-$w)/2),[int](($size-$h)/2),$w,$h)
    $icon.Save([IO.Path]::GetFullPath((Join-Path (Get-Location) $dest)),[Drawing.Imaging.ImageFormat]::Png)
    $draw.Dispose(); $icon.Dispose()
  }
  foreach($size in 180,192,512){Write-AppIcon $size "$app/icon-$size.png" $false}
  $folder="$flutter/ios/Runner/Assets.xcassets/AppIcon.appiconset"
  foreach($row in (Get-Content "$folder/Contents.json" -Raw | ConvertFrom-Json).images){
    $size=[double]::Parse($row.size.Split('x')[0],[Globalization.CultureInfo]::InvariantCulture)*[int]$row.scale.Substring(0,1)
    Write-AppIcon $size "$folder/$($row.filename)" $true
  }
  foreach($entry in @{mdpi=48;hdpi=72;xhdpi=96;xxhdpi=144;xxxhdpi=192}.GetEnumerator()){
    Write-AppIcon $entry.Value "$flutter/android/app/src/main/res/mipmap-$($entry.Key)/ic_launcher.png" $false
  }
  $img.Dispose()
}
