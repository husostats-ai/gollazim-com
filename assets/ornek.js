// "Günün örneği" bölümü: yayın adresindeki ornek.json'ı okur ve yalnızca BUGÜNE (Türkiye saati) ait, biçimi birebir
// uyan dosyayı gösterir. Dosya yoksa, bozuksa ya da eskiyse bölüm gizli kalır. Metinler textContent ile yazılır.
export const KAYNAK = 'https://yayin.gollazim.com/'

const nesne = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const alanlar = (v, adlar) => nesne(v) && Object.keys(v).sort().join() === [...adlar].sort().join()
const metin = (v, en) => typeof v === 'string' && v.trim() !== '' && v.length <= en
const tam = (v, az, cok) => Number.isInteger(v) && v >= az && v <= cok
const mac = (m) => (m.lig === null || metin(m.lig, 80)) && metin(m.ev, 80) && metin(m.deplasman, 80) && typeof m.saat === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(m.saat)
const gorselUygun = (g) => alanlar(g, ['dosya', 'genislik', 'yukseklik', 'sha256']) && typeof g.dosya === 'string' && /^ornek-gorsel\.(png|jpg|webp)$/.test(g.dosya) && tam(g.genislik, 1, 1080) && tam(g.yukseklik, 1, 1920)

/** Türkiye saatiyle bugün, YYYY-AA-GG */
export const bugunTsi = (an = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(an)

export function gecerli(v, bugun) {
  if (!alanlar(v, ['ornekVersion', 'tarih', 'seciliAt', 'kart', 'satirlar', ...(nesne(v) && 'gorsel' in v ? ['gorsel'] : [])])) return false
  if (v.ornekVersion !== 1 || v.tarih !== bugun || typeof v.seciliAt !== 'string' || Number.isNaN(Date.parse(v.seciliAt))) return false
  const { kart, satirlar } = v
  if (!alanlar(kart, ['lig', 'ev', 'deplasman', 'saat', 'kategoriler']) || !mac(kart)) return false
  if (!Array.isArray(kart.kategoriler) || !tam(kart.kategoriler.length, 1, 20)) return false
  if (!kart.kategoriler.every((k) => alanlar(k, ['kategori', 'yuzde', 'yildiz']) && metin(k.kategori, 80) && tam(k.yuzde, 0, 100) && tam(k.yildiz, 1, 5))) return false
  if (!alanlar(satirlar, ['lig', 'ev', 'deplasman', 'saat', 'metinler']) || !mac(satirlar)) return false
  if (!Array.isArray(satirlar.metinler) || !tam(satirlar.metinler.length, 1, 3) || !satirlar.metinler.every((s) => metin(s, 200))) return false
  return !('gorsel' in v) || gorselUygun(v.gorsel)
}

/** Görselin adresi: her zaman sabit alan adı ve izinli ad. v: eski günün önbellekteki görseli gösterilmesin */
export const gorselAdresi = (v) => `${KAYNAK}${v.gorsel.dosya}?v=${Date.parse(v.seciliAt)}`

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
