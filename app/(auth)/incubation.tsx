import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Button } from '@/components/ui/button';
import { useColor } from '@/hooks/useColor';
import { useRouter, useFocusEffect } from 'expo-router';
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
  Trash2
} from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PARAM_CARD_WIDTH = (SCREEN_WIDTH - 48 - 16) / 2;

const BIRD_TYPES = [
  { id: 'chickens', label: 'Poulets', icon: Bird },
  { id: 'ducks', label: 'Canards', icon: Egg },
  { id: 'quails', label: 'Cailles', icon: Bird },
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
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [selectedBird, setSelectedBird] = useState('chickens');
  const [activeIncubations, setActiveIncubations] = useState<any[]>([]);

  // État de configuration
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
    }, [localUser])
  );

  const loadData = async (userId: string) => {
    try {
      const incRes = await db.getAllAsync('SELECT * FROM incubations WHERE status = "active" AND userId = ? ORDER BY startDate DESC', [userId]);
      setActiveIncubations(incRes);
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
      const startDate = new Date().toISOString().split('T')[0];
      await db.runAsync(
        'INSERT INTO incubations (userId, startDate, durationDays, eggQuantity, incubatorId, status) VALUES (?, ?, ?, ?, ?, ?)',
        [localUser.userId, startDate, duration, eggQuantity, `INC-${Math.floor(Math.random() * 1000)}`, 'active']
      );
      Alert.alert('Succès', 'Le cycle d\'incubation a été lancé !');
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
      'Voulez-vous vraiment supprimer ce cycle d\'incubation ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await db.runAsync('DELETE FROM incubations WHERE id = ? AND userId = ?', [id, localUser.userId]);
              Alert.alert('Succès', 'Cycle supprimé.');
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
      {/* ── Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color={primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Incubation</Text>
        <TouchableOpacity style={styles.historyBtn} onPress={() => router.push('/incubation-history' as any)}>
          <History size={22} color="#64748B" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Configuration de l'Incubation */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionHeading}>Paramètres de réglages</Text>
          <View style={styles.variantBadge}>
            <Text style={styles.variantText}>Recommandé</Text>
          </View>
        </View>

        {/* Onglets Espèces */}
        <View style={styles.birdTabs}>
          {BIRD_TYPES.map(bird => (
            <TouchableOpacity
              key={bird.id}
              style={[
                styles.birdTab,
                selectedBird === bird.id && styles.birdTabActive
              ]}
              onPress={() => {
                setSelectedBird(bird.id);
                setEggQuantity(RECOMMENDATIONS[bird.id as keyof typeof RECOMMENDATIONS].defaultQty);
              }}
            >
              <bird.icon size={18} color={selectedBird === bird.id ? '#0F172A' : '#64748B'} />
              <Text style={[
                styles.birdTabText,
                selectedBird === bird.id && styles.birdTabTextActive
              ]}>
                {bird.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Grille de Paramètres (2 colonnes) */}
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
          {/* Nouveau Champ : Nombre d'œufs */}
          <ParamBox
            label="NOMBRE D'ŒUFS"
            value={eggQuantity.toString()}
            onInc={() => setEggQuantity(q => q + 5)}
            onDec={() => setEggQuantity(q => Math.max(0, q - 5))}
            fullWidth
          />
        </View>

        <Button
          style={[styles.startBtn, { backgroundColor: '#22C55E' }]}
          onPress={handleStartCycle}
        >
          <Play size={20} color="white" fill="white" />
          <Text style={styles.startBtnText}>Lancer le Cycle</Text>
        </Button>

        {/* ── Paramètres Recommandés */}
        <Card style={styles.recCard}>
          <View style={styles.recHeaderLine}>
            <Info size={18} color={primary} />
            <Text style={styles.recTitle}>Guide Expert ({BIRD_TYPES.find(b => b.id === selectedBird)?.label})</Text>
          </View>

          <View style={styles.recGrid}>
            <View style={styles.recItem}>
              <Text style={styles.recLabel}>Température</Text>
              <Text style={styles.recValueText}>{activeRec.temp}</Text>
            </View>
            <View style={styles.recItem}>
              <Text style={styles.recLabel}>Retournement</Text>
              <Text style={[styles.recValueText, { color: '#EF4444' }]}>{activeRec.rotation}</Text>
            </View>
            <View style={styles.recItem}>
              <Text style={styles.recLabel}>Humidité Evolution</Text>
              <Text style={styles.recValueText}>{activeRec.humidity}</Text>
            </View>
            <View style={styles.recItem}>
              <Text style={styles.recLabel}>Cycle Total</Text>
              <Text style={styles.recValueText}>{activeRec.duration}</Text>
            </View>
          </View>

          <View style={styles.expertTip}>
            <AlertCircle size={14} color="#64748B" />
            <Text style={styles.expertTipText}>
              Note: Pas de retournement les 2 premiers jours et les 3 derniers jours. Augmentez l'humidité pour l'éclosion finale.
            </Text>
          </View>
        </Card>

        {/* Lots Actifs */}
        <View style={[styles.sectionHeader, { marginTop: 40 }]}>
          <Text style={styles.sectionHeading}>Lots Actifs</Text>
          <Text style={styles.countText}>{activeIncubations.length} en cours</Text>
        </View>

        {activeIncubations.length === 0 ? (
          <Text style={[styles.countText, { textAlign: 'center', marginTop: 20 }]}>Aucune incubation en cours</Text>
        ) : (
          activeIncubations.map((inc) => {
            const start = new Date(inc.startDate);
            const today = new Date();
            const diffTime = Math.abs(today.getTime() - start.getTime());
            const elapsedDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            const prog = Math.min(100, Math.round((elapsedDays / inc.durationDays) * 100));
            const remaining = Math.max(0, inc.durationDays - elapsedDays);

            return (
              <TouchableOpacity
                key={inc.id}
                activeOpacity={0.8}
                onPress={() => router.push(`/incubation/${inc.id}` as any)}
              >
                <ActiveBatchCard
                  title={inc.incubatorId || "Incubation"}
                  started={`Lancé le: ${start.toLocaleDateString()}`}
                  remaining={`J-${remaining}`}
                  progress={prog}
                  temp="37.6°C"
                  humidity="54%"
                  eggs={inc.eggQuantity}
                  icon={<Egg size={24} color="#22C55E" />}
                  primary={primary}
                  onDelete={() => handleDeleteCycle(inc.id)}
                />
              </TouchableOpacity>
            );
          })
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
        <View style={[styles.progressBarFill, { width: `${progress}%`, backgroundColor: '#22C55E' }]} />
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
  container: { flex: 1, backgroundColor: '#FBFDFF' },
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
    backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0',
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  historyBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },

  content: { padding: 24 },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sectionHeading: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  variantBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  variantText: { color: '#22C55E', fontSize: 13, fontWeight: '800' },
  countText: { color: '#94A3B8', fontSize: 14, fontWeight: '700' },

  birdTabs: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  birdTab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 48, borderRadius: 14, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9'
  },
  birdTabActive: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4 },
  birdTabText: { fontSize: 14, fontWeight: '700', color: '#64748B' },
  birdTabTextActive: { color: '#0F172A' },

  paramGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 24 },
  paramBox: {
    width: PARAM_CARD_WIDTH, backgroundColor: 'white', borderRadius: 20, padding: 16,
    borderWidth: 1, borderColor: '#F1F5F9', elevation: 0
  },
  paramLabel: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.5, marginBottom: 12 },
  paramValueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  paramValue: { fontSize: 26, fontWeight: '900', color: '#0F172A' },
  paramActions: { alignItems: 'center' },
  paramBtn: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },

  startBtn: { height: 60, borderRadius: 18, flexDirection: 'row', gap: 12, marginBottom: 20 },
  startBtnText: { color: 'white', fontSize: 16, fontWeight: '900' },

  recCard: {
    padding: 20, borderRadius: 22, backgroundColor: '#F8FAFC',
    borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10
  },
  recHeaderLine: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  recTitle: { fontSize: 14, fontWeight: '800', color: '#334155' },
  recGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  recItem: { width: '47%', gap: 4 },
  recLabel: { fontSize: 11, fontWeight: '700', color: '#94A3B8' },
  recValueText: { fontSize: 13, fontWeight: '800', color: '#0F172A' },

  expertTip: { flexDirection: 'row', gap: 8, marginTop: 15, padding: 10, backgroundColor: '#F1F5F9', borderRadius: 10, alignItems: 'center' },
  expertTipText: { flex: 1, fontSize: 11, color: '#64748B', fontWeight: '600', lineHeight: 16 },

  batchCard: { padding: 20, borderRadius: 24, marginBottom: 16, elevation: 0, borderWidth: 1, borderColor: '#F1F5F9' },
  batchTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  batchIconWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F0FDF4', justifyContent: 'center', alignItems: 'center' },
  batchTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  batchStarted: { fontSize: 13, color: '#94A3B8', marginTop: 2 },
  remainingBox: { alignItems: 'flex-end' },
  remainingVal: { fontSize: 20, fontWeight: '900', color: '#22C55E' },
  remainingLabel: { fontSize: 9, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.5 },

  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  progressVal: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  progressBarBg: { height: 10, backgroundColor: '#F1F5F9', borderRadius: 5, overflow: 'hidden', marginBottom: 25 },
  progressBarFill: { height: '100%', borderRadius: 5 },

  batchFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerStats: { flexDirection: 'row', gap: 16 },
  footerStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerStatText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
});
