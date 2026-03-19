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
} from 'lucide-react-native';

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

  // Form states
  const [temp, setTemp] = useState('');
  const [humidity, setHumidity] = useState('');
  const [rotation, setRotation] = useState('');
  const [notes, setNotes] = useState('');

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
      const today = new Date().toISOString().split('T')[0];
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

  if (!incubation) return null;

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
          <TouchableOpacity style={styles.historyBtn} onPress={() => setShowForm(!showForm)}>
            {showForm ? <X size={22} color="#EF4444" /> : <Plus size={22} color={primary} />}
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

          {/* Incubation Info Card */}
          <Card style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View>
                <Text style={styles.infoLabel}>INCUBATEUR</Text>
                <Text style={styles.infoValue}>{incubation.incubatorId || 'N/A'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.infoLabel}>LANCÉ LE</Text>
                <Text style={styles.infoValue}>{new Date(incubation.startDate).toLocaleDateString()}</Text>
              </View>
            </View>
            <View style={[styles.infoRow, { marginTop: 20 }]}>
              <View>
                <Text style={styles.infoLabel}>QUANTITÉ D'ŒUFS</Text>
                <Text style={styles.infoValue}>{incubation.eggQuantity} unités</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.infoLabel}>DURÉE PRÉVUE</Text>
                <Text style={styles.infoValue}>{incubation.durationDays} jours</Text>
              </View>
            </View>
          </Card>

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
                    <Text style={styles.adjDate}>{new Date(adj.date).toLocaleDateString()}</Text>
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
  infoCard: { padding: 20, borderRadius: 24, backgroundColor: '#0F172A', marginBottom: 24 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between' },
  infoLabel: { fontSize: 10, color: '#94A3B8', fontWeight: '800', letterSpacing: 1, marginBottom: 4 },
  infoValue: { fontSize: 16, color: '#FFFFFF', fontWeight: '900' },
  formCard: { padding: 20, borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 24 },
  formTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 20 },
  inputGrid: { flexDirection: 'row', gap: 16 },
  inputWrap: { flex: 1 },
  inputLabel: { fontSize: 12, fontWeight: '800', color: '#64748B', marginBottom: 8 },
  saveBtn: { height: 56, borderRadius: 14, flexDirection: 'row', gap: 10, marginTop: 24 },
  saveBtnText: { color: 'white', fontSize: 15, fontWeight: '900' },
  historyHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  historyTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  adjCard: { padding: 16, borderRadius: 20, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 12 },
  adjHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  adjDateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  adjDate: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  adjBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  adjBadgeText: { fontSize: 9, fontWeight: '900', color: '#94A3B8' },
  adjStats: { flexDirection: 'row', gap: 20 },
  adjStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  adjStatValue: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  adjNotes: { fontSize: 13, color: '#64748B', marginTop: 10, fontStyle: 'italic' },
  emptyState: { paddingVertical: 40, alignItems: 'center' },
  emptyText: { color: '#94A3B8', fontSize: 14, fontWeight: '600' },
});
