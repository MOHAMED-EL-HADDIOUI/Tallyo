[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$TargetRepo = (Get-Location).Path,

    [Parameter(Mandatory = $false)]
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$PackageRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$SkillsSource = Join-Path $PackageRoot 'skills'
$RulesSource = Join-Path $PackageRoot 'AGENTS.md'
$TargetRepo = (Resolve-Path $TargetRepo).Path

if (-not (Test-Path $SkillsSource -PathType Container)) {
    throw "Could not find canonical skills folder: $SkillsSource"
}
if (-not (Test-Path $RulesSource -PathType Leaf)) {
    throw "Could not find AGENTS.md rules source: $RulesSource"
}

$skillRoots = @(
    '.agents/skills',
    '.claude/skills',
    '.opencode/skills',
    '.github/skills'
)

foreach ($root in $skillRoots) {
    $destRoot = Join-Path $TargetRepo ($root.Replace('/', [IO.Path]::DirectorySeparatorChar))
    New-Item -ItemType Directory -Force -Path $destRoot | Out-Null

    Get-ChildItem -Path $SkillsSource -Directory | ForEach-Object {
        $dest = Join-Path $destRoot $_.Name
        if ((Test-Path $dest) -and -not $Force) {
            Write-Warning "Skipping existing skill '$dest'. Use -Force to replace it."
            return
        }
        if (Test-Path $dest) {
            Remove-Item -Path $dest -Recurse -Force
        }
        Copy-Item -Path $_.FullName -Destination $dest -Recurse -Force
        Write-Host "Installed $($_.Name) -> $dest"
    }
}

# Merge only the marked rules section so re-running the installer is safe.
$targetAgents = Join-Path $TargetRepo 'AGENTS.md'
$sourceText = Get-Content -Raw -Encoding UTF8 $RulesSource
$beginMarker = '<!-- BEGIN FIVE-LAYER ARCHITECTURE RULES (managed by five-layer-ai-coding-skills) -->'
$endMarker = '<!-- END FIVE-LAYER ARCHITECTURE RULES (managed by five-layer-ai-coding-skills) -->'
$beginIndex = $sourceText.IndexOf($beginMarker, [StringComparison]::Ordinal)
$endIndex = $sourceText.IndexOf($endMarker, [StringComparison]::Ordinal)
if ($beginIndex -lt 0 -or $endIndex -lt $beginIndex) {
    throw 'The managed rules markers were not found in the package AGENTS.md.'
}
$managedBlock = $sourceText.Substring($beginIndex, $endIndex + $endMarker.Length - $beginIndex).Trim()

if (Test-Path $targetAgents -PathType Leaf) {
    $existingText = Get-Content -Raw -Encoding UTF8 $targetAgents
    $existingBegin = $existingText.IndexOf($beginMarker, [StringComparison]::Ordinal)
    $existingEnd = $existingText.IndexOf($endMarker, [StringComparison]::Ordinal)
    if ($existingBegin -ge 0 -and $existingEnd -ge $existingBegin) {
        $backupPath = "$targetAgents.bak-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
        Copy-Item $targetAgents $backupPath
        $prefix = $existingText.Substring(0, $existingBegin).TrimEnd()
        $suffixStart = $existingEnd + $endMarker.Length
        $suffix = $existingText.Substring($suffixStart).TrimStart("`r", "`n")
        $newText = ($prefix + "`r`n`r`n" + $managedBlock + "`r`n`r`n" + $suffix).Trim() + "`r`n"
        Set-Content -Path $targetAgents -Value $newText -Encoding UTF8
        Write-Host "Updated managed rules block in AGENTS.md (backup: $backupPath)"
    }
    else {
        $backupPath = "$targetAgents.bak-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
        Copy-Item $targetAgents $backupPath
        Add-Content -Path $targetAgents -Value ("`r`n`r`n" + $managedBlock + "`r`n") -Encoding UTF8
        Write-Host "Appended managed rules block to AGENTS.md (backup: $backupPath)"
    }
}
else {
    Copy-Item $RulesSource $targetAgents
    Write-Host "Created $targetAgents"
}

Write-Host ''
Write-Host 'Installation finished. Review git diff, confirm the project-specific layer paths, and add architecture checks to CI.'
