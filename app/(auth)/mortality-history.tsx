import React, { useState, useMemo, useCallback } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Button } from '@/components/ui/button';
import { useColor } from '@/hooks/useColor';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import {
  AlertTriangle,
  ChevronLeft,
  Plus,
  Search,
  Skull,
  X,
  Bug,
  Thermometer,
  Droplets,
  HelpCircle,
  TrendingDown,
  Activity,
  Calendar
} from 'lucide-react-native';
import { formatDisplayDate } from '@/utils/date';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const IS_DESKTOP = Platform.OS === 'web' && SCREEN_WIDTH > 768;
const MAX_WIDTH = 1200;
const CONTENT_WIDTH = IS_DESKTOP ? Math.min(SCREEN_WIDTH, MAX_WIDTH) : SCREEN_WIDTH;
const STAT_CARD_WIDTH = (CONTENT_WIDTH - (IS_DESKTOP ? 48 : 48) - 16) / (IS_DESKTOP ? 4 : 2);

const CAUSE_ICON: Record<string, any> = {
  maladie: <Bug size={20} color="#EF4444" />,
  stress: <Thermometer size={20} color="#F97316" />,
  accident: <AlertTriangle size={20} color="#F59E0B" />,
  alimentation: <Droplets size={20} color="#6366F1" />,
  inconnu: <HelpCircle size={20} color="#94A3B8" />,
};

const CAUSE_BG: Record<string, string> = {
  maladie: '#FEE2E2',
  stress: '#FFF7ED',
  accident: '#FFFBEB',
  alimentation: '#EEF2FF',
  inconnu: '#FFFFFF',
};

const CAUSE_LABELS: Record<string, string> = {
  maladie: 'Maladie',
  stress: 'Stress',
  accident: 'Accident',
  alimentation: 'Alimentation',
  inconnu: 'Inconnu',
};

import { useLocalUser } from '@/hooks/useLocalUser';

export default function MortalityHistoryScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [isLoading, setIsLoading] = useState(true);
  const [causeFilter, setCauseFilter] = useState('all');
  const [lotFilter, setLotFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mortalities, setMortalities] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    topCause: 'Aucune',
    weekPerts: 0,
    rate: 0
  });

  useFocusEffect(
    useCallback(() => {
      if (localUser) {
        loadData(localUser.userId);
      }
    }, [causeFilter, lotFilter, localUser])
  );

  const loadData = async (userId: string) => {
    try {
      setIsLoading(true);

      // Load batches for filter
      const lotRes: any[] = await db.getAllAsync('SELECT id, title FROM batches WHERE userId = ?', [userId]);
      setLots([{ id: 'all', title: 'Toutes les bandes' }, ...lotRes]);

      // Load mortality list
      let query = `
        SELECT m.*, b.title as lot_name 
        FROM mortality m 
        JOIN batches b ON m.batchId = b.id 
        WHERE m.userId = ?
      `;
      const params: any[] = [userId];
      if (causeFilter !== 'all') {
        query += ' AND m.cause = ?';
        params.push(causeFilter);
      }
      if (lotFilter !== 'all') {
        query += ' AND m.batchId = ?';
        params.push(parseInt(lotFilter));
      }
      query += ' ORDER BY m.date DESC';

      const mortRes: any[] = await db.getAllAsync(query, params);
      setMortalities(mortRes);

      // Calculate Stats
      const totalRes: any = await db.getFirstAsync('SELECT SUM(quantity) as total FROM mortality WHERE userId = ?', [userId]);
      const mostFreqCause: any = await db.getFirstAsync('SELECT cause, COUNT(*) as count FROM mortality WHERE userId = ? GROUP BY cause ORDER BY count DESC LIMIT 1', [userId]);
      const weekRes: any = await db.getFirstAsync("SELECT SUM(quantity) as total FROM mortality WHERE userId = ? AND date >= date('now', '-7 days')", [userId]);
      const activeBirds: any = await db.getFirstAsync('SELECT SUM(initialQuantity) as total FROM batches WHERE userId = ?', [userId]);
      //      const activeBirds: any = await db.getFirstAsync('SELECT SUM(initialQuantity) as total FROM batches WHERE status = "active" AND userId = ?', [userId]);

      setStats({
        total: totalRes?.total || 0,
        topCause: mostFreqCause ? CAUSE_LABELS[mostFreqCause.cause] : 'Aucune',
        weekPerts: weekRes?.total || 0,
        rate: activeBirds?.total > 0 ? ((totalRes?.total || 0) / activeBirds.total) * 100 : 0
      });

    } catch (error) {
      console.error('Error loading mortality history:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredMortality = useMemo(() => {
    return mortalities.filter((m) => {
      const searchLower = searchQuery.toLowerCase();
      return searchQuery.trim() === '' ||
        (m.lot_name || '').toLowerCase().includes(searchLower) ||
        (m.observations || '').toLowerCase().includes(searchLower) ||
        (m.cause || '').toLowerCase().includes(searchLower);
    });
  }, [mortalities, searchQuery]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeading}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ChevronLeft size={22} color="#0F172A" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerSubtitle}>GESTION SANTÉ</Text>
            <Text style={styles.headerTitle}>Historique Mortalité</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.plusBtn, { backgroundColor: primary }]}
          onPress={() => router.push('/lots/report-mortality' as any)}
        >
          <Plus size={20} color="white" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.maxContainer}>

          {/* Stats Cards - 2 per line on mobile, 4 on desktop */}
          <View style={styles.statsGrid}>
            <StatCard
              label="TOTAL PERTES"
              value={stats.total.toLocaleString()}
              subValue="Oiseaux"
              icon={<Skull size={22} color="#EF4444" />}
            />
            <StatCard
              label="CAUSE PRINCIPALE"
              value={stats.topCause}
              icon={<AlertTriangle size={22} color="#F59E0B" />}
            />
            <StatCard
              label="CETTE SEMAINE"
              value={`-${stats.weekPerts}`}
              icon={<Calendar size={22} color="#6366F1" />}
            />
            <StatCard
              label="TAUX MOYEN"
              value={`${stats.rate.toFixed(1)}%`}
              icon={<Activity size={22} color="#10B981" />}
            />
          </View>

          {/* Filter & Search Card */}
          <Card style={styles.filterCard}>
            <View style={styles.searchContainer}>
              <Search size={18} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher une bande..."
                placeholderTextColor="#94A3B8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={16} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.divider} />

            <Text style={styles.filterLabel}>FILTRER PAR CAUSE</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {['all', 'maladie', 'stress', 'accident', 'alimentation'].map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[
                    styles.chip,
                    causeFilter === c && { backgroundColor: primary, borderColor: primary }
                  ]}
                  onPress={() => setCauseFilter(c)}
                >
                  <Text style={[styles.chipText, causeFilter === c && { color: 'white' }]}>
                    {c === 'all' ? 'Toutes' : CAUSE_LABELS[c]}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={[styles.filterLabel, { marginTop: 16 }]}>SÉLECTIONNER UNE BANDE</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {lots.map((l) => (
                <TouchableOpacity
                  key={l.id}
                  style={[
                    styles.chip,
                    lotFilter === l.id.toString() && { backgroundColor: '#0F172A', borderColor: '#0F172A' }
                  ]}
                  onPress={() => setLotFilter(l.id.toString())}
                >
                  <Text style={[styles.chipText, lotFilter === l.id.toString() && { color: 'white' }]}>
                    {l.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Card>

          {/* History List */}
          <Text style={styles.sectionTitle}>Enregistrements récents</Text>

          {isLoading ? (
            <ActivityIndicator size="large" color={primary} style={{ marginTop: 20 }} />
          ) : filteredMortality.length === 0 ? (

            <Text style={styles.emptyText}>Aucun enregistrement trouvé</Text>

          ) : (
            filteredMortality.map((item, index) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.7}
                style={styles.mortalityItem}
              >
                <View style={[styles.iconBox, { backgroundColor: CAUSE_BG[item.cause] || '#FFFFFF' }]}>
                  {CAUSE_ICON[item.cause] || <HelpCircle size={22} color="#94A3B8" />}
                </View>

                <View style={styles.itemContent}>
                  <View style={styles.itemHeader}>
                    <Text style={styles.itemLotName}>{item.lot_name}</Text>
                    <Text style={styles.itemDate}>{formatDisplayDate(item.date)}</Text>
                  </View>

                  <Text style={styles.itemObs} numberOfLines={1}>
                    {item.observations || 'Aucune observation enregistrée'}
                  </Text>

                  <View style={styles.itemFooter}>
                    <View style={[styles.causeBadge, { backgroundColor: CAUSE_BG[item.cause] || '#FFFFFF' }]}>
                      <Text style={[styles.causeBadgeText, { color: CAUSE_ICON[item.cause]?.props?.color || '#64748B' }]}>
                        {CAUSE_LABELS[item.cause] || 'Inconnu'}
                      </Text>
                    </View>
                    <View style={styles.quantityBadge}>
                      <Skull size={12} color="#EF4444" />
                      <Text style={styles.quantityText}>{item.quantity} pertes</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function StatCard({ label, value, subValue, icon }: any) {
  return (
    <Card style={styles.statCard}>
      <View style={styles.statIconContainer}>{icon}</View>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statValueRow}>
        <Text style={styles.statValue}>{value}</Text>
        {subValue && <Text style={styles.statSubValue}>{subValue}</Text>}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 20,
    backgroundColor: 'white',
    // shadowColor: '#000',
    // shadowOffset: { width: 0, height: 1 },
    // shadowOpacity: 0.05,
    // shadowRadius: 2,
    zIndex: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9'
  },
  headerLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  headerSubtitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  plusBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  maxContainer: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    padding: 24,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    width: STAT_CARD_WIDTH,
    padding: 20,
    borderRadius: 24,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    gap: 10,
    elevation: 0,
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 1,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  statSubValue: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  filterCard: {
    padding: 20,
    borderRadius: 28,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 32,
    elevation: 0,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    padding: 0,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 20,
  },
  filterLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 1.2,
    marginBottom: 12,
  },
  chipRow: {
    gap: 10,
    paddingBottom: 4,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 20,
    letterSpacing: 0.2,
  },
  mortalityItem: {
    flexDirection: 'row',
    padding: 18,
    backgroundColor: 'white',
    borderRadius: 24,
    marginBottom: 12,
    gap: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemContent: {
    flex: 1,
    gap: 4,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemLotName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  itemDate: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  itemObs: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 4,
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  causeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  causeBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  quantityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  quantityText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#EF4444',
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    borderStyle: 'dashed',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    backgroundColor: 'transparent',
  },
  emptyText: {
    color: '#94A3B8',
    fontWeight: '600',
  }
});
