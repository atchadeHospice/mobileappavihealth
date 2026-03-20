import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ScrollView, StyleSheet, Platform, TouchableOpacity,
  Image, Dimensions, ActivityIndicator,
} from 'react-native';
import {
  ChevronLeft, ChevronRight,
  Zap, Clock, HeartPulse,
  Info, AlertTriangle,
  FlaskConical, Leaf, Lightbulb, CheckCircle2,
} from 'lucide-react-native';
import { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { getImageSource } from '@/theme/images';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ─── TYPES ────────────────────────────────────────────────────────────────────

type DiseaseDetail = {
  id: number;
  slug: string;
  name: string;
  scientificName: string;
  category: string;
  risk: string;
  riskColor: string;
  curable: number;
  contagion: string;
  incubation: string;
  cureRate: string;
  characteristics: string;
  imageUrl: string;
};

type Symptom = {
  id: number;
  title: string;
  description: string;
};

type Treatment = {
  id: number;
  treatmentType: string;
  title: string;
  description: string;
  dosage: string;
  medicationSlug: string | null;
  stock: number;
};

type Advice = {
  id: number;
  advice: string;
};

// ─── COMPONENT ────────────────────────────────────────────────────────────────

export default function DiseaseDetailScreen() {
  const { id } = useLocalSearchParams();
  const primary = useColor('primary');
  const router = useRouter();
  const textMuted = useColor('textMuted');
  const db = useSQLiteContext();

  const [disease, setDisease] = useState<DiseaseDetail | null>(null);
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [advice, setAdvice] = useState<Advice[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTreatmentTab, setActiveTreatmentTab] = useState<'pharma' | 'natural'>('pharma');

  const slug = Array.isArray(id) ? id[0] : (id || 'coccidiose');

  useEffect(() => {
    loadAll();
  }, [slug]);

  const loadAll = async () => {
    try {
      setLoading(true);

      const querySlug = typeof slug === 'string' ? slug : 'coccidiose';

      const [d, s, t, a] = await Promise.all([
        db.getFirstAsync<DiseaseDetail>(
          'SELECT * FROM diseases WHERE slug = ?', [querySlug]
        ),
        db.getAllAsync<Symptom>(
          'SELECT * FROM disease_symptoms WHERE diseaseSlug = ? ORDER BY id', [querySlug]
        ),
        db.getAllAsync<Treatment>(
          'SELECT * FROM disease_treatments WHERE diseaseSlug = ? ORDER BY id', [querySlug]
        ),
        db.getAllAsync<Advice>(
          'SELECT * FROM disease_advice WHERE diseaseSlug = ? ORDER BY sortOrder', [querySlug]
        ),
      ]);
      setDisease(d ?? null);
      setSymptoms(s);
      setTreatments(t);
      setAdvice(a);
    } catch (e) {
      console.error('Error loading disease detail:', e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', gap: 16 }]}>
        <ActivityIndicator size="large" color={primary} />
        <Text style={{ color: textMuted }}>Chargement...</Text>
      </View>
    );
  }

  if (!disease) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', gap: 16 }]}>
        <Text style={{ color: textMuted }}>Maladie introuvable.</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: primary, fontWeight: '700' }}>← Retour</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const visibleTreatments = treatments.filter(t => t.treatmentType === activeTreatmentTab);

  const pharmaCount = treatments.filter(t => t.treatmentType === 'pharma').length;
  const naturalCount = treatments.filter(t => t.treatmentType === 'natural').length;

  const stats = [
    { label: 'CONTAGION', value: disease.contagion, color: '#EF4444', Icon: Zap },
    { label: 'INCUBATION', value: disease.incubation, color: '#F59E0B', Icon: Clock },
    { label: 'TAUX GUÉRISON', value: disease.cureRate, color: disease.curable ? '#22C55E' : '#EF4444', Icon: HeartPulse },
  ];

  return (
    <View style={styles.container}>
      {/* Image Header */}
      <View style={styles.imageContainer}>
        {disease.imageUrl ? (
          <Image source={getImageSource(disease.imageUrl)} style={styles.diseaseImage} />
        ) : (
          <View style={[styles.diseaseImage, { backgroundColor: '#0F172A' }]} />
        )}
        <View style={styles.imageOverlay} />

        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ChevronLeft size={20} color={primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.titleContainer}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <View style={[styles.badge, { backgroundColor: disease.riskColor || '#EF4444' }]}>
              <Text style={styles.badgeText}>RISQUE {disease.risk}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: disease.curable ? primary : '#64748B' }]}>
              <Text style={styles.badgeText}>{disease.curable ? 'CURABLE' : 'INCURABLE'}</Text>
            </View>
          </View>
          <Text style={styles.diseaseName}>{disease.name}</Text>
          <Text style={styles.scientificName}>{disease.scientificName}</Text>
        </View>
      </View>

      <View style={styles.scrollContainer}>
        <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
          <View style={styles.content}>

            {/* Stats Grid */}
            <View style={styles.statsGrid}>
              {stats.map((stat, i) => (
                <View key={i} style={[styles.statItem, i < 2 && styles.statDivider]}>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                    <stat.Icon size={16} color={stat.color} />
                    <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Caractéristiques */}
            {disease.characteristics ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Info size={20} color={primary} />
                  <Text style={styles.sectionTitle}>Caractéristiques</Text>
                </View>
                <Text style={styles.sectionBody}>{disease.characteristics}</Text>
              </View>
            ) : null}

            {/* Symptômes */}
            {symptoms.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <AlertTriangle size={20} color="#F59E0B" />
                  <Text style={styles.sectionTitle}>Symptômes Clés</Text>
                </View>
                <View style={{ gap: 12 }}>
                  {symptoms.map(sym => (
                    <View key={sym.id} style={styles.symptomCard}>
                      <View style={styles.symptomBullet} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.symptomTitle}>{sym.title}</Text>
                        <Text style={styles.symptomDesc}>{sym.description}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Traitements */}
            {treatments.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Traitements & Remèdes</Text>

                {/* Onglets switching */}
                <View style={styles.tabContainer}>
                  <TouchableOpacity
                    onPress={() => setActiveTreatmentTab('pharma')}
                    style={[styles.tabItem, activeTreatmentTab === 'pharma' && styles.tabItemActive]}
                  >
                    <Text style={[styles.tabText, activeTreatmentTab === 'pharma' && styles.tabTextActive]}>
                      Pharmacie ({pharmaCount})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setActiveTreatmentTab('natural')}
                    style={[styles.tabItem, activeTreatmentTab === 'natural' && styles.tabItemActive]}
                  >
                    <Text style={[styles.tabText, activeTreatmentTab === 'natural' && styles.tabTextActive]}>
                      Naturel ({naturalCount})
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ gap: 16, marginTop: 16 }}>
                  {visibleTreatments.map(item => {
                    const isPharma = item.treatmentType === 'pharma';
                    const canNavigate = isPharma && !!item.medicationSlug;

                    const cardContent = (
                      <Card style={StyleSheet.flatten([
                        styles.treatmentCard,
                        isPharma ? { borderLeftColor: primary, borderLeftWidth: 4 } : undefined
                      ])}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={[styles.treatmentTitle, { flex: 1 }]}>{item.title}</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {isPharma
                              ? <FlaskConical size={18} color={primary} />
                              : <Leaf size={18} color="#22C55E" />
                            }
                            {canNavigate && <ChevronRight size={16} color="#CBD5E1" />}
                          </View>
                        </View>
                        <Text style={styles.treatmentDesc}>{item.description}</Text>
                        <View style={styles.treatmentFooter}>
                          <View style={styles.dosageBadge}>
                            <Text style={styles.dosageText}>DOSAGE: {item.dosage}</Text>
                          </View>
                          {/* {isPharma && (
                            <Text style={[styles.stockText, { color: item.stock ? '#22C55E' : '#94A3B8' }]}>
                              {item.stock ? 'EN STOCK' : 'RUPTURE'}
                            </Text>
                          )} */}
                        </View>
                      </Card>
                    );

                    if (canNavigate) {
                      return (
                        <TouchableOpacity
                          key={item.id}
                          activeOpacity={0.85}
                          onPress={() => router.push({
                            pathname: '/med-feed/[id]',
                            params: { id: item.medicationSlug! }
                          } as any)}
                        >
                          {cardContent}
                        </TouchableOpacity>
                      );
                    }
                    return <View key={item.id}>{cardContent}</View>;
                  })}
                </View>
              </View>
            )}

            {/* Conseils pratiques */}
            {advice.length > 0 && (
              <Card style={styles.adviceCard}>
                <View style={styles.adviceHeader}>
                  <Lightbulb size={24} color="#F59E0B" />
                  <Text style={styles.adviceTitle}>Conseils Pratiques</Text>
                </View>
                <View style={{ gap: 12 }}>
                  {advice.map(a => (
                    <View key={a.id} style={{ flexDirection: 'row', gap: 12 }}>
                      <CheckCircle2 size={16} color="#22C55E" style={{ marginTop: 2 }} />
                      <Text style={styles.adviceItem}>{a.advice}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            )}

            <View style={{ height: 40 }} />
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  imageContainer: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.42, backgroundColor: '#000' },
  scrollContainer: { flex: 1, marginTop: -40, backgroundColor: 'transparent', zIndex: 10 },
  diseaseImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  imageOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)' },
  headerActions: {
    position: 'absolute', top: Platform.OS === 'ios' ? 60 : 40,
    left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0',
    justifyContent: 'center', alignItems: 'center',
  },
  titleContainer: { position: 'absolute', bottom: 40, left: 24, right: 24 },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  badgeText: { color: 'white', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  diseaseName: { fontSize: 30, fontWeight: '900', color: 'white', marginBottom: 4 },
  scientificName: { fontSize: 16, color: 'rgba(255,255,255,0.75)', fontStyle: 'italic', fontWeight: '500' },
  content: {
    backgroundColor: 'white', borderTopLeftRadius: 40, borderTopRightRadius: 40,
    paddingHorizontal: 24, paddingTop: 32, minHeight: SCREEN_HEIGHT / 2 + 40,
  },
  statsGrid: {
    flexDirection: 'row', backgroundColor: '#F8FAFC', borderRadius: 24,
    paddingVertical: 20, marginBottom: 32, borderWidth: 1, borderColor: '#F1F5F9',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statDivider: { borderRightWidth: 1, borderRightColor: '#E2E8F0' },
  statLabel: { fontSize: 12, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  statValue: { fontSize: 17, fontWeight: '900' },
  section: { marginBottom: 32 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 16 },
  sectionBody: { fontSize: 17, lineHeight: 26, color: '#475569', fontWeight: '500' },
  symptomCard: { flexDirection: 'row', gap: 16, padding: 16, backgroundColor: '#F8FAFC', borderRadius: 16 },
  symptomBullet: { width: 4, minHeight: 40, backgroundColor: '#CBD5E1', borderRadius: 2 },
  symptomTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  symptomDesc: { fontSize: 15, color: '#64748B', lineHeight: 20 },
  tabContainer: {
    flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 12, padding: 4, marginBottom: 4,
  },
  tabItem: { flex: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  tabItemActive: { backgroundColor: 'white', elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4 },
  tabText: { fontSize: 14, fontWeight: '700', color: '#64748B' },
  tabTextActive: { color: '#0F172A', fontWeight: '800' },
  treatmentCard: {
    padding: 16, borderRadius: 16, backgroundColor: 'white',
    borderWidth: 1, borderColor: '#F1F5F9', elevation: 0,
  },
  treatmentTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  treatmentDesc: { fontSize: 15, color: '#64748B', lineHeight: 22, marginBottom: 12 },
  treatmentFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dosageBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  dosageText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  stockText: { fontSize: 13, fontWeight: '900' },
  adviceCard: {
    padding: 24, borderRadius: 24, backgroundColor: '#F0FDF4',
    borderWidth: 0, marginBottom: 20,
  },
  adviceHeader: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  adviceTitle: { fontSize: 18, fontWeight: '900', color: '#166534' },
  adviceItem: { fontSize: 16, color: '#166534', lineHeight: 24, fontWeight: '600', flex: 1 },
});
