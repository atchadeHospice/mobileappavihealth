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
    Lock,
} from 'lucide-react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { useColor } from '@/hooks/useColor';
import { useAuthActions } from '@convex-dev/auth/react';
import { useFocusEffect } from 'expo-router';
import { exportToExcel } from '@/services/exportService';

const K = '#111111';
const GRAY = '#6B7280';

import { useLocalUser } from '@/hooks/useLocalUser';
import { useSubscription } from '@/hooks/useSubscription';
import { formatLocalISO } from '@/utils/date';

export default function ProfileScreen() {
    const router = useRouter();
    const db = useSQLiteContext();
    const primary = useColor('primary');
    const { signOut } = useAuthActions();
    const { localUser, loading: userLoading } = useLocalUser();
    const { isSubscribed, plan, expiryDate } = useSubscription();
    const isExportEligible = isSubscribed;

    const expiryDateStr = expiryDate ? new Date(expiryDate).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }) : null;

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

    const handleExportAllData = async () => {
        if (!localUser) return;

        if (!isExportEligible) {
            Alert.alert(
                'Abonnement requis',
                'L\'exportation des données est réservée aux abonnés . Passez à un forfait  pour débloquer cette fonctionnalité.',
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Voir les offres', onPress: () => router.push('/plans') }
                ]
            );
            return;
        }

        try {
            console.log(`[EXPORT] Démarrage de l'export pour: ${localUser.email} (ID: ${localUser.userId})`);
            const dateStr = formatLocalISO(new Date());
            const userNameSafe = localUser.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
            const fileName = `AviHealth_Export_${userNameSafe}_${dateStr}`;

            const allSheetsData: Record<string, any[]> = {};

            // ── Bandes ──
            const bandes = await db.getAllAsync<any>(
                `SELECT b.title AS "Nom de la Bande", 
                        br.name AS "Race", 
                        b.startDate AS "Date de début", 
                        b.initialQuantity AS "Quantité initiale", 
                        b.currentQuantity AS "Quantité actuelle", 
                        b.initialAge AS "Âge initial (jours)",
                        b.status AS "Statut"
                 FROM batches b 
                 LEFT JOIN breeds br ON CAST(b.breedId AS TEXT) = CAST(br.id AS TEXT)
                 WHERE b.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${bandes.length} bandes trouvées.`);
            if (bandes.length > 0) allSheetsData['Bandes'] = bandes;

            // ── Races ──
            const races = await db.getAllAsync<any>(
                `SELECT name AS "Nom", 
                        type AS "Type", 
                        characteristics AS "Caractéristiques"
                 FROM breeds 
                 WHERE userId = ? OR userId IS NULL`, [localUser.userId]
            );
            console.log(`[EXPORT] ${races.length} races trouvées.`);
            if (races.length > 0) allSheetsData['Races'] = races;

            // ── Ventes ──
            const ventes = await db.getAllAsync<any>(
                `SELECT s.date AS "Date", 
                        bt.title AS "Bande", 
                        s.quantity AS "Quantité", 
                        s.price AS "Prix", 
                        s.customer AS "Client", 
                        s.contact AS "Contact"
                 FROM sales s 
                 LEFT JOIN batches bt ON CAST(s.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE s.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${ventes.length} ventes trouvées.`);
            if (ventes.length > 0) allSheetsData['Ventes'] = ventes;

            // ── Dépenses ──
            const depenses = await db.getAllAsync<any>(
                `SELECT e.date AS "Date", 
                        bt.title AS "Bande", 
                        e.category AS "Catégorie", 
                        e.title AS "Titre", 
                        e.amount AS "Montant", 
                        e.observations AS "Observations"
                 FROM expenses e 
                 LEFT JOIN batches bt ON CAST(e.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE e.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${depenses.length} dépenses trouvées.`);
            if (depenses.length > 0) allSheetsData['Depenses'] = depenses;

            // ── Mortalité ──
            const mortalite = await db.getAllAsync<any>(
                `SELECT m.date AS "Date", 
                        bt.title AS "Bande", 
                        m.quantity AS "Quantité", 
                        m.cause AS "Cause", 
                        m.reason AS "Raison détaillée",
                        m.observations AS "Observations"
                 FROM mortality m 
                 LEFT JOIN batches bt ON CAST(m.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE m.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${mortalite.length} mortalité trouvées.`);
            if (mortalite.length > 0) allSheetsData['Mortalite'] = mortalite;

            // ── Production d'œufs ──
            const production = await db.getAllAsync<any>(
                `SELECT ep.date AS "Date", 
                        bt.title AS "Bande", 
                        ep.quantity AS "Quantité", 
                        ep.rejectedQuantity AS "Rejetés", 
                        ep.feedConsumption AS "Consommation aliment (kg)", 
                        ep.observations AS "Observations"
                 FROM egg_production ep 
                 LEFT JOIN batches bt ON CAST(ep.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE ep.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${production.length} production trouvées.`);
            if (production.length > 0) allSheetsData['Production Oeufs'] = production;

            // ── Incubations ──
            const incubations = await db.getAllAsync<any>(
                `SELECT i.startDate AS "Date de début", 
                        bt.title AS "Bande", 
                        i.durationDays AS "Durée (jours)", 
                        i.eggQuantity AS "Nb d'œufs", 
                        i.targetTemp AS "Temp Target (°C)",
                        i.targetHumidity AS "Humidité Target (%)",
                        i.hatchedQuantity AS "Nb éclos",
                        i.hatchDate AS "Date d'éclosion",
                        i.status AS "Statut",
                        i.observations AS "Observations"
                 FROM incubations i 
                 LEFT JOIN batches bt ON CAST(i.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE i.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${incubations.length} incubations trouvées.`);
            if (incubations.length > 0) allSheetsData['Incubations'] = incubations;

            // ── Scans IA ──
            const scans = await db.getAllAsync<any>(
                `SELECT a.createdAt AS "Date", 
                        bt.title AS "Bande", 
                        a.diseaseLabel AS "Maladie détectée", 
                        a.confidence AS "Confiance (%)"
                 FROM ai_scans a 
                 LEFT JOIN batches bt ON CAST(a.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE a.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${scans.length} scans IA trouvés.`);
            if (scans.length > 0) allSheetsData['Scans IA'] = scans;

            // ── Tâches ──
            const taches = await db.getAllAsync<any>(
                `SELECT t.date AS "Date", 
                        t.time AS "Heure", 
                        t.title AS "Titre", 
                        t.description AS "Description", 
                        bt.title AS "Bande",
                        t.status AS "Statut"
                 FROM tasks t 
                 LEFT JOIN batches bt ON CAST(t.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE t.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${taches.length} tâches trouvées.`);
            if (taches.length > 0) allSheetsData['Tâches'] = taches;

            // ── Fournisseurs ──
            const fournisseurs = await db.getAllAsync<any>(
                `SELECT name AS "Nom", 
                        service AS "Service", 
                        phone AS "Téléphone", 
                        email AS "Email", 
                        notes AS "Notes"
                 FROM suppliers 
                 WHERE userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${fournisseurs.length} fournisseurs trouvés.`);
            if (fournisseurs.length > 0) allSheetsData['Fournisseurs'] = fournisseurs;

            // ── Personnel ──
            const personnel = await db.getAllAsync<any>(
                `SELECT name AS "Nom", 
                        role AS "Rôle", 
                        phone AS "Téléphone", 
                        notes AS "Notes"
                 FROM employees 
                 WHERE userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${personnel.length} membres du personnel trouvés.`);
            if (personnel.length > 0) allSheetsData['Personnel'] = personnel;

            // ── Suivi Incubation (Ajustements) ──
            const ajustements = await db.getAllAsync<any>(
                `SELECT i.startDate AS "Début Incubation",
                        ia.date AS "Date ajustement",
                        ia.temperature AS "Température (°C)",
                        ia.humidity AS "Humidité (%)",
                        ia.rotationCount AS "Rotations",
                        ia.notes AS "Notes"
                 FROM incubation_adjustments ia
                 JOIN incubations i ON CAST(ia.incubationId AS TEXT) = CAST(i.id AS TEXT)
                 WHERE i.userId = ?`, [localUser.userId]
            );
            console.log(`[EXPORT] ${ajustements.length} ajustements d'incubation trouvés.`);
            if (ajustements.length > 0) allSheetsData['Suivi Incubation'] = ajustements;

            if (Object.keys(allSheetsData).length > 0) {
                console.log(`[EXPORT] 📁 Génération de ${fileName}.xlsx...`);
                await exportToExcel(fileName, allSheetsData);
            } else {
                Alert.alert('Info', 'Aucune donnée à exporter pour ce compte.');
            }
        } catch (error) {
            console.error('Export error:', error);
            Alert.alert('Erreur', 'Impossible d\'exporter les données vers Excel.');
        }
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
        <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <ChevronLeft size={20} color={K} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Mon Profil</Text>
                <View style={{ width: 40 }} />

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

                <Card style={[styles.statusCard, !isSubscribed && { borderColor: '#FED7D7', backgroundColor: '#FFF5F5' }]}>
                    <View style={[styles.statusIconBox, !isSubscribed && { backgroundColor: '#FEE2E2' }]}>
                        <ShieldCheck size={24} color={isSubscribed ? "#10B981" : "#EF4444"} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.statusTitle}>
                            {isSubscribed ? `Abonné (${plan})` : 'Non Abonnée'}
                        </Text>
                        <Text style={styles.statusDesc}>
                            {isSubscribed
                                ? `Votre abonnement est valide jusqu'au ${expiryDateStr || 'indéfiniment'}.`
                                : 'Activez un abonnement pour débloquer l\'IA et le cloud.'}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={() => router.push('/plans')}>
                        <Text style={[styles.statusLink, { color: primary }]}>
                            {isSubscribed ? 'Changer' : 'Activer'}
                        </Text>
                    </TouchableOpacity>
                </Card>

                {/* ── Paramètres ── */}
                <Text style={styles.sectionTitle}>CONFIGURATION</Text>
                <Card style={styles.settingsCard}>
                    <Row icon={DollarSign} iconBg="#F0FDF4" iconColor="#22C55E"
                        label="Devise de la ferme" value={currency === 'F' ? 'Franc CFA (F)' : 'Dollar ($)'}
                        onPress={() => { }} />

                    <View style={styles.divider} />

                    <Row icon={Bell} iconBg="#EFF6FF" iconColor="#3B82F6"
                        label="Alertes & Notifications" onPress={() => router.push('/notifications')} />

                    <View style={styles.divider} />

                    {/* <Row icon={User} iconBg="#F5F3FF" iconColor="#8B5CF6"
                        label="Informations personnelles" onPress={() => { }} /> */}
                </Card>

                {/* ── Données ── */}
                <Text style={styles.sectionTitle}>DONNÉES & EXPORT</Text>
                <Card style={styles.settingsCard}>
                    <Row
                        icon={isExportEligible ? Database : Lock}
                        iconBg={isExportEligible ? '#FEF3C7' : '#FEE2E2'}
                        iconColor={isExportEligible ? '#D97706' : '#EF4444'}
                        label="Exporter vers Excel (.xlsx)"
                        value={isExportEligible ? 'Toutes vos tables dans un seul fichier' : 'Réservé aux abonnés uniquement'}
                        onPress={handleExportAllData} />
                </Card>



                {/* Logout */}
                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.7}>
                    <View style={styles.logoutIconBox}>
                        <LogOut size={18} color="#EF4444" />
                    </View>
                    <Text style={styles.logoutText}>Se déconnecter de l'application</Text>
                </TouchableOpacity>

                {/* <Text style={styles.version}>AviHealth • Version 2.0.0 ({isSubscribed ? `Premium ${plan || ''}` : 'Standard'})</Text> */}
                <Text style={styles.support}>Support Client : +229 01 90 64 33 64</Text>
                {/* <Text style={styles.version}>Email : [EMAIL_ADDRESS]</Text> */}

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
        backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0',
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

    divider: { height: 1, backgroundColor: '#FFFFFF', marginHorizontal: 12 },

    logoutBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 12, paddingVertical: 20, borderRadius: 20,
        backgroundColor: '#FEF2F2', marginBottom: 20,
    },
    logoutIconBox: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center' },
    logoutText: { fontSize: 15, fontWeight: '800', color: '#EF4444' },
    support: { textAlign: 'center', fontSize: 12, color: '#747577ff', fontWeight: '700', marginTop: 10 },
});
