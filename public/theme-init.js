// Apply the saved theme before the app loads so the page doesn't flash light.
try {
  var t = localStorage.getItem('theme')
  var modern = t === 'modern'
  var dark = modern || t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.classList.toggle('modern', modern)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
} catch {}
