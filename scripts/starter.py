"""Package just the public examples and the files needed to run them."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

public = Path("dist")


def bundle(file, folder, entries):
    entries["WORKSPACE.md"] = (public / "WORKSPACE.md").read_bytes()
    entries["LICENSE"] = Path("LICENSE").read_bytes()
    entries[".gitignore"] = b".env*\n.venv/\n__pycache__/\nnode_modules/\n"
    with ZipFile(public / file, "w") as archive:
        for name, data in entries.items():
            entry = ZipInfo(folder + "/" + name)
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED)


files = ["order.py", "order.mjs", "order_mcp.py", "order-mcp.mts", "order-mcp.mjs",
         "zomma.py", "zomma.mjs", "zomma.d.mts", "mcp.mjs", "mcp.d.mts"]
orders = {name: (public / name).read_bytes() for name in files}
for definition in ("receiving.json", "court.json"):
    orders[definition] = (public / "examples" / definition).read_bytes()
orders["README.md"] = Path("examples/README.md").read_bytes()
bundle("order-starter.zip", "zomma-orders", orders)

checklist = {
    "README.md": Path("docs/guides/rippling.md").read_bytes(),
    "examples/zomma.py": (public / "zomma.py").read_bytes(),
}
for name in ("checklist.py", "checklist_mcp.py", "equipment.json"):
    checklist["examples/" + name] = (public / "examples" / name).read_bytes()
for name in ("test_checklist.py", "test_checklist_mcp.py"):
    checklist["tests/" + name] = (Path("tests") / name).read_bytes()
bundle("checklist-starter.zip", "zomma-checklist", checklist)
