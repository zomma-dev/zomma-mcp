let theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
try {
  theme = localStorage.getItem("theme") || theme
} catch {}
document.documentElement.dataset.theme = theme === "dark" ? "dark" : "light"
