import React, { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert } from 'react-native';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Picker } from '@/components/ui/picker';
import { DatePicker } from '@/components/ui/date-picker';
import { formatLocalISO } from '@/utils/date';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { AvoidKeyboard } from '@/components/ui/avoid-keyboard';
import {
  ChevronLeft,
  ClipboardCheck,
  Receipt,
  Calculator
} from 'lucide-react-native';

const EXPENSE_CATEGORIES = [
  { label: 'Aliments (Provendes)', value: 'feed' },
  { label: 'Vaccins & Médicaments', value: 'meds' },
  { label: 'Achat de Sujets', value: 'birds' },
  { label: 'Matériel & Équipement', value: 'equipment' },
  { label: 'Main d\'œuvre', value: 'labor' },
  { label: 'Transport', value: 'transport' },
  { label: 'Divers', value: 'other' },
];

import { useLocalUser } from '@/hooks/useLocalUser';
import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';

const AddExpenseScreen = () => {
  const primary = useColor('primary');
  const router = useRouter();
  const { localUser, loading: userLoading } = useLocalUser();

  const [category, setCategory] = useState('feed');
  const [lot, setLot] = useState('global');
  const [date, setDate] = useState(new Date());
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [lots, setLots] = useState<any[]>([]);
  const [expenseCount, setExpenseCount] = useState(0);
  const { isSubscribed, loading: subLoading } = useSubscription();
  const db = useSQLiteContext();

  useEffect(() => {
    if (localUser) {
      loadLots(localUser.userId);
    }
  }, [localUser]);

  const loadLots = async (userId: string) => {
    try {
      const res: any[] = await db.getAllAsync('SELECT id, title FROM batches WHERE status = "active" AND userId = ?', [userId]);
      setLots([{ id: 'global', title: 'Global Ferme (Aucun lot)' }, ...res]);

      const countRes: any = await db.getFirstAsync('SELECT COUNT(*) as count FROM expenses WHERE userId = ?', [userId]);
      setExpenseCount(countRes?.count || 0);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const handleSave = async () => {
    if (!amount || isNaN(parseFloat(amount))) {
      Alert.alert('Erreur', 'Veuillez saisir un montant valide.');
      return;
    }

    try {
      if (!localUser) return;
      await db.runAsync(
        'INSERT INTO expenses (userId, category, title, amount, date, observations, batchId) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          localUser.userId,
          category,
          description || category,
          parseFloat(amount),
          formatLocalISO(date),
          description,
          lot === 'global' ? null : parseInt(lot)
        ]
      );
      router.back();
    } catch (error) {
      console.error('Error saving expense:', error);
      Alert.alert('Erreur', 'Impossible d\'enregistrer la dépense.');
    }
  };

  const lotOptions = lots.map(l => ({ label: l.title, value: l.id.toString() }));

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ChevronLeft size={20} color={primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Nouvelle Dépense</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.statusBanner}>
            <View style={styles.iconCircle}>
              <Receipt size={24} color={primary} />
            </View>
            <View style={{ flex: 1, marginLeft: 15 }}>
              <Text style={styles.bannerTitle}>Gestion Budgétaire</Text>
              <Text style={styles.bannerSub}>Enregistrez vos factures pour suivre votre rentabilité.</Text>
            </View>
          </View>

          {/* Catégorie */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>CATÉGORIE DE DÉPENSE</Text>
            <Picker
              options={EXPENSE_CATEGORIES}
              value={category}
              onValueChange={setCategory}
              variant="filled"
            />
          </View>

          {/* Montant */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>MONTANT TOTAL (FCFA/€)</Text>
            <View style={styles.inputWithIcon}>
              <View style={styles.prefixIcon}>
                <Calculator size={20} color="#64748B" />
              </View>
              <Input
                placeholder="0.00"
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                inputStyle={styles.amountInput}
              />
            </View>
          </View>

          {/* Lot Associé */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>LOT ASSOCIÉ (OPTIONNEL)</Text>
            <Picker
              options={lotOptions}
              value={lot}
              onValueChange={setLot}
              variant="filled"
            />
          </View>

          {/* Date */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>DATE DE LA DÉPENSE</Text>
            <DatePicker
              value={date}
              onChange={(d) => d && setDate(d)}
              variant="filled"
            />
          </View>

          {/* Description */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>DESCRIPTION / NOTES</Text>
            <Input
              placeholder="Ex: Facture #842 - 5 sacs de démarrage..."
              value={description}
              onChangeText={setDescription}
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
            <Text style={styles.saveBtnText}>Enregistrer la Dépense</Text>
          </Button>

          <View style={{ height: 40 }} />
        </ScrollView>
        <AvoidKeyboard />
      </View>
    </TouchableWithoutFeedback>
  );
};


export default AddExpenseScreen;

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
  content: { padding: 24 },
  statusBanner: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 20,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  iconCircle: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'white', justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  bannerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  bannerSub: { fontSize: 12, color: '#64748B', marginTop: 2, lineHeight: 16 },
  section: { marginBottom: 25 },
  sectionLabel: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 1, marginBottom: 10 },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  prefixIcon: { paddingLeft: 15, paddingRight: 5 },
  amountInput: { flex: 1, backgroundColor: 'transparent', borderWidth: 0, paddingVertical: 15, fontSize: 18, fontWeight: '700' },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
    paddingTop: 15,
    backgroundColor: '#FFFFFF',
  },
  saveBtn: {
    height: 64,
    borderRadius: 20,
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  saveBtnText: { color: 'white', fontSize: 18, fontWeight: '900' },
});
