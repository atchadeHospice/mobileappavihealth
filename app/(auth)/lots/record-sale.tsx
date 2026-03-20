import React, { useState, useMemo, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Input } from '@/components/ui/input';
import { Picker } from '@/components/ui/picker';
import { DatePicker } from '@/components/ui/date-picker';
import { formatLocalISO, formatDisplayDate } from '@/utils/date';
import { useColor } from '@/hooks/useColor';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  KeyboardAvoidingView,
  Dimensions,
  Alert,
  ActivityIndicator
} from 'react-native';
import {
  Package,
  User,
  Phone,
  Calendar,
  Check,
  ChevronLeft,
  CircleDollarSign,
  TrendingUp,
  Tag,
  ShoppingBag,
  CreditCard
} from 'lucide-react-native';

import { useLocalUser } from '@/hooks/useLocalUser';
import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const IS_DESKTOP = Platform.OS === 'web' && SCREEN_WIDTH > 768;
const MAX_WIDTH = 800;

export default function RecordSaleScreen() {
  const { id } = useLocalSearchParams();
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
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

  const [selectedLot, setSelectedLot] = useState<string>(Array.isArray(id) ? id[0] : (id || ''));
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [saleDate, setSaleDate] = useState<Date>(new Date());
  const [lots, setLots] = useState<any[]>([]);
  const [currency, setCurrency] = useState('F');
  const [recentSales, setRecentSales] = useState<any[]>([]);

  useEffect(() => {
    if (localUser) {
      init(localUser.userId);
    }
  }, [localUser]);

  useEffect(() => {
    if (localUser && selectedLot) {
      loadRecentSales(localUser.userId, selectedLot);
    }
  }, [selectedLot, localUser]);

  const init = async (userId: string) => {
    loadLots(userId);
    loadSettings(userId);
  };

  const loadRecentSales = async (userId: string, lotId: string) => {
    try {
      if (!lotId) return;
      const res: any[] = await db.getAllAsync(
        'SELECT * FROM sales WHERE userId = ? AND batchId = ? ORDER BY date DESC LIMIT 5',
        [userId, lotId]
      );
      setRecentSales(res);
    } catch (error) {
      console.error('Error loading recent sales:', error);
    }
  };

  const loadLots = async (userId: string) => {
    try {
      const res: any[] = await db.getAllAsync('SELECT id, title, currentQuantity FROM batches WHERE status = "active" AND userId = ?', [userId]);
      setLots(res);
      if (res.length > 0 && !selectedLot) {
        setSelectedLot(res[0].id.toString());
      }
    } catch (error) {
      console.error('Error loading lots:', error);
    }
  };

  const loadSettings = async (userId: string) => {
    try {
      const res: any = await db.getFirstAsync('SELECT currency FROM settings WHERE userId = ? ORDER BY id ASC LIMIT 1', [userId]);
      if (res) setCurrency(res.currency);
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const handleSubmit = async () => {
    if (!localUser) return;
    if (!selectedLot || !quantity || !unitPrice) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs obligatoires.');
      return;
    }

    const selectedLotData = lots.find(l => l.id.toString() === selectedLot);
    const qtyToSell = parseInt(quantity);

    if (selectedLotData && qtyToSell > selectedLotData.currentQuantity) {
      Alert.alert('Quantité insuffisante', `Il ne reste que ${selectedLotData.currentQuantity} sujets dans ce lot.`);
      return;
    }

    try {
      await db.runAsync(
        'INSERT INTO sales (userId, batchId, date, quantity, price, customer, contact) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [localUser.userId, selectedLot, formatLocalISO(saleDate), parseInt(quantity), parseFloat(unitPrice), buyerName, contactNumber]
      );

      await db.runAsync(
        'UPDATE batches SET currentQuantity = currentQuantity - ?, status = CASE WHEN currentQuantity - ? <= 0 THEN "archived" ELSE status END, lastUpdated = CURRENT_TIMESTAMP WHERE id = ? AND userId = ?',
        [parseInt(quantity), parseInt(quantity), parseInt(selectedLot), localUser.userId]
      );

      Alert.alert(
        'Succès',
        'Vente enregistrée avec succès !',
        [{ text: 'OK', onPress: () => router.push('/sales-history') }]
      );
    } catch (error) {
      console.error('Error recording sale:', error);
      Alert.alert('Erreur', 'Impossible d\'enregistrer la vente.');
    }
  };

  const totalAmount = useMemo(() => {
    const q = parseFloat(quantity) || 0;
    const p = parseFloat(unitPrice) || 0;
    return (q * p).toLocaleString();
  }, [quantity, unitPrice]);

  if (subLoading || userLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator size="large" color={primary} />
      </View>
    );
  }

  // Suppression de la vérification d'éligibilité pour laisser la page visible à tous


  const lotOptions = lots.map(b => ({ label: b.title, value: b.id.toString() }));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: '#FFFFFF' }}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeading}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <ChevronLeft size={22} color="#0F172A" />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerSubtitle}>COMPTABILITÉ</Text>
              <Text style={styles.headerTitle}>Nouvelle Vente</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.headerActions}
            onPress={() => router.push('/sales-history')}
          >
            <ShoppingBag size={24} color={primary} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.maxContainer}>

            {/* Lot Details Category */}
            <Card style={styles.formCard}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionIcon, { backgroundColor: '#F0FDF4' }]}>
                  <Package size={18} color={primary} />
                </View>
                <Text style={styles.sectionLabel}>DÉTAILS DE LA TRANSACTION</Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Bande d'origine</Text>
                <Picker
                  options={lotOptions}
                  value={selectedLot}
                  onValueChange={setSelectedLot}
                  variant="filled"
                  icon={Package}
                />
              </View>

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Quantité</Text>
                  <Input
                    value={quantity}
                    onChangeText={setQuantity}
                    keyboardType="numeric"
                    placeholder="0"
                    icon={Tag}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Prix Unitaire</Text>
                  <Input
                    value={unitPrice}
                    onChangeText={setUnitPrice}
                    keyboardType="numeric"
                    placeholder="0"
                    icon={CircleDollarSign}
                    rightComponent={<Text style={{ fontWeight: '800', color: '#94A3B8' }}>{currency}</Text>}
                  />
                </View>
              </View>

              <View style={styles.totalContainer}>
                <View style={styles.totalInfo}>
                  <Text style={styles.totalLabel}>MONTANT TOTAL</Text>
                  <Text style={styles.totalValue}>{totalAmount} {currency}</Text>
                </View>
                <View style={styles.totalIconBox}>
                  <CreditCard size={24} color="#166534" />
                </View>
              </View>
            </Card>

            {/* Buyer Info Category */}
            <Card style={StyleSheet.flatten([styles.formCard, { marginTop: 20 }])}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionIcon, { backgroundColor: '#EFF6FF' }]}>
                  <User size={18} color="#3B82F6" />
                </View>
                <Text style={styles.sectionLabel}>INFORMATIONS ACHETEUR</Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Nom du Client</Text>
                <Input
                  value={buyerName}
                  onChangeText={setBuyerName}
                  placeholder="Particulier ou Entreprise"
                  icon={User}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Téléphone (Optionnel)</Text>
                <Input
                  value={contactNumber}
                  onChangeText={setContactNumber}
                  placeholder="Numéro de contact"
                  keyboardType="phone-pad"
                  icon={Phone}
                />
              </View>
            </Card>

            {/* Date Category */}
            <Card style={StyleSheet.flatten([styles.formCard, { marginTop: 20 }])}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionIcon, { backgroundColor: '#FFFFFF' }]}>
                  <Calendar size={18} color="#64748B" />
                </View>
                <Text style={styles.sectionLabel}>DATE DE VENTE</Text>
              </View>

              <View style={styles.datePickerBox}>
                <DatePicker
                  value={saleDate}
                  onChange={(d) => d && setSaleDate(d)}
                  mode="date"
                  variant="filled"
                />
              </View>
            </Card>

            {/* Confirm Button */}
            <Button
              onPress={handleSubmit}
              style={[styles.confirmBtn, { backgroundColor: primary }]}
            >
              <Text style={styles.confirmBtnText}>Enregistrer la Vente</Text>
              <Check size={20} color="white" strokeWidth={3} />
            </Button>

            {/* Recent Sales for this lot */}
            {recentSales.length > 0 && (
              <View style={{ marginTop: 32 }}>
                <View style={[styles.sectionHeader, { marginBottom: 16 }]}>
                  <View style={[styles.sectionIcon, { backgroundColor: '#FFFFFF' }]}>
                    <TrendingUp size={18} color="#64748B" />
                  </View>
                  <Text style={styles.sectionLabel}>VENTES RÉCENTES DE CE LOT</Text>
                </View>

                {recentSales.map((sale) => (
                  <View key={sale.id} style={styles.recentSaleItem}>
                    <View style={styles.recentSaleInfo}>
                      <Text style={styles.recentSaleBuyer}>{sale.customer || 'Client anonyme'}</Text>
                      <Text style={styles.recentSaleDate}>{formatDisplayDate(sale.date)}</Text>
                    </View>
                    <View style={styles.recentSaleAmount}>
                      <Text style={styles.recentSaleQty}>{sale.quantity} unités</Text>
                      <Text style={[styles.recentSalePrice, { color: '#166534' }]}>
                        {(sale.quantity * sale.price).toLocaleString()} {currency}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            <Text style={styles.footerInfo}>
              Les stocks seront mis à jour immédiatement après confirmation.
            </Text>

          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  headerSubtitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerActions: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: 60,
  },
  maxContainer: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    padding: 24,
  },
  formCard: {
    padding: 24,
    borderRadius: 32,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    gap: 20,
    elevation: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 1,
  },
  fieldGroup: {
    gap: 10,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#334155',
    marginLeft: 4,
  },
  row: {
    flexDirection: 'row',
    gap: 16,
  },
  totalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDF4',
    padding: 24,
    borderRadius: 24,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  totalInfo: {
    gap: 4,
  },
  totalLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#166534',
    letterSpacing: 1,
  },
  totalValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#166534',
  },
  totalIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
  },
  datePickerBox: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  confirmBtn: {
    height: 64,
    borderRadius: 24,
    marginTop: 32,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    elevation: 4,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  confirmBtnText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '900',
  },
  footerInfo: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 20,
    fontWeight: '600',
  },
  recentSaleItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  recentSaleInfo: {
    gap: 2,
  },
  recentSaleBuyer: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  recentSaleDate: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  recentSaleAmount: {
    alignItems: 'flex-end',
    gap: 2,
  },
  recentSaleQty: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '700',
  },
  recentSalePrice: {
    fontSize: 14,
    fontWeight: '900',
  },
});
