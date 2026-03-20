import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useLocalSearchParams, useRouter, usePathname } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Alert,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import {
  ChevronLeft,
  Pencil,
  MoreVertical,
  Activity,
  Stethoscope,
  ChevronRight,
  CircleDollarSign,
  Skull,
  AlertTriangle,
  History,
  Archive,
  Settings,
  ShoppingCart,
  Leaf,
  FlaskConical,
  Trash2,
  Calendar,
  Target,
  Scale,
  ClipboardList,
  TrendingUp,
  Clock,
  Users,
} from 'lucide-react-native';
import { useLocalUser } from '@/hooks/useLocalUser';
import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';
import { Lock } from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const IS_DESKTOP = Platform.OS === 'web' && SCREEN_WIDTH > 768;
const MAX_WIDTH = 1000;

export default function BatchDetailsScreen() {
  const { id } = useLocalSearchParams();
  const primary = useColor('primary');
  const router = useRouter();
  const pathname = usePathname();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { localUser, loading: userLoading } = useLocalUser();
  const { isSubscribed, plan, loading: subLoading } = useSubscription();

  const isEligible = useMemo(() => {
    if (!isSubscribed || !plan) return false;
    const p = plan.toLowerCase();
    return (
      p.includes('expert') ||
      p.includes('semestr') ||
      p.includes('6 mois') ||
      p.includes('annu') ||
      p.includes('premium') ||
      p.includes('yearly')
    );
  }, [isSubscribed, plan]);

  const [isLoading, setIsLoading] = useState(true);
  const [batch, setBatch] = useState<any>(null);
  const [currency, setCurrency] = useState('F');

  useFocusEffect(
    useCallback(() => {
      if (localUser) {
        loadData(localUser.userId);
      }
    }, [id, localUser])
  );

  const handleRefresh = () => {
    // Replace force le rechargement du segment actuel sans empiler de nouvelles pages
    router.replace(pathname as any);
  };

  const loadData = async (userId: string) => {
    try {
      setIsLoading(true);
      const batchQuery = `
                SELECT b.*, br.name as breedName,
                (SELECT SUM(quantity) FROM mortality WHERE batchId = CAST(b.id AS TEXT) AND userId = ?) as deadCount,
                (SELECT SUM(quantity) FROM sales WHERE batchId = CAST(b.id AS TEXT) AND userId = ?) as salesCount,
                (SELECT SUM(quantity * price) FROM sales WHERE batchId = CAST(b.id AS TEXT) AND userId = ?) as revenue
                FROM batches b
                LEFT JOIN breeds br ON CAST(b.breedId AS INTEGER) = br.id
                WHERE b.id = CAST(? AS INTEGER) AND b.userId = ?
            `;
      const res: any = await db.getFirstAsync(batchQuery, [userId, userId, userId, id as string, userId]);
      if (res) {
        const start = new Date(res.startDate);
        const now = new Date();
        const diffTime = Math.abs(now.getTime() - start.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        setBatch({
          ...res,
          dead: res.deadCount || 0,
          sales: res.salesCount || 0,
          revenue: res.revenue || 0,
          daysActive: diffDays,
          // Pseudo-stats for now as requested
          fcr: (1.5 + Math.random() * 0.3).toFixed(2),
          avgWeight: (1.4 + Math.random() * 0.6).toFixed(2)
        });
      }

      const settings: any = await db.getFirstAsync('SELECT currency FROM settings WHERE userId = ? ORDER BY id ASC LIMIT 1', [userId]);
      if (settings) setCurrency(settings.currency);

    } catch (error) {
      console.error('Error loading lot details:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteLot = async () => {
    Alert.alert(
      'Supprimer le Lot',
      'Êtes-vous sûr de vouloir supprimer définitivement ce lot ? Toutes les données associées seront perdues.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await db.runAsync('DELETE FROM batches WHERE id = ?', [id as string]);
              router.replace('/lots');
            } catch (e) {
              console.error('Error deleting lot:', e);
            }
          }
        }
      ]
    );
  };

  const handleArchiveLot = async () => {
    if (!localUser) return;
    try {
      await db.runAsync('UPDATE batches SET status = "archived" WHERE id = ? AND userId = ?', [id as string, localUser.userId]);
      loadData(localUser.userId);
      Alert.alert('Succès', 'Le lot a été archivé.');
    } catch (e) {
      console.error('Error archiving lot:', e);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={primary} />
      </View>
    );
  }

  if (!batch) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Activity size={48} color="#CBD5E1" />
        <Text style={{ marginTop: 16, fontSize: 16, color: '#64748B', fontWeight: '700', textAlign: 'center' }}>
          Oups ! Ce lot est introuvable ou a été supprimé.
        </Text>
        <Button style={{ marginTop: 24, backgroundColor: primary }} onPress={() => router.replace('/lots')}>
          Retour à la liste
        </Button>
      </View>
    );
  }

  const progress = (batch.currentQuantity / batch.initialQuantity) * 100;
  const mortalityRate = ((batch.dead / batch.initialQuantity) * 100).toFixed(1);
  const isActive = batch.status === 'active';

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeading}>
          <TouchableOpacity style={[styles.backBtn, { backgroundColor: primary + '15' }]} onPress={() => router.back()}>
            <ChevronLeft size={22} color="#d1d1d1ff" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerSubtitle}>FICHE TECHNIQUE</Text>
            <Text style={styles.headerTitle}>Détails de Bande</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.editBtn} onPress={handleRefresh}>
          <History size={22} color="#64748B" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.maxContainer}>

          {/* Title Card */}
          <View style={styles.titleCard}>
            <View style={styles.badgeRow}>
              <View style={[styles.statusBadge, { backgroundColor: isActive ? '#DCFCE7' : '#F1F5F9' }]}>
                <View style={[styles.statusDot, { backgroundColor: isActive ? '#22C55E' : '#64748B' }]} />
                <Text style={[styles.statusText, { color: isActive ? '#166534' : '#475569' }]}>
                  {isActive ? 'SAIN' : 'ARCHIVÉ'}
                </Text>
              </View>
              <View style={styles.dateBadge}>
                <Calendar size={12} color="#94A3B8" />
                <Text style={styles.dateText}>Lancé le {new Date(batch.startDate).toLocaleDateString()}</Text>
              </View>
            </View>
            <Text style={styles.mainTitle}>{batch.title}</Text>
            <Text style={styles.breedText}>{batch.breedName} • {batch.source || 'Notre ferme'}</Text>
          </View>

          {/* Population Card */}
          <Card style={styles.popCard}>
            <View style={styles.popHeader}>
              <View style={styles.popLabelGroup}>
                <Text style={styles.popLabel}>Population Actuelle</Text>
                <Text style={styles.popValue}>{batch.currentQuantity} <Text style={{ fontSize: 13, color: '#94A3B8', fontWeight: '500' }}>/ {batch.initialQuantity}</Text></Text>
              </View>
              <View style={styles.mortaliteGroup}>
                <Text style={styles.mortaliteLabel}>Mortalité</Text>
                <Text style={[styles.mortaliteValue, parseFloat(mortalityRate) > 5 && { color: '#EF4444' }]}>{mortalityRate}%</Text>
              </View>
            </View>

            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${progress}%`, backgroundColor: isActive ? primary : '#94A3B8' }]} />
            </View>

            <View style={styles.popFooter}>
              <View style={styles.footerStat}>
                <Users size={14} color="#64748B" />
                <Text style={styles.footerStatText}>Initial: {batch.initialQuantity}</Text>
              </View>
              <View style={styles.footerStat}>
                <Skull size={14} color="#EF4444" />
                <Text style={styles.footerStatText}>{batch.dead} pertes</Text>
              </View>
            </View>
          </Card>

          {/* Performance Grid */}
          <View style={styles.statsGrid}>
            <DetailStatCard
              label="REVENU GÉNÉRÉ"
              value={`${(batch.revenue || 0).toLocaleString()} ${currency}`}
              icon={<CircleDollarSign size={20} color="#22C55E" />}
              color="#DCFCE7"
            />
            {/* <DetailStatCard
              label="INDICE CONS."
              value={batch.fcr}
              icon={<Activity size={20} color="#F59E0B" />}
              color="#FFFBEB"
              sub="Ratio FCR"
            />
            <DetailStatCard
              label="POIDS MOYEN"
              value={`${batch.avgWeight} kg`}
              icon={<Scale size={20} color="#6366F1" />}
              color="#EEF2FF"
              sub="Estimé"
            />
            */}
            <DetailStatCard
              label="JOURS ACTIFS"
              value={`${batch.daysActive}j`}
              icon={<Clock size={20} color="#94A3B8" />}
              color="#F8FAFC"
              sub={`Semaine ${Math.ceil(batch.daysActive / 7)}`}
            />
          </View>

          {/* Navigation Menu */}
          <View style={styles.navMenu}>
            <NavMenuItem
              title="Alimentation & Traitements"
              subtitle="Gérer les rations et la prophylaxie"
              icon={<FlaskConical size={22} color={primary} />}
              onPress={() => router.push('/med-feed' as any)}
            />
            <NavMenuItem
              title="Synthèse des Ventes"
              subtitle={`${batch.sales} oiseaux vendus au total`}
              icon={<CircleDollarSign size={22} color="#10B981" />}
              onPress={() => router.push('/sales-history' as any)}
            />
            <NavMenuItem
              title="Registre de Mortalité"
              subtitle={`${batch.dead} pertes enregistrées`}
              icon={<Skull size={22} color="#EF4444" />}
              onPress={() => router.push('/mortality-history' as any)}
            />
            {/* <NavMenuItem
              title="Analyse de Croissance"
              subtitle="Suivi des courbes de poids"
              icon={<TrendingUp size={22} color="#F59E0B" />}
              onPress={() => { }}
            /> */}
          </View>

          {/* Actions secondaires */}
          <View style={styles.secondaryActions}>
            <TouchableOpacity style={styles.secBtn} onPress={handleArchiveLot}>
              <Archive size={18} color="#64748B" />
              <Text style={styles.secBtnText}>Archiver</Text>
            </TouchableOpacity>
            {/* <TouchableOpacity style={[styles.secBtn, { borderColor: '#FEE2E2' }]} onPress={handleDeleteLot}>
              <Trash2 size={18} color="#EF4444" />
              <Text style={[styles.secBtnText, { color: '#EF4444' }]}>Supprimer</Text>
            </TouchableOpacity> */}
          </View>

        </View>
      </ScrollView>

      {/* Sticky Actions Footer */}
      <View style={[styles.stickyFooter, { paddingBottom: Math.max(20, insets.bottom + 10) }]}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: isEligible ? primary : '#94A3B8' }]}
          onPress={() => router.push({ pathname: '/lots/record-sale', params: { id: batch.id } })}
        >
          {isEligible ? <ShoppingCart size={20} color="white" /> : <Lock size={20} color="white" />}
          <Text style={styles.actionBtnText}>VENTE</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: '#F97316' }]}
          onPress={() => router.push('/lots/ai-scan')}
        >
          <Stethoscope size={20} color="white" />
          <Text style={styles.actionBtnText}>SCAN IA</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: '#0F172A' }]}
          onPress={() => router.push({ pathname: '/lots/report-mortality', params: { id: batch.id } })}
        >
          <Skull size={20} color="white" />
          <Text style={styles.actionBtnText}>PERTE</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function DetailStatCard({ label, value, icon, color, sub }: any) {
  return (
    <Card style={styles.performanceCard}>
      <View style={[styles.perfIconBox, { backgroundColor: color }]}>
        {icon}
      </View>
      <View>
        <Text style={styles.perfLabel}>{label}</Text>
        <Text style={styles.perfValue}>{value}</Text>
        {sub && <Text style={styles.perfSub}>{sub}</Text>}
      </View>
    </Card>
  );
}

function NavMenuItem({ title, subtitle, icon, onPress }: any) {
  return (
    <TouchableOpacity style={styles.navItem} onPress={onPress}>
      <View style={styles.navIconBox}>
        {icon}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.navTitle}>{title}</Text>
        <Text style={styles.navSubtitle}>{subtitle}</Text>
      </View>
      <ChevronRight size={18} color="#CBD5E1" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    zIndex: 10,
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
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  editBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingBottom: 120,
  },
  maxContainer: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    padding: 24,
  },
  titleCard: {
    marginBottom: 28,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  mainTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 4,
  },
  breedText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  popCard: {
    padding: 24,
    borderRadius: 32,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 24,
    elevation: 0,
  },
  popHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  popLabelGroup: {
    gap: 4,
  },
  popLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  popValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
  },
  mortaliteGroup: {
    alignItems: 'flex-end',
    gap: 4,
  },
  mortaliteLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#94A3B8',
  },
  mortaliteValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  progressBarBg: {
    height: 12,
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    marginBottom: 16,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 6,
  },
  popFooter: {
    flexDirection: 'row',
    gap: 20,
  },
  footerStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerStatText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 32,
  },
  performanceCard: {
    width: IS_DESKTOP ? (MAX_WIDTH - 48 - 48) / 4 : (SCREEN_WIDTH - 48 - 16) / 2,
    padding: 16,
    borderRadius: 24,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    gap: 12,
    elevation: 0,
  },
  perfIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  perfLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  perfValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  perfSub: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 2,
  },
  navMenu: {
    backgroundColor: 'white',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
    marginBottom: 32,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  navIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  navSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '500',
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 16,
  },
  secBtn: {
    flex: 1,
    height: 56,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  secBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#64748B',
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20,
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionBtn: {
    flex: 1,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: 'white',
    letterSpacing: 0.5,
  }
});
