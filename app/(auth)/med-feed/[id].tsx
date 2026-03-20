import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ScrollView, StyleSheet, Platform, TouchableOpacity,
  Image, ActivityIndicator, Dimensions,
} from 'react-native';
import {
  ChevronLeft, ChevronRight,
  Pill, Syringe, FlaskConical, Droplets, Info,
  Bug, Calendar, Lightbulb, ClipboardCheck,
  CheckCircle, XCircle, List, Shield, Zap,
} from 'lucide-react-native';
import { useEffect, useState, useMemo } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { getImageSource } from '@/theme/images';
import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';

const { width: W, height: H } = Dimensions.get('window');

// ─── TYPES ────────────────────────────────────────────────────────────────────

type MedicationDetail = {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  category: string;
  type: string;
  icon: string;
  stock: number;
  dosage: string;
  duration: string;
  mode: string;
  instructions: string;
  targetDisease: string;   // camelCase ✅
  ageRecommendation: string; // camelCase ✅
  advice: string;
  imageUrl: string;         // camelCase ✅
};

// ─── COULEURS PAR TYPE ────────────────────────────────────────────────────────
const TYPE_META: Record<string, { bg: string; border: string; text: string; label: string; headerBg: string }> = {
  vitamin: { bg: '#FEF9C3', border: '#FDE047', text: '#854D0E', label: 'Vitamine', headerBg: '#78350F' },
  antiparasite: { bg: '#FCE7F3', border: '#F9A8D4', text: '#9D174D', label: 'Antiparasite', headerBg: '#831843' },
  vaccine: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF', label: 'Vaccin', headerBg: '#1E3A8A' },
  antibiotic: { bg: '#FEE2E2', border: '#FCA5A5', text: '#991B1B', label: 'Antibiotique', headerBg: '#7F1D1D' },
  disinfectant: { bg: '#F0FDF4', border: '#86EFAC', text: '#166534', label: 'Désinfectant', headerBg: '#14532D' },
};

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function MedicationDetailScreen() {
  const { id } = useLocalSearchParams();
  const primary = useColor('primary');
  const router = useRouter();
  const textMuted = useColor('textMuted');
  const db = useSQLiteContext();
  const { isSubscribed, plan, loading: subLoading } = useSubscription();

  const isEligible = useMemo(() => {
    if (!isSubscribed || !plan) return false;
    const p = plan.toLowerCase();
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

  const [med, setMed] = useState<MedicationDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const slug = Array.isArray(id) ? id[0] : (id || '');

  useEffect(() => { loadMedication(); }, [slug]);

  const loadMedication = async () => {
    try {
      setLoading(true);
      const result = await db.getFirstAsync<MedicationDetail>(
        'SELECT * FROM medications WHERE slug = ?', [slug]
      );
      setMed(result ?? null);
    } catch (e) {
      console.error('[MedDetail] Erreur:', e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', gap: 16 }]}>
        <ActivityIndicator size="large" color={primary} />
        <Text style={{ color: textMuted, fontWeight: '700' }}>Chargement...</Text>
      </View>
    );
  }

  if (!med) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', gap: 16 }]}>
        <Text style={{ color: textMuted, fontWeight: '700' }}>Médicament introuvable.</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: primary, fontWeight: '800' }}>← Retour</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (subLoading) return <View style={styles.container}><ActivityIndicator size="large" color={primary} /></View>;
  if (!isEligible) return <Paywall title="Détails du Traitement" description="L'accès aux posologies et aux modes d'emploi détaillés est strictement réservé aux abonnés." />;

  const meta = TYPE_META[med.type] || TYPE_META['vitamin'];
  const imgSource = getImageSource(med.imageUrl);

  const getIcon = (size = 26) => {
    if (med.type === 'vaccine') return <Zap size={size} color="white" />;
    if (med.icon === 'flask') return <FlaskConical size={size} color="white" />;
    if (med.icon === 'shield') return <Shield size={size} color="white" />;
    return <Pill size={size} color="white" />;
  };

  const dosageRows = [
    med.dosage ? { label: 'Posologie', value: med.dosage } : null,
    med.duration ? { label: 'Durée', value: med.duration } : null,
    med.mode ? { label: 'Mode', value: med.mode } : null,
  ].filter(Boolean) as { label: string; value: string }[];

  const targetedDiseases = med.targetDisease
    ? med.targetDisease.split(',').map(d => d.trim()).filter(Boolean)
    : [];

  return (
    <View style={styles.container}>
      {/* ── IMAGE HERO HEADER ── */}
      <View style={[styles.hero, { backgroundColor: meta.headerBg }]}>
        {imgSource ? (
          <Image source={imgSource} style={styles.heroImage} resizeMode="cover" />
        ) : null}
        {/* Gradient overlay */}
        <View style={styles.heroOverlay} />

        {/* Nav */}
        <View style={styles.heroNav}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ChevronLeft size={20} color="white" />
          </TouchableOpacity>
          <View style={[styles.heroCategoryBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
            <Text style={styles.heroCategoryText}>{meta.label}</Text>
          </View>
        </View>

        {/* Bottom hero info */}
        <View style={styles.heroBottom}>
          <View style={[styles.heroIconBox, { backgroundColor: meta.bg }]}>
            {getIcon(28)}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroName}>{med.name}</Text>
            <Text style={styles.heroSub}>{med.subtitle}</Text>
          </View>
          {/* <View style={[styles.stockBadge, { backgroundColor: med.stock ? '#22C55E20' : '#EF444420' }]}>
            {med.stock
              ? <CheckCircle size={13} color="#22C55E" />
              : <XCircle size={13} color="#EF4444" />
            }
            <Text style={{ fontSize: 12, fontWeight: '900', color: med.stock ? '#22C55E' : '#EF4444' }}>
              {med.stock ? 'STOCK' : 'RUPTURE'}
            </Text>
          </View> */}
        </View>
      </View>

      {/* ── SCROLL CONTENT ── */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* Dosage */}
        {dosageRows.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Droplets size={16} color="#3B82F6" />
              </View>
              <Text style={styles.sectionTitle}>Posologie</Text>
            </View>
            <Card style={styles.infoCard}>
              {dosageRows.map((row, i) => (
                <View key={i} style={[styles.infoRow, i < dosageRows.length - 1 && styles.infoRowBorder]}>
                  <Text style={styles.infoLabel}>{row.label}</Text>
                  <Text style={[styles.infoValue, { color: primary }]}>{row.value}</Text>
                </View>
              ))}
            </Card>
          </View>
        )}

        {/* Mode d'emploi */}
        {!!med.instructions && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconBox, { backgroundColor: '#FEF9C3' }]}>
                <Info size={16} color="#D97706" />
              </View>
              <Text style={styles.sectionTitle}>Mode d'Emploi</Text>
            </View>
            <Card style={styles.infoCard}>
              <Text style={styles.modeText}>{med.instructions}</Text>
            </Card>
          </View>
        )}

        {/* Maladies ciblées + Âge */}
        {(targetedDiseases.length > 0 || !!med.ageRecommendation) && (
          <View style={styles.rowSections}>
            {targetedDiseases.length > 0 && (
              <View style={{ flex: 1 }}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIconBox, { backgroundColor: '#FEF2F2' }]}>
                    <Bug size={16} color="#EF4444" />
                  </View>
                  <Text style={styles.sectionTitle}>Cible</Text>
                </View>
                <Card style={StyleSheet.flatten([styles.infoCard, { gap: 8, padding: 16 }])}>
                  {targetedDiseases.map((d, i) => (
                    <View key={i} style={styles.bulletRow}>
                      <View style={[styles.bullet, { backgroundColor: '#EF4444' }]} />
                      <Text style={styles.bulletText}>{d}</Text>
                    </View>
                  ))}
                </Card>
              </View>
            )}
            {!!med.ageRecommendation && (
              <View style={{ flex: 1 }}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIconBox, { backgroundColor: '#F0FDF4' }]}>
                    <Calendar size={16} color="#22C55E" />
                  </View>
                  <Text style={styles.sectionTitle}>Âge Requis</Text>
                </View>
                <Card style={StyleSheet.flatten([styles.infoCard, styles.ageCenteredCard])}>
                  <Text style={[styles.ageValue, { color: primary }]}>{med.ageRecommendation}</Text>
                </Card>
              </View>
            )}
          </View>
        )}

        {/* Conseil pratique */}
        {!!med.advice && (
          <View style={styles.section}>
            <Card style={styles.adviceCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionIconBox, { backgroundColor: '#FFF7ED' }]}>
                  <Lightbulb size={16} color="#F97316" />
                </View>
                <Text style={[styles.sectionTitle, { color: '#78350F' }]}>Conseil Pratique</Text>
              </View>
              <Text style={styles.adviceText}>"{med.advice}"</Text>
            </Card>
          </View>
        )}

        {/* Actions */}
        {/* <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: primary }]}
            onPress={() => router.push('/lots/report-mortality' as any)}
            activeOpacity={0.85}
          >
            <ClipboardCheck size={20} color="white" />
            <Text style={styles.primaryBtnText}>Enregistrer un Traitement</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => router.push('/med-feed' as any)}
            activeOpacity={0.75}
          >
            <View style={styles.secondaryBtnLeft}>
              <View style={styles.secondaryBtnIcon}>
                <List size={16} color="#22C55E" />
              </View>
              <Text style={styles.secondaryBtnText}>Voir tous les médicaments</Text>
            </View>
            <ChevronRight size={18} color="#22C55E" />
          </TouchableOpacity>
        </View> */}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },

  // Hero
  hero: { height: H * 0.35, position: 'relative', overflow: 'hidden' },
  heroImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', opacity: 0.5 },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  heroNav: {
    position: 'absolute', top: Platform.OS === 'ios' ? 56 : 36,
    left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center', alignItems: 'center',
  },
  heroCategoryBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  heroCategoryText: { color: 'white', fontSize: 15, fontWeight: '800' },
  heroBottom: { position: 'absolute', bottom: 24, left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroIconBox: { width: 56, height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  heroName: { fontSize: 20, fontWeight: '900', color: 'white', textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  heroSub: { fontSize: 15, color: 'rgba(255,255,255,0.8)', fontWeight: '600', marginTop: 2 },
  stockBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },

  // Scroll
  scroll: { paddingTop: 20, paddingBottom: 48 },
  section: { marginTop: 20, paddingHorizontal: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  sectionIconBox: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },

  // Info card
  infoCard: { padding: 0, borderRadius: 18, overflow: 'hidden', backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 10, elevation: 0, shadowColor: "#ffffffff", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0, shadowRadius: 0, },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  infoRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  infoEmoji: { fontSize: 16 },
  infoLabel: { flex: 1, fontSize: 16, color: '#64748B', fontWeight: '600' },
  infoValue: { fontSize: 16, fontWeight: '900', textAlign: 'right' },
  modeText: { fontSize: 15, color: '#334155', lineHeight: 22, padding: 16 },

  // Row sections
  rowSections: { flexDirection: 'row', gap: 12, paddingHorizontal: 20 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 4 },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 5 },
  bulletText: { fontSize: 15, color: '#334155', fontWeight: '600', flex: 1 },
  ageCenteredCard: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24, minHeight: 80 },
  ageValue: { fontSize: 20, fontWeight: '900', textAlign: 'center' },

  // Advice
  adviceCard: { padding: 20, borderRadius: 20, backgroundColor: '#FFFBEB', gap: 12 },
  adviceText: { fontSize: 15, color: '#78350F', lineHeight: 22, fontStyle: 'italic' },

  // Actions
  actions: { marginTop: 24, gap: 12, paddingHorizontal: 20 },
  primaryBtn: { height: 58, borderRadius: 18, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { color: 'white', fontSize: 16, fontWeight: '900' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18, backgroundColor: '#F0FDF4' },
  secondaryBtnLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  secondaryBtnIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#DCFCE7', justifyContent: 'center', alignItems: 'center' },
  secondaryBtnText: { fontSize: 15, fontWeight: '800', color: '#15803D' },
});
