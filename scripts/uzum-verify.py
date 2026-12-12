"""Uzum .xlsm faylini mustaqil tekshirish (faqat o'qish).

Ishlatish:  python -I scripts/uzum-verify.py <fayl.xlsm>
openpyxl bilan ochadi, C1/D1 va 4-satrdan boshlab to'ldirilgan qatorlarni chop etadi,
VBA (makros) saqlanganini tekshiradi. Xato bo'lsa chiqish kodi 1.
"""
import sys
import warnings
import zipfile

warnings.filterwarnings("ignore")
sys.stdout.reconfigure(encoding="utf-8")

try:
    import openpyxl
except ImportError:
    print("openpyxl kerak: python -m pip install openpyxl")
    sys.exit(1)

path = sys.argv[1]
ok = True
with zipfile.ZipFile(path) as z:
    bad = z.testzip()
    if bad:
        print("BUZILGAN zip yozuvi:", bad); ok = False
    has_vba = "xl/vbaProject.bin" in z.namelist()
print("vba:", has_vba)
ok = ok and has_vba

wb = openpyxl.load_workbook(path, keep_vba=True, read_only=False)
ws = wb["Лист1"]
print("C1:", ws["C1"].value)
print("D1:", ws["D1"].value)
headers = [c.value for c in ws[2]]
n = 0
for r in range(4, ws.max_row + 1):
    vals = {headers[c - 1] or ws.cell(2, c).column_letter: ws.cell(r, c).value for c in range(1, 31) if ws.cell(r, c).value not in (None, "")}
    if not vals:
        continue
    n += 1
    print(f"--- satr {r}")
    for k, v in vals.items():
        print(f"  {k}: {str(v)[:120]!r}")
print("qatorlar:", n)
sys.exit(0 if ok and n > 0 else 1)
