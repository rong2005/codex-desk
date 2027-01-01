"""Embed the desktop renderer in the self-contained, offline bilingual gallery."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]


def sync():
    output = ROOT / "docs" / "pet.html"
    shutil.copyfile(ROOT / "src/companion.png", ROOT / "docs/images/portrait.png")
    html = output.read_text(encoding="utf-8")
    js = (ROOT / "src" / "motion.js").read_text(encoding="utf-8")
    if "</script" in js.lower() or html.count("<script>") != 2:
        raise ValueError("Unexpected script boundary")
    start = html.index("<script>") + len("<script>")
    end = html.index("</script>", start)
    output.write_text(html[:start] + js + html[end:], encoding="utf-8", newline="\n")


if __name__ == "__main__":
    sync()
