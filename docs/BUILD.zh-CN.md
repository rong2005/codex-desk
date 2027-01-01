# 在 Windows 上构建和测试

[返回首页](../README.md) · [English](BUILD.en.md)

建议使用 Windows 10/11 x64、Python 3.12 x64 和 Microsoft Edge WebView2 Runtime。所有命令均在仓库根目录的 PowerShell 中运行。桌面程序使用 Python、pywebview 和本地 HTML、CSS、JavaScript。

## 运行开发版

```powershell
git clone https://github.com/rong2005/codex-desk.git
Set-Location codex-desk
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r src\requirements.txt
.\.venv\Scripts\python.exe src\build_guard.py
.\.venv\Scripts\python.exe src\desk.py
```

`build_guard.py` 生成 `src/guard.zip`。这个本地构建产物不会进入 Git。修改 `src/guard.py` 后请重新生成它，再构建主程序。

## 构建单文件程序

```powershell
.\.venv\Scripts\python.exe src\build.py
Get-FileHash -Algorithm SHA256 -LiteralPath .\dist\Codex-Config-Manager-4.5.0-Windows-x64.exe
```

生成的 Windows 程序内置 Python。若要验证本地窗口启动、语言切换和 DPI，可在隐藏窗口中执行自检。

```powershell
Start-Process -FilePath .\dist\Codex-Config-Manager-4.5.0-Windows-x64.exe -ArgumentList '--self-check' -WindowStyle Hidden -Wait
Get-Content -LiteralPath "$env:TEMP\CodexDesk-self-check.json" -Encoding utf8
Start-Process -FilePath .\dist\Codex-Config-Manager-4.5.0-Windows-x64.exe -ArgumentList '--pet-check' -WindowStyle Hidden -Wait
Get-Content -LiteralPath "$env:TEMP\CodexDesk-pet-check.json" -Encoding utf8
```

## 测试

先构建检查程序。界面测试还需要 Playwright 和 Chromium。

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

以下两组联调需要在 PATH 中找到支持相应模型目录的 `codex.exe`。脚本使用隔离的临时用户目录和本机回环服务。通过检查的模拟调用会在创建子代理前停止，真实账号不会发起模型请求。

```powershell
.\.venv\Scripts\python.exe qa\verify_codex.py
.\.venv\Scripts\python.exe qa\verify_codex.py --spaced
.\.venv\Scripts\python.exe qa\test_session_rpc.py
```

[查看验证范围和结果](QA.md)。请勿把真实配置、凭据、工作区备份或本机测试日志提交到仓库。

独立动作预览页和 Windows 桌宠共用一套渲染代码。修改 `src/motion.js` 后，运行 `python qa/sync_gallery.py` 更新 `docs/pet.html`。

Windows 从 EXE 的版本资源读取中英文名称。文件名包含版本、Windows 和处理器架构。助手沿用 %LOCALAPPDATA%\CodexDesk 下的偏好与项目列表。
