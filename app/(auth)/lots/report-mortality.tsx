import React, { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { Picker } from '@/components/ui/picker';
import { DatePicker } from '@/components/ui/date-picker';
import { formatLocalISO } from '@/utils/date';
import { useColor } from '@/hooks/useColor';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  KeyboardAvoidingView,
  Dimensions,
  Alert
} from 'react-native';
import {
  Info,
  Plus,
  Minus,
  Sparkles,
  Check,
  Calendar,
  X,
  HelpCircle,
  Bug,
  Thermometer,
  AlertTriangle,
  Droplets,
  ChevronLeft,
  Skull,
  History
} from 'lucide-react-native';

import { useLocalUser } from '@/hooks/useLocalUser';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const IS_DESKTOP = Platform.OS === 'web' && SCREEN_WIDTH > 768;
const MAX_WIDTH = 800;

const MORTALITY_CAUSES = [
  { id: 'maladie', label: 'Maladie', icon: Bug, color: '#EF4444' },
  { id: 'stress', label: 'Stress Thermique', icon: Thermometer, color: '#F97316' },
  { id: 'accident', label: 'Accident', icon: AlertTriangle, color: '#F59E0B' },
  { id: 'alimentation', label: 'Alimentation', icon: Droplets, color: '#6366F1' },
  { id: 'inconnu', label: 'Inconnue', icon: HelpCircle, color: '#94A3B8' },
];

export default function ReportMortalityScreen() {
  const { id } = useLocalSearchParams();
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [selectedLot, setSelectedLot] = useState<string>(Array.isArray(id) ? id[0] : (id || ''));
  const [deathCount, setDeathCount] = useState(0);
  const [selectedCause, setSelectedCause] = useState<string>('inconnu');
  const [reportDate, setReportDate] = useState<Date>(new Date());
  const [lots, setLots] = useState<any[]>([]);

  useEffect(() => {
    if (localUser) {
      loadLots(localUser.userId);
    }
  }, [localUser]);

  const loadLots = async (userId: string) => {
    try {
      const res = (await db.getAllAsync('SELECT id, title, currentQuantity FROM batches WHERE status = "active" AND userId = ?', [userId])) as any[];
      setLots(res);
      if (res.length > 0 && !selectedLot) {
        setSelectedLot(res[0].id.toString());
      }
    } catch (error) {
      console.error('Error loading lots:', error);
    }
  };

  const increment = () => setDeathCount(prev => prev + 1);
  const decrement = () => setDeathCount(prev => Math.max(0, prev - 1));

  const handleSubmit = async () => {
    if (!localUser) return;
    if (!selectedLot || deathCount === 0) {
      Alert.alert('Erreur', 'Veuillez sélectionner un lot et indiquer le nombre de décès.');
      return;
    }

    const selectedLotData = lots.find(l => l.id.toString() === selectedLot);
    if (selectedLotData && deathCount > selectedLotData.currentQuantity) {
      Alert.alert('Erreur', `Le nombre de décès (${deathCount}) ne peut pas dépasser le nombre de sujets restants (${selectedLotData.currentQuantity}).`);
      return;
    }

    try {
      const dateStr = formatLocalISO(reportDate);
      await db.runAsync(
        'INSERT INTO mortality (userId, batchId, quantity, cause, date) VALUES (?, ?, ?, ?, ?)',
        [localUser.userId, selectedLot, deathCount, selectedCause, dateStr]
      );

      await db.runAsync(
        'UPDATE batches SET currentQuantity = currentQuantity - ?, status = CASE WHEN currentQuantity - ? <= 0 THEN "archived" ELSE status END, lastUpdated = CURRENT_TIMESTAMP WHERE id = ? AND userId = ?',
        [deathCount, deathCount, parseInt(selectedLot), localUser.userId]
      );
      Alert.alert('Succès', 'Rapport de mortalité enregistré !');
      router.back();
    } catch (error) {
      console.error('Error submitting mortality:', error);
      Alert.alert('Erreur', 'Impossible d\'enregistrer le rapport.');
    }
  };

  const lotOptions = lots.map((b: any) => ({ label: b.title, value: b.id.toString() }));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeading}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <ChevronLeft size={22} color="#0F172A" />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerSubtitle}>SIGNALEMENT</Text>
              <Text style={styles.headerTitle}>Rapport de Perte</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.historyBtn} onPress={() => router.push('/mortality-history' as any)}>
            <History size={20} color="#64748B" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.maxContainer}>

            {/* AI Advisor Promotion */}
            <Card style={styles.promoCard}>
              <View style={styles.promoHeader}>
                <View style={styles.promoIconContainer}>
                  <Sparkles size={20} color="#22C55E" />
                </View>
                <Text style={styles.promoTitle}>Analyste IA Disponible</Text>
              </View>
              <Text style={styles.promoText}>
                Si vous suspectez une maladie, lancez un Scan IA pour identifier la cause exacte et recevoir des conseils.
              </Text>
              <TouchableOpacity
                style={[styles.promoAction, { backgroundColor: primary }]}
                onPress={() => router.push('/lots/ai-scan')}
              >
                <Text style={styles.promoActionText}>Scanner maintenant</Text>
                <ChevronLeft size={16} color="white" style={{ transform: [{ rotate: '180deg' }] }} />
              </TouchableOpacity>
            </Card>

            {/* Batch Selection */}
            <View style={styles.sectionLabelGroup}>
              <Text style={styles.sectionHeading}>SÉLECTION DU LOT</Text>
            </View>
            <Card style={styles.formCard}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Bande concernée</Text>
                <Picker
                  options={lotOptions}
                  value={selectedLot}
                  onValueChange={setSelectedLot}
                  variant="filled"
                  icon={Skull}
                />
                {selectedLot && lots.find(l => l.id.toString() === selectedLot) && (
                  <View style={styles.stockIndicator}>
                    <View style={styles.stockDot} />
                    <Text style={styles.stockText}>
                      Population actuelle : <Text style={{ fontWeight: '900' }}>{lots.find(l => l.id.toString() === selectedLot).currentQuantity}</Text> sujets
                    </Text>
                  </View>
                )}
              </View>
            </Card>

            {/* Mortality Counter */}
            <View style={styles.sectionLabelGroup}>
              <Text style={styles.sectionHeading}>NOMBRE DE PERTES</Text>
            </View>
            <Card style={styles.counterCard}>
              <TouchableOpacity onPress={decrement} style={styles.counterOpBtn}>
                <Minus size={24} color="#64748B" />
              </TouchableOpacity>
              <View style={styles.counterDisplay}>
                <Text style={styles.counterValue}>{deathCount}</Text>
                <Text style={styles.counterUnit}>Oiseaux</Text>
              </View>
              <TouchableOpacity onPress={increment} style={[styles.counterOpBtn, { backgroundColor: '#EF4444' }]}>
                <Plus size={24} color="white" />
              </TouchableOpacity>
            </Card>

            {/* Cause Selection */}
            <View style={styles.sectionLabelGroup}>
              <Text style={styles.sectionHeading}>CAUSE SUSPECTÉE</Text>
            </View>
            <View style={styles.causesList}>
              {MORTALITY_CAUSES.map(cause => {
                const isSelected = selectedCause === cause.id;
                const IconComponent = cause.icon;
                return (
                  <TouchableOpacity
                    key={cause.id}
                    onPress={() => setSelectedCause(cause.id)}
                    style={[styles.causeItem, isSelected && styles.causeItemActive]}
                  >
                    <View style={[styles.causeIconBox, { backgroundColor: isSelected ? cause.color : '#FFFFFF' }]}>
                      <IconComponent size={20} color={isSelected ? 'white' : '#94A3B8'} />
                    </View>
                    <Text style={[styles.causeLabel, isSelected && styles.causeLabelActive]}>
                      {cause.label}
                    </Text>
                    {isSelected && (
                      <View style={styles.checkCircle}>
                        <Check size={12} color="white" strokeWidth={3} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Date Report */}
            <View style={styles.sectionLabelGroup}>
              <Text style={styles.sectionHeading}>DATE DU RAPPORT</Text>
            </View>
            <View style={styles.datePickerContainer}>
              <DatePicker
                mode="date"
                value={reportDate}
                onChange={(d) => d && setReportDate(d)}
                variant="filled"
              />
            </View>

            {/* Submit Button */}
            <Button
              onPress={handleSubmit}
              style={styles.submitBtn}
            >
              <Text style={styles.submitBtnText}>Enregistrer le Rapport</Text>
              <Check size={20} color="white" strokeWidth={3} />
            </Button>

          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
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
  historyBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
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
  promoCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 28,
    padding: 24,
    marginBottom: 32,
    elevation: 0,
  },
  promoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  promoIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  promoTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#166534',
  },
  promoText: {
    fontSize: 13,
    color: '#166534',
    lineHeight: 20,
    opacity: 0.8,
    marginBottom: 20,
  },
  promoAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignSelf: 'flex-start',
    gap: 8,
  },
  promoActionText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '800',
  },
  sectionLabelGroup: {
    marginBottom: 16,
    marginLeft: 4,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 1.5,
  },
  formCard: {
    padding: 24,
    borderRadius: 28,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    elevation: 0,
    marginBottom: 32,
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
  stockIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingLeft: 4,
  },
  stockDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22C55E',
  },
  stockText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  counterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 32,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    elevation: 0,
    marginBottom: 32,
  },
  counterOpBtn: {
    width: 64,
    height: 64,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  counterDisplay: {
    alignItems: 'center',
    gap: 2,
  },
  counterValue: {
    fontSize: 48,
    fontWeight: '900',
    color: '#0F172A',
  },
  counterUnit: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  causesList: {
    gap: 12,
    marginBottom: 32,
  },
  causeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 16,
    borderRadius: 24,
    gap: 16,
  },
  causeItemActive: {
    borderColor: '#0F172A',
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
  },
  causeIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  causeLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#64748B',
  },
  causeLabelActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  datePickerContainer: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 40,
  },
  submitBtn: {
    height: 64,
    borderRadius: 24,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  submitBtnText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '900',
  }
});
