import Storage from 'expo-sqlite/kv-store';

// Synchronous key-value storage for settings, streaks and bests.
export function load(key: string): string | null {
  try {
    return Storage.getItemSync(key);
  } catch {
    return null;
  }
}

export function save(key: string, value: string) {
  try {
    Storage.setItemSync(key, value);
  } catch {
    // Storage unavailable — the value just won't persist.
  }
}
