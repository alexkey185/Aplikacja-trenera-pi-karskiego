param(
  [switch]$Reset,
  [switch]$SkipDevServer
)

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$workspaceRoot = Join-Path $repoRoot 'supabase\.local'
$localSupabaseRoot = Join-Path $workspaceRoot 'supabase'
$migrationsRoot = Join-Path $localSupabaseRoot 'migrations'
$dockerBin = 'C:\Program Files\Docker\Docker\resources\bin'

if (Test-Path (Join-Path $dockerBin 'docker.exe')) {
  $env:PATH = "$dockerBin;$env:PATH"
}

if (-not (Get-Command docker.exe -ErrorAction SilentlyContinue)) {
  throw 'Docker Desktop is required. Install and start Docker Desktop, then rerun npm run dev:local.'
}

& docker.exe version --format '{{.Server.Version}}' *> $null
if ($LASTEXITCODE -ne 0) {
  throw 'Docker Desktop is not running. Start it, then rerun npm run dev:local.'
}

New-Item -ItemType Directory -Path $migrationsRoot -Force | Out-Null

$config = [System.IO.File]::ReadAllText((Join-Path $repoRoot 'supabase\config.toml'))
$config = $config.Replace('project_id = "moj-trener"', 'project_id = "moj-trener-local"')
$localConfigPath = Join-Path $localSupabaseRoot 'config.toml'
$utf8WithoutBom = [System.Text.UTF8Encoding]::new($false)
[System.IO.File]::WriteAllText($localConfigPath, $config, $utf8WithoutBom)

# Lokalna baza dostaje kopię 1:1 wszystkich migracji z repo. Wcześniejsza wersja
# skryptu czytała nieistniejący baseline (20261026191736) i kopiowała tylko dwa
# pliki, przez co lokalny schemat nie miał modułu rodzica, deklaracji obecności,
# okresów wolnych ani statystyk. Katalog jest generowany od zera przy każdym
# uruchomieniu, więc nie może zostać w nim stara migracja.
$metaCommands = [regex]'(?m)^\\(?:restrict|unrestrict)\s+[^\r\n]*\r?\n'
$createSchemaPublic = [regex]'(?m)^CREATE SCHEMA public;\r?\n'
$repoMigrationsRoot = Join-Path $repoRoot 'supabase\migrations'
$repoMigrationFiles = @(Get-ChildItem -LiteralPath $repoMigrationsRoot -Filter *.sql -File)

if ($repoMigrationFiles.Count -eq 0) {
  throw "No SQL migrations found in $repoMigrationsRoot."
}

$expectedMigrations = @{}
foreach ($migration in $repoMigrationFiles) {
  $sql = [System.IO.File]::ReadAllText($migration.FullName)
  $sql = $metaCommands.Replace($sql, '')
  $sql = $createSchemaPublic.Replace($sql, '')
  if ($sql -match '(?m)^\\') {
    throw "The migration $($migration.Name) contains unsupported psql commands."
  }
  [System.IO.File]::WriteAllText(
    (Join-Path $migrationsRoot $migration.Name),
    $sql,
    $utf8WithoutBom
  )
  $expectedMigrations[$migration.Name] = $true
}

$bucketMigration = @'
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'club-logos',
  'club-logos',
  true,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
'@
[System.IO.File]::WriteAllText(
  (Join-Path $migrationsRoot '20261204152100_local_club_logos_bucket.sql'),
  $bucketMigration,
  $utf8WithoutBom
)
$expectedMigrations['20261204152100_local_club_logos_bucket.sql'] = $true

Get-ChildItem -LiteralPath $migrationsRoot -Filter *.sql -File |
  Where-Object { -not $expectedMigrations.ContainsKey($_.Name) } |
  ForEach-Object {
    Remove-Item -LiteralPath $_.FullName -Force
    Write-Host "Usunięto nieaktualną migrację lokalną: $($_.Name)"
  }

[System.IO.File]::WriteAllText(
  (Join-Path $localSupabaseRoot 'seed.sql'),
  '-- Demo fixtures are initialized by the application when /demo is opened.',
  $utf8WithoutBom
)

$supabaseArgs = @('start', '--workdir', $workspaceRoot)
$supabaseOutput = & supabase @supabaseArgs 2>&1
$supabaseExitCode = $LASTEXITCODE
foreach ($line in $supabaseOutput) {
  $safeLine = [string]$line
  $safeLine = [System.Text.RegularExpressions.Regex]::Replace(
    $safeLine,
    '(?i)(\b(?:anon(?:ymous)?|publishable|service[_ -]?role|supabase[_ -]?service[_ -]?role|secret|jwt)[_ -]?key["'']?\s*[:=]\s*["'']?)[^"''\s,}]+',
    '$1[redacted]'
  )
  $safeLine = [System.Text.RegularExpressions.Regex]::Replace(
    $safeLine,
    '\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b',
    '[redacted-token]'
  )
  $safeLine = [System.Text.RegularExpressions.Regex]::Replace(
    $safeLine,
    '\bsb_(?:publishable|secret|anon)_[A-Za-z0-9_-]+',
    '[redacted-key]'
  )
  $safeLine = [System.Text.RegularExpressions.Regex]::Replace(
    $safeLine,
    '(?i)(postgres(?:ql)?://[^:\s/@]+:)[^@\s/]+(@)',
    '$1[redacted]$2'
  )
  Write-Host $safeLine
}
if ($supabaseExitCode -ne 0) {
  throw 'Local Supabase failed to start. Check the migration error above.'
}

if ($Reset) {
  & supabase db reset --local --workdir $workspaceRoot
  if ($LASTEXITCODE -ne 0) {
    throw 'The local database reset failed.'
  }
}

$statusLines = & supabase status --workdir $workspaceRoot -o env
if ($LASTEXITCODE -ne 0) {
  throw 'Could not read local Supabase connection settings.'
}

$localEnv = @{}
foreach ($line in $statusLines) {
  if ($line -match '^\s*([A-Z][A-Z0-9_]*)=(.*)$') {
    $localEnv[$matches[1]] = $matches[2].Trim().Trim('"')
  }
}

if (-not $localEnv['API_URL'] -or -not $localEnv['ANON_KEY'] -or -not $localEnv['SERVICE_ROLE_KEY']) {
  throw 'Supabase CLI did not return API_URL, ANON_KEY, and SERVICE_ROLE_KEY.'
}

$env:NEXT_PUBLIC_SUPABASE_URL = $localEnv['API_URL']
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = $localEnv['ANON_KEY']
$env:SUPABASE_SERVICE_ROLE_KEY = $localEnv['SERVICE_ROLE_KEY']
$env:DEMO_ACCOUNT_EMAIL = 'demo@example.com'
$env:CRON_SECRET = 'local-only-cron-secret'

Write-Host "Local Supabase API: $($localEnv['API_URL'])"
Write-Host 'The existing .env.local values are overridden for this process only.'

if (-not $SkipDevServer) {
  Push-Location $repoRoot
  try {
    npm run dev
    if ($LASTEXITCODE -ne 0) {
      throw 'Next.js local development server exited with an error.'
    }
  }
  finally {
    Pop-Location
  }
}
