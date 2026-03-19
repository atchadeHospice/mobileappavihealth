import { View } from '@/components/ui/view';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import { useRouter } from 'expo-router';
import {
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    Platform,
    Alert,
} from 'react-native';
import {
    User,
    DollarSign,
    LogOut,
    ChevronRight,
    ChevronLeft,
    Database,
    Bell,
    Settings as SettingsIcon,
    ShieldCheck,
} from 'lucide-react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { useColor } from '@/hooks/useColor';
import { useAuthActions } from '@convex-dev/auth/react';
import { useFocusEffect } from 'expo-router';

const K = '#111111';
const GRAY = '#6B7280';

import { useLocalUser } from '@/hooks/useLocalUser';

export default function ProfileScreen() {
    const router = useRouter();
    const db = useSQLiteContext();
    const primary = useColor('primary');
    const { signOut } = useAuthActions();
    const { localUser, loading: userLoading } = useLocalUser();

    const [currency, setCurrency] = useState('F');
    const [stats, setStats] = useState({
        activeLots: 0,
        totalBirds: 0,
        mortalityRate: 0,
        totalRevenue: 0
    });

    useFocusEffect(
        useCallback(() => {
            if (localUser) {
                loadUserData(localUser.userId);
                loadSettings(localUser.userId);
            }
        }, [localUser])
    );

    const loadSettings = async (userId: string) => {
        try {
            const s: any = await db.getFirstAsync('SELECT currency FROM settings WHERE userId = ?', [userId]);
            if (s) setCurrency(s.currency);
        } catch (e) { console.error(e); }
    };

    const loadUserData = async (userId: string) => {
        try {
            const [lots, sales, mortality]: any = await Promise.all([
                db.getAllAsync('SELECT currentQuantity FROM batches WHERE status = "active" AND userId = ?', [userId]),
                db.getFirstAsync('SELECT SUM(quantity * price) as total FROM sales WHERE userId = ?', [userId]),
                db.getFirstAsync('SELECT SUM(quantity) as total FROM mortality WHERE userId = ?', [userId])
            ]);

            const activeCount = lots.length;
            const birdCount = lots.reduce((acc: number, curr: any) => acc + (curr.currentQuantity || 0), 0);
            const revenue = sales?.total || 0;
            const deaths = mortality?.total || 0;

            const rate = birdCount > 0 ? (deaths / (birdCount + deaths)) * 100 : 0;

            setStats({
                activeLots: activeCount,
                totalBirds: birdCount,
                totalRevenue: revenue,
                mortalityRate: parseFloat(rate.toFixed(1))
            });

        } catch (error) {
            console.error('Error loading profile stats:', error);
        }
    };

    const toggleCurrency = async () => {
        if (!localUser) return;
        const next = currency === 'F' ? '$' : 'F';
        await db.runAsync('UPDATE settings SET currency = ? WHERE userId = ?', [next, localUser.userId]);
        setCurrency(next);
    };

    const handleLogout = () => {
        Alert.alert(
            "Déconnexion",
            "Êtes-vous sûr de vouloir vous déconnecter ?",
            [
                { text: "Annuler", style: "cancel" },
                {
                    text: "Oui, quitter",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await signOut();
                            router.replace('/account' as any);
                        } catch (e) {
                            console.error('Logout error:', e);
                            router.replace('/account');
                        }
                    }
                }
            ]);
    };

    // initials
    const initials = (localUser?.name || 'U').split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();

    return (
        <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <ChevronLeft size={20} color={K} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Mon Profil</Text>
                <TouchableOpacity style={styles.settingsBtn}>
                    <SettingsIcon size={20} color={GRAY} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>

                {/* Avatar + identity */}
                <View style={styles.hero}>
                    <View style={[styles.avatar, { backgroundColor: primary }]}>
                        <Text style={styles.avatarText}>{initials}</Text>
                    </View>
                    <Text style={styles.name}>{localUser?.name || 'Éleveur AviHealth'}</Text>
                    <Text style={styles.email}>{localUser?.email || 'compte.ferme@avihealth.com'}</Text>
                </View>

                {/* Status Hero Card */}
                <Card style={styles.statusCard}>
                    <View style={styles.statusIconBox}>
                        <ShieldCheck size={24} color="#10B981" />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.statusTitle}>Version Illimitée</Text>
                        <Text style={styles.statusDesc}>Toutes les fonctionnalités sont débloquées pour votre ferme.</Text>
                    </View>
                    <TouchableOpacity onPress={() => router.push('/plans')}>
                        <Text style={[styles.statusLink, { color: primary }]}>Vérifier</Text>
                    </TouchableOpacity>
                </Card>

                {/* ── Paramètres ── */}
                <Text style={styles.sectionTitle}>CONFIGURATION</Text>
                <Card style={styles.settingsCard}>
                    <Row icon={DollarSign} iconBg="#F0FDF4" iconColor="#22C55E"
                        label="Devise de la ferme" value={currency === 'F' ? 'Franc CFA (F)' : 'Dollar ($)'}
                        onPress={toggleCurrency} />

                    <View style={styles.divider} />

                    <Row icon={Bell} iconBg="#EFF6FF" iconColor="#3B82F6"
                        label="Alertes & Notifications" onPress={() => router.push('/notifications')} />

                    <View style={styles.divider} />

                    <Row icon={User} iconBg="#F5F3FF" iconColor="#8B5CF6"
                        label="Informations personnelles" onPress={() => { }} />
                </Card>

                {/* ── Données ── */}
                <Text style={styles.sectionTitle}>SÉCURITÉ ET DONNÉES</Text>
                <Card style={styles.settingsCard}>
                    <Row icon={Database} iconBg="#F8FAFC" iconColor="#64748B"
                        label="Gestionnaire de Base de Données"
                        onPress={() => { }} />
                </Card>

                {/* Logout */}
                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.7}>
                    <View style={styles.logoutIconBox}>
                        <LogOut size={18} color="#EF4444" />
                    </View>
                    <Text style={styles.logoutText}>Se déconnecter de l'application</Text>
                </TouchableOpacity>

                <Text style={styles.version}>AviHealth • Version 2.0.0 (Accès Complet)</Text>

            </ScrollView>
        </View>
    );
}

function Row({
    icon: Icon, iconBg, iconColor, label, value, onPress,
}: {
    icon: any; iconBg: string; iconColor: string; label: string; value?: string; onPress: () => void;
}) {
    return (
        <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.6}>
            <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
                <Icon size={18} color={iconColor} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{label}</Text>
                {value && <Text style={styles.rowValue}>{value}</Text>}
            </View>
            <ChevronRight size={16} color="#CBD5E1" />
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: 16,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    backBtn: {
        width: 40, height: 40, borderRadius: 12,
        backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0',
        justifyContent: 'center', alignItems: 'center',
    },
    settingsBtn: {
        width: 40, height: 40,
        justifyContent: 'center', alignItems: 'center',
    },
    headerTitle: { fontSize: 18, fontWeight: '900', color: K },

    hero: { alignItems: 'center', marginBottom: 30, marginTop: 10 },
    avatar: {
        width: 90, height: 90, borderRadius: 32,
        justifyContent: 'center', alignItems: 'center',
        marginBottom: 16,
        elevation: 4,
        shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10,
    },
    avatarText: { fontSize: 32, fontWeight: '900', color: '#fff' },
    name: { fontSize: 22, fontWeight: '900', color: K, marginBottom: 4 },
    email: { fontSize: 14, color: GRAY, opacity: 0.8 },

    statusCard: {
        flexDirection: 'row', alignItems: 'center', gap: 15,
        padding: 20, borderRadius: 24, backgroundColor: 'white',
        borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 30,
    },
    statusIconBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#F0FDF4', justifyContent: 'center', alignItems: 'center' },
    statusTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
    statusDesc: { fontSize: 12, color: '#64748B', marginTop: 2, lineHeight: 18 },
    statusLink: { fontSize: 12, fontWeight: '800' },

    sectionTitle: {
        fontSize: 11, fontWeight: '900', color: '#94A3B8',
        letterSpacing: 1.2, marginBottom: 12, marginLeft: 4,
    },
    settingsCard: {
        backgroundColor: '#fff', borderRadius: 24, borderWidth: 1,
        borderColor: '#F1F5F9', padding: 8, marginBottom: 30,
        elevation: 0,
    },
    row: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 14 },
    rowIcon: { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    rowLabel: { fontSize: 15, fontWeight: '800', color: '#334155' },
    rowValue: { fontSize: 12, color: GRAY, fontWeight: '600', marginTop: 2 },

    divider: { height: 1, backgroundColor: '#F8FAFC', marginHorizontal: 12 },

    logoutBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 12, paddingVertical: 20, borderRadius: 20,
        backgroundColor: '#FEF2F2', marginBottom: 20,
    },
    logoutIconBox: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' },
    logoutText: { fontSize: 15, fontWeight: '800', color: '#EF4444' },
    version: { textAlign: 'center', fontSize: 12, color: '#CBD5E1', fontWeight: '700', marginTop: 10 },
});
