// Shared by the Electron main process and the renderer. The calendar alone picks the theme.
function resolveSeason(now = new Date()) {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  if (month === 12 || (month === 1 && day <= 14)) return 'new-year';
  if ((month === 10 && day >= 15) || (month === 11 && day <= 5)) return 'halloween';
  return 'classic';
}

if (typeof module !== 'undefined') module.exports = { resolveSeason };
