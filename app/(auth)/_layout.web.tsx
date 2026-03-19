import { useAuth } from '@/hooks/useAuth';
import { Slot, router, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { View, ActivityIndicator, Pressable, StyleSheet, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Colors } from '@/theme/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Link } from 'expo-router';
import { LayoutDashboard, Egg, CreditCard, Stethoscope, Wind, Package, Beef, LogOut } from 'lucide-react-native';
import { useAuthActions } from '@convex-dev/auth/react';

export default function AuthLayoutWeb() {
    const { isAuthenticated, isLoading } = useAuth();
    const segments = useSegments();
    const colorScheme = useColorScheme() || 'light';
    const colors = Colors[colorScheme];
    const { signOut } = useAuthActions();

    useEffect(() => {
        if (isLoading) return;
        const currentSegments = segments as any;
        const onAccountPage = currentSegments[0] === 'account';

        if (!isAuthenticated && !onAccountPage) {
            router.replace('/account' as any);
        } else if (isAuthenticated && onAccountPage) {
            router.replace('/dashboard' as any);
        }
    }, [isAuthenticated, isLoading, segments]);

    if (isLoading) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator size="large" />
            </View>
        );
    }

    // If not authenticated, we let the Slot handle it (account page or redirection)
    if (!isAuthenticated) {
        return <Slot />;
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Sidebar */}
            <View style={[styles.sidebar, { borderRightColor: colors.border, backgroundColor: colorScheme === 'dark' ? '#0A0A0A' : '#FAFAFA' }]}>
                <View style={styles.logoContainer}>
                    <Text style={styles.logoText}>AviHealth</Text>
                </View>

                <View style={styles.nav}>
                    <SidebarLink href="/dashboard" label="Tableau de bord" icon={LayoutDashboard} />
                    <View style={styles.sectionTitle}>
                        <Text variant="caption" style={{ color: colors.textMuted }}>GESTION</Text>
                    </View>
                    <SidebarLink href="/oeufs" label="Mes Oeufs" icon={Egg} />
                    <SidebarLink href="/lots" label="Mes Lots" icon={Package} />
                    <SidebarLink href="/incubation" label="Incubation" icon={Wind} />

                    <View style={styles.sectionTitle}>
                        <Text variant="caption" style={{ color: colors.textMuted }}>FINANCES & SANTÉ</Text>
                    </View>
                    <SidebarLink href="/depenses" label="Dépenses" icon={CreditCard} />
                    <SidebarLink href="/health" label="Santé" icon={Stethoscope} />
                    <SidebarLink href="/med-feed" label="Alimentation" icon={Beef} />
                </View>

                <Pressable
                    onPress={() => signOut()}
                    style={({ pressed }) => [styles.logoutButton, { opacity: pressed ? 0.7 : 1 }]}
                >
                    <Icon name={LogOut} size={20} color={colors.destructive} />
                    <Text style={[styles.logoutText, { color: colors.destructive }]}>Déconnexion</Text>
                </Pressable>
            </View>

            {/* Main Content */}
            <View style={styles.main}>
                <Slot />
            </View>
        </View>
    );
}

function SidebarLink({ href, label, icon }: { href: any, label: string, icon: any }) {
    const colorScheme = useColorScheme() || 'light';
    const colors = Colors[colorScheme];
    const segments = useSegments() as any;

    const path = '/' + (segments.length > 0 ? segments.join('/') : '');
    const isActive = path === href || (href !== '/' && path.startsWith(href));

    return (
        <Link href={href} asChild>
            <Pressable style={({ hovered }: any) => [
                styles.navItem,
                hovered && { backgroundColor: colorScheme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)' },
                isActive && { backgroundColor: colors.primary + '15' }
            ]}>
                <Icon name={icon} size={20} color={isActive ? colors.primary : (colorScheme === 'dark' ? '#A1A1AA' : '#71717A')} />
                <Text style={[
                    styles.navText,
                    { color: colorScheme === 'dark' ? '#D4D4D8' : '#3F3F46' },
                    isActive && { color: colors.primary, fontWeight: '700' }
                ]}>{label}</Text>
            </Pressable>
        </Link>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        flexDirection: 'row',
        ...Platform.select({
            web: {
                height: '100vh' as any,
            },
            default: {
                flex: 1
            }
        })
    },
    loading: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sidebar: {
        width: 280,
        borderRightWidth: 1,
        padding: 24,
        justifyContent: 'space-between',
    },
    logoContainer: {
        marginBottom: 44,
        paddingHorizontal: 12,
    },
    logoText: {
        fontSize: 26,
        fontWeight: '900',
        color: '#22C55E',
        letterSpacing: -1,
    },
    nav: {
        flex: 1,
    },
    navItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 14,
        marginBottom: 4,
    },
    navText: {
        marginLeft: 14,
        fontSize: 15,
        fontWeight: '500',
    },
    sectionTitle: {
        marginTop: 24,
        marginBottom: 8,
        paddingHorizontal: 14,
    },
    main: {
        flex: 1,
        overflow: 'auto' as any,
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 14,
        marginTop: 20,
    },
    logoutText: {
        marginLeft: 14,
        fontSize: 15,
        fontWeight: '700',
    }
});
