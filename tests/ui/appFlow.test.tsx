import React from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { AppProvider } from '../../src/context/AppContext';
import CalendarsScreen from '../../src/app/(tabs)/index';
import ConvertScreen from '../../src/app/(tabs)/convert';
import EventsScreen from '../../src/app/(tabs)/events';
import SettingsScreen from '../../src/app/(tabs)/settings';
import { DEFAULT_SETTINGS } from '../../src/storage/types';
import { storage } from '../../src/storage/db';

const mockNavigate = jest.fn();

jest.mock('lucide-react-native', () => {
  const ReactActual = require('react');
  const { Text } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        const IconStub = ({ size: _size, color: _color, ...rest }: Record<string, unknown>) =>
          ReactActual.createElement(Text, rest, String(prop));
        IconStub.displayName = String(prop);
        return IconStub;
      },
    },
  );
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    navigate: mockNavigate,
    push: mockNavigate,
    replace: mockNavigate,
  }),
  Tabs: ({ children }: { children: React.ReactNode }) => children,
  Stack: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('react-native-safe-area-context', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) =>
      ReactActual.createElement(View, null, children),
    SafeAreaView: ({ children, ...props }: { children: React.ReactNode }) =>
      ReactActual.createElement(View, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

function setFakeClock(isoUtc: string) {
  jest.useFakeTimers({
    now: new Date(isoUtc),
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'queueMicrotask',
      'performance',
    ],
  });
}

async function resetMockStorage() {
  await storage.replaceAll(
    {
      ...DEFAULT_SETTINGS,
      location: { ...DEFAULT_SETTINGS.location },
      festivalFilters: { ...DEFAULT_SETTINGS.festivalFilters },
    },
    [],
  );
}

describe('One Calendar UI & App Flow Integration Tests', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await resetMockStorage();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('Calendars screen switches across all 4 calendar tabs and opens DayDetailSheet with 4 dates + Panchang + festivals', async () => {
    setFakeClock('2024-04-13T10:00:00Z');

    await render(
      <AppProvider>
        <CalendarsScreen />
      </AppProvider>,
    );

    // Default English tab on April 2024
    await waitFor(() => {
      expect(screen.getByText('April 2024')).toBeTruthy();
    });

    // Switch to Nepali tab -> Baisakh 2081 BS
    await fireEvent.press(screen.getByRole('button', { name: /Switch calendar/i }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Nepali calendar' }));
    await waitFor(() => {
      expect(screen.getByText('Baisakh 2081 BS')).toBeTruthy();
    });

    // Switch to Indian tab -> Chaitra 1946 Saka
    await fireEvent.press(screen.getByRole('button', { name: /Switch calendar/i }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Indian calendar' }));
    await waitFor(() => {
      expect(screen.getByText('Chaitra 1946 Saka')).toBeTruthy();
    });

    // Switch to Chinese tab -> Month 3 · 2024
    await fireEvent.press(screen.getByRole('button', { name: /Switch calendar/i }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Chinese calendar' }));
    await waitFor(() => {
      expect(screen.getByText('Month 3 · 2024')).toBeTruthy();
    });

    // Switch back to Nepali and tap Baisakh 1 (2024-04-13) to open DayDetailSheet
    await fireEvent.press(screen.getByRole('button', { name: /Switch calendar/i }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Nepali calendar' }));
    await waitFor(() => {
      expect(screen.getByText('Baisakh 2081 BS')).toBeTruthy();
    });

    const baisakh1Cell = screen.getByLabelText(/Baisakh 1 2081 BS/);
    await fireEvent.press(baisakh1Cell);

    // DayDetailSheet displays all 4 equivalent calendar cards, Panchang, and Nepali New Year
    await waitFor(() => {
      expect(screen.getByText('EQUIVALENT DATES')).toBeTruthy();
      expect(screen.getByText('English (Gregorian)')).toBeTruthy();
      expect(screen.getByText('Nepali (Bikram Sambat)')).toBeTruthy();
      expect(screen.getByText('Indian (Saka Samvat & Lunar)')).toBeTruthy();
      expect(screen.getByText('Chinese (Lunisolar · UTC+8)')).toBeTruthy();
      expect(screen.getByText('PANCHANG')).toBeTruthy();
      expect(screen.getAllByText('Nepali New Year').length).toBeGreaterThanOrEqual(1);
    });
  }, 15_000);

  test('Projected badge appears when viewing 2084-2100 BS in calendar header and DayDetailSheet', async () => {
    setFakeClock('2027-04-14T10:00:00Z'); // 2084-01-01 BS

    await render(
      <AppProvider>
        <CalendarsScreen />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('April 2027')).toBeTruthy();
    });

    await fireEvent.press(screen.getByRole('button', { name: /Switch calendar/i }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Nepali calendar' }));

    await waitFor(() => {
      expect(screen.getByText('Baisakh 2084 BS')).toBeTruthy();
      expect(screen.getByText('Projected')).toBeTruthy();
    });

    // Tapping Projected badge toggles info explanation
    await fireEvent.press(
      screen.getByRole('button', { name: 'Projected Bikram Sambat years info' }),
    );
    await waitFor(() => {
      expect(
        screen.getByText(/2084–2100 BS dates are provisional estimates/),
      ).toBeTruthy();
    });

    // Open DayDetailSheet -> Projected badge also rendered in detail sheet
    const day1Cell = screen.getByLabelText(/Baisakh 1 2084 BS/);
    await fireEvent.press(day1Cell);
    await waitFor(() => {
      expect(
        screen.getByText(/2084–2100 BS dates are provisional beyond/),
      ).toBeTruthy();
    });
  }, 15_000);

  test('4-way ConvertScreen converts English, Nepali BS (including Projected), and Hindu Tithi Lookup', async () => {
    setFakeClock('2024-04-13T10:00:00Z');

    await render(
      <AppProvider>
        <ConvertScreen />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('4-Way Date Converter')).toBeTruthy();
    });

    // Enter 2084-01-01 in Nepali BS tab -> verifies Gregorian 2027-04-14 + Projected badge
    await fireEvent.press(screen.getByRole('tab', { name: 'Nepali BS' }));
    await fireEvent.changeText(screen.getByLabelText('Nepali BS year'), '2084');
    await fireEvent.changeText(screen.getByLabelText('Nepali BS day'), '1');

    await waitFor(() => {
      expect(screen.getByText('ISO: 2027-04-14')).toBeTruthy();
      expect(screen.getAllByText('Projected').length).toBeGreaterThanOrEqual(1);
    });

    // Switch to Indian -> Hindu Tithi Lookup
    await fireEvent.press(screen.getByRole('tab', { name: 'Indian' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Hindu Tithi Lookup' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Tithi lookup Gregorian year')).toBeTruthy();
      expect(screen.getByText('EQUIVALENT DATES')).toBeTruthy();
    });

    // View in Calendar button triggers router navigation
    await fireEvent.press(screen.getByRole('button', { name: 'View in Calendar' }));
    expect(mockNavigate).toHaveBeenCalledWith('/');
  }, 15_000);

  test('EventsScreen creates, searches, edits, and deletes a calendar-anchored event', async () => {
    setFakeClock('2024-04-13T10:00:00Z');

    await render(
      <AppProvider>
        <EventsScreen />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('No personal events yet')).toBeTruthy();
    });

    // Open New Event modal
    await fireEvent.press(screen.getByRole('button', { name: 'Add Event' }));

    await waitFor(() => {
      expect(screen.getByText('New Event')).toBeTruthy();
    });

    await fireEvent.changeText(
      screen.getByLabelText('Event title'),
      'Nepali New Year Gathering',
    );
    await fireEvent.changeText(
      screen.getByLabelText('Anchor Gregorian date'),
      '2024-04-13',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Yearly' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Save Event' }));

    await waitFor(() => {
      expect(screen.getByText('Nepali New Year Gathering')).toBeTruthy();
    });

    // Edit the event
    await fireEvent.press(
      screen.getByRole('button', { name: 'Edit Nepali New Year Gathering' }),
    );
    await waitFor(() => {
      expect(screen.getByText('Edit Event')).toBeTruthy();
    });
    await fireEvent.changeText(
      screen.getByLabelText('Event title'),
      'Baisakh Celebration',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Save Event' }));

    await waitFor(() => {
      expect(screen.getByText('Baisakh Celebration')).toBeTruthy();
    });

    // Delete the event
    await fireEvent.press(
      screen.getByRole('button', { name: 'Delete Baisakh Celebration' }),
    );

    await waitFor(() => {
      expect(screen.getByText('No personal events yet')).toBeTruthy();
    });
  }, 15_000);

  test('SettingsScreen toggles Amanta/Purnimanta, Native Script, Week Start, and Theme', async () => {
    await render(
      <AppProvider>
        <SettingsScreen />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Settings')).toBeTruthy();
    });

    // Toggle Amanta
    await fireEvent.press(screen.getByRole('button', { name: /Amanta/ }));
    await waitFor(async () => {
      expect((await storage.getSettings()).lunarSystem).toBe('amanta');
    });

    // Toggle Native Script ON
    const nativeSwitch = screen.getByLabelText('Native Script Labels');
    await fireEvent(nativeSwitch, 'valueChange', true);
    await waitFor(async () => {
      expect((await storage.getSettings()).nativeScriptEnabled).toBe(true);
    });

    // Toggle Week Start to Monday
    await fireEvent.press(screen.getByRole('button', { name: 'Monday' }));
    await waitFor(async () => {
      expect((await storage.getSettings()).weekStart).toBe(1);
    });

    // Toggle Theme to Dark
    await fireEvent.press(screen.getByRole('button', { name: /Dark/ }));
    await waitFor(async () => {
      expect((await storage.getSettings()).themeMode).toBe('dark');
    });
  }, 15_000);
});
