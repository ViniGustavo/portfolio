# Servidor estático mínimo para visualizar a página (http://localhost:5173)
$root = $PSScriptRoot
$listener = New-Object System.Net.HttpListener
$port = $(if ($env:PORT) { $env:PORT } else { 5173 })
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Write-Host "Servindo em http://localhost:$port"
$types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css'; '.js'='text/javascript'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.webp'='image/webp'; '.jsx'='text/plain; charset=utf-8'; '.glb'='model/gltf-binary' }
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
  if ($path -eq '') { $path = 'index.html' }
  $file = Join-Path $root $path
  if (Test-Path $file -PathType Leaf) {
    $bytes = [IO.File]::ReadAllBytes($file)
    $ext = [IO.Path]::GetExtension($file)
    $ctx.Response.ContentType = $(if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' })
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  } else {
    $ctx.Response.StatusCode = 404
  }
  $ctx.Response.Close()
}
