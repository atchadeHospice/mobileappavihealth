import React, { useState, useMemo, useCallback } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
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
  Plus,
  MoreVertical,
  Activity,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  Search,
  X,
  ChevronDown,
  Layers,
} from 'lucide-react-native';
import { useLocalUser } from '@/hooks/useLocalUser';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const IS_DESKTOP = Platform.OS === 'web' && SCREEN_WIDTH > 768;
const MAX_WIDTH = 1200;
const CONTENT_WIDTH = IS_DESKTOP ? Math.min(SCREEN_WIDTH, MAX_WIDTH) : SCREEN_WIDTH;
const CARD_WIDTH = IS_DESKTOP ? (CONTENT_WIDTH - 48 - 24) / 2 : CONTENT_WIDTH - 48;

export default function LotsScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('active');
  const [selectedBreed, setSelectedBreed] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [batches, setBatches] = useState<any[]>([]);
  const [breeds, setBreeds] = useState<any[]>([]);
  const [currency, setCurrency] = useState('F');
  const [lastUpdate, setLastUpdate] = useState<string>('');

  useFocusEffect(
    useCallback(() => {
      if (localUser) {
        loadData(localUser.userId);
      }
    }, [activeTab, localUser])
  );

  const loadData = async (userId: string) => {
    try {
      setIsLoading(true);
      // Correction des noms de colonnes et jointures pour correspondre au nouveau schéma
      // Note: On utilise `b.id` (local) pour piocher dans mortality/sales car ces tables n'ont peut-être pas encore de convexId lié
      // Mais dans le schéma, j'ai mis batchId. Je dois être cohérent.
      // Si c'est un batch local, batchId (string) sera null ou un ID temporaire.
      // Pour l'instant on garde la liaison sur l'ID local si besoin, mais le schéma préconise batchId.

      const batchQuery = `
                SELECT b.*, br.name as breedName,
                (SELECT SUM(quantity) FROM mortality WHERE batchId = CAST(b.id AS TEXT) AND userId = ?) as deadCount,
                (SELECT SUM(quantity) FROM sales WHERE batchId = CAST(b.id AS TEXT) AND userId = ?) as salesCount,
                (SELECT SUM(quantity * price) FROM sales WHERE batchId = CAST(b.id AS TEXT) AND userId = ?) as revenue
                FROM batches b
                LEFT JOIN breeds br ON CAST(b.breedId AS INTEGER) = br.id
                WHERE b.status = ? AND b.userId = ?
            `;
      const batchesRes: any[] = await db.getAllAsync(batchQuery, [userId, userId, userId, activeTab, userId]);
      setBatches(batchesRes);

      const breedsRes: any[] = await db.getAllAsync('SELECT id, name FROM breeds');
      setBreeds([{ label: 'Toutes les races', value: 'all', id: 'all' }, ...breedsRes.map(b => ({ label: b.name, value: b.name, id: b.id }))]);

      const settings: any = await db.getFirstAsync('SELECT currency FROM settings WHERE userId = ? ORDER BY id ASC LIMIT 1', [userId]);
      if (settings) setCurrency(settings.currency);

      const lastUpd: any = await db.getFirstAsync('SELECT MAX(lastUpdated) as last FROM batches WHERE userId = ?', [userId]);
      if (lastUpd?.last) {
        const date = new Date(lastUpd.last);
        setLastUpdate(`${date.toLocaleDateString()} à ${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`);
      } else {
        setLastUpdate('Aucune mise à jour');
      }
    } catch (error) {
      console.error('Error loading lots screen:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredBatches = useMemo(() => {
    return batches.filter(batch => {
      const matchesBreed = selectedBreed === 'all' || batch.breedName === selectedBreed;
      const matchesSearch = searchQuery.trim() === '' ||
        batch.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (batch.breedName || '').toLowerCase().includes(searchQuery.toLowerCase());
      return matchesBreed && matchesSearch;
    });
  }, [batches, selectedBreed, searchQuery]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeading}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ChevronLeft size={22} color="#0F172A" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerSubtitle}>PRODUCTION</Text>
            <Text style={styles.headerTitle}>Mes Bandes</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.addPlusBtn, { backgroundColor: primary }]}
          onPress={() => router.push('/add-lot')}
        >
          <Plus size={20} color="white" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.maxContainer}>
          <View style={styles.tabContainer}>
            <TouchableOpacity
              onPress={() => { setActiveTab('active'); setSearchQuery(''); }}
              style={[styles.tab, activeTab === 'active' && styles.activeTab]}
            >
              <Text style={[styles.tabText, activeTab === 'active' && styles.activeTabText]}>Lots Actifs</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { setActiveTab('archived'); setSearchQuery(''); }}
              style={[styles.tab, activeTab === 'archived' && styles.activeTab]}
            >
              <Text style={[styles.tabText, activeTab === 'archived' && styles.activeTabText]}>Archives</Text>
            </TouchableOpacity>
          </View>

          <Card style={styles.filterCard}>
            <View style={styles.searchBox}>
              <Search size={18} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Chercher une bande ou une race..."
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

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {breeds.map((chip: any, index: number) => (
                <TouchableOpacity
                  key={`breed-${chip.id || chip.value}-${index}`}
                  style={[
                    styles.chip,
                    selectedBreed === (chip.value || chip.name) && { backgroundColor: primary, borderColor: primary }
                  ]}
                  onPress={() => setSelectedBreed(chip.value || chip.name)}
                >
                  <Text style={[
                    styles.chipText,
                    selectedBreed === (chip.value || chip.name) && { color: 'white' }
                  ]}>
                    {chip.label || chip.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Card>

          <View style={styles.resultsHeader}>
            <View style={styles.resultsBadge}>
              <Layers size={14} color={primary} />
              <Text style={styles.resultsCount}>{filteredBatches.length} LOTS</Text>
            </View>
            <Text style={styles.lastUpdate}>MaJ: {lastUpdate}</Text>
          </View>

          {isLoading ? (
            <ActivityIndicator size="large" color={primary} style={{ marginTop: 40 }} />
          ) : (
            <View style={styles.batchGrid}>
              {filteredBatches.length === 0 ? (
                <View style={styles.emptyState}>
                  <Activity size={48} color="#CBD5E1" />
                  <Text style={styles.emptyText}>Aucun lot trouvé</Text>
                </View>
              ) : (
                filteredBatches.map((item) => (
                  <BatchCard
                    key={item.id}
                    item={item}
                    currency={currency}
                    onPress={() => router.push(`/lots/${item.id}`)}
                  />
                ))
              )}
            </View>
          )}

        </View>
      </ScrollView>
    </View>
  );
}

function BatchCard({ item, currency, onPress }: any) {
  const isActif = item.status === 'active';
  const deadCount = item.deadCount || 0;
  const initialQty = item.initialQuantity || 1;
  const currentQty = item.currentQuantity || 0;
  const progress = currentQty / initialQty;

  let statusLabel = isActif ? 'SAIN' : 'ARCHIVÉ';
  let statusColor = isActif ? '#064e3b' : '#64748B';
  let statusBg = isActif ? '#DCFCE7' : '#F1F5F9';

  if (isActif && deadCount > (initialQty * 0.05)) {
    statusLabel = 'ALERTE';
    statusColor = '#EF4444';
    statusBg = '#FEF2F2';
  }

  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={styles.cardWrapper}>
      <Card style={styles.batchCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
          <TouchableOpacity style={styles.moreBtn} onPress={onPress}>
            <MoreVertical size={18} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.cardSubtitle}>{item.breedName} • Lancé le {new Date(item.startDate).toLocaleDateString()}</Text>

          <View style={styles.progressContainer}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Population actuelle</Text>
              <Text style={styles.progressValue}>{currentQty} / {initialQty}</Text>
            </View>
            <View style={styles.progressBar}>
              <View style={[styles.progressBarFill, { width: `${progress * 100}%`, backgroundColor: statusColor }]} />
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>VENTES</Text>
              <Text style={styles.statValue}>{item.salesCount || 0}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>MORTS</Text>
              <Text style={[styles.statValue, deadCount > 0 && { color: '#EF4444' }]}>{deadCount}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>REVENUS</Text>
              <Text style={[styles.statValue, { color: '#10B981' }]}>{(item.revenue || 0).toLocaleString()}{currency}</Text>
            </View>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.aiIndicator}>
            <Stethoscope size={14} color="#64748B" />
            <Text style={styles.aiText}>SCAN SANTÉ DISPONIBLE</Text>
          </View>
          <ChevronRight size={18} color="#94A3B8" />
        </View>
      </Card>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingBottom: 20, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#F1F5F9', zIndex: 10 },
  headerLeading: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
  headerSubtitle: { fontSize: 12, fontWeight: '800', color: '#94A3B8', letterSpacing: 1.5 },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  addPlusBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', elevation: 4, shadowColor: '#22C55E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  scrollContent: { paddingBottom: 60 },
  maxContainer: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: 24 },
  tabContainer: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 16, padding: 6, marginBottom: 24 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12 },
  activeTab: { backgroundColor: 'white', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  tabText: { fontSize: 14, fontWeight: '700', color: '#94A3B8' },
  activeTabText: { color: '#0F172A', fontWeight: '800' },
  filterCard: { padding: 16, borderRadius: 24, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 24, elevation: 0, gap: 16 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  searchInput: { flex: 1, fontSize: 15, fontWeight: '600', color: '#0F172A', padding: 0 },
  chipRow: { gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: 'white', borderWidth: 1, borderColor: '#E2E8F0' },
  chipText: { fontSize: 12, fontWeight: '800', color: '#64748B' },
  resultsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingHorizontal: 4 },
  resultsBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'white', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  resultsCount: { fontSize: 13, fontWeight: '900', color: '#0F172A', letterSpacing: 0.5 },
  lastUpdate: { fontSize: 13, color: '#94A3B8', fontWeight: '600' },
  batchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  cardWrapper: { width: CARD_WIDTH },
  batchCard: { borderRadius: 28, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', padding: 0, overflow: 'hidden', elevation: 0 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingBottom: 12 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 12, fontWeight: '900', letterSpacing: 0.3 },
  moreBtn: { padding: 4 },
  cardBody: { paddingHorizontal: 20 },
  cardTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 2 },
  cardSubtitle: { fontSize: 14, color: '#94A3B8', fontWeight: '600', marginBottom: 20 },
  progressContainer: { marginBottom: 24 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontSize: 13, fontWeight: '800', color: '#94A3B8' },
  progressValue: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  progressBar: { height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 4 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#FFFFFF', padding: 16, borderRadius: 20, marginBottom: 20 },
  statBox: { alignItems: 'center', gap: 4 },
  statLabel: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.5 },
  statValue: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  cardFooter: { padding: 16, paddingHorizontal: 20, backgroundColor: '#FFFFFF', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  aiIndicator: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aiText: { fontSize: 12, fontWeight: '800', color: '#64748B', letterSpacing: 0.3 },
  emptyState: { flex: 1, paddingVertical: 80, alignItems: 'center', gap: 16 },
  emptyText: { fontSize: 14, color: '#94A3B8', fontWeight: '600' },
});
