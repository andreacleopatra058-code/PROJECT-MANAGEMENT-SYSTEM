export function toTitleCase(text) {
  if (text == null || text === '') return text;

  return String(text).replace(/[A-Za-z][A-Za-z']*/g, (word) => {
    if (word.length > 1 && word === word.toUpperCase()) return word;
    if (/[a-z]/.test(word[0]) && /[A-Z]/.test(word.slice(1))) return word;
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}
