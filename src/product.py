"""Public names. Storage folders and the legacy Hook identifiers stay compatible."""

import base64
from pathlib import Path

TITLE_ZH = "Codex 配置助手"
TITLE_EN = "Codex Config Manager"
VERSION = "4.4.0"
SHORT = VERSION.removesuffix(".0")
APP = f"{TITLE_ZH} {SHORT}"
EN_TITLE = f"{TITLE_EN} {SHORT}"
PACKAGE = f"Codex-Config-Manager-{VERSION}-Windows-x64"
LOCAL_EXE = f"Codex配置助手-{VERSION}-Windows-x64.exe"
APP_ID = "rong2005.CodexConfigManager"


def branded(html):
    image = Path(__file__).with_name("app-icon.png").read_bytes()
    return (
        html.replace(
            "@@brand-icon@@", "data:image/png;base64," + base64.b64encode(image).decode("ascii")
        )
        .replace("@@title-zh@@", TITLE_ZH)
        .replace("@@title-en@@", TITLE_EN)
        .replace("@@version@@", SHORT)
    )
