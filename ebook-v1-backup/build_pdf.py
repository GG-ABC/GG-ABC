import asyncio, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path("/workspace/ebook")
HTML = ROOT / "book.html"
OUT  = ROOT / "AI비서_1인부업_실전매뉴얼.pdf"

JS = """() => {
  const mm = 96/25.4;
  const out=[];
  document.querySelectorAll('.page').forEach((p,i)=>{
    const pr=p.getBoundingClientRect();
    const inner=p.querySelector('.inner'); if(!inner) return;
    const foot=p.querySelector('.foot');
    const fr=foot?foot.getBoundingClientRect():null;
    let maxB=0, who='';
    inner.querySelectorAll('*').forEach(el=>{
      if(el.classList.contains('foot')||el.closest('.foot')) return;
      if(getComputedStyle(el).position==='absolute') return;
      const r2=el.getBoundingClientRect();
      if(r2.bottom>maxB){maxB=r2.bottom; who=el.tagName+'.'+(el.className||'');}
    });
    // horizontal overflow
    let maxR=0;
    inner.querySelectorAll('*').forEach(el=>{
      if(el.classList.contains('foot')||el.closest('.foot')) return;
      if(getComputedStyle(el).position==='absolute') return;
      const r2=el.getBoundingClientRect();
      if(r2.right>maxR) maxR=r2.right;
    });
    out.push({p:i+1, bottom:+((maxB-pr.top)/mm).toFixed(1),
              footTop: fr?+((fr.top-pr.top)/mm).toFixed(1):null,
              overRight:+((maxR-(pr.left+pr.width-19*mm))/mm).toFixed(1), who});
  });
  return out;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1240, "height": 1754})
        await pg.goto(HTML.as_uri(), wait_until="load")
        await pg.evaluate("document.fonts.ready")
        await pg.wait_for_timeout(1000)
        rows = await pg.evaluate(JS)
        bad = 0
        for r in rows:
            issues = []
            if r["footTop"] is not None and r["footTop"] - r["bottom"] < 3:
                issues.append("foot-overlap")
            if r["overRight"] > 1:
                issues.append(f"h-overflow {r['overRight']}mm")
            if issues:
                bad += 1
                print(f"p{r['p']:>2} ends {r['bottom']:>6}mm foot {r['footTop']}  !! {' / '.join(issues)}  [{r['who']}]")
        print(f"pages: {len(rows)}  problems: {bad}")
        await pg.pdf(path=str(OUT), format="A4", print_background=True,
                     margin={"top":"0","bottom":"0","left":"0","right":"0"},
                     prefer_css_page_size=True)
        await b.close()
    print("saved:", OUT, OUT.stat().st_size, "bytes")

asyncio.run(main())
