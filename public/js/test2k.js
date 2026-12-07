function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '&#39;');
}
function safeUrl(url) {
  if (!url || !/^https?:\/\//i.test(url)) return '#';
  return escapeHtml(url);
}
// padding to reach ~2k
const pad = 'x'.repeat(1500);
console.log('test2k', pad.length);
