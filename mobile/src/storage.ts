import Storage from 'expo-sqlite/kv-store';

// Synchronous key-value storage, mirroring the web app's localStorage keys.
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
