import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import {
  ScrollView, StyleSheet, Platform, TouchableOpacity,
  Image, ActivityIndicator, FlatList, TextInput, RefreshControl,
} from 'react-native';
import {
  ShieldAlert, Zap, Clock, FlaskConical, Stethoscope, Info, ChevronRight, ChevronLeft,
} from 'lucide-react-native';
import { useState, useEffect, useMemo } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { getImageSource } from '@/theme/images';

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface Disease {
  id: number;
  slug: string;
  name: string;
  scientificName?: string;
  category: string;
  risk: 'MOYEN' | 'ÉLEVÉ' | 'EXTRÊME';
  riskColor: string;
  curable: number;
  contagion: string;
  incubation: string;
  cureRate: string;
  characteristics: string;
  imageUrl?: string;
  tags?: string;
}

const FILTER_CHIPS = [
  { label: 'Tous', value: 'all' },
  { label: 'Viral', value: 'Viral' },
  { label: 'Bactérien', value: 'Bactérien' },
  { label: 'Parasitaire', value: 'Parasitaire' },
  { label: 'Curable', value: 'curable' },
  { label: 'Incurable', value: 'incurable' },
];

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function HealthEncyclopedia() {
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();

  const [diseases, setDiseases] = useState<Disease[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  useEffect(() => { loadDiseases(); }, []);

  const loadDiseases = async () => {
    try {
      if (!refreshing) setLoading(true);
      const result = await db.getAllAsync<Disease>('SELECT * FROM diseases ORDER BY risk DESC, name');
      console.log(`[Health] ${result.length} maladies chargées.`);
      setDiseases(result);
    } catch (e) {
      console.error('[Health] Erreur:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => { setRefreshing(true); loadDiseases(); };

  const filteredDiseases = useMemo(() => {
    return diseases.filter(d => {
      const q = searchQuery.toLowerCase();
      const matchSearch = !q ||
        d.name.toLowerCase().includes(q) ||
        d.scientificName?.toLowerCase().includes(q) ||
        d.characteristics?.toLowerCase().includes(q) ||
        d.tags?.toLowerCase().includes(q);

      if (!matchSearch) return false;
      if (activeFilter === 'all') return true;
      if (activeFilter === 'curable') return d.curable === 1;
      if (activeFilter === 'incurable') return d.curable === 0;
      return d.category === activeFilter;
    });
  }, [diseases, searchQuery, activeFilter]);

  if (loading && !refreshing) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', gap: 16 }}>
        <ActivityIndicator size="large" color={primary} />
        <Text style={{ color: '#64748B', fontWeight: '700' }}>Chargement de l'encyclopédie...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* ── HEADER ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Santé & Maladies</Text>
          <Text style={styles.headerSub}>Encyclopédie aviaire</Text>
        </View>
        <View style={styles.statsBubble}>
          <Text style={styles.statsBubbleNum}>{diseases.length}</Text>
          <Text style={styles.statsBubbleLabel}>fiches</Text>
        </View>
      </View>

      {/* ── SEARCH ── */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <FlaskConical size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Nom, symptôme, catégorie..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {/* ── FILTER CHIPS ── */}
      <View style={styles.filtersWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
          {FILTER_CHIPS.map(chip => (
            <TouchableOpacity
              key={chip.value}
              onPress={() => setActiveFilter(chip.value)}
              style={[styles.chip, activeFilter === chip.value && { backgroundColor: primary, borderColor: primary }]}
            >
              <Text style={[styles.chipText, activeFilter === chip.value && { color: 'white' }]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <Text style={styles.countText}>
        {filteredDiseases.length} MALADIE{filteredDiseases.length > 1 ? 'S' : ''}
      </Text>

      <FlatList
        data={filteredDiseases}
        keyExtractor={item => item.slug ?? `d-${item.id}`}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={primary} colors={[primary]} />
        }
        renderItem={({ item }) => <DiseaseCard item={item} onPress={() => router.push({ pathname: '/health/[id]', params: { id: item.slug } } as any)} />}
      />
    </View>
  );
}

// ─── DISEASE CARD ──────────────────────────────────────────────────────────────

function DiseaseCard({ item, onPress }: { item: Disease; onPress: () => void }) {
  const imgSource = getImageSource(item.imageUrl);

  return (
    <TouchableOpacity activeOpacity={0.88} onPress={onPress} style={styles.card}>
      {/* Image section */}
      <View style={[styles.cardImageBox, { backgroundColor: item.riskColor + '10' }]}>
        {imgSource ? (
          <Image source={imgSource} style={styles.cardImage} resizeMode="cover" />
        ) : (
          <ShieldAlert size={32} color={item.riskColor} />
        )}
        {/* Risk badge over the image */}
        <View style={[styles.riskOverlay, { backgroundColor: item.riskColor }]}>
          <Text style={styles.riskOverlayText}>{item.risk}</Text>
        </View>
      </View>

      {/* Info section */}
      <View style={styles.cardInfo}>
        <View style={styles.cardTop}>
          <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
          {item.curable === 1 ? (
            <View style={styles.curableBadge}>
              <Zap size={11} color="#205e36ff" />
              <Text style={styles.curableText}>SOIGNABLE</Text>
            </View>
          ) : (
            <View style={[styles.curableBadge, styles.incurableBadge]}>
              <ShieldAlert size={11} color="#EF4444" />
              <Text style={[styles.curableText, { color: '#EF4444' }]}>INCURABLE</Text>
            </View>
          )}
        </View>

        {item.scientificName ? (
          <Text style={styles.sciName} numberOfLines={1}>{item.scientificName}</Text>
        ) : null}

        <View style={styles.statsRow}>
          <View style={styles.statChip}>
            <Clock size={11} color="#64748B" />
            <Text style={styles.statVal}>{item.incubation}</Text>
          </View>
          <View style={styles.statChip}>
            <Stethoscope size={11} color="#64748B" />
            <Text style={styles.statVal}>{item.contagion}</Text>
          </View>
          <View style={styles.statChip}>
            <FlaskConical size={11} color="#64748B" />
            <Text style={styles.statVal}>{item.cureRate}</Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View style={[styles.catBadge]}>
            <Text style={styles.catText}>{item.category}</Text>
          </View>
          <ChevronRight size={16} color="#CBD5E1" />
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },

  // Header
  header: { paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingBottom: 14, backgroundColor: 'white', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  headerSub: { fontSize: 13, color: '#94A3B8', fontWeight: '600', marginTop: 2 },
  statsBubble: { alignItems: 'center', backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14 },
  statsBubbleNum: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  statsBubbleLabel: { fontSize: 13, fontWeight: '800', color: '#94A3B8' },

  // Search
  searchWrapper: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white' },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 14, height: 48, gap: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0F172A' },

  // Filters
  filtersWrapper: { backgroundColor: 'white', paddingBottom: 14 },
  chipsScroll: { paddingHorizontal: 16, gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  chipText: { fontSize: 14, fontWeight: '800', color: '#64748B' },

  countText: { paddingHorizontal: 20, paddingVertical: 10, fontSize: 10, fontWeight: '900', color: '#94A3B8', letterSpacing: 1 },

  listContent: { paddingHorizontal: 16, paddingBottom: 40, gap: 14 },

  // Disease card
  card: { backgroundColor: 'white', borderRadius: 24, overflow: 'hidden', borderWidth: 0, borderColor: '#F1F5F9', elevation: 0, shadowColor: '#000', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0, shadowRadius: 0 },
  cardImageBox: { height: 130, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  cardImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  riskOverlay: { position: 'absolute', top: 12, left: 12, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  riskOverlayText: { color: 'white', fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },

  cardInfo: { padding: 16, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardName: { fontSize: 16, fontWeight: '900', color: '#0F172A', flex: 1, marginRight: 8 },
  curableBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F0FDF4', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  incurableBadge: { backgroundColor: '#FEF2F2' },
  curableText: { fontSize: 12, fontWeight: '900', color: '#22C55E' },
  sciName: { fontSize: 13, fontStyle: 'italic', color: '#94A3B8', fontWeight: '500' },

  statsRow: { flexDirection: 'row', gap: 6 },
  statChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#F1F5F9' },
  statVal: { fontSize: 12, fontWeight: '700', color: '#475569' },

  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  catBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  catText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
});
