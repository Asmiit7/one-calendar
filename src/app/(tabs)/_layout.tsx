import { Tabs, usePathname, useRouter } from 'expo-router';
import {
  ArrowLeftRight,
  BellRing,
  CalendarDays,
  Settings,
} from 'lucide-react-native';
import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { getStrings } from '../../data/i18n';

const NAV_ITEMS = [
  { name: 'index', href: '/', match: '/', key: 'navCalendars', Icon: CalendarDays },
  { name: 'convert', href: '/convert', match: '/convert', key: 'navConvert', Icon: ArrowLeftRight },
  { name: 'events', href: '/events', match: '/events', key: 'navEvents', Icon: BellRing },
  { name: 'settings', href: '/settings', match: '/settings', key: 'navSettings', Icon: Settings },
] as const;

function CustomTabBar() {
  const { settings, theme, activeAccent, fonts } = useApp();
  const t = getStrings(settings.uiLanguage);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();

  // Desktop renders top navigation bar instead
  if (width >= 900) return null;

  return (
    <View
      style={[
        styles.bottomBar,
        {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      {NAV_ITEMS.map(({ href, match, key, Icon }) => {
        const label = t[key];
        const isActive =
          match === '/'
            ? pathname === '/' || pathname === '/index'
            : pathname.startsWith(match);
        const color = isActive ? activeAccent.primary : theme.textMuted;

        return (
          <Pressable
            key={href}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: isActive }}
            onPress={() => router.navigate(href)}
            style={({ pressed }) => [
              styles.bottomItem,
              pressed && { opacity: 0.65 },
            ]}
          >
            <Icon size={20} color={color} />
            <Text
              numberOfLines={1}
              style={[
                styles.bottomLabel,
                {
                  color,
                  fontFamily:
                    settings.uiLanguage === 'ne' || settings.uiLanguage === 'hi'
                      ? fonts.devanagari
                      : settings.uiLanguage === 'zh'
                        ? fonts.sc
                        : fonts.sans,
                  fontWeight: isActive ? '600' : '500',
                },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { settings, theme, activeAccent, fonts } = useApp();
  const t = getStrings(settings.uiLanguage);
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const pathname = usePathname();
  const router = useRouter();

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {isWide && (
        <View
          style={[
            styles.topNav,
            {
              backgroundColor: theme.surfaceSubtle,
              borderBottomColor: theme.border,
            },
          ]}
        >
          <View style={styles.brand}>
            <Image
              source={require('../../../assets/icon.png')}
              style={styles.brandLogo}
              accessibilityLabel="One Calendar logo"
            />
            <Text
              style={[
                styles.brandTitle,
                { color: theme.textPrimary, fontFamily: fonts.sans },
              ]}
            >
              {t.appName}
            </Text>
          </View>

          <View style={styles.navLinks}>
            {NAV_ITEMS.map(({ href, match, key, Icon }) => {
              const label = t[key];
              const isActive =
                match === '/'
                  ? pathname === '/' || pathname === '/index'
                  : pathname.startsWith(match);
              return (
                <Pressable
                  key={href}
                  onPress={() => router.navigate(href)}
                  style={({ pressed }) => [
                    styles.navLink,
                    isActive && { backgroundColor: theme.surfaceElevated },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Icon
                    size={15}
                    color={isActive ? theme.textPrimary : theme.textMuted}
                  />
                  <Text
                    style={[
                      styles.navLinkText,
                      {
                        fontFamily:
                          settings.uiLanguage === 'ne' || settings.uiLanguage === 'hi'
                            ? fonts.devanagari
                            : settings.uiLanguage === 'zh'
                              ? fonts.sc
                              : fonts.sans,
                        color: isActive ? theme.textPrimary : theme.textSecondary,
                        fontWeight: isActive ? '600' : '500',
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.topNavRight} />
        </View>
      )}

      <View style={styles.content}>
        <Tabs
          tabBar={() => <CustomTabBar />}
          screenOptions={{
            headerShown: false,
          }}
        >
          <Tabs.Screen name="index" options={{ title: 'Calendars' }} />
          <Tabs.Screen name="convert" options={{ title: 'Convert' }} />
          <Tabs.Screen name="events" options={{ title: 'Events' }} />
          <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        </Tabs>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topNav: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 160,
  },
  brandLogo: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
  brandTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  navLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  navLinkText: {
    fontSize: 13,
  },
  topNavRight: {
    minWidth: 160,
  },
  content: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 46,
  },
  bottomLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
});
