import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Dimensions,
  TextInput,
  FlatList,
  ActivityIndicator
} from 'react-native';
import {
  ChevronLeft,
  Plus,
  TrendingUp,
  Utensils,
  Syringe,
  Container,
  Bus,
  Bird,
  Search,
  X,
  ChevronDown,
  ArrowUpRight,
  Wallet,
  Receipt
} from 'lucide-react-native';
import { formatDisplayDate } from '@/utils/date';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CATEGORY_TABS = [
  { label: 'Toutes', value: 'all' },
  { label: 'Aliments', value: 'feed' },
  { label: 'Santé', value: 'meds' },
  { label: 'Bêtes', value: 'birds' },
  { label: 'Matériel', value: 'equipment' },
  { label: 'Transport', value: 'transport' },
  { label: 'Autre', value: 'other' },
];

import { useLocalUser } from '@/hooks/useLocalUser';

import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';

const ExpensesIndexScreen = () => {
  const { isSubscribed, loading: subLoading } = useSubscription();
  const primary = useColor('primary');
  const router = useRouter();
  const { localUser, loading: userLoading } = useLocalUser();

  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expenses, setExpenses] = useState<any[]>([]);
  const [totalMonth, setTotalMonth] = useState('0');
  const [foodTotal, setFoodTotal] = useState('0');
  const [currency, setCurrency] = useState('F');
  const db = useSQLiteContext();

  const loadData = useCallback(async (userId: string) => {
    try {
      let query = 'SELECT * FROM expenses WHERE userId = ?';
      const params: any[] = [userId];
      if (activeTab !== 'all') {
        query += ' AND category = ?';
        params.push(activeTab);
      }
      query += ' ORDER BY date DESC';

      const res: any[] = await db.getAllAsync(query, params);
      setExpenses(res);

      // Calculate totals
      const totalRes: any = await db.getFirstAsync('SELECT SUM(amount) as total FROM expenses WHERE userId = ?', [userId]);
      setTotalMonth((totalRes?.total || 0).toLocaleString());

      const foodRes: any = await db.getFirstAsync('SELECT SUM(amount) as total FROM expenses WHERE category = "feed" AND userId = ?', [userId]);
      setFoodTotal((foodRes?.total || 0).toLocaleString());

      const settings: any = await db.getFirstAsync('SELECT currency FROM settings WHERE userId = ? ORDER BY id ASC LIMIT 1', [userId]);
      if (settings) setCurrency(settings.currency);
    } catch (error) {
      console.error('Error loading expenses:', error);
    }
  }, [activeTab, db]);

  useFocusEffect(
    useCallback(() => {
      if (localUser) {
        loadData(localUser.userId);
      }
    }, [loadData, localUser])
  );

  const CATEGORY_MAP: Record<string, any> = {
    feed: { label: 'Aliments', icon: Utensils, bgColor: '#FEF3C7', iconColor: '#D97706' },
    meds: { label: 'Santé', icon: Syringe, bgColor: '#DCFCE7', iconColor: '#166534' },
    equipment: { label: 'Matériel', icon: Container, bgColor: '#DBEAFE', iconColor: '#2563EB' },
    birds: { label: 'Achat Sujets', icon: Bird, bgColor: '#FEE2E2', iconColor: '#991B1B' },
    labor: { label: 'Main d\'œuvre', icon: Wallet, bgColor: '#E0F2FE', iconColor: '#0369A1' },
    transport: { label: 'Transport', icon: Bus, bgColor: '#F3E8FF', iconColor: '#9333EA' },
    other: { label: 'Autre', icon: Wallet, bgColor: '#FFFFFF', iconColor: '#94A3B8' },
  };

  const filteredExpenses = useMemo(() => {
    return expenses.filter(expense => {
      const matchesSearch = expense.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        expense.category?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSearch;
    });
  }, [expenses, searchQuery]);

  if (userLoading) return <View style={styles.container}><ActivityIndicator size="large" color={primary} /></View>;

  return (
    <View style={styles.container}>
      {/* ── Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color={primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dépenses</Text>
        <TouchableOpacity style={[styles.plusBtn, { backgroundColor: primary }]} onPress={() => router.push('/depenses/add' as any)}>
          <Plus size={20} color="white" />
        </TouchableOpacity>
      </View>

      {/* ── Summary Card (Always Visible) */}
      <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
        <Card style={styles.mainStatsCard}>
          <View style={styles.statsRow}>
            <View style={[styles.statCol, styles.statColBorder]}>
              <Text style={styles.statLabel}>Total Mois</Text>
              <View style={styles.statValueRow}>
                <Text style={[styles.statValue, { color: '#0F172A' }]}>{totalMonth}</Text>
                <View style={styles.currencyBadge}>
                  <Text style={styles.currencyText}>{currency}</Text>
                </View>
              </View>
              <View style={styles.trendRow}>
                <TrendingUp size={12} color="#EF4444" />
                <Text style={styles.trendText}>Cumul réel</Text>
              </View>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>Aliments</Text>
              <View style={styles.statValueRow}>
                <Text style={[styles.statValue, { color: '#F59E0B' }]}>{foodTotal}</Text>
                <View style={styles.currencyBadge}>
                  <Text style={styles.currencyText}>{currency}</Text>
                </View>
              </View>
              <Text style={styles.statPercent}>Sous-total</Text>
            </View>
          </View>
        </Card>
      </View>

      {/* ── Search Bar */}
      <View style={styles.searchBar}>
        <Search size={16} color="#94A3B8" />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher une dépense ou catégorie..."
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

      {/* ── Category Filters */}
      <View style={{ height: 50 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersRow}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {CATEGORY_TABS.map((f) => (
            <TouchableOpacity
              key={f.value}
              style={[styles.filterChip, activeTab === f.value && { backgroundColor: primary, borderColor: primary }]}
              onPress={() => setActiveTab(f.value)}
            >
              <Text style={[styles.filterChipText, activeTab === f.value && { color: 'white' }]}>
                {f.label}
              </Text>
              {f.value !== 'all' && <ChevronDown size={12} color={activeTab === f.value ? 'white' : '#64748B'} />}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* ── Summary Row */}
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>HISTORIQUE DES DÉPENSES</Text>
        <Text style={styles.summaryCount}>{filteredExpenses.length} transactions</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {filteredExpenses.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={[styles.iconWrap, { width: 60, height: 60, borderRadius: 30, backgroundColor: '#F1F5F9', borderStyle: 'dashed' }]}>
              <Receipt size={24} color="#94A3B8" />
            </View>
            <Text style={styles.emptyText}>Aucune dépense trouvée</Text>
          </View>
        ) : (
          <Card style={{ borderRadius: 20, overflow: 'hidden', padding: 0, elevation: 0, shadowOpacity: 0 }}>
            {filteredExpenses.map((item, index) => {
              const catInfo = CATEGORY_MAP[item.category] || CATEGORY_MAP.other;
              const Icon = catInfo.icon;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.expenseRow, index !== filteredExpenses.length - 1 && styles.rowBorder]}
                  onPress={() => router.push(`/depenses/${item.id}`)}
                >
                  <View style={[styles.iconWrap, { backgroundColor: catInfo.bgColor, borderColor: 'transparent' }]}>
                    <Icon size={20} color={catInfo.iconColor} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{item.title}</Text>
                    <View style={styles.rowSubContainer}>
                      <Text style={styles.rowSub}>{catInfo.label}</Text>
                      <View style={styles.dot} />
                      <Text style={styles.rowSub}>{formatDisplayDate(item.date)}</Text>
                    </View>
                  </View>
                  <Text style={styles.amountText}>{item.amount.toLocaleString()} {currency}</Text>
                </TouchableOpacity>
              );
            })}
          </Card>
        )}
      </ScrollView>
    </View>
  );
};

export default ExpensesIndexScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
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
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0',
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  plusBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  mainStatsCard: { padding: 20, borderRadius: 24, backgroundColor: 'white', elevation: 0, shadowOpacity: 0, borderWidth: 1, borderColor: '#F1F5F9' },
  statsRow: { flexDirection: 'row' },
  statCol: { flex: 1, paddingVertical: 5 },
  statColBorder: { borderRightWidth: 1, borderRightColor: '#F1F5F9', paddingRight: 15 },
  statLabel: { fontSize: 11, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5, marginBottom: 8 },
  statValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  statValue: { fontSize: 24, fontWeight: '900' },
  currencyBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  currencyText: { fontSize: 9, fontWeight: '900', color: '#64748B' },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 },
  trendText: { fontSize: 11, fontWeight: '700', color: '#EF4444' },
  statPercent: { fontSize: 11, fontWeight: '700', color: '#F59E0B', marginTop: 10 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 16,
    backgroundColor: 'white',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A', padding: 0 },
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
    height: 36,
  },
  filterChipText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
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
  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    backgroundColor: 'white',
    paddingHorizontal: 16,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  rowSubContainer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowSub: { fontSize: 12, color: '#64748B' },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1' },
  amountText: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 14, color: '#94A3B8', fontWeight: '600' },
});
