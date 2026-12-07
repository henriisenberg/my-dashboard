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
console.log('p01 loaded');
