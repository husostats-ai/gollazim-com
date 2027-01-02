// "Günün örneği" bölümü: yayın adresindeki ornek.json'ı okur ve yalnızca BUGÜNE (Türkiye saati) ait, biçimi birebir
// uyan dosyayı gösterir. Dosya yoksa, bozuksa ya da eskiyse bölüm gizli kalır. Metinler textContent ile yazılır.
// Sürüm 2'de kartın isteğe bağlı "takim" bloğu (takım karşılaştırma tablosu) vardır; sürüm 1 tablosuz çizilir.
export const KAYNAK = 'https://yayin.gollazim.com/'

const nesne = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const alanlar = (v, adlar) => nesne(v) && Object.keys(v).sort().join() === [...adlar].sort().join()
const metin = (v, en) => typeof v === 'string' && v.trim() !== '' && v.length <= en
const tam = (v, az, cok) => Number.isInteger(v) && v >= az && v <= cok
const mac = (m) => (m.lig === null || metin(m.lig, 80)) && metin(m.ev, 80) && metin(m.deplasman, 80) && typeof m.saat === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(m.saat)
const gorselUygun = (g) => alanlar(g, ['dosya', 'genislik', 'yukseklik', 'sha256']) && typeof g.dosya === 'string' && /^ornek-gorsel\.(png|jpg|webp)$/.test(g.dosya) && tam(g.genislik, 1, 1080) && tam(g.yukseklik, 1, 1920)

const pay = (v, ad, cok) => alanlar(v, [ad, 'toplam', 'yuzde']) && tam(v.toplam, 1, cok) && tam(v[ad], 0, v.toplam) && tam(v.yuzde, 0, 100)
const oyuncular = (v, cok, ad, uygun) => Array.isArray(v) && tam(v.length, 1, cok) && v.every((o) => alanlar(o, ['ad', ad]) && metin(o.ad, 80) && uygun(o[ad]))
/** Yalnızca bilinen alanlar, en az biri; her biri kendi kuralına uyar */
const bolumlu = (v, kurallar) => nesne(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => Object.hasOwn(kurallar, k) && kurallar[k](v[k]))
const TARAF = {
  sira: (v) => tam(v, 1, 100),
  son5: (v) => typeof v === 'string' && /^[GBM]{1,5}$/.test(v),
  gol: (v) => alanlar(v, ['atti', 'yedi']) && tam(v.atti, 0, 999) && tam(v.yedi, 0, 999),
  golYemedi: (v) => tam(v, 0, 100),
  ust25: (v) => pay(v, 'mac', 200),
  kaleKapatti: (v) => pay(v, 'mac', 200),
  ilk30Atti: (v) => pay(v, 'gol', 999),
  ilk30Yedi: (v) => pay(v, 'gol', 999),
  golculer: (v) => oyuncular(v, 2, 'gol', (n) => tam(n, 0, 200)),
  asistler: (v) => oyuncular(v, 2, 'asist', (n) => tam(n, 2, 200)),
  kadrodaYok: (v) => oyuncular(v, 8, 'sonMac', (g) => g === null || (typeof g === 'string' && /^\d{2}\.\d{2}$/.test(g))),
}
const takimUygun = (v) =>
  bolumlu(v, {
    ev: (t) => bolumlu(t, TARAF),
    deplasman: (t) => bolumlu(t, TARAF),
    aralarinda: (a) =>
      alanlar(a, ['mac', 'ev', 'beraberlik', 'deplasman', 'ilkYil', 'sonYil']) && tam(a.mac, 3, 10) && [a.ev, a.beraberlik, a.deplasman].every((n) => tam(n, 0, a.mac)) &&
      a.ev + a.beraberlik + a.deplasman === a.mac && tam(a.ilkYil, 1900, 9999) && tam(a.sonYil, a.ilkYil, 9999),
  })

/** Türkiye saatiyle bugün, YYYY-AA-GG */
export const bugunTsi = (an = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(an)

export function gecerli(v, bugun) {
  if (!alanlar(v, ['ornekVersion', 'tarih', 'seciliAt', 'kart', 'satirlar', ...(nesne(v) && 'gorsel' in v ? ['gorsel'] : [])])) return false
  if ((v.ornekVersion !== 1 && v.ornekVersion !== 2) || v.tarih !== bugun || typeof v.seciliAt !== 'string' || Number.isNaN(Date.parse(v.seciliAt))) return false
  const { kart, satirlar } = v
  const tablolu = v.ornekVersion === 2 && nesne(kart) && 'takim' in kart
  if (!alanlar(kart, ['lig', 'ev', 'deplasman', 'saat', 'kategoriler', ...(tablolu ? ['takim'] : [])]) || !mac(kart)) return false
  if (tablolu && !takimUygun(kart.takim)) return false
  if (!Array.isArray(kart.kategoriler) || !tam(kart.kategoriler.length, 1, 20)) return false
  if (!kart.kategoriler.every((k) => alanlar(k, ['kategori', 'yuzde', 'yildiz']) && metin(k.kategori, 80) && tam(k.yuzde, 0, 100) && tam(k.yildiz, 1, 5))) return false
  if (!alanlar(satirlar, ['lig', 'ev', 'deplasman', 'saat', 'metinler']) || !mac(satirlar)) return false
  if (!Array.isArray(satirlar.metinler) || !tam(satirlar.metinler.length, 1, 3) || !satirlar.metinler.every((s) => metin(s, 200))) return false
  return !('gorsel' in v) || gorselUygun(v.gorsel)
}

/** Görselin adresi: her zaman sabit alan adı ve izinli ad. v: eski günün önbellekteki görseli gösterilmesin */
export const gorselAdresi = (v) => `${KAYNAK}${v.gorsel.dosya}?v=${Date.parse(v.seciliAt)}`

const HARFLER = { G: 'Galibiyet', B: 'Beraberlik', M: 'Mağlubiyet' }
const payYaz = (p) => `${p.mac}/${p.toplam} (%${p.yuzde})`
const golPayi = (p) => `%${p.yuzde} (${p.gol}/${p.toplam} gol)`

/** Takım karşılaştırma tablosu: üye kartındaki satırlar; iki tarafta da değeri olmayan satır çizilmez */
function tabloCiz(belge, ekle, kutu, kart) {
  const { ev = {}, deplasman = {}, aralarinda: a } = kart.takim
  const yazi = (deger) => (td) => void ekle(td, 'span', 'orn-tek', deger)
  const oyuncu = (alan, birim) => (td, liste) => {
    for (const o of liste) {
      const satir = ekle(td, 'span', 'orn-oyuncu')
      ekle(satir, 'span', '', o.ad)
      ekle(satir, 'span', 'orn-tek', `${o[alan]} ${birim}`)
    }
  }
  const satirlar = [
    ['Sıra', 'sira', (td, d) => yazi(`${d}.`)(td)],
    ['Son 5 maç', 'son5', (td, d) => {
      const kutular = ekle(td, 'span', 'orn-form')
      kutular.setAttribute('role', 'img')
      kutular.setAttribute('aria-label', [...d].map((h) => HARFLER[h]).join(', '))
      for (const h of d) ekle(kutular, 'span', `orn-${h}`, h)
    }, 'Son 5 maç (sağdaki en yeni)'],
    ['Gol (A–Y)', 'gol', (td, d) => yazi(`${d.atti}–${d.yedi}`)(td), 'Sezon golü (attığı–yediği)'],
    ['Gol yemedi', 'golYemedi', (td, d) => yazi(`%${d}`)(td), 'Gol yemediği maç'],
    ['2.5 ÜST/ALT', 'ust25', (td, d) => {
      ekle(td, 'span', '', `ÜST %${d.yuzde} (${d.mac}/${d.toplam}) `)
      yazi(`· ALT ${d.toplam - d.mac}`)(td)
    }, '2.5 ÜST / ALT biten maç'],
    ['Kale kapattı', 'kaleKapatti', (td, d) => yazi(payYaz(d))(td), 'Kalesini kapattığı maç'],
    ['İlk 30 dk attığı', 'ilk30Atti', (td, d) => yazi(golPayi(d))(td), 'Sezon golünün ilk 30 dakikada attığı payı'],
    ['İlk 30 dk yediği', 'ilk30Yedi', (td, d) => yazi(golPayi(d))(td), 'Sezon golünün ilk 30 dakikada yediği payı'],
    ['En çok gol atanlar', 'golculer', oyuncu('gol', 'gol')],
    ['En çok asist', 'asistler', oyuncu('asist', 'asist'), 'En çok asist yapanlar'],
  ].filter(([, alan]) => ev[alan] !== undefined || deplasman[alan] !== undefined)
  if (satirlar.length > 0) {
    const tablo = ekle(kutu, 'table', 'orn-tablo')
    tablo.setAttribute('aria-label', 'Takım karşılaştırması')
    const baslik = ekle(ekle(tablo, 'thead'), 'tr')
    ekle(baslik, 'td')
    for (const ad of [kart.ev, kart.deplasman]) ekle(baslik, 'th', '', ad).setAttribute('scope', 'col')
    const govde = ekle(tablo, 'tbody')
    for (const [etiket, alan, ciz, tamEtiket] of satirlar) {
      const tr = ekle(govde, 'tr')
      const th = ekle(tr, 'th', '', etiket)
      th.setAttribute('scope', 'row')
      if (tamEtiket) th.setAttribute('aria-label', tamEtiket)
      for (const taraf of [ev, deplasman]) {
        const td = ekle(tr, 'td')
        if (taraf[alan] === undefined) td.textContent = '—'
        else ciz(td, taraf[alan])
      }
    }
  }
  if (a) {
    const yillar = a.ilkYil === a.sonYil ? a.ilkYil : `${a.ilkYil}–${a.sonYil}`
    const p = ekle(kutu, 'p', 'orn-ara')
    ekle(p, 'b', '', 'Aralarındaki maçlar:')
    ekle(p, 'span', '', ` Son ${a.mac} maç, ${yillar} · ${kart.ev} ${a.ev} G · ${a.beraberlik} B · ${kart.deplasman} ${a.deplasman} G`)
    const dilimler = [['ev', kart.ev, a.ev], ['ber', 'Beraberlik', a.beraberlik], ['dep', kart.deplasman, a.deplasman]]
    const yuzde = (n) => Math.round((n / a.mac) * 100)
    const cubuk = ekle(kutu, 'div', 'orn-cubuk')
    cubuk.setAttribute('role', 'img')
    cubuk.setAttribute('aria-label', dilimler.map(([, ad, n]) => `${ad}: ${n} (%${yuzde(n)})`).join(', '))
    for (const [sinif, , n] of dilimler) {
      if (n === 0) continue
      const dilim = ekle(cubuk, 'span', `orn-${sinif}`)
      dilim.style.flexGrow = String(n)
      ekle(dilim, 'b', '', String(n))
      ekle(dilim, 'span', '', `%${yuzde(n)}`)
    }
    const adlar = ekle(kutu, 'div', 'orn-adlar')
    for (const [sinif, ad] of dilimler) {
      const e = ekle(adlar, 'span')
      ekle(e, 'i', `orn-${sinif}`)
      ekle(e, 'span', '', ad)
    }
    ekle(kutu, 'p', 'orn-toplam', `Toplam ${a.mac} maç`)
  }
  const yoklar = [[kart.ev, ev], [kart.deplasman, deplasman]].filter(([, t]) => t.kadrodaYok)
  if (yoklar.length > 0) {
    const p = ekle(kutu, 'p', 'orn-ara')
    ekle(p, 'b', '', 'Son maçlarda kadroda yok (veriye göre):')
    ekle(p, 'span', '', ` ${yoklar.map(([ad, t]) => `${ad}: ${t.kadrodaYok.map((o) => (o.sonMac ? `${o.ad} (son maçı ${o.sonMac})` : o.ad)).join(', ')}`).join(' · ')}`)
    ekle(kutu, 'p', 'orn-not', 'Doğrulanmış sakatlık ya da ceza bilgisi değildir.')
  }
  kutu.hidden = false
}

export function doldur(belge, v) {
  const yaz = (ad, deger) => void (belge.getElementById(`ornek-${ad}`).textContent = deger)
  const ekle = (ust, tur, sinif, deger) => {
    const e = belge.createElement(tur)
    if (sinif) e.className = sinif
    if (deger !== undefined) e.textContent = deger
    ust.appendChild(e)
    return e
  }
  const ustBilgi = (m) => [m.saat, m.lig].filter(Boolean).join(' · ')
  const takimlar = (m) => `${m.ev} – ${m.deplasman}`
  yaz('tarih', new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }).format(new Date(`${v.tarih}T00:00:00Z`)))
  yaz('kart-ust', ustBilgi(v.kart))
  yaz('kart-mac', takimlar(v.kart))
  yaz('satir-ust', ustBilgi(v.satirlar))
  yaz('satir-mac', takimlar(v.satirlar))
  const kategoriler = belge.getElementById('ornek-kategoriler')
  for (const k of v.kart.kategoriler) {
    const li = ekle(kategoriler, 'li')
    ekle(li, 'span', 'orn-kat', k.kategori)
    const yildiz = ekle(li, 'span', 'orn-yildiz', '★'.repeat(k.yildiz) + '☆'.repeat(5 - k.yildiz))
    yildiz.setAttribute('role', 'img')
    yildiz.setAttribute('aria-label', `5 üzerinden ${k.yildiz} yıldız`)
    ekle(li, 'span', 'orn-yuzde', `%${k.yuzde}`)
  }
  if (v.kart.takim) tabloCiz(belge, ekle, belge.getElementById('ornek-takim'), v.kart)
  const liste = belge.getElementById('ornek-satirlar')
  for (const s of v.satirlar.metinler) ekle(liste, 'li', '', s)
  if (v.gorsel) {
    const kutu = belge.getElementById('ornek-gorsel')
    const img = ekle(kutu, 'img')
    img.loading = 'lazy'
    img.decoding = 'async'
    img.width = v.gorsel.genislik
    img.height = v.gorsel.yukseklik
    img.alt = 'Günün maçlarından seçilen istatistikleri gösteren karma görsel'
    img.addEventListener('error', () => void (kutu.hidden = true))
    img.src = gorselAdresi(v)
    kutu.hidden = false
  }
}

/** Uygun veri ya da null; hiçbir durumda hata fırlatmaz */
export async function oku(getir, bugun = bugunTsi()) {
  try {
    const yanit = await getir(`${KAYNAK}ornek.json?t=${Date.now()}`, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!yanit.ok) return null
    const v = JSON.parse(await yanit.text())
    return gecerli(v, bugun) ? v : null
  } catch {
    return null
  }
}

/**
 * Kaymayı önleme: index.html, bölümün altındaki içeriği yanıt gelene dek (en çok 1,2 sn) görünmez tutar ("ornek-bekle");
 * içerik son yerinde belirir. Daha geç gelen yanıtta bölüm yalnızca yeri ekranın dışındaysa açılır.
 */
export async function baslat(belge, pencere, getir) {
  const bolum = belge.getElementById('gunun-ornegi')
  const sinif = belge.documentElement.classList
  const yerEkranda = () => {
    const ust = bolum.nextElementSibling.getBoundingClientRect().top
    return ust >= 0 && ust < pencere.innerHeight
  }
  const v = await oku(getir)
  try {
    if (v && (sinif.contains('ornek-bekle') || !yerEkranda())) {
      doldur(belge, v)
      bolum.hidden = false
    }
  } finally {
    sinif.remove('ornek-bekle')
  }
}

if (typeof document !== 'undefined') void baslat(document, window, (adres, ayar) => fetch(adres, ayar))
