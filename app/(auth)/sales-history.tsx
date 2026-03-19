import React from 'react';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import { useState, useCallback, useMemo } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect } from 'expo-router';
import {
    FlatList,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    Alert,
} from 'react-native';
import {
    AlertTriangle,
    ChevronLeft,
    Bell,
    BellPlus,
    CheckCircle2,
    ChevronDown,
    Clock,
    Package,
    Plus,
    Search,
    ShoppingCart,
    User,
    X,
    Zap,
    Calendar as CalendarIcon,
} from 'lucide-react-native';
import * as Notifications from 'expo-notifications';
import { DatePicker } from '@/components/ui/date-picker';

// ─── INITIAL TABS ───────────────────────────────────────────────────────────────

const INITIAL_FILTER_TABS = [
    { label: 'Tous', value: 'all' },
];

// ─── COMPONENT ───────────────────────────────────────────────────────────────

import { useLocalUser } from '@/hooks/useLocalUser';

export default function SalesHistoryScreen() {
    const primary = useColor('primary');
    const router = useRouter();
    const { localUser, loading: userLoading } = useLocalUser();

    const [activeTab, setActiveTab] = useState<'sales' | 'alerts'>('sales');
    const [typeFilter, setTypeFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [showAlertModal, setShowAlertModal] = useState(false);
    const [sales, setSales] = useState<any[]>([]);
    const [alerts, setAlerts] = useState<any[]>([]);
    const [currency, setCurrency] = useState('F');
    const [availableBreeds, setAvailableBreeds] = useState<any[]>([]);

    // New Alert Fields
    const [alertTitle, setAlertTitle] = useState('');
    const [alertDesc, setAlertDesc] = useState('');
    const [alertDate, setAlertDate] = useState(new Date());
    const [alertTime, setAlertTime] = useState(new Date());
    const [alertFrequency, setAlertFrequency] = useState('once');
    const [alertPriority, setAlertPriority] = useState('Normale');

    const db = useSQLiteContext();

    useFocusEffect(
        useCallback(() => {
            if (localUser) {
                loadData(localUser.userId);
            }
        }, [localUser])
    );

    const loadData = async (userId: string) => {
        try {
            const salesQuery = `
                SELECT s.*, b.title as batch_name, br.name as breed_name, b.breedId
                FROM sales s 
                LEFT JOIN batches b ON CAST(s.batchId AS INTEGER) = b.id 
                LEFT JOIN breeds br ON CAST(b.breedId AS INTEGER) = br.id
                WHERE s.userId = ?
                ORDER BY s.date DESC
            `;
            const salesRes: any[] = await db.getAllAsync(salesQuery, [userId]);
            setSales(salesRes);

            const alertsRes: any[] = await db.getAllAsync('SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC', [userId]);
            setAlerts(alertsRes);

            const settings: any = await db.getFirstAsync('SELECT currency FROM settings WHERE userId = ? ORDER BY id ASC LIMIT 1', [userId]);
            if (settings) setCurrency(settings.currency);

            // Load breeds that have at least one lot for this user
            const breedsQuery = `
                SELECT DISTINCT br.id, br.name 
                FROM breeds br
                JOIN batches b ON br.id = b.breedId
                WHERE b.userId = ?
            `;
            const breedsRes: any[] = await db.getAllAsync(breedsQuery, [userId]);
            setAvailableBreeds(breedsRes);
        } catch (error) {
            console.error('Error loading sales history:', error);
        }
    };

    const filterTabs = useMemo(() => {
        const breedTabs = availableBreeds.map(b => ({ label: b.name, value: b.id.toString() }));
        return [...INITIAL_FILTER_TABS, ...breedTabs];
    }, [availableBreeds]);

    const handleSendTestNotification = async () => {
        try {
            const { status } = await Notifications.getPermissionsAsync();
            if (status !== 'granted') {
                const { status: newStatus } = await Notifications.requestPermissionsAsync();
                if (newStatus !== 'granted') {
                    Alert.alert('Permission refusée', 'Veuillez activer les notifications dans les paramètres.');
                    return;
                }
            }

            await Notifications.scheduleNotificationAsync({
                content: {
                    title: "Test de Notification 🔔",
                    body: "Ceci est une notification de test pour Avibna.",
                    data: { data: 'goes here' },
                },
                trigger: null, // immediate
            });
            Alert.alert('Succès', 'Notification envoyée !');
        } catch (e) {
            console.error(e);
            Alert.alert('Erreur', 'Impossible d\'envoyer la notification.');
        }
    };

    const handleSaveAlert = async () => {
        if (!localUser || !alertTitle || !alertDesc) {
            Alert.alert('Erreur', 'Veuillez remplir le titre et la description.');
            return;
        }

        try {
            const scheduledAt = new Date(alertDate);
            scheduledAt.setHours(alertTime.getHours());
            scheduledAt.setMinutes(alertTime.getMinutes());

            await db.runAsync(
                'INSERT INTO notifications (userId, title, message, scheduledAt, frequency, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [localUser.userId, alertTitle, alertDesc, scheduledAt.toISOString(), alertFrequency, 'pending', new Date().toISOString()]
            );

            Alert.alert('Succès', 'Alerte enregistrée !');
            setShowAlertModal(false);
            setAlertTitle('');
            setAlertDesc('');
            loadData(localUser.userId);
        } catch (e) {
            console.error('Error saving alert:', e);
            Alert.alert('Erreur', 'Impossible de sauvegarder l\'alerte.');
        }
    };

    // ── Filtered sales
    const filteredSales = useMemo(() => {
        return sales.filter((s) => {
            const matchesSearch =
                (s.batch_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (s.breed_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                s.quantity.toString().includes(searchQuery);

            const matchesFilter = typeFilter === 'all' || (s.breedId?.toString() === typeFilter);

            return matchesSearch && matchesFilter;
        });
    }, [sales, searchQuery, typeFilter]);

    // ── Filtered alerts
    const filteredAlerts = useMemo(() => {
        return alerts.filter((a) =>
            a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            a.message.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [alerts, searchQuery]);

    const handlePlusPress = () => {
        if (activeTab === 'sales') {
            router.push('/lots/record-sale');
        } else {
            setShowAlertModal(true);
        }
    };

    return (
        <View style={styles.container}>
            {/* ── Header */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.avatarCircle} onPress={() => router.back()}>
                    <ChevronLeft size={20} color="#22C55E" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Mes Ventes</Text>
                <TouchableOpacity style={styles.plusBtn} onPress={handlePlusPress}>
                    <Plus size={20} color="white" />
                </TouchableOpacity>
            </View>

            {/* ── Tab Switcher */}
            <View style={styles.tabContainer}>
                <TouchableOpacity
                    style={[styles.tabBtn, activeTab === 'sales' && styles.tabBtnActive]}
                    onPress={() => { setActiveTab('sales'); setSearchQuery(''); }}
                >
                    <Text style={[styles.tabLabel, activeTab === 'sales' && styles.tabLabelActive]}>
                        Hist. Ventes
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tabBtn, activeTab === 'alerts' && styles.tabBtnActive]}
                    onPress={() => { setActiveTab('alerts'); setSearchQuery(''); }}
                >
                    <Text style={[styles.tabLabel, activeTab === 'alerts' && styles.tabLabelActive]}>
                        Alertes Actives
                    </Text>
                </TouchableOpacity>
            </View>

            {/* ── Search */}
            <View style={styles.searchBar}>
                <Search size={16} color="#94A3B8" />
                <TextInput
                    style={styles.searchInput}
                    placeholder={activeTab === 'sales' ? 'Rechercher une vente ou bande...' : 'Rechercher une alerte...'}
                    placeholderTextColor="#94A3B8"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                        <X size={14} color="#94A3B8" />
                    </TouchableOpacity>
                )}
            </View>

            {activeTab === 'sales' ? (
                /* ══════════ SALES HISTORY TAB ══════════ */
                <>
                    {/* Filters */}
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.filtersRow}
                        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
                    >
                        {filterTabs.map((f) => (
                            <TouchableOpacity
                                key={f.value}
                                style={[styles.filterChip, typeFilter === f.value && { backgroundColor: primary, borderColor: primary }]}
                                onPress={() => setTypeFilter(f.value)}
                            >
                                <Text style={[styles.filterChipText, typeFilter === f.value && { color: 'white' }]}>
                                    {f.label}
                                </Text>
                                {f.value !== 'all' && <ChevronDown size={12} color={typeFilter === f.value ? 'white' : '#64748B'} />}
                            </TouchableOpacity>
                        ))}
                    </ScrollView>

                    {/* Summary row */}
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>HISTORIQUE DES VENTES</Text>
                        <Text style={styles.summaryCount}>{filteredSales.length} transactions</Text>
                    </View>

                    {/* Sales list */}
                    <FlatList
                        data={filteredSales}
                        keyExtractor={(item) => item.id.toString()}
                        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 2 }}
                        showsVerticalScrollIndicator={false}
                        ListEmptyComponent={
                            <View style={styles.emptyState}>
                                <ShoppingCart size={40} color="#CBD5E1" />
                                <Text style={styles.emptyText}>Aucune vente trouvée</Text>
                            </View>
                        }
                        renderItem={({ item, index }) => (
                            <View style={[
                                styles.saleRow,
                                index < filteredSales.length - 1 && styles.saleRowBorder
                            ]}>
                                <View style={styles.saleIconWrap}>
                                    {item.icon === 'egg'
                                        ? <Package size={20} color="#6366F1" />
                                        : item.icon === 'chick'
                                            ? <Zap size={20} color="#F59E0B" />
                                            : <ShoppingCart size={20} color="#22C55E" />
                                    }
                                </View>
                                <View style={{ flex: 1, gap: 2 }}>
                                    <Text style={styles.saleName}>{item.batch_name}</Text>
                                    <Text style={styles.saleSub}>{item.quantity ?? 0} Oiseaux · {((Number(item.price) || 0) * (Number(item.quantity) || 0)).toLocaleString()} {currency}</Text>
                                </View>
                                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                                    <View style={[
                                        styles.statusBadge,
                                        { backgroundColor: '#DCFCE7' }
                                    ]}>
                                        <Text style={[
                                            styles.statusText,
                                            { color: '#166534' }
                                        ]}>
                                            COMPLÉTÉ
                                        </Text>
                                    </View>
                                    <Text style={styles.saleDate}>{item.date ? new Date(item.date).toLocaleDateString() : '—'}</Text>
                                </View>
                            </View>
                        )}
                    />
                </>
            ) : (
                /* ══════════ SMART NOTIFICATIONS TAB ══════════ */
                <>
                    {/* Header row */}
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>ALERTES OPÉRATIONNELLES</Text>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                            <TouchableOpacity
                                style={[styles.newAlertBtn, { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' }]}
                                onPress={handleSendTestNotification}
                            >
                                <Zap size={14} color="#64748B" />
                                <Text style={[styles.newAlertText, { color: '#64748B' }]}>Test Push</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.newAlertBtn}
                                onPress={() => setShowAlertModal(true)}
                            >
                                <BellPlus size={14} color={primary} />
                                <Text style={[styles.newAlertText, { color: primary }]}>Nouvelle</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    <FlatList
                        data={filteredAlerts}
                        keyExtractor={(item) => item.id.toString()}
                        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 12 }}
                        showsVerticalScrollIndicator={false}
                        ListEmptyComponent={
                            <View style={styles.emptyState}>
                                <Bell size={40} color="#CBD5E1" />
                                <Text style={styles.emptyText}>Aucune alerte</Text>
                            </View>
                        }
                        renderItem={({ item }) => (
                            <Card style={StyleSheet.flatten([
                                styles.alertCard,
                                item.critical ? styles.alertCardCritical : undefined
                            ])}>
                                <View style={styles.alertRow}>
                                    <View style={[
                                        styles.alertIconWrap,
                                        { backgroundColor: '#F0FDF4' }
                                    ]}>
                                        <Bell size={18} color={primary} />
                                    </View>
                                    <View style={{ flex: 1, gap: 2 }}>
                                        <Text style={styles.alertTitle}>{item.title}</Text>
                                        <Text style={styles.alertDesc}>{item.message}</Text>
                                    </View>
                                    <View style={styles.alertMeta}>
                                        <View style={[styles.alertTag, { backgroundColor: primary + '22' }]}>
                                            <Text style={[styles.alertTagText, { color: primary }]}>INFO</Text>
                                        </View>
                                        <Text style={styles.alertTime}>
                                            {item.scheduledAt
                                                ? new Date(item.scheduledAt).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                                                : new Date(item.createdAt).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                        </Text>
                                    </View>
                                </View>
                                {item.critical && (
                                    <View style={styles.alertActions}>
                                        <TouchableOpacity style={[styles.alertActionBtn, { backgroundColor: '#EF4444' }]}>
                                            <Text style={styles.alertActionBtnText}>Vérifier</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.alertDismissBtn}>
                                            <Text style={styles.alertDismissText}>Ignorer</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </Card>
                        )}
                    />
                </>
            )}

            {/* ─── Create Alert Modal ─────────────────────────────── */}
            <Modal visible={showAlertModal} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHandle} />
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Créer une Alerte</Text>
                            <TouchableOpacity onPress={() => setShowAlertModal(false)}>
                                <X size={22} color="#64748B" />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.modalForm}>
                            <Text style={styles.formLabel}>Titre de l'alerte</Text>
                            <TextInput
                                style={styles.formInput}
                                placeholder="ex: Vaccination Bande B-205"
                                placeholderTextColor="#CBD5E1"
                                value={alertTitle}
                                onChangeText={setAlertTitle}
                            />

                            <Text style={styles.formLabel}>Description</Text>
                            <TextInput
                                style={[styles.formInput, { height: 80, textAlignVertical: 'top' }]}
                                placeholder="Détails de l'alerte..."
                                placeholderTextColor="#CBD5E1"
                                multiline
                                value={alertDesc}
                                onChangeText={setAlertDesc}
                            />

                            <View style={{ gap: 12 }}>
                                <View>
                                    <Text style={styles.formLabel}>Date</Text>
                                    <DatePicker value={alertDate} onChange={(d) => d && setAlertDate(d)} mode="date" />
                                </View>
                                <View>
                                    <Text style={styles.formLabel}>Heure</Text>
                                    <DatePicker value={alertTime} onChange={(d) => d && setAlertTime(d)} mode="time" />
                                </View>
                            </View>

                            <Text style={styles.formLabel}>Fréquence</Text>
                            <View style={styles.priorityRow}>
                                {[
                                    { label: 'Une fois', value: 'once' },
                                    { label: 'Quotidien', value: 'daily' },
                                    { label: 'Hebdo', value: 'weekly' }
                                ].map((f) => (
                                    <TouchableOpacity
                                        key={f.value}
                                        style={[
                                            styles.priorityChip,
                                            alertFrequency === f.value && { backgroundColor: primary + '22', borderColor: primary },
                                        ]}
                                        onPress={() => setAlertFrequency(f.value)}
                                    >
                                        <Text style={[styles.priorityText, alertFrequency === f.value && { color: primary }]}>{f.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <Text style={styles.formLabel}>Priorité</Text>
                            <View style={styles.priorityRow}>
                                {['Normale', 'Urgente', 'Critique'].map((p) => (
                                    <TouchableOpacity
                                        key={p}
                                        style={[
                                            styles.priorityChip,
                                            alertPriority === p && (
                                                p === 'Normale' ? { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' } :
                                                    p === 'Urgente' ? { backgroundColor: '#FEF9C3', borderColor: '#FCD34D' } :
                                                        { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }
                                            ),
                                            alertPriority === p && { borderWidth: 2 }
                                        ]}
                                        onPress={() => setAlertPriority(p)}
                                    >
                                        <Text style={styles.priorityText}>{p}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        <TouchableOpacity
                            style={[styles.modalSaveBtn, { backgroundColor: primary }]}
                            onPress={handleSaveAlert}
                        >
                            <Bell size={18} color="white" />
                            <Text style={styles.modalSaveBtnText}>Enregistrer l'alerte</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

// ─── STYLES ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8FAFC' },

    // Header
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: 16,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    avatarCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#F0FDF4',
        borderWidth: 2,
        borderColor: '#BBF7D0',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: '#0F172A',
    },
    plusBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#22C55E',
        justifyContent: 'center',
        alignItems: 'center',
    },

    // Tabs
    tabContainer: {
        flexDirection: 'row',
        gap: 0,
        marginHorizontal: 20,
        marginTop: 16,
        backgroundColor: '#F1F5F9',
        borderRadius: 14,
        padding: 4,
    },
    tabBtn: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 11,
        alignItems: 'center',
    },
    tabBtnActive: { backgroundColor: 'white' },
    tabLabel: { fontSize: 13, fontWeight: '700', color: '#94A3B8' },
    tabLabelActive: { color: '#0F172A' },

    // Search
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginHorizontal: 20,
        marginTop: 14,
        backgroundColor: 'white',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        color: '#0F172A',
        padding: 0,
    },

    // Filters
    filtersRow: { marginTop: 14, flexGrow: 0 },
    filterChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: 'white',
    },
    filterChipText: { fontSize: 13, fontWeight: '700', color: '#64748B' },

    // Summary row
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        marginTop: 20,
        marginBottom: 12,
    },
    summaryLabel: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 1 },
    summaryCount: { fontSize: 12, fontWeight: '700', color: '#64748B' },

    // Sale row
    saleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 16,
        backgroundColor: 'white',
        paddingHorizontal: 16,
    },
    saleRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    saleIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: '#F8FAFC',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    saleName: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
    saleSub: { fontSize: 12, color: '#64748B' },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    statusText: { fontSize: 10, fontWeight: '900' },
    saleDate: { fontSize: 11, color: '#94A3B8' },

    // Alert card
    alertCard: {
        padding: 14,
        borderRadius: 18,
        backgroundColor: 'white',
        borderWidth: 1,
        borderColor: '#F1F5F9',
        elevation: 0,
        gap: 12,
    },
    alertCardCritical: {
        backgroundColor: '#FFF5F5',
        borderColor: '#FEE2E2',
    },
    alertRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    alertIconWrap: {
        width: 38,
        height: 38,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    alertTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
    alertDesc: { fontSize: 12, color: '#64748B', lineHeight: 17, marginTop: 2 },
    alertMeta: { alignItems: 'flex-end', gap: 4, minWidth: 60 },
    alertTag: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    alertTagText: { fontSize: 10, fontWeight: '900' },
    alertTime: { fontSize: 10, color: '#94A3B8' },
    alertActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
    alertActionBtn: {
        flex: 1,
        height: 36,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    alertActionBtnText: { color: 'white', fontWeight: '900', fontSize: 13 },
    alertDismissBtn: {
        flex: 1,
        height: 36,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F1F5F9',
    },
    alertDismissText: { color: '#64748B', fontWeight: '700', fontSize: 13 },

    // New alert button
    newAlertBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#F0FDF4',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#BBF7D0',
    },
    newAlertText: { fontSize: 12, fontWeight: '800' },

    // Empty state
    emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 12 },
    emptyText: { fontSize: 14, color: '#94A3B8', fontWeight: '600' },

    // Modal
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'flex-end',
    },
    modalSheet: {
        backgroundColor: 'white',
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        padding: 24,
        paddingBottom: Platform.OS === 'ios' ? 40 : 28,
    },
    modalHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#E2E8F0',
        alignSelf: 'center',
        marginBottom: 20,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
    modalForm: { gap: 14 },
    formLabel: { fontSize: 12, fontWeight: '800', color: '#64748B', letterSpacing: 0.5 },
    formInput: {
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 14,
        color: '#0F172A',
        backgroundColor: '#F8FAFC',
    },
    priorityRow: { flexDirection: 'row', gap: 10 },
    priorityChip: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#F8FAFC',
    },
    priorityText: { fontSize: 12, fontWeight: '800', color: '#475569' },
    modalSaveBtn: {
        height: 54,
        borderRadius: 16,
        flexDirection: 'row',
        gap: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 24,
    },
    modalSaveBtnText: { color: 'white', fontSize: 16, fontWeight: '900' },
});
