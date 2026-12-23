"""Lossless WOFF2 packaging of the existing fonts (fonttools[woff] 4.69.1).
Run with a Python environment containing fonttools[woff]; no glyph subsetting.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen

root = Path(__file__).resolve().parents[2] / 'public' / 'fonts'
for source in sorted(root.glob('dm-sans-*.ttf')):
    original = TTFont(source, recalcTimestamp=False)
    packed = TTFont(source, recalcTimestamp=False)
    packed.flavor = 'woff2'
    destination = source.with_suffix('.woff2')
    packed.save(destination)
    restored = TTFont(destination, recalcTimestamp=False)
    assert original.getGlyphOrder() == restored.getGlyphOrder()
    assert original.getBestCmap() == restored.getBestCmap()
    assert original['hmtx'].metrics == restored['hmtx'].metrics
    for table in ('GSUB', 'GPOS', 'OS/2', 'name', 'hhea'):
        if table in original:
            assert original.getTableData(table) == restored.getTableData(table), table
    old_glyphs, new_glyphs = original.getGlyphSet(), restored.getGlyphSet()
    for name in original.getGlyphOrder():
        old, new = RecordingPen(), RecordingPen()
        old_glyphs[name].draw(old)
        new_glyphs[name].draw(new)
        assert old.value == new.value, name
    print(f'{source.name}: {source.stat().st_size} -> {destination.stat().st_size} bytes; glyphs/metrics/layout identical')
