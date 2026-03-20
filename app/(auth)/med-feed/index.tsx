import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View } from '@/components/ui/view';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import {
  ScrollView, StyleSheet, Platform, TouchableOpacity,
  ActivityIndicator, RefreshControl, Image, TextInput,
  FlatList,
} from 'react-native';
import {
  Pill, Search, ChevronRight, ChevronLeft, FlaskConical,
  Shield, Zap, Info, Stethoscope,
  CheckCircle, XCircle, AlertCircle
} from 'lucide-react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { getImageSource } from '@/theme/images';
import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface Medication {
  id: number;
  slug: string;
  name: string;
  subtitle?: string;
  category: string;
  type: 'vitamin' | 'vaccine' | 'antibiotic' | 'antiparasite' | 'disinfectant';
  icon?: string;
  stock: number;
  targetDisease?: string;
  imageUrl?: string;
}

interface FeedFormula {
  id: number;
  slug: string;
  name: string;
  stage: string;
  description: string;
  proteinPct: number;
  calciumPct: number;
  energyKcal: number;
  ingredients: string;
}

interface ProphylaxisItem {
  id: number;
  dayLabel: string;
  sortOrder: number;
  operation: string;
  product: string;
  mode: string;
  type: string;
  isVaccine: number;
}

// ─── COULEURS PAR TYPE ────────────────────────────────────────────────────────
const TYPE_META: Record<string, { bg: string; border: string; text: string; label: string }> = {
  vitamin: { bg: '#FEF9C3', border: '#FDE047', text: '#854D0E', label: 'Vitamine' },
  antiparasite: { bg: '#FCE7F3', border: '#F9A8D4', text: '#9D174D', label: 'Antiparasite' },
  vaccine: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF', label: 'Vaccin' },
  antibiotic: { bg: '#FEE2E2', border: '#FCA5A5', text: '#991B1B', label: 'Antibiotique' },
  disinfectant: { bg: '#F0FDF4', border: '#86EFAC', text: '#166534', label: 'Désinfectant' },
};

function getMedIcon(type: string, icon?: string, size = 20, color = '#64748B') {
  if (type === 'vaccine') return <Zap size={size} color={color} />;
  if (icon === 'flask') return <FlaskConical size={size} color={color} />;
  if (icon === 'shield') return <Shield size={size} color={color} />;
  return <Pill size={size} color={color} />;
}

// ─── MED CARD with Image ──────────────────────────────────────────────────────
function MedCard({ item, primary, onPress }: { item: Medication; primary: string; onPress: () => void }) {
  const meta = TYPE_META[item.type] || TYPE_META['vitamin'];
  const imgSource = getImageSource(item.imageUrl);

  return (
    <TouchableOpacity activeOpacity={0.88} onPress={onPress} style={styles.medCard}>
      {/* Image ou icône */}
      <View style={[styles.medImageBox, { backgroundColor: meta.bg, borderColor: meta.border }]}>
        {imgSource ? (
          <Image source={imgSource} style={styles.medImage} resizeMode="cover" />
        ) : (
          getMedIcon(item.type, item.icon, 22, meta.text)
        )}
      </View>

      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.medName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.medSub} numberOfLines={1}>{item.subtitle}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <View style={[styles.typeBadge, { backgroundColor: meta.bg, borderColor: meta.border }]}>
            <Text style={[styles.typeBadgeText, { color: meta.text }]}>{meta.label}</Text>
          </View>
          {/* {item.stock > 0
            ? <CheckCircle size={13} color="#22C55E" />
            : <XCircle size={13} color="#EF4444" />
          }
          <Text style={{ fontSize: 12, fontWeight: '800', color: item.stock > 0 ? '#22C55E' : '#EF4444' }}>
            {item.stock > 0 ? 'STOCK' : 'RUPTURE'}
          </Text> */}
        </View>
      </View>
      <ChevronRight size={18} color="#CBD5E1" />
    </TouchableOpacity>
  );
}

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function MedFeedScreen() {
  const { isSubscribed, plan, loading: subLoading } = useSubscription();
  const primary = useColor('primary');

  const isEligible = useMemo(() => {
    if (!isSubscribed || !plan) return false;
    const p = plan.toLowerCase();
    // Accès autorisé pour Expert (semestriel), Annuel, ou mots-clés correspondants dans Chariow
    return (
      p.includes('monthly') ||
      p.includes('mois') ||
      p.includes('expert') ||
      p.includes('semestr') ||
      p.includes('6 mois') ||
      p.includes('annu') ||
      p.includes('premium') ||
      p.includes('yearly')
    );
  }, [isSubscribed, plan]);

  const router = useRouter();
  const db = useSQLiteContext();

  const [activeTab, setActiveTab] = useState<'meds' | 'feed' | 'prophylaxis'>('meds');
  const [activeFeedStage, setActiveFeedStage] = useState('Démarrage');
  const [activeMedFilter, setActiveMedFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [medications, setMedications] = useState<Medication[]>([]);
  const [feedFormulas, setFeedFormulas] = useState<FeedFormula[]>([]);
  const [prophylaxis, setProphylaxis] = useState<ProphylaxisItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    if (!refreshing) setLoading(true);
    try {
      const [meds, feeds, proph] = await Promise.all([
        db.getAllAsync<Medication>('SELECT * FROM medications ORDER BY type, name'),
        db.getAllAsync<FeedFormula>('SELECT * FROM feed_formulas WHERE active = 1 ORDER BY id'),
        db.getAllAsync<ProphylaxisItem>('SELECT * FROM prophylaxis_schedule ORDER BY sortOrder'),
      ]);
      console.log(`[MedFeed] ${meds.length} meds, ${feeds.length} feeds, ${proph.length} proph.`);
      setMedications(meds);
      setFeedFormulas(feeds);
      setProphylaxis(proph);
    } catch (e) {
      console.error('[MedFeed] Erreur chargement:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db, refreshing]);

  useEffect(() => { loadAll(); }, []);

  const filteredMeds = useMemo(() => {
    return medications.filter(m => {
      const q = searchQuery.toLowerCase();
      const matchSearch = !q || m.name.toLowerCase().includes(q)
        || m.subtitle?.toLowerCase().includes(q)
        || m.targetDisease?.toLowerCase().includes(q);
      const matchFilter = activeMedFilter === 'all' || m.type === activeMedFilter;
      return matchSearch && matchFilter;
    });
  }, [medications, searchQuery, activeMedFilter]);

  const filteredFeed = useMemo(() =>
    feedFormulas.filter(f => f.stage === activeFeedStage),
    [feedFormulas, activeFeedStage]);

  const filteredProphylaxis = useMemo(() => {
    if (!searchQuery) return prophylaxis;
    const q = searchQuery.toLowerCase();
    return prophylaxis.filter(p =>
      p.operation.toLowerCase().includes(q) ||
      p.product?.toLowerCase().includes(q) ||
      p.dayLabel.toLowerCase().includes(q)
    );
  }, [prophylaxis, searchQuery]);

  const parsedIngredients = (raw: string): Array<{ item: string; qty: string; highlight?: boolean }> => {
    try { return JSON.parse(raw); } catch { return []; }
  };

  const switchTab = (tab: 'meds' | 'feed' | 'prophylaxis') => {
    setActiveTab(tab);
    setSearchQuery('');
  };

  if (loading && !refreshing) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', gap: 16 }}>
        <ActivityIndicator size="large" color={primary} />
        <Text style={{ color: '#94A3B8', fontWeight: '700' }}>Chargement...</Text>
      </View>
    );
  }

  if (subLoading) return <View style={styles.container}><ActivityIndicator size="large" color={primary} /></View>;

  return (
    <View style={styles.container}>
      {/* ── HEADER ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Pharmacie & Nutrition</Text>
          <Text style={styles.headerSubtitle}>Traitements, prophylaxie et formules</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      {/* ── TABS ── */}
      <View style={styles.tabsWrapper}>
        <View style={styles.tabsContainer}>
          {([
            { key: 'meds', label: 'Pharmacie' },
            { key: 'prophylaxis', label: 'Prophylaxie' },
            { key: 'feed', label: 'Nutrition' },
          ] as const).map(t => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tab, activeTab === t.key && { backgroundColor: primary }]}
              onPress={() => switchTab(t.key)}
            >
              <Text style={[styles.tabText, activeTab === t.key && { color: 'white' }]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* ── SEARCH ── */}
      <View style={styles.searchSection}>
        <View style={styles.searchBox}>
          <Search size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder={
              activeTab === 'meds' ? 'Chercher un médicament...' :
                activeTab === 'prophylaxis' ? 'Chercher une opération...' : 'Rechercher...'
            }
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} tintColor={primary} colors={[primary]} />}
      >
        {/* ──────────── ONGLET PHARMACIE ──────────── */}
        {activeTab === 'meds' && (
          <View style={styles.tabContent}>
            {/* Filtre type */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsRow}>
              {[
                { label: 'Tous', value: 'all' },
                { label: 'Vaccins', value: 'vaccine' },
                { label: 'Antibios', value: 'antibiotic' },
                { label: 'Vitamines', value: 'vitamin' },
                { label: 'Parasites', value: 'antiparasite' },
              ].map(f => (
                <TouchableOpacity
                  key={f.value}
                  onPress={() => setActiveMedFilter(f.value)}
                  style={[styles.filterChip, activeMedFilter === f.value && { backgroundColor: primary + '18', borderColor: primary }]}
                >
                  <Text style={[styles.filterChipText, activeMedFilter === f.value && { color: primary }]}>{f.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.countLabel}>{filteredMeds.length} médicament{filteredMeds.length > 1 ? 's' : ''}</Text>

            <View style={styles.resultsGrid}>
              {filteredMeds.length > 0 ? filteredMeds.map(m => (
                <MedCard
                  key={m.id}
                  item={m}
                  primary={primary}
                  onPress={() => router.push({ pathname: '/med-feed/[id]', params: { id: m.slug } } as any)}
                />
              )) : (
                <View style={styles.emptyState}>
                  <Info size={40} color="#CBD5E1" />
                  <Text style={styles.emptyText}>Aucun résultat.</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* ──────────── ONGLET PROPHYLAXIE ──────────── */}
        {activeTab === 'prophylaxis' && (
          !isEligible ? (
            <View style={styles.emptyContainer}>
              <AlertCircle size={48} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Abonnement requis</Text>
              <Text style={styles.emptySub}>
                Le calendrier de prophylaxie est réservé aux abonnés.
                Abonnez-vous pour protéger efficacement votre cheptel.
              </Text>
              <TouchableOpacity
                style={[styles.premiumBtn, { backgroundColor: primary }]}
                onPress={() => router.push('/plans' as any)}
              >
                <Text style={styles.premiumBtnText}>Voir les abonnements</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.tabContent}>
              <Text style={styles.countLabel}>{filteredProphylaxis.length} opération{filteredProphylaxis.length > 1 ? 's' : ''}</Text>
              <View style={styles.timelineContainer}>
                {filteredProphylaxis.length > 0 ? filteredProphylaxis.map((p, i) => (
                  <View key={p.id} style={styles.timelineItem}>
                    <View style={styles.timelineLeft}>
                      <View style={[styles.timelineDot, { backgroundColor: p.isVaccine === 1 ? '#22C55E' : primary }]} />
                      {i < filteredProphylaxis.length - 1 && <View style={styles.timelineLine} />}
                    </View>
                    <View style={styles.prophCard}>
                      <View style={styles.prophHeader}>
                        <View style={[styles.prophTagDay]}>
                          <Text style={styles.prophTagDayText}>{p.dayLabel}</Text>
                        </View>
                        <View style={[styles.prophIconBox, { backgroundColor: p.isVaccine === 1 ? '#F0FDF4' : primary + '12' }]}>
                          {p.isVaccine === 1 ? <Zap size={15} color="#22C55E" /> : <Pill size={15} color={primary} />}
                        </View>
                      </View>
                      <Text style={styles.prophOp}>{p.operation}</Text>
                      {p.product ? <Text style={styles.prophProd}>{p.product}</Text> : null}
                      {p.mode ? (
                        <View style={styles.prophModeBadge}>
                          <Text style={styles.prophModeText}>{p.mode}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                )) : (
                  <View style={styles.emptyState}>
                    <Info size={40} color="#CBD5E1" />
                    <Text style={styles.emptyText}>Aucun résultat.</Text>
                  </View>
                )}
              </View>
            </View>
          )
        )}

        {/* ──────────── ONGLET ALIMENTATION ──────────── */}
        {activeTab === 'feed' && (
          !isEligible ? (
            <View style={styles.emptyContainer}>
              <AlertCircle size={48} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Abonnement requis</Text>
              <Text style={styles.emptySub}>
                L'accès aux formules alimentaires optimisées est réservé aux abonnés.
                Abonnez-vous pour maximiser vos rendements.
              </Text>
              <TouchableOpacity
                style={[styles.premiumBtn, { backgroundColor: primary }]}
                onPress={() => router.push('/plans' as any)}
              >
                <Text style={styles.premiumBtnText}>Voir les abonnements</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.tabContent}>
              <View style={styles.stageTabs}>
                {['Démarrage', 'Croissance', 'Pondeuse'].map(s => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => setActiveFeedStage(s)}
                    style={[styles.stageTab, activeFeedStage === s && { borderBottomColor: primary }]}
                  >
                    <Text style={[styles.stageTabText, activeFeedStage === s && { color: primary, fontWeight: '900' }]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {filteredFeed.length === 0 && (
                <View style={styles.emptyState}>
                  <Info size={40} color="#CBD5E1" />
                  <Text style={styles.emptyText}>Aucune formule pour ce stade.</Text>
                </View>
              )}

              {filteredFeed.map(f => (
                <Card key={f.id} style={styles.feedCard}>
                  <View style={styles.feedHeader}>
                    <View style={styles.feedIconBox}><FlaskConical size={22} color="#F59E0B" /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.feedName}>{f.name}</Text>
                      <Text style={styles.feedStageLabel}>Stade {f.stage}</Text>
                    </View>
                  </View>

                  <View style={styles.nutriGrid}>
                    {[
                      { val: `${f.proteinPct}%`, label: 'PROTÉINES', color: '#3B82F6' },
                      { val: `${f.calciumPct}%`, label: 'CALCIUM', color: '#F59E0B' },
                      { val: `${Math.round(f.energyKcal)}`, label: 'KCAL/KG', color: '#22C55E' },
                    ].map((n, i) => (
                      <View key={i} style={[styles.nutriItem, i < 2 && styles.nutriDivider]}>
                        <Text style={[styles.nutriVal, { color: n.color }]}>{n.val}</Text>
                        <Text style={styles.nutriLabel}>{n.label}</Text>
                      </View>
                    ))}
                  </View>

                  <Text style={styles.feedDesc}>{f.description}</Text>

                  <View style={styles.ingredientsSection}>
                    <Text style={styles.ingredientsTitle}>Composition pour 100 kg :</Text>
                    {parsedIngredients(f.ingredients).map((ing, idx) => (
                      <View key={idx} style={[styles.ingRow, ing.highlight && styles.ingRowHighlight]}>
                        <Text style={[styles.ingName, ing.highlight && styles.ingNameHighlight]}>{ing.item}</Text>
                        <Text style={[styles.ingQty, ing.highlight && styles.ingQtyHighlight]}>{ing.qty}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              ))}
            </View>
          )
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },

  // Header
  header: { padding: 20, paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingBottom: 16, backgroundColor: 'white', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  headerSubtitle: { fontSize: 13, color: '#94A3B8', fontWeight: '600', marginTop: 2 },

  // Tabs
  tabsWrapper: { backgroundColor: 'white', paddingHorizontal: 16, paddingBottom: 16 },
  tabsContainer: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 16, padding: 4, gap: 2 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  tabText: { fontSize: 13, fontWeight: '800', color: '#64748B', textAlign: 'center' },

  // Search
  searchSection: { paddingHorizontal: 16, paddingVertical: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 14, paddingHorizontal: 14, height: 48, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0F172A' },

  // Content
  tabContent: { paddingHorizontal: 16, paddingTop: 0, paddingBottom: 24 },
  countLabel: { fontSize: 13, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.5, marginBottom: 12, marginTop: 8 },

  // Medication filters
  filterChipsRow: { gap: 8, paddingBottom: 12, paddingTop: 4 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: 'white' },
  filterChipText: { fontSize: 14, fontWeight: '800', color: '#64748B' },

  // Medication cards with image
  resultsGrid: { gap: 12 },
  medCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', padding: 14, borderRadius: 20, borderWidth: 1, borderColor: '#F1F5F9', gap: 14 },
  medImageBox: { width: 56, height: 56, borderRadius: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 1, overflow: 'hidden' },
  medImage: { width: '100%', height: '100%' },
  medName: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  medSub: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  typeBadgeText: { fontSize: 11, fontWeight: '900' },

  // Prophylaxis timeline
  timelineContainer: { paddingLeft: 4 },
  timelineItem: { flexDirection: 'row', gap: 14, marginBottom: 16 },
  timelineLeft: { alignItems: 'center', width: 16, paddingTop: 4 },
  timelineDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: 'white', marginBottom: 4 },
  timelineLine: { width: 2, flex: 1, backgroundColor: '#E2E8F0', borderRadius: 1 },
  prophCard: { flex: 1, backgroundColor: 'white', borderRadius: 20, padding: 16, gap: 6, borderWidth: 1, borderColor: '#F1F5F9' },
  prophHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  prophTagDay: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  prophTagDayText: { fontSize: 13, fontWeight: '900', color: '#1D4ED8' },
  prophIconBox: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  prophOp: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  prophProd: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  prophModeBadge: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 4 },
  prophModeText: { fontSize: 12, fontWeight: '800', color: '#94A3B8' },

  // Feed
  stageTabs: { flexDirection: 'row', gap: 24, marginBottom: 20, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  stageTab: { paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  stageTabText: { fontSize: 14, fontWeight: '700', color: '#94A3B8' },
  feedCard: { borderRadius: 24, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', padding: 20, marginBottom: 16 },
  feedHeader: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 18 },
  feedIconBox: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#FFF7ED', justifyContent: 'center', alignItems: 'center' },
  feedName: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  feedStageLabel: { fontSize: 13, color: '#F59E0B', fontWeight: '900', marginTop: 2 },
  nutriGrid: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 16 },
  nutriItem: { flex: 1, alignItems: 'center', gap: 4 },
  nutriDivider: { borderRightWidth: 1, borderRightColor: '#E2E8F0' },
  nutriVal: { fontSize: 18, fontWeight: '900' },
  nutriLabel: { fontSize: 11, fontWeight: '900', color: '#94A3B8' },
  feedDesc: { fontSize: 13, color: '#64748B', lineHeight: 20, marginBottom: 16, fontWeight: '500' },
  ingredientsSection: { gap: 6 },
  ingredientsTitle: { fontSize: 12, fontWeight: '900', color: '#0F172A', marginBottom: 6 },
  ingRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF' },
  ingRowHighlight: { backgroundColor: '#FFFBEB', borderRadius: 8 },
  ingName: { fontSize: 13, color: '#475569', fontWeight: '600' },
  ingNameHighlight: { fontWeight: '800', color: '#D97706' },
  ingQty: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  ingQtyHighlight: { color: '#D97706', fontWeight: '900' },

  emptyState: { paddingVertical: 40, alignItems: 'center', gap: 12 },
  emptyText: { color: '#94A3B8', fontWeight: '600', fontSize: 13 },

  // Locked State Style
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingTop: 80,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 22,
    fontWeight: '500',
    paddingHorizontal: 20,
  },
  premiumBtn: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    marginTop: 10,
  },
  premiumBtnText: {
    color: 'white',
    fontWeight: '900',
    fontSize: 15,
  },
});
