import React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Input } from '@/components/ui/input';
import { Picker } from '@/components/ui/picker';
import { DatePicker } from '@/components/ui/date-picker';
import { useColor } from '@/hooks/useColor';
import { formatLocalISO } from '@/utils/date';
import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert } from 'react-native';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
} from 'react-native';
import {
  ChevronLeft,
  Minus,
  Plus,
  ClipboardCheck,
  XCircle,
} from 'lucide-react-native';

import { useLocalUser } from '@/hooks/useLocalUser';
import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';

export default function AddEggRecordScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [selectedLot, setSelectedLot] = useState('');
  const [productionDate, setProductionDate] = useState(new Date());
  const [goodEggs, setGoodEggs] = useState('0');
  const [rejectedEggs, setRejectedEggs] = useState('0');
  const [feedConsumption, setFeedConsumption] = useState('0');
  const [observations, setObservations] = useState('');
  const [lots, setLots] = useState<any[]>([]);
  const [eggCount, setEggCount] = useState(0);
  const { isSubscribed, loading: subLoading } = useSubscription();

  useEffect(() => {
    if (localUser) {
      loadLots(localUser.userId);
    }
  }, [localUser]);

  const loadLots = async (userId: string) => {
    try {
      const res: any[] = await db.getAllAsync('SELECT id, title, startDate FROM batches WHERE status = "active" AND userId = ?', [userId]);
      setLots(res);
      if (res.length > 0) setSelectedLot(res[0].id.toString());

      const countRes: any = await db.getFirstAsync('SELECT COUNT(*) as count FROM egg_production WHERE userId = ?', [userId]);
      setEggCount(countRes?.count || 0);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const handleSave = async () => {
    if (!localUser) return;
    if (!selectedLot) {
      Alert.alert('Erreur', 'Veuillez sélectionner un lot.');
      return;
    }

    const lot = lots.find(l => l.id.toString() === selectedLot);
    if (lot && new Date(productionDate) < new Date(lot.startDate)) {
      Alert.alert(
        'Date Invalide',
        `La date de production (${productionDate.toLocaleDateString()}) ne peut pas être antérieure à la date d'arrivée du lot (${new Date(lot.startDate).toLocaleDateString()}).`
      );
      return;
    }

    const quantity = parseInt(goodEggs) || 0;
    const rejected = parseInt(rejectedEggs) || 0;

    if (quantity < 0 || rejected < 0) {
      Alert.alert('Erreur', 'Les quantités ne peuvent pas être négatives.');
      return;
    }

    try {
      const dateStr = formatLocalISO(productionDate);

      await db.runAsync(
        'INSERT INTO egg_production (userId, batchId, date, quantity, rejectedQuantity, feedConsumption, observations) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [localUser.userId, parseInt(selectedLot), dateStr, quantity, rejected, parseFloat(feedConsumption) || 0, observations]
      );
      Alert.alert('Succès', 'Production enregistrée !');
      router.back();
    } catch (error) {
      console.error('Error saving eggs:', error);
      Alert.alert('Erreur', 'Impossible d\'enregistrer la production.');
    }
  };

  const selectedLotTitle = lots.find(l => l.id.toString() === selectedLot)?.title || 'Sélectionner un lot';
  const lotOptions = lots.map(l => ({ label: l.title, value: l.id.toString() }));

  const updateValue = (setter: (v: string) => void, current: string, delta: number) => {
    const val = (parseInt(current) || 0) + delta;
    setter(Math.max(0, val).toString());
  };

  return (
    <View style={styles.container}>
      {(!isSubscribed && eggCount >= 20) ? (
        <Paywall
          title="Limite de Production d'Oeufs"
          description="Votre version gratuite limite le suivi à 20 enregistrements de production au total. Passez à un forfait Premium pour un suivi complet de votre ponte."
        />
      ) : (
        <>
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <ChevronLeft size={20} color={primary} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Nouvel Enregistrement</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.statusBanner}>
              <View style={{ flex: 1 }}>
                <View style={styles.statusBadge}>
                  <View style={[styles.statusDot, { backgroundColor: primary }]} />
                  <Text style={[styles.statusText, { color: primary }]}>SUIVI TECHNIQUE</Text>
                </View>
                <Text style={styles.statusInfo}>{selectedLotTitle}</Text>
                <Text style={styles.lastEntry}>Suivi de production journalier</Text>
              </View>
            </View>

            {/* Sélection du Lot */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>SÉLECTIONNER LE LOT</Text>
              <Picker
                options={lotOptions}
                value={selectedLot}
                onValueChange={setSelectedLot}
                variant="filled"
              />
            </View>

            {/* Date */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>DATE DE PRODUCTION</Text>
              <DatePicker
                value={productionDate}
                onChange={(d) => d && setProductionDate(d)}
                variant="filled"
              />
            </View>

            {/* Œufs Valides */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>NOMBRE D'OEUFS (VALIDE)</Text>
              <View style={styles.counterRow}>
                <TouchableOpacity
                  style={styles.counterAction}
                  onPress={() => updateValue(setGoodEggs, goodEggs, -1)}
                >
                  <Minus size={20} color="#64748B" />
                </TouchableOpacity>

                <View style={styles.counterValueWrap}>
                  <Input
                    value={goodEggs}
                    onChangeText={setGoodEggs}
                    keyboardType="numeric"
                    inputStyle={styles.counterInput}
                    variant="filled"
                  />
                </View>

                <TouchableOpacity
                  style={[styles.counterAction, { backgroundColor: primary }]}
                  onPress={() => updateValue(setGoodEggs, goodEggs, 1)}
                >
                  <Plus size={20} color="white" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Œufs Rejetés */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>NOMBRE D'OEUFS REJETÉS / CASSÉS</Text>
              <View style={styles.counterRow}>
                <TouchableOpacity
                  style={[styles.counterAction, { backgroundColor: '#FEE2E2' }]}
                  onPress={() => updateValue(setRejectedEggs, rejectedEggs, -1)}
                >
                  <XCircle size={20} color="#EF4444" />
                </TouchableOpacity>

                <View style={styles.counterValueWrap}>
                  <Input
                    value={rejectedEggs}
                    onChangeText={setRejectedEggs}
                    keyboardType="numeric"
                    inputStyle={styles.counterInput}
                    variant="filled"
                  />
                </View>

                <TouchableOpacity
                  style={[styles.counterAction, { backgroundColor: '#FEE2E2' }]}
                  onPress={() => updateValue(setRejectedEggs, rejectedEggs, 1)}
                >
                  <Plus size={20} color="#EF4444" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Aliment */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>CONSOMMATION D'ALIMENT (KG)</Text>
              <View style={styles.inputWithUnit}>
                <Input
                  placeholder="0.0"
                  value={feedConsumption}
                  onChangeText={setFeedConsumption}
                  keyboardType="numeric"
                  inputStyle={styles.numericInput}
                />
                <Text style={styles.unitText}>kg</Text>
              </View>
            </View>

            {/* Observations */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>OBSERVATIONS</Text>
              <Input
                placeholder="Ex: Température élevée, changement d'aliment..."
                value={observations}
                onChangeText={setObservations}
                type="textarea"
                rows={3}
                inputStyle={styles.textArea}
              />
            </View>

            <Button
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: primary }]}
            >
              <ClipboardCheck size={20} color="white" />
              <Text style={styles.saveBtnText}>Enregistrer la Production</Text>
            </Button>
          </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'white' },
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
  content: { padding: 24, paddingBottom: 60 },
  statusBanner: {
    flexDirection: 'row',
    backgroundColor: '#F0FDF4',
    padding: 20,
    borderRadius: 20,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: '800' },
  statusInfo: { fontSize: 15, fontWeight: '800', color: '#166534' },
  lastEntry: { fontSize: 13, color: '#166534', opacity: 0.7, marginTop: 2 },
  section: { marginBottom: 25 },
  sectionLabel: { fontSize: 12, fontWeight: '900', color: '#94A3B8', letterSpacing: 1, marginBottom: 12 },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  counterAction: {
    width: 54, height: 54, borderRadius: 16,
    backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  counterValueWrap: {
    flex: 1, height: 54, borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  counterInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  inputWithUnit: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingRight: 15,
  },
  numericInput: { flex: 1, backgroundColor: 'transparent', borderWidth: 0, paddingVertical: 15, color: '#0F172A', fontWeight: '700' },
  unitText: { fontSize: 16, fontWeight: '700', color: '#94A3B8' },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
    paddingTop: 15,
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontWeight: '600'
  },
  saveBtn: {
    height: 64,
    borderRadius: 20,
    flexDirection: 'row',
    gap: 12,
    marginTop: 15,
  },
  saveBtnText: { color: 'white', fontSize: 18, fontWeight: '900' },
});
