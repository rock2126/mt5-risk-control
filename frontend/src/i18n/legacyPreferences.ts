// Keep saved layouts, theme and language when upgrading an existing installation.
export function migratePreferences(storage: Storage) {
  for (const key of Object.keys(storage)) {
    if (!key.startsWith("finctra:") && key !== "finctra-console-theme")
      continue;
    const replacement = key.replace(/^finctra/, "lex");
    const previous = storage.getItem(key);
    if (previous !== null && storage.getItem(replacement) === null)
      storage.setItem(replacement, previous);
    storage.removeItem(key);
  }
}
