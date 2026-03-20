import React from 'react';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useColor } from '@/hooks/useColor';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {
  ChevronLeft,
  Trash2,
  Save,
  Calendar,
  Package,
} from 'lucide-react-native';

import { useLocalUser } from '@/hooks/useLocalUser';

export default function EggProductionDetailScreen() {
  const { id } = useLocalSearchParams();
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [record, setRecord] = useState<any>(null);
  const [quantity, setQuantity] = useState('');
  const [rejected, setRejected] = useState('');
  const [feed, setFeed] = useState('');
  const [observations, setObservations] = useState('');

  useEffect(() => {
    if (localUser) {
      loadRecord(localUser.userId);
    }
  }, [id, localUser]);

  const loadRecord = async (userId: string) => {
    try {
      const res: any = await db.getFirstAsync(`
                SELECT ep.*, b.title as lot_title 
                FROM egg_production ep
                JOIN batches b ON ep.batchId = b.id
                WHERE ep.id = ? AND ep.userId = ?
            `, [parseInt(id as string), userId]);

      if (res) {
        setRecord(res);
        setQuantity(res.quantity.toString());
        setRejected(res.rejectedQuantity.toString());
        setFeed(res.feedConsumption.toString());
        setObservations(res.observations || '');
      } else {
        router.back();
      }
    } catch (error) {
      console.error('Error loading record:', error);
      router.back();
    }
  };

  const handleUpdate = async () => {
    if (!localUser) return;
    try {
      await db.runAsync(
        'UPDATE egg_production SET quantity = ?, rejectedQuantity = ?, feedConsumption = ?, observations = ? WHERE id = ? AND userId = ?',
        [parseInt(quantity) || 0, parseInt(rejected) || 0, parseFloat(feed) || 0, observations, parseInt(id as string), localUser.userId]
      );
      Alert.alert('Succès', 'Enregistrement mis à jour !');
      router.back();
    } catch (error) {
      console.error('Error updating record:', error);
      Alert.alert('Erreur', 'Impossible de mettre à jour l\'enregistrement.');
    }
  };

  const handleDelete = () => {
    if (!localUser) return;
    Alert.alert(
      'Supprimer',
      'Êtes-vous sûr de vouloir supprimer cet enregistrement ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await db.runAsync('DELETE FROM egg_production WHERE id = ? AND userId = ?', [parseInt(id as string), localUser.userId]);
              router.back();
            } catch (error) {
              Alert.alert('Erreur', 'Suppression impossible.');
            }
          }
        }
      ]
    );
  };

  if (!record) return null;

  const dateObj = new Date(record.date);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color={primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Détails de Production</Text>
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
          <Trash2 size={20} color="#EF4444" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={[styles.iconBox, { backgroundColor: '#F0FDF4' }]}>
              <Package size={20} color={primary} />
            </View>
            <View>
              <Text style={styles.infoLabel}>LOT</Text>
              <Text style={styles.infoValue}>{record.lot_title}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <View style={[styles.iconBox, { backgroundColor: '#F8FAFC' }]}>
              <Calendar size={20} color="#64748B" />
            </View>
            <View>
              <Text style={styles.infoLabel}>DATE</Text>
              <Text style={styles.infoValue}>
                {dateObj.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
            </View>
          </View>
        </Card>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>OEUFS VALIDES</Text>
          <Input
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="numeric"
            variant="filled"
            inputStyle={styles.inputStyle}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>OEUFS REJETÉS / CASSÉS</Text>
          <Input
            value={rejected}
            onChangeText={setRejected}
            keyboardType="numeric"
            variant="filled"
            inputStyle={styles.inputStyle}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>CONSOMMATION ALIMENT (KG)</Text>
          <Input
            value={feed}
            onChangeText={setFeed}
            keyboardType="numeric"
            variant="filled"
            inputStyle={styles.inputStyle}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>OBSERVATIONS</Text>
          <Input
            value={observations}
            placeholder="Ajouter des observations"
            onChangeText={setObservations}
            type="textarea"
            rows={3}
            variant="filled"
            inputStyle={styles.textArea}
          />
        </View>

        <Button
          onPress={handleUpdate}
          style={[styles.saveBtn, { backgroundColor: primary }]}
        >
          <Save size={20} color="white" />
          <Text style={styles.saveBtnText}>Enregistrer les modifications</Text>
        </Button>
      </ScrollView>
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
  deleteBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#FEF2F2', justifyContent: 'center', alignItems: 'center',
  },
  content: { padding: 20 },
  infoCard: { padding: 20, borderRadius: 24, backgroundColor: 'white', marginBottom: 25, gap: 15, elevation: 0, borderWidth: 1, borderColor: '#F1F5F9' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  iconBox: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  infoLabel: { fontSize: 10, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.5 },
  infoValue: { fontSize: 15, fontWeight: '800', color: '#0F172A', textTransform: 'capitalize' },
  section: { marginBottom: 20 },
  sectionLabel: { fontSize: 12, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.5, marginBottom: 8 },
  inputStyle: { fontWeight: '700', color: '#0F172A' },
  textArea: {
    textAlignVertical: 'top',
    paddingTop: 12,
    fontWeight: '600',
    color: '#334155'
  },
  saveBtn: {
    height: 60,
    borderRadius: 18,
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  saveBtnText: { color: 'white', fontSize: 16, fontWeight: '900' },
});
