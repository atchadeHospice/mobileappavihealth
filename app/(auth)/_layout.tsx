import { useAuth } from '@/hooks/useAuth';
import { Stack, router, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NotificationManager } from '@/components/NotificationManager';

export default function AuthLayout() {
    const { isAuthenticated, isLoading } = useAuth();
    const segments = useSegments();

    useEffect(() => {
        if (isLoading) return;

        const currentSegments = segments as any;
        const isExemptPage = currentSegments[0] === 'account' || currentSegments[0] === 'onboarding';

        if (!isAuthenticated && !isExemptPage) {
            router.replace('/account' as any);
        } else if (isAuthenticated && (currentSegments[0] === 'account')) {
            router.replace('/(tabs)' as any);
        }
    }, [isAuthenticated, isLoading, segments]);

    if (isLoading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" />
            </View>
        );
    }

    return (
        <>
            <NotificationManager />
            <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="add-lot" options={{ headerShown: false }} />
                <Stack.Screen name="incubation" options={{ headerShown: false }} />
                <Stack.Screen name="mortality-history" options={{ headerShown: false }} />
                <Stack.Screen name="notifications" options={{ headerShown: false }} />
                <Stack.Screen name="plans" options={{ headerShown: false }} />


                <Stack.Screen name="depenses/index" options={{ headerShown: false }} />
                <Stack.Screen name="depenses/add" options={{ headerShown: false }} />
                <Stack.Screen name="depenses/[id]" options={{ headerShown: false }} />

                <Stack.Screen name="health/index" options={{ headerShown: false }} />
                <Stack.Screen name="health/[id]" options={{ headerShown: false }} />

                <Stack.Screen name="lots/index" options={{ headerShown: false }} />
                <Stack.Screen name="lots/ai-scan" options={{ headerShown: false }} />
                <Stack.Screen name="lots/record-sale" options={{ headerShown: false }} />
                <Stack.Screen name="lots/report-mortality" options={{ headerShown: false }} />
                <Stack.Screen name="lots/[id]" options={{ headerShown: false }} />

                <Stack.Screen name="med-feed/index" options={{ headerShown: false }} />
                <Stack.Screen name="med-feed/[id]" options={{ headerShown: false }} />

                <Stack.Screen name="oeufs/index" options={{ headerShown: false }} />
                <Stack.Screen name="oeufs/add" options={{ headerShown: false }} />
                <Stack.Screen name="oeufs/[id]" options={{ headerShown: false }} />

                <Stack.Screen name="incubation/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="sales-history" options={{ headerShown: false }} />
                <Stack.Screen name="profile" options={{ headerShown: false }} />
                <Stack.Screen name="team" options={{ headerShown: false }} />
            </Stack>
        </>
    );
}
