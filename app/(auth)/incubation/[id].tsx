import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useColor } from '@/hooks/useColor';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ChevronLeft,
  Thermometer,
  Droplets,
  RotateCw,
  Plus,
  History,
  Save,
  Calendar,
  X,
  Bird,
  Zap,
} from 'lucide-react-native';
import { formatLocalISO, formatDisplayDate } from '@/utils/date';

import { useLocalUser } from '@/hooks/useLocalUser';

export default function IncubationDetailsScreen() {
  const { id } = useLocalSearchParams();
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [incubation, setIncubation] = useState<any>(null);
  const [adjustments, setAdjustments] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [showHatchForm, setShowHatchForm] = useState(false);

  // Form states
  const [temp, setTemp] = useState('');
  const [humidity, setHumidity] = useState('');
  const [rotation, setRotation] = useState('');
  const [notes, setNotes] = useState('');

  // Hatch states
  const [hatchedQty, setHatchedQty] = useState('');
  const [hatchNotes, setHatchNotes] = useState('');
  const [savingHatch, setSavingHatch] = useState(false);

  useEffect(() => {
    if (localUser) {
      loadData(localUser.userId);
    }
  }, [id, localUser]);

  const loadData = async (userId: string) => {
    try {
      const inc = await db.getFirstAsync('SELECT * FROM incubations WHERE id = ? AND userId = ?', [id as string, userId]);
      if (inc) {
        setIncubation(inc);
        const adj = await db.getAllAsync('SELECT * FROM incubation_adjustments WHERE incubationId = ? ORDER BY date DESC', [id as string]);
        setAdjustments(adj);
      } else {
        router.back();
      }
    } catch (error) {
      console.error('Error loading incubation details:', error);
    }
  };

  const handleSaveAdjustment = async () => {
    if (!temp || !humidity) {
      Alert.alert('Erreur', 'Veuillez remplir au moins la température et l\'humidité.');
      return;
    }

    try {
      if (!localUser) return;
      const today = formatLocalISO(new Date());
      await db.runAsync(
        'INSERT INTO incubation_adjustments (incubationId, date, temperature, humidity, rotationCount, notes) VALUES (?, ?, ?, ?, ?, ?)',
        [id as string, today, parseFloat(temp), parseFloat(humidity), parseInt(rotation) || 0, notes]
      );
      Alert.alert('Succès', 'Relevé enregistré avec succès.');
      setShowForm(false);
      setTemp('');
      setHumidity('');
      setRotation('');
      setNotes('');
      loadData(localUser.userId);
    } catch (error) {
      console.error('Error saving adjustment:', error);
      Alert.alert('Erreur', 'Impossible d\'enregistrer le relevé.');
    }
  };

  const handleSaveHatch = async () => {
    if (!hatchedQty) {
      Alert.alert('Erreur', 'Veuillez saisir le nombre d\'eclosions.');
      return;
    }

    try {
      setSavingHatch(true);
      const today = formatLocalISO(new Date());
      await db.runAsync(
        'UPDATE incubations SET hatchedQuantity = ?, hatchDate = ?, observations = ?, status = "finished" WHERE id = ?',
        [parseInt(hatchedQty), today, hatchNotes, id as string]
      );
      Alert.alert('Succès', 'Éclosion enregistrée. L\'incubation est terminée.');
      setShowHatchForm(false);
      loadData(localUser!.userId);
    } catch (error) {
      console.error('Error saving hatch:', error);
      Alert.alert('Erreur', 'Impossible d\'enregistrer l\'éclosion.');
    } finally {
      setSavingHatch(false);
    }
  };

  if (!incubation) return null;

  const isFinished = incubation.status === 'finished';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ChevronLeft size={20} color={primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Détails Incubation</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!isFinished && (
              <TouchableOpacity
                style={[styles.hatchBtnHeader, { backgroundColor: primary }]}
                onPress={() => setShowHatchForm(true)}
              >
                <Plus size={18} color="white" />
              </TouchableOpacity>
            )}
            {/* <TouchableOpacity style={styles.historyBtn} onPress={() => setShowForm(!showForm)}>
              {showForm ? <X size={22} color="#EF4444" /> : <Plus size={22} color={primary} />}
            </TouchableOpacity> */}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

          {/* Incubation Info Card */}
          <Card style={[styles.infoCard, isFinished && { backgroundColor: '#1E293B' }]}>
            <View style={styles.infoRow}>
              <View>
                <Text style={styles.infoLabel}>INCUBATEUR</Text>
                <Text style={styles.infoValue}>{incubation.incubatorId || 'N/A'}</Text>
              </View>
              <View style={[
                styles.statusBadgeContainer,
                { backgroundColor: isFinished ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)' }
              ]}>
                <Text style={[
                  styles.statusBadgeText,
                  { color: isFinished ? '#10B981' : '#F59E0B' }
                ]}>
                  {isFinished ? 'TERMINÉE' : 'EN COURS'}
                </Text>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.infoLabel}>QUANTITÉ D'ŒUFS</Text>
                <Text style={styles.infoValue}>{incubation.eggQuantity} unités</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.infoLabel}>TEMP CIBLE</Text>
                <Text style={styles.infoValue}>{incubation.targetTemp || '--'}°C</Text>
              </View>
              <View style={[styles.statItem, { alignItems: 'flex-end' }]}>
                <Text style={styles.infoLabel}>HUM CIBLE</Text>
                <Text style={styles.infoValue}>{incubation.targetHumidity || '--'}%</Text>
              </View>
            </View>
          </Card>

          {isFinished && (
            <Card style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <View style={styles.resultIconBox}>
                  <Bird size={26} color="#10B981" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resultTitle}>RÉSULTAT D'ÉCLOSION</Text>
                  <Text style={styles.resultDate}>Session terminée avec succès</Text>
                </View>
                <View style={styles.hatchDateBadge}>
                  <Calendar size={12} color="#10B981" />
                  <Text style={styles.hatchDateBadgeText}>{formatDisplayDate(incubation.hatchDate)}</Text>
                </View>
              </View>

              <View style={styles.resultStats}>
                <View style={styles.resultMainStat}>
                  <View style={styles.statIconCircle}>
                    <Bird size={16} color={primary} />
                  </View>
                  <View>
                    <Text style={styles.resultStatLabel}>ÉCLOSIONS</Text>
                    <Text style={styles.resultStatValue}>{incubation.hatchedQuantity}</Text>
                  </View>
                </View>

                <View style={[styles.resultMainStat, { backgroundColor: primary + '08', borderColor: primary + '15' }]}>
                  <View style={[styles.statIconCircle, { backgroundColor: primary + '20' }]}>
                    <Zap size={16} color={primary} />
                  </View>
                  <View>
                    <Text style={styles.resultStatLabel}>RÉUSSITE</Text>
                    <Text style={[styles.resultStatValue, { color: primary }]}>
                      {Math.round((incubation.hatchedQuantity / incubation.eggQuantity) * 100)}%
                    </Text>
                  </View>
                </View>
              </View>

              {incubation.observations && (
                <View style={styles.resultNotes}>
                  <Text style={styles.resultNotesText}>"{incubation.observations}"</Text>
                </View>
              )}
            </Card>
          )}

          {showHatchForm && (
            <Card style={styles.formCard}>
              <View style={styles.resultHeader}>
                <Text style={styles.formTitle}>Déclarer l'Éclosion</Text>
                <TouchableOpacity onPress={() => setShowHatchForm(false)}>
                  <X size={20} color="#64748B" />
                </TouchableOpacity>
              </View>
              <View style={[styles.inputWrap, { marginTop: 15 }]}>
                <Text style={styles.inputLabel}>Nombres d'oiseaux éclos</Text>
                <Input
                  placeholder="Ex: 45"
                  value={hatchedQty}
                  onChangeText={setHatchedQty}
                  keyboardType="numeric"
                />
              </View>
              <View style={[styles.inputWrap, { marginTop: 15 }]}>
                <Text style={styles.inputLabel}>Observations final (optionnel)</Text>
                <Input
                  placeholder="Ex: Éclosion groupée, tout va bien..."
                  value={hatchNotes}
                  onChangeText={setHatchNotes}
                  type="textarea"
                  rows={2}
                />
              </View>
              <Button
                style={[styles.saveBtn, { backgroundColor: primary }]}
                onPress={handleSaveHatch}
                loading={savingHatch}
              >
                <Text style={styles.saveBtnText}>Terminer l'incubation</Text>
              </Button>
            </Card>
          )}

          {showForm && (
            <Card style={styles.formCard}>
              <Text style={styles.formTitle}>Nouveau Relevé Journalier</Text>
              <View style={styles.inputGrid}>
                <View style={styles.inputWrap}>
                  <Text style={styles.inputLabel}>Température (°C)</Text>
                  <Input
                    placeholder="37.5"
                    value={temp}
                    onChangeText={setTemp}
                    keyboardType="numeric"
                    icon={Thermometer}
                  />
                </View>
                <View style={styles.inputWrap}>
                  <Text style={styles.inputLabel}>Humidité (%)</Text>
                  <Input
                    placeholder="55"
                    value={humidity}
                    onChangeText={setHumidity}
                    keyboardType="numeric"
                    icon={Droplets}
                  />
                </View>
              </View>
              <View style={[styles.inputWrap, { marginTop: 15 }]}>
                <Text style={styles.inputLabel}>Nombre de rotations / jour</Text>
                <Input
                  placeholder="12"
                  value={rotation}
                  onChangeText={setRotation}
                  keyboardType="numeric"
                  icon={RotateCw}
                />
              </View>
              <View style={[styles.inputWrap, { marginTop: 15 }]}>
                <Text style={styles.inputLabel}>Notes / Observations</Text>
                <Input
                  placeholder="RAS, aération OK..."
                  value={notes}
                  onChangeText={setNotes}
                />
              </View>
              <Button
                style={[styles.saveBtn, { backgroundColor: primary }]}
                onPress={handleSaveAdjustment}
              >
                <Save size={20} color="white" />
                <Text style={styles.saveBtnText}>Enregistrer le relevé</Text>
              </Button>
            </Card>
          )}

          <View style={styles.historyHeader}>
            <History size={20} color="#64748B" />
            <Text style={styles.historyTitle}>Historique des relevés</Text>
          </View>

          {adjustments.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Aucun relevé enregistré pour le moment.</Text>
            </View>
          ) : (
            adjustments.map((adj) => (
              <Card key={adj.id} style={styles.adjCard}>
                <View style={styles.adjHeader}>
                  <View style={styles.adjDateRow}>
                    <Calendar size={14} color="#94A3B8" />
                    <Text style={styles.adjDate}>{formatDisplayDate(adj.date)}</Text>
                  </View>
                  <View style={styles.adjBadge}>
                    <Text style={styles.adjBadgeText}>JOURNALIER</Text>
                  </View>
                </View>
                <View style={styles.adjStats}>
                  <View style={styles.adjStat}>
                    <Thermometer size={16} color="#EF4444" />
                    <Text style={styles.adjStatValue}>{adj.temperature}°C</Text>
                  </View>
                  <View style={styles.adjStat}>
                    <Droplets size={16} color="#3B82F6" />
                    <Text style={styles.adjStatValue}>{adj.humidity}%</Text>
                  </View>
                  <View style={styles.adjStat}>
                    <RotateCw size={16} color={primary} />
                    <Text style={styles.adjStatValue}>{adj.rotationCount}x</Text>
                  </View>
                </View>
                {adj.notes && (
                  <Text style={styles.adjNotes}>{adj.notes}</Text>
                )}
              </Card>
            ))
          )}

        </ScrollView>
      </View>
    </KeyboardAvoidingView>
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
    paddingBottom: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#F1F5F9',
    justifyContent: 'center', alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  historyBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
  hatchBtnHeader: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20 },

  infoCard: {
    padding: 24,
    borderRadius: 32,
    backgroundColor: '#0F172A',
    marginBottom: 24,
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel: { fontSize: 10, color: '#94A3B8', fontWeight: '800', letterSpacing: 1.5, marginBottom: 6 },
  infoValue: { fontSize: 18, color: '#FFFFFF', fontWeight: '900' },
  statusBadgeContainer: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  statusBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },

  statsRow: { flexDirection: 'row', marginTop: 24, paddingTop: 24, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  statItem: { flex: 1 },

  resultCard: {
    padding: 24,
    borderRadius: 36,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 24,
  },
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24 },
  resultIconBox: { width: 56, height: 56, borderRadius: 20, backgroundColor: '#F0FDF4', justifyContent: 'center', alignItems: 'center' },
  resultTitle: { fontSize: 10, fontWeight: '900', color: '#94A3B8', letterSpacing: 1.5, marginBottom: 4 },
  resultDate: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  hatchDateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12
  },
  hatchDateBadgeText: { fontSize: 11, fontWeight: '800', color: '#10B981' },

  resultStats: { flexDirection: 'row', gap: 12 },
  resultMainStat: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  statIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultStatLabel: { fontSize: 9, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5, marginBottom: 2 },
  resultStatValue: { fontSize: 20, fontWeight: '900', color: '#0F172A' },

  resultNotes: {
    marginTop: 20,
    padding: 20,
    backgroundColor: '#F8FAFC',
    borderRadius: 24,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
  resultNotesText: { fontSize: 14, color: '#64748B', lineHeight: 22, fontWeight: '500', fontStyle: 'italic', textAlign: 'center' },

  formCard: {
    padding: 28,
    borderRadius: 36,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 24,
  },
  formTitle: { fontSize: 22, fontWeight: '900', color: '#0F172A', marginBottom: 24 },
  inputGrid: { flexDirection: 'row', gap: 16 },
  inputWrap: { flex: 1 },
  inputLabel: { fontSize: 13, fontWeight: '800', color: '#475569', marginBottom: 12 },

  saveBtn: { height: 60, borderRadius: 20, flexDirection: 'row', gap: 12, marginTop: 32 },
  saveBtnText: { color: 'white', fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },

  historyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, marginTop: 12 },
  historyTitle: { fontSize: 14, fontWeight: '900', color: '#94A3B8', letterSpacing: 1.5 },

  adjCard: { padding: 20, borderRadius: 24, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 16 },
  adjHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  adjDateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  adjDate: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  adjBadge: { backgroundColor: '#F8FAFC', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  adjBadgeText: { fontSize: 10, fontWeight: '900', color: '#94A3B8' },

  adjStats: { flexDirection: 'row', gap: 24 },
  adjStat: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  adjStatValue: { fontSize: 15, fontWeight: '800', color: '#334155' },
  adjNotes: { fontSize: 13, color: '#64748B', marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#F8FAFC', fontStyle: 'italic', fontWeight: '500' },

  emptyState: { paddingVertical: 60, alignItems: 'center' },
  emptyText: { color: '#94A3B8', fontSize: 15, fontWeight: '700', marginTop: 12 },
});
