[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string]$Executable,
    [string]$OutputDirectory
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$project = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $project 'package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$') {
    throw 'Expected a release version in package.json.'
}
$binary = Get-Item -LiteralPath $Executable
if ($binary.Name -ne 'KuroCatXP.exe' -or $binary.VersionInfo.ProductVersion -ne $version) {
    throw "Expected KuroCatXP.exe version $version."
}
$reader = [IO.BinaryReader]::new([IO.File]::OpenRead($binary.FullName))
try {
    $reader.BaseStream.Position = 0x3c
    $peOffset = $reader.ReadUInt32()
    $reader.BaseStream.Position = $peOffset
    if ($reader.ReadUInt32() -ne 0x4550 -or $reader.ReadUInt16() -ne 0x8664) {
        throw 'Expected an x64 Windows executable.'
    }
} finally {
    $reader.Dispose()
}

if (!$OutputDirectory) { $OutputDirectory = Join-Path $project 'release-output' }
$output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
[void][IO.Directory]::CreateDirectory($output)
$name = "KuroCat-XP-v$version-windows-x64"
$zipPath = Join-Path $output ($name + '.zip')
$checksumPath = $zipPath + '.sha256'
if ((Test-Path -LiteralPath $zipPath) -or (Test-Path -LiteralPath $checksumPath)) {
    throw "Release output for $name already exists. Choose a new output directory or version."
}

$id = [Guid]::NewGuid().ToString('N')
$temporaryZip = Join-Path $output ('.' + $id + '.zip.tmp')
$temporaryDigest = Join-Path $output ('.' + $id + '.sha256.tmp')
$noticeFile = Join-Path ([IO.Path]::GetTempPath()) ('kurocat-xp-notices-' + $id + '.txt')

try {
    & node (Join-Path $PSScriptRoot 'collect-windows-notices.mjs') $noticeFile
    if ($LASTEXITCODE -ne 0) { throw 'Dependency notice generation failed.' }

    $zip = [IO.Compression.ZipFile]::Open($temporaryZip, [IO.Compression.ZipArchiveMode]::Create)
    try {
        $files = [ordered]@{
            'KuroCatXP.exe' = $binary.FullName
            'LICENSE' = Join-Path $project 'LICENSE'
            'LICENSE-BigFish.txt' = Join-Path $project 'src/assets/dafeiyu/LICENSE-MIT.txt'
            'THIRD-PARTY-NOTICES.txt' = $noticeFile
        }
        foreach ($entry in $files.GetEnumerator()) {
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $zip, $entry.Value, "$name/$($entry.Key)", [IO.Compression.CompressionLevel]::Optimal)
        }
        $writer = [IO.StreamWriter]::new($zip.CreateEntry("$name/README.txt").Open(), [Text.UTF8Encoding]::new($false))
        try {
            $writer.Write(@"
KuroCat XP v$version
Windows 10/11 x64 portable test build

完整解压后，运行 KuroCatXP.exe。运行需要 Microsoft Edge WebView2 Runtime。
等级和经验条显示在小猫头顶。经验保存在 %APPDATA%\kuro-cat-xp\experience.json。

本测试包的代码签名状态为未签名。可使用同名 .sha256 文件核对下载的 ZIP。

KuroCat XP 是 KuroCat v5.1.9 的社区分支。
原项目：https://github.com/qianyiai/KuroCat
原作者：@qianyiai 与 KuroCat Contributors

项目采用 MIT 协议，详见 LICENSE。
素材和依赖许可见 LICENSE-BigFish.txt 与 THIRD-PARTY-NOTICES.txt。
"@)
        } finally {
            $writer.Dispose()
        }
    } finally {
        $zip.Dispose()
    }

    $digest = (Get-FileHash -LiteralPath $temporaryZip -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText($temporaryDigest, "$digest  $name.zip" + [Environment]::NewLine, [Text.Encoding]::ASCII)
    [IO.File]::Move($temporaryZip, $zipPath)
    try {
        [IO.File]::Move($temporaryDigest, $checksumPath)
    } catch {
        Remove-Item -LiteralPath $zipPath -ErrorAction SilentlyContinue
        throw
    }
    Get-Item -LiteralPath $zipPath, $checksumPath | Select-Object FullName, Length
} finally {
    foreach ($path in $temporaryZip, $temporaryDigest, $noticeFile) {
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            Remove-Item -LiteralPath $path -ErrorAction SilentlyContinue
        }
    }
}
