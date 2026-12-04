"""Produce a portable single-file application and a source archive with no build dependencies."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import base64
import re

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
modules = ["model", "dates", "guards", "memory", "scenario", "topology", "corrections", "blind", "fresh", "guardcases", "guardbench", "correctionbench", "evaluation", "views", "workflows", "app"]
chunks = []
for name in modules:
    code = (dist / (name + ".js")).read_text()
    exports = re.findall(r"^export (?:const|function|class) (\w+)", code, re.M)
    code = re.sub(r"^import \{(.*?)\} from './(\w+)\.js';$", r"const {\1} = modules.\2;", code, flags=re.M)
    code = re.sub(r"^export ", "", code, flags=re.M)
    code = code.replace('<a href="./OpsRecall-source.zip" download>Download source</a>', '')
    chunks.append("modules." + name + " = (() => {\n" + code + "\nreturn {" + ",".join(exports) + "};\n})();")
script = "(() => {const modules = {};\n" + "\n".join(chunks) + "\n})();"
css = (dist / "style.css").read_text().replace("./fonts/Inter.woff2", "data:font/woff2;base64," + base64.b64encode((dist / "fonts/Inter.woff2").read_bytes()).decode())
html = (dist / "index.html").read_text().replace('<link rel="stylesheet" href="./style.css">', "<style>"+css+"</style>").replace('<script type="module" src="./app.js"></script>', '<script type="module">'+script+'</script>')
notice = (dist / 'fonts/LICENSE.txt').read_text().replace('--', '—')
offline = root / "OpsRecall.html"
offline.write_text(html + "\n<!-- Bundled font license\n" + notice + "\n-->\n")
with ZipFile(dist / "OpsRecall-source.zip", "w", ZIP_DEFLATED) as z:
    paths = [root / "README.md", root / "package.json", offline, *sorted((root/"tools").glob("*.py")), *sorted((root/"tests").glob("*.js")), *sorted(dist.glob("*.js")), dist/"style.css", dist/"index.html", *sorted((dist/"fonts").glob("*"))]
    for path in paths:
        z.write(path, "OpsRecall/" + str(path.relative_to(root)))
