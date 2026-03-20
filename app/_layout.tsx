import { Auth } from '@/components/auth/auth';
import { SQLiteProvider } from 'expo-sqlite';
import { migrateDbIfNeeded } from '../db/init';
import { Spinner } from '@/components/ui/spinner';
import { View } from '@/components/ui/view';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Colors } from '@/theme/colors';
import { ThemeProvider } from '@/theme/theme-provider';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import {
  Authenticated,
  AuthLoading,
  ConvexReactClient,
  Unauthenticated,
} from 'convex/react';
import { osName } from 'expo-device';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import * as NavigationBar from 'expo-navigation-bar';
import { router, Stack } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';
import * as Notifications from 'expo-notifications';
import { useKeepAwake } from 'expo-keep-awake';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Inter_900Black
} from '@expo-google-fonts/inter';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

SplashScreen.setOptions({
  duration: 200,
  fade: true,
});

const secureStorage = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
};

const convex = new ConvexReactClient(process.env.EXPO_PUBLIC_CONVEX_URL!, {
  unsavedChangesWarning: false,
});

function useNotificationObserver() {
  useEffect(() => {
    function redirect(notification: Notifications.Notification) {
      const url = notification.request.content.data?.url;
      if (typeof url === 'string') {
        router.push(url as any);
      }
    }

    const response = Notifications.getLastNotificationResponse();
    // @ts-ignore
    if (response?.notification) {
      // @ts-ignore
      redirect(response.notification);
    }

    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      redirect(response.notification);
    });

    return () => {
      subscription.remove();
    };
  }, []);
}

export default function RootLayout() {
  useKeepAwake();
  useNotificationObserver();
  const colorScheme = useColorScheme() || 'light';
  const [fontsLoaded, fontError] = useFonts({
    Inter: Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
    'Inter-ExtraBold': Inter_800ExtraBold,
    'Inter-Black': Inter_900Black,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (Platform.OS === 'android') {
      const bgColor = '#FFFFFF';
      NavigationBar.setButtonStyleAsync('dark');
      NavigationBar.setBackgroundColorAsync(bgColor);
    }
  }, [colorScheme]);

  // Keep the root view background color in sync with the current theme
  useEffect(() => {
    setBackgroundColorAsync(
      colorScheme === 'dark' ? Colors.dark.background : Colors.light.background
    );
  }, [colorScheme]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <StatusBar style={'dark'} animated />

          <SQLiteProvider databaseName="avihealth.db" onInit={migrateDbIfNeeded} useSuspense>
            <ConvexAuthProvider
              client={convex}
              storage={
                Platform.OS === 'android' || Platform.OS === 'ios'
                  ? secureStorage
                  : undefined
              }
            >
              <AuthLoading>
                <View
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Spinner size='lg' variant='circle' />
                </View>
              </AuthLoading>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name='(auth)' options={{ headerShown: false }} />

                <Stack.Screen
                  name='sheet'
                  options={{
                    headerShown: false,
                    sheetGrabberVisible: true,
                    sheetAllowedDetents: [0.4, 0.7, 1],
                    contentStyle: {
                      backgroundColor: isLiquidGlassAvailable()
                        ? 'transparent'
                        : colorScheme === 'dark'
                          ? Colors.dark.card
                          : Colors.light.card,
                    },
                    headerTransparent: Platform.OS === 'ios' ? true : false,
                    headerLargeTitle: false,
                    title: '',
                    presentation:
                      Platform.OS === 'ios'
                        ? isLiquidGlassAvailable() && osName !== 'iPadOS'
                          ? 'formSheet'
                          : 'modal'
                        : 'modal',
                    sheetInitialDetentIndex: 0,
                    headerStyle: {
                      backgroundColor:
                        Platform.OS === 'ios'
                          ? 'transparent'
                          : colorScheme === 'dark'
                            ? Colors.dark.card
                            : Colors.light.card,
                    },
                    headerBlurEffect: isLiquidGlassAvailable()
                      ? undefined
                      : colorScheme === 'dark'
                        ? 'dark'
                        : 'light',
                  }}
                />
                <Stack.Screen name='+not-found' />
                <Stack.Screen name='account' />
                <Stack.Screen name='onboarding' />
              </Stack>
            </ConvexAuthProvider>
          </SQLiteProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
