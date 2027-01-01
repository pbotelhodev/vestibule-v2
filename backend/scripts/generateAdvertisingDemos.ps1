# Generate original branded house-ad PNGs using Windows GDI+.
# No downloaded assets or data. Every output explicitly states demonstration.
param([string]$OutputDirectory=(Join-Path $PSScriptRoot 'advertising-demo-assets'))
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $OutputDirectory|Out-Null
function C([string]$hex){[Drawing.ColorTranslator]::FromHtml($hex)}
function Brush([string]$hex){[Drawing.SolidBrush]::new((C $hex))}
function Rounded($g,[float]$x,[float]$y,[float]$w,[float]$h,[float]$radius,[string]$color){
 $path=[Drawing.Drawing2D.GraphicsPath]::new();$d=2*$radius
 $path.AddArc($x,$y,$d,$d,180,90);$path.AddArc($x+$w-$d,$y,$d,$d,270,90);$path.AddArc($x+$w-$d,$y+$h-$d,$d,$d,0,90);$path.AddArc($x,$y+$h-$d,$d,$d,90,90);$path.CloseFigure()
 $b=Brush $color;$g.FillPath($b,$path);$b.Dispose();$path.Dispose()
}
function Text($g,[string]$value,[float]$x,[float]$y,[float]$size,[string]$color,[bool]$bold=$false){
 $font=[Drawing.Font]::new('Segoe UI',$size, $(if($bold){[Drawing.FontStyle]::Bold}else{[Drawing.FontStyle]::Regular}),[Drawing.GraphicsUnit]::Pixel)
 $b=Brush $color;$g.DrawString($value,$font,$b,$x,$y);$font.Dispose();$b.Dispose()
}
$ads=@(
 @{slug='pro';from='#10234F';to='#314D92';accent='#B7DBFF';pale='#EFF6FF';highlight='#3979E4';tag='VESTIBULE PRO';headline=@('Mais simulados.','Mais direção.');body=@('Simulados distintos e','análise por matéria.');cta='Conheça o Pro';card1='Catálogo de simulados';card2='Desempenho por matéria';card3='Estude com direção'},
 @{slug='premium';from='#073D3B';to='#087E76';accent='#9DF7DB';pale='#EAFBF5';highlight='#19AB92';tag='VESTIBULE PREMIUM';headline=@('Refaça. Revise.','Evolua.');body=@('Prática de redação e liberdade','para repetir simulados.');cta='Conheça o Premium';card1='Refazer simulados';card2='Prática de redação';card3='Revisão de questões'},
 @{slug='institucional';from='#252143';to='#4A3E74';accent='#DCCBFF';pale='#F7F1FF';highlight='#8B6CDB';tag='VESTIBULE INSTITUCIONAL';headline=@('A escola em','um só ambiente.');body=@('Organize avaliações e','acompanhe suas turmas.');cta='Conheça as soluções';card1='Equipe pedagógica';card2='Avaliações e simulados';card3='Relatórios institucionais'}
)
foreach($ad in $ads){
 $bitmap=[Drawing.Bitmap]::new(1280,720,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
 $g=[Drawing.Graphics]::FromImage($bitmap);$g.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias;$g.TextRenderingHint=[Drawing.Text.TextRenderingHint]::AntiAliasGridFit
 $gradient=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,1280,720),(C $ad.from),(C $ad.to),[single]30);$g.FillRectangle($gradient,0,0,1280,720);$gradient.Dispose()
 # Abstract circles as subtle original pattern.
 $pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb(35,255,255,255),2);foreach($r in @(300,380,460,540)){ $g.DrawEllipse($pen,960-$r,240-$r,$r*2,$r*2) };$pen.Dispose()
 Rounded $g 60 46 15 38 7 $ad.accent;Text $g 'Vestibule' 86 42 34 '#FFFFFF' $true
 Rounded $g 804 42 414 44 22 '#24334D';Text $g 'PUBLICIDADE  |  DEMONSTRAÇÃO' 825 52 21 '#FFFFFF' $true
 Text $g $ad.tag 60 145 22 $ad.accent $true
 Text $g $ad.headline[0] 58 206 62 '#FFFFFF' $true
 Text $g $ad.headline[1] 58 280 62 '#FFFFFF' $true
 Text $g $ad.body[0] 60 390 31 '#FFFFFF';Text $g $ad.body[1] 60 433 31 '#FFFFFF'
 Rounded $g 60 540 350 80 22 '#FFFFFF';Text $g $ad.cta 80 561 30 $ad.from $true
 Text $g 'vestibule.com.br' 60 655 20 $ad.accent
 # Illustration inspired by dashboard cards; not a representation of actual user data.
 Rounded $g 756 185 466 410 32 '#FFFFFF'
 Text $g 'Ambiente de estudos' 785 217 27 $ad.from $true
 Rounded $g 786 275 406 75 17 $ad.pale;Rounded $g 803 291 44 44 12 $ad.highlight;Text $g '✓' 814 295 26 '#FFFFFF' $true;Text $g $ad.card1 864 297 23 $ad.from $true
 Rounded $g 786 366 406 75 17 $ad.pale;Rounded $g 803 382 44 44 12 $ad.highlight;Text $g '✓' 814 386 26 '#FFFFFF' $true;Text $g $ad.card2 864 388 23 $ad.from $true
 Rounded $g 786 457 406 75 17 $ad.pale;Rounded $g 803 473 44 44 12 $ad.highlight;Text $g '✓' 814 477 26 '#FFFFFF' $true;Text $g $ad.card3 864 479 23 $ad.from $true
 Text $g 'Ilustração da plataforma' 786 557 18 '#64748B'
 $bitmap.Save((Join-Path $OutputDirectory ($ad.slug+'.png')),[Drawing.Imaging.ImageFormat]::Png);$g.Dispose();$bitmap.Dispose()
}
