$OutputFile = "codebase-context.md"
$IgnoreDirs  = @("node_modules", ".venv", "__pycache__", ".idea", ".vscode", ".obsidian", ".gemini", "dist", "bin")
$IgnoreFiles = @(".env", ".env.local", "package-lock.json", "yarn.lock", "pnpm-lock.yaml", $OutputFile, "export-context.ps1", "export-context.sh")
$IgnoreExts  = @(".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".pdf", ".zip", ".mp4", ".pyc")

$RootPath = (Get-Location).Path
$NL = [System.Environment]::NewLine

# Box-drawing через char-коди (щоб не залежати від кодування файлу)
$PIPE   = [char]0x2502
$TEE    = [char]0x251C
$CORNER = [char]0x2514
$DASH   = [char]0x2500

$C_TEE    = "$TEE${DASH}${DASH} "
$C_CORNER = "$CORNER${DASH}${DASH} "
$C_PIPE   = "$PIPE   "
$C_SPACE  = "    "

# Запис без BOM
function Write-UTF8 {
    param([string]$Text, [bool]$Init = $false)
    $line = $Text + $NL
    if ($Init) {
        [System.IO.File]::WriteAllText($OutputFile, $line, [System.Text.Encoding]::UTF8)
    } else {
        [System.IO.File]::AppendAllText($OutputFile, $line, [System.Text.Encoding]::UTF8)
    }
}

# Фільтр
function Test-ShouldInclude {
    param([System.IO.FileSystemInfo]$Item)
    if ($Item.PSIsContainer) { return $IgnoreDirs -notcontains $Item.Name }
    if ($IgnoreFiles -contains $Item.Name)                { return $false }
    if ($IgnoreExts  -contains $Item.Extension.ToLower()) { return $false }
    return $true
}

# Дерево
function Get-Tree {
    param([string]$Path, [string]$Prefix = "")

    $items = Get-ChildItem -Path $Path |
             Where-Object { Test-ShouldInclude $_ } |
             Sort-Object { -not $_.PSIsContainer }, Name

    for ($i = 0; $i -lt $items.Count; $i++) {
        $item      = $items[$i]
        $isLast    = ($i -eq $items.Count - 1)
        $connector = if ($isLast) { $C_CORNER } else { $C_TEE }
        $child     = if ($isLast) { $C_SPACE  } else { $C_PIPE }

        Write-UTF8 ($Prefix + $connector + $item.Name)

        if ($item.PSIsContainer) {
            Get-Tree -Path $item.FullName -Prefix ($Prefix + $child)
        }
    }
}

# Збір файлів
Write-Host "Scanning project..." -ForegroundColor Cyan

$ValidFiles = Get-ChildItem -Path $RootPath -Recurse -File | Where-Object {
    $path = $_.FullName
    foreach ($dir in $IgnoreDirs) {
        if ($path -match [regex]::Escape("\$dir\")) { return $false }
    }
    if ($IgnoreFiles -contains $_.Name)                { return $false }
    if ($IgnoreExts  -contains $_.Extension.ToLower()) { return $false }
    return $true
}

$fileCount = ($ValidFiles | Measure-Object).Count
Write-Host "Found $fileCount file(s)" -ForegroundColor Cyan

# Заголовок
Write-UTF8 "# Project Codebase" -Init $true
Write-UTF8 ""

# Дерево
Write-UTF8 "## File Tree"
Write-UTF8 ""
Write-UTF8 '```text'
Write-UTF8 (Split-Path $RootPath -Leaf)
Get-Tree -Path $RootPath
Write-UTF8 '```'
Write-UTF8 ""

# Список файлів
Write-UTF8 "## Files Included"
Write-UTF8 ""
Write-UTF8 '```text'
foreach ($file in $ValidFiles) {
    $relPath = $file.FullName.Replace($RootPath + "\", "")
    Write-UTF8 $relPath
}
Write-UTF8 '```'
Write-UTF8 ""

# Вміст файлів
Write-UTF8 "## File Contents"
Write-UTF8 ""

foreach ($file in $ValidFiles) {
    $relPath = $file.FullName.Replace($RootPath + "\", "")
    $ext     = $file.Extension.TrimStart('.').ToLower()
    if ([string]::IsNullOrWhiteSpace($ext)) { $ext = "txt" }

    Write-UTF8 "### ``$relPath``"
    Write-UTF8 ""
    Write-UTF8 ('```' + $ext)

    try {
        $content = Get-Content $file.FullName -Raw -Encoding UTF8 -ErrorAction Stop
        if ($content) {
            [System.IO.File]::AppendAllText($OutputFile, $content.TrimEnd() + $NL, [System.Text.Encoding]::UTF8)
        }
    } catch {
        Write-UTF8 "*(Error reading file: $_)*"
    }

    Write-UTF8 '```'
    Write-UTF8 ""
}

Write-Host "Done! Saved to $OutputFile ($fileCount files)" -ForegroundColor Green