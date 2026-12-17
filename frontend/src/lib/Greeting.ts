export function getGreeting(date: Date = new Date()): 'pagi' | 'siang' | 'sore' | 'malam' {
  const h = date.getHours();
  if (h < 11) return 'pagi';
  if (h < 15) return 'siang';
  if (h < 19) return 'sore';
  return 'malam';
}