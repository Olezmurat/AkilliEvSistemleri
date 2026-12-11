// Sayfa çizilmeden önce kayıtlı temayı uygular (açılışta beyaz parlama olmasın).
// Değerler src/features/theme/useTheme.ts ile aynıdır; test ikisini karşılaştırır.
;(function () {
  try {
    var choice = localStorage.getItem('homepilot-theme')
    var dark =
      choice === 'dark' || (choice !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    var root = document.documentElement
    root.classList.toggle('dark', dark)
    root.style.colorScheme = dark ? 'dark' : 'light'
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', dark ? '#0f0f10' : '#fafafa')
  } catch {
    // localStorage kapalıysa açık tema kalır
  }
})()
