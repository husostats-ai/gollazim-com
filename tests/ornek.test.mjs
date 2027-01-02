// Çalıştırma: node --test tests/      (bağımlılık yok)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const dosya = (ad) => readFileSync(new URL(`../${ad}`, import.meta.url), 'utf8')
const kod = dosya('assets/ornek.js')
const html = dosya('index.html')
const { baslat, bugunTsi, doldur, gecerli, gorselAdresi, oku } = await import(`data:text/javascript,${encodeURIComponent(kod)}`)

const GUN = '2027-01-02'
const ornek = (ek = {}) => ({
  ornekVersion: 1, tarih: GUN, seciliAt: '2027-01-02T06:10:00.000Z',
  kart: { lig: 'England · Premier League', ev: 'A', deplasman: 'B', saat: '20:00', kategoriler: [{ kategori: '2.5 ÜST', yuzde: 84, yildiz: 4 }] },
  satirlar: { lig: null, ev: 'C', deplasman: 'D', saat: '22:30', metinler: ['C evinde: 2.5 ÜST biten maç %90 (9/10) · lig ort. %50'] },
  ...ek,
})
const GORSEL = { dosya: 'ornek-gorsel.webp', genislik: 1080, yukseklik: 1920, sha256: 'x' }

/** Betiğin kullandığı kadar belge; kimlikler gerçek index.html'den alınır, innerHTML yazmak hatadır */
function belge(ust = 2000) {
  const eleman = (tur) => {
    const e = { tur, cocuk: [], ozellik: {}, hidden: false, textContent: '', appendChild: (c) => e.cocuk.push(c), setAttribute: (a, d) => void (e.ozellik[a] = d), addEventListener: (a, f) => void (e.ozellik[a] = f) }
    for (const ad of ['innerHTML', 'outerHTML']) Object.defineProperty(e, ad, { set: () => assert.fail(`${ad} kullanıldı`) })
    return e
  }
  const kimlikler = new Map([...html.matchAll(/id="((?:ornek-|gunun-)[a-z-]+)"([^>]*)/g)].map((m) => [m[1], Object.assign(eleman('div'), { hidden: / hidden/.test(m[2]) })]))
  const siniflar = new Set(['ornek-bekle'])
  kimlikler.get('gunun-ornegi').nextElementSibling = { getBoundingClientRect: () => ({ top: ust }) }
  return { kimlikler, siniflar, getElementById: (k) => kimlikler.get(k) ?? null, createElement: eleman, documentElement: { classList: { add: (s) => siniflar.add(s), remove: (s) => siniflar.delete(s), contains: (s) => siniflar.has(s) } } }
}
const pencere = { innerHeight: 800 }
const yanit = (govde, ok = true) => async () => ({ ok, text: async () => (typeof govde === 'string' ? govde : JSON.stringify(govde)) })
const ac = async (getir, b = belge()) => {
  await baslat(b, pencere, getir)
  return b
}

test('bugünün geçerli dosyası gösterilir; metinler düz yazıdır', async () => {
  const kotu = '<img src=x onerror=alert(1)>'
  const veri = ornek({ tarih: bugunTsi() })
  veri.satirlar.metinler = [kotu]
  const b = await ac(yanit(veri))
  assert.equal(b.kimlikler.get('gunun-ornegi').hidden, false)
  assert.equal(b.kimlikler.get('ornek-kart-mac').textContent, 'A – B')
  assert.equal(b.kimlikler.get('ornek-satirlar').cocuk[0].textContent, kotu)
  assert.deepEqual(b.kimlikler.get('ornek-kategoriler').cocuk[0].cocuk.map((c) => c.textContent), ['2.5 ÜST', '★★★★☆', '%84'])
  assert.equal(b.kimlikler.get('ornek-gorsel').hidden, true)
  assert.doesNotMatch(kod, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/)
})

test('dosya yok, bozuk, eski, ağ hatası: bölüm gizli kalır', async () => {
  const dun = bugunTsi(new Date(Date.now() - 86_400_000))
  for (const getir of [yanit('', false), yanit('<html>404</html>'), yanit('{'), yanit('null'), yanit(ornek({ tarih: dun })), yanit({ v: 1, closed: true }), async () => { throw new TypeError('ağ') }]) {
    const b = await ac(getir)
    assert.equal(b.kimlikler.get('gunun-ornegi').hidden, true)
    assert.equal(b.kimlikler.get('ornek-tarih').textContent, '')
    assert.equal(b.siniflar.size, 0)
  }
})

test('biçim birebir: fazla alan, sınır dışı değer ve yanlış sürüm reddedilir', () => {
  assert.equal(gecerli(ornek(), GUN), true)
  assert.equal(gecerli(ornek({ gorsel: GORSEL }), GUN), true)
  const o = ornek()
  for (const ek of [
    { ornekVersion: 2 }, { matchId: 'x' }, { seciliAt: 'dün' }, { kart: null }, { kart: [o.kart] }, { kart: { ...o.kart, oran: 2 } }, { kart: { ...o.kart, saat: '25:00' } },
    { kart: { ...o.kart, kategoriler: [] } }, { kart: { ...o.kart, kategoriler: [{ kategori: 'x', yuzde: 101, yildiz: 3 }] } },
    { satirlar: { ...o.satirlar, metinler: [] } }, { satirlar: { ...o.satirlar, metinler: ['1', '2', '3', '4'] } }, { satirlar: { ...o.satirlar, metinler: [{}] } }, { gorsel: null },
  ]) assert.equal(gecerli(ornek(ek), GUN), false, JSON.stringify(ek))
})

test('görsel yalnızca sabit alan adından ve izinli addan; tembel yüklenir, alt metni ve ölçüsü vardır', () => {
  for (const dosya of ['https://kotu.test/a.png', '//kotu.test/a.png', '../paket.json', 'ornek-gorsel.svg', 'ornek-gorsel.png?x', 'a/ornek-gorsel.png', 'javascript:alert(1)', 5])
    assert.equal(gecerli(ornek({ gorsel: { ...GORSEL, dosya } }), GUN), false, String(dosya))
  const veri = ornek({ gorsel: GORSEL })
  assert.equal(gorselAdresi(veri), `https://yayin.gollazim.com/ornek-gorsel.webp?v=${Date.parse(veri.seciliAt)}`)
  const b = belge()
  doldur(b, veri)
  const [img] = b.kimlikler.get('ornek-gorsel').cocuk
  assert.deepEqual([img.src, img.loading, img.width, img.height], [gorselAdresi(veri), 'lazy', 1080, 1920])
  assert.ok(img.alt.length > 10)
  assert.equal(b.kimlikler.get('ornek-tarih').textContent, '2 Ocak 2027 Cumartesi')
  img.ozellik.error()
  assert.equal(b.kimlikler.get('ornek-gorsel').hidden, true)
})

test('gün Türkiye saatine göredir; dosya önbelleksiz istenir', async () => {
  assert.equal(bugunTsi(new Date('2027-01-01T20:59:00Z')), '2027-01-01')
  assert.equal(bugunTsi(new Date('2027-01-01T21:00:00Z')), GUN)
  let istek
  await oku(async (adres, ayar) => ((istek = [adres, ayar]), { ok: false }), GUN)
  assert.match(istek[0], /^https:\/\/yayin\.gollazim\.com\/ornek\.json\?t=\d+$/)
  assert.equal(istek[1].cache, 'no-store')
})

test('kayma: bekletme sürerken bölüm açılır; bekletme bittiyse yalnızca yeri ekran dışındaysa açılır', async () => {
  const getir = yanit(ornek({ tarih: bugunTsi() }))
  for (const [ust, bekliyor, gizli] of [[700, true, false], [700, false, true], [1500, false, false], [-300, false, false]]) {
    const b = belge(ust)
    if (!bekliyor) b.siniflar.clear()
    await ac(getir, b)
    assert.equal(b.kimlikler.get('gunun-ornegi').hidden, gizli, `${ust} ${bekliyor}`)
    assert.equal(b.siniflar.size, 0)
  }
  // Betik hiç yüklenmese de içerik geri gelir
  assert.match(html, /setTimeout\(function\(\)\{k\.remove\("ornek-bekle"\)\},1200\)/)
})

test('sabit HTML: bölüm gizli başlar, tanıtımdan sonra ve Hakkımızda\'dan öncedir, uyarı ve üyelik bağlantısı vardır', () => {
  const bas = html.indexOf('<div id="gunun-ornegi" hidden>')
  const bolum = html.slice(bas, html.indexOf('<div id="ozellikler"'))
  assert.ok(bas > html.indexOf('<h1') && bas < html.indexOf('<div id="hakkimizda"'))
  assert.match(bolum, /Bu bir istatistik taramasıdır; bahis tavsiyesi değildir ve sonuç garantisi vermez\. 18\+/)
  assert.match(bolum, /<a href="#basvuru">Tüm günlük taramalar için üyelik<\/a>/)
  assert.doesNotMatch(bolum, /t\.me|instagram|mailto|@/)
})
