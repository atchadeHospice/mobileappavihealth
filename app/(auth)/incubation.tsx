import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Button } from '@/components/ui/button';
import { useColor } from '@/hooks/useColor';
import { useRouter, useFocusEffect, usePathname } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Dimensions,
  Alert,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ChevronLeft,
  History,
  Plus,
  Minus,
  Play,
  Thermometer,
  Droplets,
  RotateCw,
  Calendar,
  Scan,
  Bird,
  Egg,
  CheckCircle2,
  Info,
  AlertCircle,
  Trash2,
  X
} from 'lucide-react-native';
import { formatLocalISO, parseLocalISO, formatDisplayDate } from '@/utils/date';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PARAM_CARD_WIDTH = (SCREEN_WIDTH - 48 - 16) / 2;

const BIRD_TYPES = [
  { id: 'chickens', label: 'Poulets' },
  { id: 'ducks', label: 'Canards' },
  { id: 'quails', label: 'Cailles' },
];

const RECOMMENDATIONS = {
  chickens: {
    temp: '37.5 ~ 37.8°C',
    humidity: '50-55% (J1-J18) → 65-70% (Final)',
    rotation: 'Stop J1-2 et J19-21',
    duration: '21 jours',
    defaultQty: 100
  },
  ducks: {
    temp: '37.0 ~ 37.5°C',
    humidity: '55-60% (Repos) → 75% (Final)',
    rotation: 'Stop J1-2 et J25-28',
    duration: '28 jours',
    defaultQty: 50
  },
  quails: {
    temp: '37.2 ~ 37.7°C',
    humidity: '45-50% (Repos) → 65% (Final)',
    rotation: 'Stop J1-2 et J15-18',
    duration: '17-18 jours',
    defaultQty: 200
  },
};

import { useLocalUser } from '@/hooks/useLocalUser';

export default function IncubationScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const pathname = usePathname();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [activeTab, setActiveTab] = useState<'current' | 'finished'>('current');
  const [showConfig, setShowConfig] = useState(false);
  const [incubations, setIncubations] = useState<any[]>([]);

  // Configuration states
  const [selectedBird, setSelectedBird] = useState('chickens');
  const [temp, setTemp] = useState(37.5);
  const [humidity, setHumidity] = useState(50);
  const [rotation, setRotation] = useState(12);
  const [duration, setDuration] = useState(21);
  const [eggQuantity, setEggQuantity] = useState(100);

  useFocusEffect(
    useCallback(() => {
      if (localUser) {
        loadData(localUser.userId);
      }
    }, [localUser, activeTab])
  );

  const loadData = async (userId: string) => {
    try {
      const status = activeTab === 'current' ? 'active' : 'finished';
      const incRes = await db.getAllAsync(
        'SELECT * FROM incubations WHERE status = ? AND userId = ? ORDER BY startDate DESC',
        [status, userId]
      );
      setIncubations(incRes);
    } catch (error) {
      console.error('Error loading incubation data:', error);
    }
  };

  const handleStartCycle = async () => {
    if (!localUser || eggQuantity <= 0) {
      Alert.alert('Erreur', 'Veuillez indiquer une quantité d\'œufs.');
      return;
    }

    try {
      const startDate = formatLocalISO(new Date());
      await db.runAsync(
        'INSERT INTO incubations (userId, startDate, durationDays, eggQuantity, targetTemp, targetHumidity, incubatorId, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [localUser.userId, startDate, duration, eggQuantity, temp, humidity, `INC-${Math.floor(Math.random() * 1000)}`, 'active']
      );
      Alert.alert('Succès', 'Le cycle d\'incubation a été lancé !');
      setShowConfig(false);
      setActiveTab('current');
      loadData(localUser.userId);
    } catch (error) {
      console.error('Error starting incubation:', error);
      Alert.alert('Erreur', 'Impossible de lancer le cycle.');
    }
  };

  const handleDeleteCycle = async (id: number) => {
    if (!localUser) return;
    Alert.alert(
      'Confirmation',
      'Voulez-vous vraiment supprimer ce cycle ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await db.runAsync('DELETE FROM incubations WHERE id = ? AND userId = ?', [id, localUser.userId]);
              loadData(localUser.userId);
            } catch (error) {
              console.error('Error deleting incubation:', error);
            }
          }
        }
      ]
    );
  };

  const activeRec = RECOMMENDATIONS[selectedBird as keyof typeof RECOMMENDATIONS];

  return (
    <View style={styles.container}>
      {/* Header Premium */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color={primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Incubation</Text>
        <TouchableOpacity
          style={[styles.addBtnHeader, { backgroundColor: primary }]}
          onPress={() => setShowConfig(!showConfig)}
        >
          {showConfig ? <X size={20} color="white" /> : <Plus size={20} color="white" />}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {showConfig ? (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeading}>Nouvelle Incubation</Text>
              <View style={[styles.variantBadge, { backgroundColor: primary + '20' }]}>
                <Text style={[styles.variantText, { color: primary }]}>Réglages</Text>
              </View>
            </View>

            {/* Onglets Espèces */}
            <View style={styles.birdTabs}>
              {BIRD_TYPES.map(bird => (
                <TouchableOpacity
                  key={bird.id}
                  style={[
                    styles.birdTab,
                    selectedBird === bird.id && { borderColor: primary, borderWidth: 2 }
                  ]}
                  onPress={() => {
                    setSelectedBird(bird.id);
                    setEggQuantity(RECOMMENDATIONS[bird.id as keyof typeof RECOMMENDATIONS].defaultQty);
                  }}
                >
                  <Text style={[
                    styles.birdTabText,
                    selectedBird === bird.id && { color: primary, fontWeight: '900' }
                  ]}>
                    {bird.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.paramGrid}>
              <ParamBox
                label="TEMP (°C)"
                value={temp.toFixed(1)}
                onInc={() => setTemp(t => t + 0.1)}
                onDec={() => setTemp(t => Math.max(0, t - 0.1))}
              />
              <ParamBox
                label="HUMIDITÉ (%)"
                value={humidity.toString()}
                onInc={() => setHumidity(h => h + 1)}
                onDec={() => setHumidity(h => Math.max(0, h - 1))}
              />
              <ParamBox
                label="ROTATION /24H"
                value={rotation.toString()}
                onInc={() => setRotation(r => r + 1)}
                onDec={() => setRotation(r => Math.max(0, r - 1))}
              />
              <ParamBox
                label="DURÉE (JOURS)"
                value={duration.toString()}
                onInc={() => setDuration(d => d + 1)}
                onDec={() => setDuration(d => Math.max(0, d - 1))}
              />
              <ParamBox
                label="NOMBRE D'ŒUFS"
                value={eggQuantity.toString()}
                onInc={() => setEggQuantity(q => q + 5)}
                onDec={() => setEggQuantity(q => Math.max(0, q - 5))}
                fullWidth
              />
            </View>

            <Button
              style={[styles.startBtn, { backgroundColor: primary }]}
              onPress={handleStartCycle}
            >
              <Play size={20} color="white" fill="white" />
              <Text style={styles.startBtnText}>Lancer le Cycle</Text>
            </Button>

            <Card style={styles.recCard}>
              <View style={styles.recHeaderLine}>
                <Info size={18} color={primary} />
                <Text style={styles.recTitle}>Recommandations ({BIRD_TYPES.find(b => b.id === selectedBird)?.label})</Text>
              </View>
              <View style={styles.recGrid}>
                <View style={styles.recItem}><Text style={styles.recLabel}>Température</Text><Text style={styles.recValueText}>{activeRec.temp}</Text></View>
                <View style={styles.recItem}><Text style={styles.recLabel}>Retournement</Text><Text style={[styles.recValueText, { color: '#EF4444' }]}>{activeRec.rotation}</Text></View>
                <View style={styles.recItem}><Text style={styles.recLabel}>Humidité</Text><Text style={styles.recValueText}>{activeRec.humidity}</Text></View>
                <View style={styles.recItem}><Text style={styles.recLabel}>Cycle Total</Text><Text style={styles.recValueText}>{activeRec.duration}</Text></View>
              </View>
            </Card>
          </View>
        ) : (
          <View>
            {/* Onglets Premium */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tab, activeTab === 'current' && styles.activeTab]}
                onPress={() => setActiveTab('current')}
              >
                <Text style={[styles.tabText, activeTab === 'current' && styles.activeTabText]}>En cours</Text>
                {activeTab === 'current' && <View style={[styles.tabIndicator, { backgroundColor: primary }]} />}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tab, activeTab === 'finished' && styles.activeTab]}
                onPress={() => setActiveTab('finished')}
              >
                <Text style={[styles.tabText, activeTab === 'finished' && styles.activeTabText]}>Terminées</Text>
                {activeTab === 'finished' && <View style={[styles.tabIndicator, { backgroundColor: primary }]} />}
              </TouchableOpacity>
            </View>

            <View style={styles.listContainer}>
              {incubations.length === 0 ? (
                <View style={styles.emptyState}>
                  <Egg size={48} color="#CBD5E1" />
                  <Text style={styles.emptyStateText}>Aucune incubation {activeTab === 'current' ? 'en cours' : 'terminée'}</Text>
                </View>
              ) : (
                incubations.map((inc) => {
                  const start = parseLocalISO(inc.startDate);
                  const today = new Date();
                  const diffTime = Math.abs(today.getTime() - start.getTime());
                  const elapsedDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                  const prog = Math.min(100, Math.round((elapsedDays / inc.durationDays) * 100));
                  const remaining = Math.max(0, inc.durationDays - elapsedDays);

                  return (
                    <TouchableOpacity
                      key={inc.id}
                      activeOpacity={0.9}
                      onPress={() => router.push(`/incubation/${inc.id}` as any)}
                    >
                      <ActiveBatchCard
                        title={inc.incubatorId || "Incubation"}
                        started={`Lancé le: ${formatDisplayDate(inc.startDate)}`}
                        remaining={inc.status === 'finished' ? 'TERM' : `J-${remaining}`}
                        progress={inc.status === 'finished' ? 100 : prog}
                        temp={inc.targetTemp ? `${inc.targetTemp}°C` : "--"}
                        humidity={inc.targetHumidity ? `${inc.targetHumidity}%` : "--"}
                        eggs={inc.eggQuantity}
                        icon={<Egg size={24} color={inc.status === 'finished' ? '#64748B' : primary} />}
                        primary={inc.status === 'finished' ? '#94A3B8' : primary}
                        onDelete={() => handleDeleteCycle(inc.id)}
                        isFinished={inc.status === 'finished'}
                      />
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

function ParamBox({ label, value, onInc, onDec, fullWidth }: any) {
  const primary = useColor('primary');
  return (
    <View style={[styles.paramBox, fullWidth && { width: '100%', marginTop: 8 }]}>
      <Text style={styles.paramLabel}>{label}</Text>
      <View style={styles.paramValueRow}>
        <Text style={styles.paramValue}>{value}</Text>
        <View style={styles.paramActions}>
          <TouchableOpacity style={[styles.paramBtn, { backgroundColor: primary }]} onPress={onInc}>
            <Plus size={16} color="white" />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.paramBtn, { backgroundColor: '#E2E8F0', marginTop: 8 }]} onPress={onDec}>
            <Minus size={16} color="#64748B" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

function ActiveBatchCard({ title, started, remaining, progress, temp, humidity, eggs, icon, alert, primary, onDelete }: any) {
  return (
    <Card style={styles.batchCard}>
      <View style={styles.batchTop}>
        <View style={styles.batchIconWrap}>
          {icon}
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.batchTitle}>{title}</Text>
          <Text style={styles.batchStarted}>{started}</Text>
        </View>
        <View style={styles.remainingBox}>
          <Text style={styles.remainingVal}>{remaining}</Text>
          <Text style={styles.remainingLabel}>RESTANTS</Text>
          <TouchableOpacity onPress={onDelete} style={{ marginTop: 8 }}>
            <Trash2 size={18} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.progressHeader}>
        <Text style={styles.progressLabel}>Progression ({eggs} œufs)</Text>
        <Text style={styles.progressVal}>{progress}%</Text>
      </View>
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${progress}%`, backgroundColor: primary }]} />
      </View>

      <View style={styles.batchFooter}>
        <View style={styles.footerStats}>
          <View style={styles.footerStat}>
            {alert ? <Thermometer size={16} color="#EF4444" /> : <Thermometer size={16} color="#22C55E" />}
            <Text style={[styles.footerStatText, alert && { color: '#EF4444' }]}>{temp}</Text>
          </View>
          <View style={styles.footerStat}>
            <Droplets size={16} color="#3B82F6" />
            <Text style={styles.footerStatText}>{humidity}</Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F1F5F9',
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  addBtnHeader: {
    width: 44, height: 44, borderRadius: 14,
    justifyContent: 'center', alignItems: 'center',
  },

  content: { padding: 20 },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sectionHeading: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  variantBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  variantText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },

  birdTabs: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  birdTab: {
    flex: 1, height: 48, borderRadius: 16, backgroundColor: 'white',
    borderWidth: 1, borderColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center'
  },
  birdTabText: { fontSize: 14, fontWeight: '700', color: '#64748B' },

  paramGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 24 },
  paramBox: {
    width: PARAM_CARD_WIDTH, backgroundColor: 'white', borderRadius: 24, padding: 16,
    borderWidth: 1, borderColor: '#F1F5F9',
  },
  paramLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 1, marginBottom: 12 },
  paramValueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  paramValue: { fontSize: 24, fontWeight: '900', color: '#0F172A' },
  paramActions: { alignItems: 'center' },
  paramBtn: { width: 34, height: 34, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },

  startBtn: { height: 60, borderRadius: 20, flexDirection: 'row', gap: 12, marginTop: 12, marginBottom: 32 },
  startBtnText: { color: 'white', fontSize: 16, fontWeight: '900' },

  recCard: {
    padding: 24, borderRadius: 32, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 20
  },
  recHeaderLine: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  recTitle: { fontSize: 13, fontWeight: '800', color: '#475569' },
  recGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  recItem: { width: '47%', gap: 4 },
  recLabel: { fontSize: 10, fontWeight: '700', color: '#94A3B8' },
  recValueText: { fontSize: 13, fontWeight: '800', color: '#0F172A' },

  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    padding: 6,
    borderRadius: 18,
    marginBottom: 24
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 14,
    position: 'relative'
  },
  activeTab: { backgroundColor: 'white', borderWidth: 1, borderColor: '#E2E8F0' },
  tabText: { fontSize: 14, fontWeight: '700', color: '#64748B' },
  activeTabText: { color: '#0F172A', fontWeight: '800' },
  tabIndicator: { position: 'absolute', bottom: -2, width: 20, height: 3, borderRadius: 2 },

  listContainer: { gap: 16 },
  batchCard: {
    padding: 20, borderRadius: 28, backgroundColor: 'white',
    borderWidth: 1, borderColor: '#F1F5F9',
  },
  batchTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  batchIconWrap: { width: 52, height: 52, borderRadius: 18, backgroundColor: '#F0FDF4', justifyContent: 'center', alignItems: 'center' },
  batchTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  batchStarted: { fontSize: 12, color: '#94A3B8', marginTop: 2, fontWeight: '600' },
  remainingBox: { alignItems: 'flex-end' },
  remainingVal: { fontSize: 18, fontWeight: '900', color: '#22C55E' },
  remainingLabel: { fontSize: 9, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.5 },

  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontSize: 12, fontWeight: '800', color: '#64748B' },
  progressVal: { fontSize: 12, fontWeight: '900', color: '#0F172A' },
  progressBarBg: { height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden', marginBottom: 20 },
  progressBarFill: { height: '100%', borderRadius: 4 },

  batchFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerStats: { flexDirection: 'row', gap: 16 },
  footerStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerStatText: { fontSize: 13, fontWeight: '800', color: '#334155' },

  emptyState: { paddingVertical: 80, alignItems: 'center', gap: 16 },
  emptyStateText: { fontSize: 15, fontWeight: '700', color: '#94A3B8', textAlign: 'center' },
});
