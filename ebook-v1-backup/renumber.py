import re, pathlib
p = pathlib.Path("/workspace/ebook/book.html")
html = p.read_text(encoding="utf-8")

# split into page blocks
parts = html.split('<!-- ============')
head = parts[0]
blocks = parts[1:]

out = [head]
idx = 1
for b in blocks:
    if '<div class="page' in b:
        if 'class="foot"' in b:
            b = re.sub(r'<span class="fp">\d+</span>', f'<span class="fp">{idx}</span>', b, count=1)
        idx += 1
    out.append(b)

html2 = '<!-- ============'.join(out)
p.write_text(html2, encoding="utf-8")
print("pages numbered:", idx-1)
