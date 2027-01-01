# Build and test on Windows

[Back to the overview](../README.en.md) · [简体中文](BUILD.zh-CN.md)

Use Windows 10/11 x64, Python 3.12 x64 and the Microsoft Edge WebView2 Runtime. Run the commands in PowerShell. The desktop shell uses Python and pywebview with local HTML, CSS and JavaScript.

## Run the development version

```powershell
git clone https://github.com/rong2005/codex-desk.git
Set-Location codex-desk
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r src\requirements.txt
.\.venv\Scripts\python.exe src\build_guard.py
.\.venv\Scripts\python.exe src\desk.py
```

The checker build creates `src/guard.zip`. Git ignores this local build artifact. Rebuild it whenever you change `src/guard.py`, then rebuild the desktop app.

## Build a standalone executable

```powershell
.\.venv\Scripts\python.exe src\build.py
Get-FileHash -Algorithm SHA256 -LiteralPath .\dist\Codex-Config-Manager-4.5.0-Windows-x64.exe
```

The executable includes Python. To check desktop startup, language switching and DPI handling, run the built-in diagnostic in a hidden window.

```powershell
Start-Process -FilePath .\dist\Codex-Config-Manager-4.5.0-Windows-x64.exe -ArgumentList '--self-check' -WindowStyle Hidden -Wait
Get-Content -LiteralPath "$env:TEMP\CodexDesk-self-check.json" -Encoding utf8
Start-Process -FilePath .\dist\Codex-Config-Manager-4.5.0-Windows-x64.exe -ArgumentList '--pet-check' -WindowStyle Hidden -Wait
Get-Content -LiteralPath "$env:TEMP\CodexDesk-pet-check.json" -Encoding utf8
```

## Tests

Build the checker first. The UI suite also requires Playwright and Chromium.

```powershell
New-Item -ItemType Directory -Force -Path qa\tmp
.\.venv\Scripts\python.exe qa\tests.py
.\.venv\Scripts\python.exe -m pip install playwright==1.65.2
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe qa\test_ui.py
.\.venv\Scripts\python.exe qa\test_checks.py
.\.venv\Scripts\python.exe qa\test_appearance.py
.\.venv\Scripts\python.exe qa\test_companion.py
.\.venv\Scripts\python.exe qa\test_pet_ui.py
.\.venv\Scripts\python.exe qa\test_motion.py
.\.venv\Scripts\python.exe qa\screen.py
.\.venv\Scripts\python.exe qa\preview.py
```

The following integration tests require a local `codex.exe` on PATH with the corresponding model catalog. The tests use a disposable user profile and a loopback service. Each simulated call stops before an agent is created. No model requests are submitted to a real account.

```powershell
.\.venv\Scripts\python.exe qa\verify_codex.py
.\.venv\Scripts\python.exe qa\verify_codex.py --spaced
.\.venv\Scripts\python.exe qa\test_session_rpc.py
```

[Verification results and scope](QA.md). Do not commit personal settings, credentials, workspace backups or local test logs.

The portable gallery embeds the same renderer as the Windows app. After editing `src/motion.js`, run `python qa/sync_gallery.py` to refresh `docs/pet.html`.

Windows reads the bilingual product name from the EXE version resource. The main executable and ZIP share a versioned, platform-specific filename. Existing user data stays under %LOCALAPPDATA%\CodexDesk.
