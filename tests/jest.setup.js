/* global jest */

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('expo-sqlite', () => {
  const settingsStore = new Map();
  const eventsStore = new Map();

  const normalizeParams = (args) => {
    if (args.length === 1 && Array.isArray(args[0])) {
      return args[0];
    }
    return args;
  };

  return {
    openDatabaseAsync: jest.fn(async () => ({
      execAsync: jest.fn(async () => {}),
      runAsync: jest.fn(async (sql, ...args) => {
        const params = normalizeParams(args);
        const norm = String(sql).replace(/\s+/g, ' ').trim().toUpperCase();
        if (norm.startsWith('INSERT OR REPLACE INTO SETTINGS_JSON')) {
          const [key, value] = params;
          settingsStore.set(String(key), value);
        } else if (norm.startsWith('INSERT OR REPLACE INTO EVENTS')) {
          const [id, payload_json, updated_at] = params;
          eventsStore.set(String(id), { id, payload_json, updated_at });
        } else if (norm.startsWith('DELETE FROM EVENTS WHERE ID =')) {
          const [id] = params;
          eventsStore.delete(String(id));
        } else if (norm.startsWith('DELETE FROM EVENTS')) {
          eventsStore.clear();
        } else if (norm.startsWith('DELETE FROM SETTINGS_JSON WHERE KEY =')) {
          const [key] = params;
          settingsStore.delete(String(key));
        } else if (norm.startsWith('DELETE FROM SETTINGS_JSON')) {
          settingsStore.clear();
        }
        return { changes: 1, lastInsertRowId: 1 };
      }),
      getFirstAsync: jest.fn(async (sql, ...args) => {
        const params = normalizeParams(args);
        const norm = String(sql).replace(/\s+/g, ' ').trim().toUpperCase();
        if (norm.startsWith('SELECT VALUE FROM SETTINGS_JSON WHERE KEY =')) {
          const [key] = params;
          if (!settingsStore.has(String(key))) return null;
          return { value: settingsStore.get(String(key)) };
        }
        if (norm.startsWith('SELECT') && norm.includes('FROM EVENTS WHERE ID =')) {
          const [id] = params;
          return eventsStore.get(String(id)) ?? null;
        }
        return null;
      }),
      getAllAsync: jest.fn(async (sql) => {
        const norm = String(sql).replace(/\s+/g, ' ').trim().toUpperCase();
        if (norm.startsWith('SELECT') && norm.includes('FROM EVENTS')) {
          return Array.from(eventsStore.values());
        }
        if (norm.startsWith('SELECT') && norm.includes('FROM SETTINGS_JSON')) {
          return Array.from(settingsStore.entries()).map(([key, value]) => ({
            key,
            value,
          }));
        }
        return [];
      }),
      withTransactionAsync: jest.fn(async (fn) => fn()),
    })),
  };
});

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted', granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(async () => 'mock-notification-id'),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  SchedulableTriggerInputTypes: {
    DATE: 'date',
  },
}));

jest.mock('expo-font', () => ({
  loadAsync: jest.fn(async () => {}),
  isLoaded: jest.fn(() => true),
  useFonts: jest.fn(() => [true, null]),
}));

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///mock-documents/',
  writeAsStringAsync: jest.fn(async () => {}),
  readAsStringAsync: jest.fn(async () => '{}'),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));
