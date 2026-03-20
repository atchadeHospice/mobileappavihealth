import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { AreaChart } from '@/components/charts/area-chart';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import { Alert, Image, ScrollView, Platform, StyleSheet, Dimensions, TouchableOpacity, ActivityIndicator } from 'react-native';
import {
  Bell,
  ArrowUpRight,
  Plus,
  TrendingDown,
  TrendingUp,
  Activity,
  Calendar,
  Layers,
  ShoppingBag,
  Users,
  Wallet,
  Thermometer,
  LogOut,
  RefreshCw,
  Cloud,
  BarChart2,
  BookUser,
  ClipboardList,
  ChevronRight,
  Scan,
  Lock,
  Database
} from 'lucide-react-native';
import { useState, useCallback } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect } from 'expo-router';
import { useLocalUser } from '@/hooks/useLocalUser';
import { useSubscription } from '@/hooks/useSubscription';
import { exportToExcel } from '@/services/exportService';
import { formatLocalISO } from '@/utils/date';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STAT_CARD_WIDTH = (SCREEN_WIDTH - 48 - 16) / 2;

export default function DashboardScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();
  const { isSubscribed, plan } = useSubscription();

  const isExportEligible = isSubscribed;

  const handleExportAllData = async () => {
    if (!localUser) return;

    if (!isExportEligible) {
      Alert.alert(
        'Abonnement requis',
        'L\'exportation des données est réservée aux abonnés. Passez à un forfait pour débloquer cette fonctionnalité.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Voir les offres', onPress: () => router.push('/plans') }
        ]
      );
      return;
    }

    try {
      console.log(`[EXPORT] Démarrage de l'export pour: ${localUser.email} (ID: ${localUser.userId})`);
      const dateStr = formatLocalISO(new Date());
      const userNameSafe = localUser.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const fileName = `AviHealth_Export_${userNameSafe}_${dateStr}`;

      const allSheetsData: Record<string, any[]> = {};

      // ── Bandes ──
      const bandes = await db.getAllAsync<any>(
        `SELECT b.title AS "Nom de la Bande", 
                        br.name AS "Race", 
                        b.startDate AS "Date de début", 
                        b.initialQuantity AS "Quantité initiale", 
                        b.currentQuantity AS "Quantité actuelle", 
                        b.initialAge AS "Âge initial (jours)",
                        b.status AS "Statut"
                 FROM batches b 
                 LEFT JOIN breeds br ON CAST(b.breedId AS TEXT) = CAST(br.id AS TEXT)
                 WHERE b.userId = ?`, [localUser.userId]
      );
      if (bandes.length > 0) allSheetsData['Bandes'] = bandes;

      // ── Races ──
      const races = await db.getAllAsync<any>(
        `SELECT name AS "Nom", 
                        type AS "Type", 
                        characteristics AS "Caractéristiques"
                 FROM breeds 
                 WHERE userId = ? OR userId IS NULL`, [localUser.userId]
      );
      if (races.length > 0) allSheetsData['Races'] = races;

      // ── Ventes ──
      const ventes = await db.getAllAsync<any>(
        `SELECT s.date AS "Date", 
                        bt.title AS "Bande", 
                        s.quantity AS "Quantité", 
                        s.price AS "Prix", 
                        s.customer AS "Client", 
                        s.contact AS "Contact"
                 FROM sales s 
                 LEFT JOIN batches bt ON CAST(s.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE s.userId = ?`, [localUser.userId]
      );
      if (ventes.length > 0) allSheetsData['Ventes'] = ventes;

      // ── Dépenses ──
      const depenses = await db.getAllAsync<any>(
        `SELECT e.date AS "Date", 
                        bt.title AS "Bande", 
                        e.category AS "Catégorie", 
                        e.title AS "Titre", 
                        e.amount AS "Montant", 
                        e.observations AS "Observations"
                 FROM expenses e 
                 LEFT JOIN batches bt ON CAST(e.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE e.userId = ?`, [localUser.userId]
      );
      if (depenses.length > 0) allSheetsData['Depenses'] = depenses;

      // ── Mortalité ──
      const mortalite = await db.getAllAsync<any>(
        `SELECT m.date AS "Date", 
                        bt.title AS "Bande", 
                        m.quantity AS "Quantité", 
                        m.cause AS "Cause", 
                        m.reason AS "Raison détaillée",
                        m.observations AS "Observations"
                 FROM mortality m 
                 LEFT JOIN batches bt ON CAST(m.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE m.userId = ?`, [localUser.userId]
      );
      if (mortalite.length > 0) allSheetsData['Mortalite'] = mortalite;

      // ── Production d'œufs ──
      const production = await db.getAllAsync<any>(
        `SELECT ep.date AS "Date", 
                        bt.title AS "Bande", 
                        ep.quantity AS "Quantité", 
                        ep.rejectedQuantity AS "Rejetés", 
                        ep.feedConsumption AS "Consommation aliment (kg)", 
                        ep.observations AS "Observations"
                 FROM egg_production ep 
                 LEFT JOIN batches bt ON CAST(ep.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE ep.userId = ?`, [localUser.userId]
      );
      if (production.length > 0) allSheetsData['Production Oeufs'] = production;

      // ── Incubations ──
      const incubations = await db.getAllAsync<any>(
        `SELECT i.startDate AS "Date de début", 
                        bt.title AS "Bande", 
                        i.durationDays AS "Durée (jours)", 
                        i.eggQuantity AS "Nb d'œufs", 
                        i.targetTemp AS "Temp Target (°C)",
                        i.targetHumidity AS "Humidité Target (%)",
                        i.hatchedQuantity AS "Nb éclos",
                        i.hatchDate AS "Date d'éclosion",
                        i.status AS "Statut",
                        i.observations AS "Observations"
                 FROM incubations i 
                 LEFT JOIN batches bt ON CAST(i.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE i.userId = ?`, [localUser.userId]
      );
      if (incubations.length > 0) allSheetsData['Incubations'] = incubations;

      // ── Scans IA ──
      const scans = await db.getAllAsync<any>(
        `SELECT a.createdAt AS "Date", 
                        bt.title AS "Bande", 
                        a.diseaseLabel AS "Maladie détectée", 
                        a.confidence AS "Confiance (%)"
                 FROM ai_scans a 
                 LEFT JOIN batches bt ON CAST(a.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE a.userId = ?`, [localUser.userId]
      );
      if (scans.length > 0) allSheetsData['Scans IA'] = scans;

      // ── Tâches ──
      const taches = await db.getAllAsync<any>(
        `SELECT t.date AS "Date", 
                        t.time AS "Heure", 
                        t.title AS "Titre", 
                        t.description AS "Description", 
                        bt.title AS "Bande",
                        t.status AS "Statut"
                 FROM tasks t 
                 LEFT JOIN batches bt ON CAST(t.batchId AS TEXT) = CAST(bt.id AS TEXT)
                 WHERE t.userId = ?`, [localUser.userId]
      );
      if (taches.length > 0) allSheetsData['Tâches'] = taches;

      if (Object.keys(allSheetsData).length > 0) {
        await exportToExcel(fileName, allSheetsData);
      } else {
        Alert.alert('Info', 'Aucune donnée à exporter.');
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Erreur', 'Impossible d\'exporter les données.');
    }
  };

  const [activeLotsCount, setActiveLotsCount] = useState(0);
  const [currency, setCurrency] = useState('F');
  const [eggCount, setEggCount] = useState(0);
  const [salesAmount, setSalesAmount] = useState(0);
  const [mortalityRate, setMortalityRate] = useState(0);
  const [expensesAmount, setExpensesAmount] = useState(0);
  const [incubationCount, setIncubationCount] = useState(0);
  const [revenueData, setRevenueData] = useState<any[] | null>(null);
  const [healthData, setHealthData] = useState<any[] | null>(null);
  const [healthIndex, setHealthIndex] = useState(100);

  const [dbError, setDbError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (localUser) {
        loadData(localUser.userId);
      }
    }, [localUser])
  );

  const loadData = async (userId: string) => {
    try {
      const [
        lotResult,
        eggResult,
        salesAmountResult,
        salesCountResult,
        mortResult,
        currentBirds,
        initialBirds,
        settings,
        incResult,
        expResult,
        revenueRes,
        healthRes
      ]: any = await Promise.all([
        db.getFirstAsync('SELECT COUNT(*) as count FROM batches WHERE status = "active" AND userId = ?', [userId]),
        db.getFirstAsync('SELECT SUM(quantity) as total FROM egg_production WHERE userId = ?', [userId]),
        db.getFirstAsync('SELECT SUM(price * quantity) as total FROM sales WHERE userId = ?', [userId]),
        db.getFirstAsync('SELECT SUM(quantity) as total FROM sales WHERE userId = ?', [userId]),
        db.getFirstAsync('SELECT SUM(quantity) as total FROM mortality WHERE userId = ?', [userId]),
        db.getFirstAsync('SELECT SUM(currentQuantity) as total FROM batches WHERE userId = ?', [userId]),
        db.getFirstAsync('SELECT SUM(initialQuantity) as total FROM batches WHERE userId = ?', [userId]),
        db.getFirstAsync('SELECT currency FROM settings WHERE userId = ? ORDER BY id ASC LIMIT 1', [userId]),
        db.getFirstAsync('SELECT COUNT(*) as count FROM incubations WHERE status = "active" AND userId = ?', [userId]),
        db.getFirstAsync('SELECT SUM(amount) as total FROM expenses WHERE userId = ?', [userId]),
        db.getAllAsync(`
          SELECT date, SUM(price * quantity) as amount 
          FROM sales 
          WHERE date >= date('now', '-7 days') AND userId = ?
          GROUP BY date 
          ORDER BY date ASC
        `, [userId]),
        db.getAllAsync(`
          SELECT date, SUM(quantity) as count 
          FROM mortality 
          WHERE date >= date('now', '-7 days') AND userId = ?
          GROUP BY date 
          ORDER BY date ASC
        `, [userId])
      ]);

      const safeSalesAmount = isNaN(Number(salesAmountResult?.total)) ? 0 : Number(salesAmountResult?.total) || 0;
      const safeSalesCount = isNaN(Number(salesCountResult?.total)) ? 0 : Number(salesCountResult?.total) || 0;
      const safeExp = isNaN(Number(expResult?.total)) ? 0 : Number(expResult?.total) || 0;
      const safeEgg = isNaN(Number(eggResult?.total)) ? 0 : Number(eggResult?.total) || 0;
      const safeMort = isNaN(Number(mortResult?.total)) ? 0 : Number(mortResult?.total) || 0;
      const safeCurrent = isNaN(Number(currentBirds?.total)) ? 0 : Number(currentBirds?.total) || 0;
      const safeInitial = isNaN(Number(initialBirds?.total)) ? 0 : Number(initialBirds?.total) || 0;

      setActiveLotsCount(lotResult?.count || 0);
      setEggCount(safeEgg);
      setIncubationCount(incResult?.count || 0);
      setExpensesAmount(safeExp);
      setSalesAmount(safeSalesAmount);
      setDbError(null);

      // Mortality Rate = (Total dead) / (Total starting quantities)
      if (safeInitial > 0) {
        const rate = (safeMort / safeInitial) * 100;
        setMortalityRate(isNaN(rate) ? 0 : rate);
      } else {
        setMortalityRate(0);
      }

      // Health Index is now calculated differently (visualized as 100 - mortalityRate by default in UI,
      // but we should check if we need to store it or just update the display below)
      // The user said "indice de sante est mal calcule cela doit etre le tal des animaux vendues et restants sur le nombres tales danimaux de depart de tous les bandes"
      // So let's calculate a separate healthIndex state or variable.
      const calculatedHealthIndex = safeInitial > 0 ? ((safeSalesCount + safeCurrent) / safeInitial) * 100 : 100;
      setHealthIndex(calculatedHealthIndex);

      if (settings) {
        setCurrency(settings.currency);
      } else {
        setCurrency('F');
      }

      if (revenueRes && revenueRes.length > 0) {
        setRevenueData(revenueRes.map((r: any) => ({ x: r.date?.split('-')[2] ?? '?', y: Number(r.amount) || 0 })));
      } else {
        setRevenueData([
          { x: '1', y: 0 }, { x: '2', y: 0 }, { x: '3', y: 0 },
          { x: '4', y: 0 }, { x: '5', y: 0 }, { x: '6', y: 0 }, { x: '7', y: 0 }
        ]);
      }

      if (healthRes && healthRes.length > 0) {
        setHealthData(healthRes.map((h: any) => ({ x: h.date?.split('-')[2] ?? '?', y: Math.max(0, 100 - (Number(h.count) || 0)) })));
      } else {
        setHealthData([
          { x: '1', y: 100 }, { x: '2', y: 100 }, { x: '3', y: 100 },
          { x: '4', y: 100 }, { x: '5', y: 100 }, { x: '6', y: 100 }, { x: '7', y: 100 }
        ]);
      }
    } catch (error: any) {
      const msg = error?.message || String(error);
      console.error('[DASHBOARD ERROR]', msg);
      setDbError(msg);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={() => router.push('/profile')}
          >
            <View style={styles.avatarInitial}>
              <Text style={styles.avatarInitialText}>
                {localUser?.name?.charAt(0)?.toUpperCase() || 'U'}
              </Text>
            </View>
          </TouchableOpacity>
          <View>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#94A3B8', letterSpacing: 0.5 }}>{localUser?.email || 'avihealth'}</Text>
            <Text style={{ fontSize: 18, fontWeight: '900', color: '#0F172A' }}>{localUser?.name || 'Tableau de bord'}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            variant="ghost"
            size="icon"
            style={styles.notificationBtn}
            onPress={() => router.push('/add-lot' as any)}
          >
            <Plus size={24} color={primary} />
          </Button>
          {/* <Button
            variant="ghost"
            size="icon"
            style={styles.notificationBtn}
            onPress={() => router.push('/team' as any)}
          >
            <Users size={24} color="#0F172A" />
          </Button> */}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {dbError && (
          <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 14, padding: 14, marginBottom: 16 }}>
            <Text style={{ fontSize: 11, fontWeight: '900', color: '#B91C1C', letterSpacing: 0.5, marginBottom: 4 }}>⛔ ERREUR BASE DE DONNÉES</Text>
            <Text style={{ fontSize: 12, color: '#7F1D1D', fontFamily: 'monospace' }}>{dbError}</Text>
          </View>
        )}

        {/* <View style={styles.scanBanner}>
          <View style={[styles.scanBannerContent, { backgroundColor: primary }]}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#0F172A' }}>Suivi Santé IA</Text>
              <Text style={{ fontSize: 12, color: '#475569', lineHeight: 18 }}>
                Détectez les maladies tôt grâce à notre analyse par vision artificielle.
              </Text>
            </View>
            <Button style={[styles.scanBtn, { backgroundColor: primary + '1A' }]} onPress={() => router.push('/lots/ai-scan' as any)}>
              <Scan size={20} color="white" />
              <Text style={styles.scanBtnText}>Scanner</Text>
            </Button>
          </View>
        </View> */}

        <View style={styles.statsGrid}>
          <StatCard
            label="LOTS ACTIFS"
            value={activeLotsCount.toString()}
            subValue="Bandes"
            icon={<Users size={20} color={primary} />}
            onPress={() => router.push('/lots')}
          />
          <StatCard
            label="OEUFS"
            value={eggCount.toLocaleString()}
            trend={eggCount > 0 ? "+0%" : ""}
            icon={<Activity size={20} color="#10B981" />}
            onPress={() => router.push('/oeufs')}
          />
          <StatCard
            label="VENTES"
            value={`${(Number(salesAmount) || 0).toLocaleString()} ${currency}`}
            icon={<TrendingUp size={20} color="#6366F1" />}
            onPress={() => router.push('/sales-history')}
          />
          <StatCard
            label="MORTALITÉ"
            value={`${(Number(mortalityRate) || 0).toFixed(1)}%`}
            subValue="Taux"
            icon={<Activity size={20} color="#EF4444" />}
            onPress={() => router.push('/mortality-history')}
          />
        </View>

        <Text style={styles.sectionTitle}>Analyses de Performance</Text>

        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 1 }}>REVENU HEBDOMADAIRE</Text>
              <Text style={{ fontSize: 22, fontWeight: '900', color: '#0F172A', marginTop: 4 }}>{(Number(salesAmount) || 0).toLocaleString()} {currency}</Text>
            </View>
            {/* <View style={styles.trendBadge}>
              <ArrowUpRight size={14} color="#10B981" />
              <Text style={styles.trendText}>0%</Text>
            </View> */}
          </View>
          {revenueData && revenueData.length > 0 ? (
            <AreaChart
              data={revenueData}
              config={{ height: 180, showLabels: true, animated: true }}
            />
          ) : (
            <View style={{ height: 180, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator color={primary} />
            </View>
          )}
        </View>

        {/* <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/analytics' as any)}
          style={styles.syncCard}
        >
          <View style={[styles.syncIconBox, { backgroundColor: '#EEF2FF' }]}>
            <BarChart2 size={24} color="#6366F1" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.syncTitle}>Statistiques Avancées</Text>
            <Text style={styles.syncSubtitle}>Analyse de rentabilité, mortalité et production</Text>
          </View>
          <ArrowUpRight size={20} color="#94A3B8" />
        </TouchableOpacity> */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/team' as any)}
          style={styles.syncCard}
        >
          <View style={[styles.syncIconBox, { backgroundColor: '#F0FDF4' }]}>
            <Users size={24} color={primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.syncTitle}>Ma Team</Text>
            <Text style={styles.syncSubtitle}>Gérez vos collaborateurs et partagez votre accès</Text>
          </View>
          <ArrowUpRight size={20} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleExportAllData}
          style={styles.syncCard}
        >
          <View style={[styles.syncIconBox, { backgroundColor: isExportEligible ? '#FEF3C7' : '#FEE2E2' }]}>
            {isExportEligible ? (
              <Database size={24} color="#D97706" />
            ) : (
              <Lock size={24} color="#EF4444" />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.syncTitle}>Exporter mes données</Text>
            <Text style={styles.syncSubtitle}>
              Générez un rapport Excel complet de votre ferme
            </Text>
          </View>
          <ChevronRight size={20} color="#94A3B8" />
        </TouchableOpacity>

        <View style={styles.statsGrid}>
          <StatCard
            label="DÉPENSES"
            value={`${expensesAmount.toLocaleString()} ${currency}`}
            trend=""
            icon={<Wallet size={20} color="#F59E0B" />}
            onPress={() => router.push('/depenses')}
          />
          <StatCard
            label="INCUBATION"
            value={incubationCount.toString()}
            subValue="En cours"
            icon={<Thermometer size={20} color="#3B82F6" />}
            onPress={() => router.push('/incubation')}
          />
        </View>


        <View style={[styles.statsGrid, { marginBottom: 20 }]}>
          <TouchableOpacity
            style={styles.indexCard}
            onPress={() => router.push('/health')}
          >
            <View style={[styles.indexIcon, { backgroundColor: '#FEE2E2' }]}>
              <Activity size={22} color="#EF4444" />
            </View>
            <Text style={styles.indexLabel}>Index Maladies</Text>
            <Text style={styles.indexSub}>Symptômes & Soins</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.indexCard}
            onPress={() => router.push('/med-feed')}
          >
            <View style={[styles.indexIcon, { backgroundColor: '#EEF2FF' }]}>
              <TrendingUp size={22} color="#6366F1" />
            </View>
            <Text style={styles.indexLabel}>Médicaments</Text>
            <Text style={styles.indexSub}>Dosage & Stock</Text>
          </TouchableOpacity>
        </View>


        {/* 
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/contacts' as any)}
          style={styles.syncCard}
        >
          <View style={[styles.syncIconBox, { backgroundColor: '#FDF4FF' }]}>
            <BookUser size={24} color="#A855F7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.syncTitle}>Annuaire</Text>
            <Text style={styles.syncSubtitle}>Clients, fournisseurs et employés</Text>
          </View>
          <ArrowUpRight size={20} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/sync')}
          style={styles.syncCard}
        >
          <View style={styles.syncIconBox}>
            <Cloud size={24} color={primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.syncTitle}>Synchronisation Cloud</Text>
            <Text style={styles.syncSubtitle}>Sauvegardez vos données et synchronisez vos appareils</Text>
          </View>
          <RefreshCw size={20} color="#94A3B8" />
        </TouchableOpacity>
 */}


        {/* <View style={[styles.chartCard, { marginBottom: 32 }]}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 1 }}>INDICE SANTÉ OISEAUX</Text>
              <Text style={{ fontSize: 22, fontWeight: '900', color: '#0F172A', marginTop: 4 }}>{healthIndex.toFixed(1)}%</Text>
            </View>
            <View style={styles.healthBadge}>
              <Text style={styles.healthBadgeText}>{healthIndex > 95 ? 'OPTIMAL' : 'STABLE'}</Text>
            </View>
          </View>
          {healthData && healthData.length > 0 ? (
            <AreaChart
              data={healthData}
              config={{ height: 180, showLabels: true, animated: true }}
            />
          ) : (
            <View style={{ height: 180, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator color={primary} />
            </View>
          )}
        </View> */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/tasks' as any)}
          style={styles.syncCard}
        >
          <View style={[styles.syncIconBox, { backgroundColor: '#FFF7ED' }]}>
            <ClipboardList size={24} color="#F59E0B" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.syncTitle}>Planificateur</Text>
            <Text style={styles.syncSubtitle}>Planifiez et suivez les tâches de votre équipe</Text>
          </View>
          <ArrowUpRight size={20} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/lots/ai-scan' as any)}
          style={[styles.fullWidthScanCard, { backgroundColor: primary, marginBottom: 12 }]}
        >
          <View style={styles.scanIconBox}>
            <Scan size={24} color="white" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.scanTitle}>Analyse Santé IA</Text>
            <Text style={styles.scanSubtitle}>Scannez vos oiseaux pour détecter des anomalies</Text>
          </View>
          <ArrowUpRight size={20} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>

        {/* <View style={[styles.statsGrid, { marginBottom: 40 }]}>
          <TouchableOpacity
            style={styles.indexCard}
            onPress={() => router.push('/health')}
          >
            <View style={[styles.indexIcon, { backgroundColor: '#FEE2E2' }]}>
              <Activity size={22} color="#EF4444" />
            </View>
            <Text style={styles.indexLabel}>Index Maladies</Text>
            <Text style={styles.indexSub}>Symptômes & Soins</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.indexCard}
            onPress={() => router.push('/med-feed')}
          >
            <View style={[styles.indexIcon, { backgroundColor: '#EEF2FF' }]}>
              <TrendingUp size={22} color="#6366F1" />
            </View>
            <Text style={styles.indexLabel}>Médicaments</Text>
            <Text style={styles.indexSub}>Dosage & Stock</Text>
          </TouchableOpacity>
        </View> */}
      </ScrollView>
    </View>
  );
}

function StatCard({ label, value, trend, subValue, icon, onPress }: any) {
  const CardContent = (
    <Card style={styles.statCard}>
      <View style={styles.statIconContainer}>
        {icon}
      </View>
      <Text style={{ fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.8 }}>{label}</Text>
      <View style={styles.statValueRow}>
        <Text style={styles.statValue}>{value}</Text>
        {trend && <Text style={styles.statTrend}>{trend}</Text>}
        {subValue && <Text style={styles.statSubValue}>{subValue}</Text>}
      </View>
    </Card>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {CardContent}
      </TouchableOpacity>
    );
  }

  return CardContent;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 24, paddingTop: 8 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    zIndex: 10,
  },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarContainer: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: '#22C55E' },
  avatarInitial: { width: '100%', height: '100%', borderRadius: 24, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' },
  avatarInitialText: { fontSize: 20, fontWeight: '900', color: '#22C55E' },
  notificationBtn: { backgroundColor: '#F1F5F9', borderRadius: 22 },
  notificationDot: { position: 'absolute', top: 10, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#FFFFFF' },
  scanBanner: { padding: 20, borderRadius: 24, marginBottom: 24 },
  scanBannerContent: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  scanBtn: { backgroundColor: '#22C55E', flexDirection: 'row', gap: 8, paddingHorizontal: 16, height: 48, borderRadius: 14 },
  scanBtnText: { color: 'white', fontWeight: '800', fontSize: 14 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 32 },
  statCard: { width: STAT_CARD_WIDTH, padding: 16, borderRadius: 20, gap: 8, backgroundColor: 'white', borderWidth: 1, borderColor: '#E2E8F0', elevation: 0 },
  statIconContainer: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' },
  statValueRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  statValue: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  statTrend: { color: '#10B981', fontSize: 12, fontWeight: '800' },
  statSubValue: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', marginBottom: 16, letterSpacing: 0.2 },
  chartCard: { padding: 24, borderRadius: 24, backgroundColor: 'white', borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 20, elevation: 0 },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  trendBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  trendText: { color: '#10B981', fontWeight: '800', fontSize: 12 },
  healthBadge: { backgroundColor: '#F0FDF4', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#DCFCE7' },
  healthBadgeText: { color: '#22C55E', fontWeight: '800', fontSize: 11 },
  fullWidthScanCard: { flexDirection: 'row', alignItems: 'center', padding: 20, borderRadius: 24, marginBottom: 32, gap: 16 },
  scanIconBox: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  scanTitle: { fontSize: 16, fontWeight: '900', color: 'white', marginBottom: 4 },
  scanSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  indexCard: { backgroundColor: 'white', padding: 16, borderRadius: 20, width: STAT_CARD_WIDTH, borderWidth: 1, borderColor: '#F1F5F9', gap: 12 },
  syncCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', padding: 16, borderRadius: 24, marginBottom: 24, gap: 16, borderWidth: 1, borderColor: '#E2E8F0', elevation: 0, shadowOpacity: 0 },
  syncIconBox: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#F0FDF4', justifyContent: 'center', alignItems: 'center' },
  syncTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  syncSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  indexIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  indexLabel: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  indexSub: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
});
