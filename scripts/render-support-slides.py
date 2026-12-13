"""Offline asset generation; requires pypdfium2 and Pillow, not used at runtime."""
from hashlib import sha256
import json
from pathlib import Path

from PIL import ImageStat
import pypdfium2 as pdfium

root = Path(__file__).resolve().parents[1]
manifest = {}
for name in ("fin-freedom-overview", "f-freedom-program", "mobile-registration-guide"):
    source = root / "public" / "docs" / f"{name}.pdf"
    digest = sha256(source.read_bytes()).hexdigest()
    folder = root / "public" / "docs" / "slides" / f"{name}-{digest[:12]}"
    folder.mkdir(parents=True, exist_ok=True)
    with pdfium.PdfDocument(source) as document:
        for number, page in enumerate(document, 1):
            bitmap = page.render(scale=1800 / max(page.get_size()))
            image = bitmap.to_pil().convert("RGB")
            if max(ImageStat.Stat(image).stddev) < 1:
                raise ValueError(f"Blank slide: {name} page {number}")
            image.save(folder / f"{number}.webp", quality=87, method=4)
            bitmap.close()
            page.close()
        manifest[f"/docs/{source.name}"] = {"pages": len(document), "base": "/docs/slides/" + folder.name, "sha256": digest}
        print(name, len(document), "pages", flush=True)
(root / "src" / "Pages" / "Support" / "slidePreviews.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
