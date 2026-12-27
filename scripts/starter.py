"""Bundle the same public files served individually. No checkout contents are collected."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

public = Path("dist")
files = ["order.py", "order.mjs", "order_mcp.py", "order-mcp.mts", "order-mcp.mjs",
         "zomma.py", "zomma.mjs", "zomma.d.mts", "mcp.mjs", "mcp.d.mts"]
entries = {name: (public / name).read_bytes() for name in files}
for definition in ("receiving.json", "court.json"):
    entries[definition] = (public / "examples" / definition).read_bytes()
entries["README.md"] = Path("examples/README.md").read_bytes()
entries["LICENSE"] = Path("LICENSE").read_bytes()
entries[".gitignore"] = b".env*\n.venv/\n__pycache__/\nnode_modules/\n"
with ZipFile(public / "order-starter.zip", "w") as archive:
    for name, data in entries.items():
        entry = ZipInfo("zomma-orders/" + name)
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, data, compress_type=ZIP_DEFLATED)
