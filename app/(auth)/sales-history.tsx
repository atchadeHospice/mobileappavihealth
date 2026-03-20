import React from 'react';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import { useState, useCallback, useMemo } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect } from 'expo-router';
import {
    FlatList,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
} from 'react-native';
import {
    ChevronLeft,
    CheckCircle2,
    ChevronDown,
    Package,
    Plus,
    Search,
    ShoppingCart,
    X,
    Zap,
} from 'lucide-react-native';
import { DatePicker } from '@/components/ui/date-picker';
import { formatDisplayDate } from '@/utils/date';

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

    const [typeFilter, setTypeFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [sales, setSales] = useState<any[]>([]);
    const [currency, setCurrency] = useState('F');
    const [availableBreeds, setAvailableBreeds] = useState<any[]>([]);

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
                LEFT JOIN batches b ON s.batchId = b.id 
                LEFT JOIN breeds br ON b.breedId = br.id
                WHERE s.userId = ?
                ORDER BY s.date DESC
            `;
            const salesRes: any[] = await db.getAllAsync(salesQuery, [userId]);
            setSales(salesRes);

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

    const handlePlusPress = () => {
        router.push('/lots/record-sale');
    };

    return (
        <View style={styles.container}>
            {/* ── Header */}
            <View style={styles.header}>
                <TouchableOpacity style={[styles.avatarCircle, { backgroundColor: primary }]} onPress={() => router.back()}>
                    <ChevronLeft size={20} color="white" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Mes Ventes</Text>
                <TouchableOpacity style={[styles.plusBtn, { backgroundColor: primary }]} onPress={handlePlusPress}>
                    <Plus size={20} color="white" />
                </TouchableOpacity>
            </View>

            {/* ── Search */}
            <View style={styles.searchBar}>
                <Search size={16} color="#94A3B8" />
                <TextInput
                    style={styles.searchInput}
                    placeholder={'Rechercher une vente ou bande...'}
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

            {/* ══════════ SALES HISTORY ══════════ */}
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
                        <TouchableOpacity
                            style={[
                                styles.saleRow,
                                index < filteredSales.length - 1 && styles.saleRowBorder
                            ]}
                            onPress={() => router.push({ pathname: '/sales/[id]', params: { id: item.id.toString() } } as any)}
                        >
                            <View style={styles.saleIconWrap}>
                                {item.icon === 'egg'
                                    ? <Package size={20} color="#6366F1" />
                                    : item.icon === 'chick'
                                        ? <Zap size={20} color="#F59E0B" />
                                        : <ShoppingCart size={20} color={primary} />
                                }
                            </View>
                            <View style={{ flex: 1, gap: 2 }}>
                                <Text style={styles.saleName}>{item.batch_name}</Text>
                                <Text style={styles.saleSub}>{item.quantity ?? 0} Sujets · {((Number(item.price) || 0) * (Number(item.quantity) || 0)).toLocaleString()} {currency}</Text>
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
                                <Text style={styles.saleDate}>{formatDisplayDate(item.date)}</Text>
                            </View>
                        </TouchableOpacity>
                    )}
                />
            </>
        </View>
    );
}

// ─── STYLES ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },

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
        justifyContent: 'center',
        alignItems: 'center',
    },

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
        backgroundColor: '#FFFFFF',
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

    // Empty state
    emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 12 },
    emptyText: { fontSize: 14, color: '#94A3B8', fontWeight: '600' },
});
