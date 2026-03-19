import { View } from '@/components/ui/view';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import {
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { CheckCircle2, ChevronLeft, ShieldCheck, Heart } from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';

export default function PlansScreen() {
  const router = useRouter();
  const primary = useColor('primary');

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color={primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Version Complète</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.heroCard}>
          <View style={styles.shieldIcon}>
            <ShieldCheck size={48} color="white" />
          </View>
          <Text style={styles.heroTitle}>Accès Illimité Activé</Text>
          <Text style={styles.heroDesc}>
            Toutes les fonctionnalités Premium d'AviHealth sont désormais accessibles gratuitement pour tous les éleveurs.
          </Text>
        </View>

        {/* Features List */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>VOS FONCTIONNALITÉS DÉBLOQUÉES</Text>
          <View style={styles.featuresList}>
            <FeatureItem text="Scans IA de maladies illimités" />
            <FeatureItem text="Nombre de lots de volailles illimité" />
            <FeatureItem text="Fiches médicaments complètes" />
            <FeatureItem text="Gestion des dépenses et rentabilité" />
            <FeatureItem text="Suivi de ponte et incubation expert" />
            <FeatureItem text="Rapports techniques détaillés" />
          </View>
        </View>

        {/* Support Message */}
        <View style={styles.supportCard}>
          <Heart size={24} color={primary} />
          <Text style={styles.supportText}>
            Nous croyons au soutien de la communauté avicole. Profitez de l'outil complet pour améliorer votre productivité.
          </Text>
        </View>

        {/* Back button */}
        <TouchableOpacity
          style={[styles.backAction, { backgroundColor: primary }]}
          onPress={() => router.replace('/dashboard')}
        >
          <Text style={styles.backActionText}>Retour au Tableau de Bord</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

function FeatureItem({ text }: { text: string }) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.checkCircle}>
        <CheckCircle2 size={16} color="#10B981" />
      </View>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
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
  content: { padding: 24 },
  heroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 32,
    padding: 30,
    alignItems: 'center',
    marginBottom: 30,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  shieldIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: 'white',
    marginBottom: 10,
    textAlign: 'center',
  },
  heroDesc: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 22,
  },
  section: { marginBottom: 30 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 1,
    marginBottom: 20,
  },
  featuresList: { gap: 16 },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  supportCard: {
    flexDirection: 'row',
    gap: 15,
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    alignItems: 'center',
    marginBottom: 30,
  },
  supportText: {
    flex: 1,
    fontSize: 13,
    color: '#64748B',
    lineHeight: 20,
    fontStyle: 'italic',
  },
  backAction: {
    height: 60,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
  },
  backActionText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '900',
  },
});
