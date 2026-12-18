import asyncio, pathlib
from playwright.async_api import async_playwright
from PIL import Image

ROOT = pathlib.Path("/workspace/ebook")
SRC = ROOT / "assets_src"
OUT = ROOT / "assets"

JOBS = [
    ("thumbnail.html", "#thumb", (1000, 1000), "thumbnail-1000x1000.png"),
    ("preview1.html", "#pv1", (1080, 1080), "preview-1-toc.png"),
    ("preview2.html", "#pv2", (1080, 1080), "preview-2-sample.png"),
    ("preview3.html", "#pv3", (1080, 1080), "preview-3-appendix.png"),
]

# overfull check: nothing may stick out of the stage box
JS = """(sel) => {
  const box = document.querySelector(sel).getBoundingClientRect();
  const out = [];
  document.querySelectorAll(sel + ' *').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    const over = {
      right: +(r.right - box.right).toFixed(1),
      left: +(box.left - r.left).toFixed(1),
      bottom: +(r.bottom - box.bottom).toFixed(1),
      top: +(box.top - r.top).toFixed(1),
    };
    const bad = Object.entries(over).filter(([k, v]) => v > 1.5);
    if (bad.length) out.push({el: el.tagName + '.' + (el.className || ''), txt: (el.textContent || '').slice(0, 28), bad});
  });
  return {box: {w: box.width, h: box.height}, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight, overflow: out};
}"""


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for html, sel, (w, h), outname in JOBS:
            pg = await b.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
            await pg.goto((SRC / html).as_uri(), wait_until="load")
            await pg.evaluate("document.fonts.ready")
            await pg.wait_for_timeout(600)
            info = await pg.evaluate(JS, sel)
            print(f"--- {html}: stage {info['box']}  scroll {info['scrollW']}x{info['scrollH']}")
            for o in info["overflow"]:
                print("   OVERFLOW", o)
            tmp = SRC / "_tmp.png"
            await pg.screenshot(path=str(tmp), clip={"x": 0, "y": 0, "width": w, "height": h})
            im = Image.open(tmp).convert("RGB")
            im = im.resize((w, h), Image.LANCZOS)
            im.save(OUT / outname, "PNG", optimize=True)
            print(f"    saved {OUT/outname}  {im.size}")
            await pg.close()
        await b.close()


asyncio.run(main())
