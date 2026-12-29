import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
// Optional regeneration only. No external chess artwork or screenshots.
const labels = ['clean-green', 'clean-brown', 'book', 'hatched', 'arrow', 'negative']
const placement = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R'
const rows = placement.split('/').map(s => s.replace(/\d/g, n => ' '.repeat(+n)))
const records = []
for (const category of labels) {
  const file = category + '.png'
  const [light, dark] = category === 'clean-green' ? ['#ecedd1', '#789759'] :
    ['book', 'hatched'].includes(category) ? ['#ffffff', '#aaaaaa'] : ['#f0d6b5', '#b68763']
  const art = []
  if (category !== 'negative') {
    for (let i = 0; i < 64; i++) {
      const x = i % 8 * 88, y = Math.floor(i / 8) * 88, black = (x + y) % 176
      art.push('fill ' + (black ? dark : light) + ' rectangle ' + x + ',' + y + ' ' + (x + 87) + ',' + (y + 87))
      if (category === 'hatched' && black) {
        for (let j = 0; j < 88; j += 5)art.push('stroke #777777 line ' + x + ',' + (y + j) + ' ' + (x + j) + ',' + y + ' stroke none')
      }
      const piece = rows[i >> 3][i % 8]
      if (piece === ' ') continue
      const white = piece === piece.toUpperCase()
      const index = 'KQRBNP'.indexOf(piece.toUpperCase())
      const glyph = n => String.fromCodePoint(9812 + index + n)
      const at = (x + 10) + ',' + (y + 69)
      if (white) art.push("fill white text " + at + " '" + glyph(6) + "'")
      art.push("fill #171717 text " + at + " '" + glyph(white ? 0 : 6) + "'")
    }
    if (category === 'arrow') art.push('fill #ff9900aa polygon 474,476 312,402 321,384 257,392 295,447 304,424 464,498')
  } else art.push('fill #126c61 circle 352,352 471,352')
  execFileSync('magick', ['-size', '704x704', 'xc:white', '-font', process.env.CHESS_FONT ?? '/usr/share/fonts/google-noto/NotoSansSymbols2-Regular.ttf', '-pointsize', '76', '-draw', art.join('\n'), '-strip', 'public/samples/' + file], { stdio: 'inherit' })
  records.push({ category, file, placement: category === 'negative' ? null : placement })
}
writeFileSync('tests/fixtures/scans.json', JSON.stringify(records, null, 2) + '\n')
