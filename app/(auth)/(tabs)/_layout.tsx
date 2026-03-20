import { Tabs, useRouter } from 'expo-router';
import { useColor } from '@/hooks/useColor';
import { Platform, View, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabLayout() {
    const primary = useColor('primary');
    const insets = useSafeAreaInsets();
    const router = useRouter();

    const TAB_BAR_BASE_HEIGHT = Platform.OS === 'ios' ? 54 : 64;

    return (
        <View style={{ flex: 1 }}>
            <Tabs
                screenOptions={{
                    headerShown: false,
                    tabBarActiveTintColor: primary,
                    tabBarInactiveTintColor: '#94A3B8',
                    tabBarHideOnKeyboard: true,
                    tabBarStyle: {
                        backgroundColor: '#FFFFFF',
                        height: TAB_BAR_BASE_HEIGHT + insets.bottom,
                        borderTopWidth: 1,
                        borderTopColor: '#F8FAFC',
                        paddingTop: 10,
                        paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
                        elevation: 8,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: -4 },
                        shadowOpacity: 0.05,
                        shadowRadius: 12,
                    },
                    tabBarLabelStyle: {
                        fontSize: 12,
                        fontWeight: '600',
                        marginTop: 2,
                    },
                }}>
                <Tabs.Screen
                    name="dashboard"
                    options={{
                        title: 'Bord',
                        tabBarIcon: ({ color, focused }) => (
                            <MaterialCommunityIcons
                                name={focused ? "view-dashboard" : "view-dashboard-outline"}
                                size={24}
                                color={color}
                            />
                        )
                    }}
                />

                <Tabs.Screen
                    name="analytics"
                    options={{
                        title: 'Analyses',
                        tabBarIcon: ({ color, focused }) => (
                            <MaterialCommunityIcons
                                name={focused ? "chart-box" : "chart-box-outline"}
                                size={24}
                                color={color}
                            />
                        )
                    }}
                />
                <Tabs.Screen
                    name="tasks"
                    options={{
                        title: 'Tâches',
                        tabBarIcon: ({ color, focused }) => (
                            <MaterialCommunityIcons
                                name={focused ? "calendar-check" : "calendar-check-outline"}
                                size={24}
                                color={color}
                            />
                        )
                    }}
                />
                <Tabs.Screen
                    name="contacts"
                    options={{
                        title: 'Annuaire',
                        tabBarIcon: ({ color, focused }) => (
                            <MaterialCommunityIcons
                                name={focused ? "account-box-multiple" : "account-box-multiple-outline"}
                                size={24}
                                color={color}
                            />
                        )
                    }}
                />
                <Tabs.Screen
                    name="sync"
                    options={{
                        title: 'Sync',
                        tabBarIcon: ({ color, focused }) => (
                            <MaterialCommunityIcons
                                name={focused ? "cloud-sync" : "cloud-outline"}
                                size={24}
                                color={color}
                            />
                        )
                    }}
                />
            </Tabs>

            {/* Chat-style Floating Scan Button */}
            <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push('/lots/ai-scan' as any)}
                style={[
                    styles.fab,
                    {
                        backgroundColor: primary,
                        bottom: insets.bottom + TAB_BAR_BASE_HEIGHT + 16,
                    }
                ]}
            >
                <MaterialCommunityIcons name="qrcode-scan" size={26} color="white" />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    fab: {
        position: 'absolute',
        right: 20,
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        zIndex: 100,
    }
});
