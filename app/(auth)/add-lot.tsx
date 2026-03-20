import React, { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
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
  Alert,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import {
  Calendar,
  Users,
  ArrowRight,
  Bird,
  Package,
  Home,
  Info,
  Clock,
  Utensils,
  TrendingUp,
  ChevronLeft,
  Settings2,
  Sparkles
} from 'lucide-react-native';

import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';
import { useLocalUser } from '@/hooks/useLocalUser';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MAX_WIDTH = 800;

export default function AddLotScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const { localUser, loading: userLoading } = useLocalUser();
  const { isSubscribed, plan, loading: subLoading } = useSubscription();

  const [breed, setBreed] = useState('');
  const [quantity, setQuantity] = useState('');
  const [launchDate, setLaunchDate] = useState<Date>(new Date());
  const [source, setSource] = useState('notre_ferme');
  const [house, setHouse] = useState('batiment_a');
  const [estimatedDays, setEstimatedDays] = useState('');
  const [currentAge, setCurrentAge] = useState('');
  const [title, setTitle] = useState('');
  const [breedOptions, setBreedOptions] = useState<any[]>([]);
  const [currentStep, setCurrentStep] = useState(1);
  const [lotCount, setLotCount] = useState(0);

  const db = useSQLiteContext();

  useEffect(() => {
    if (localUser) {
      loadInitialData();
    }
  }, [localUser]);

  const loadInitialData = async () => {
    await loadBreeds();
    await loadLotCount();
  };

  const loadLotCount = async () => {
    if (!localUser?.userId) return;
    try {
      const res: any = await db.getFirstAsync('SELECT COUNT(*) as count FROM batches WHERE userId = ? ', [localUser.userId]);
      setLotCount(res?.count || 0);
    } catch (error) {
      console.error('[AddLot] Erreur chargement lotCount:', error);
    }
  };

  const loadBreeds = async () => {
    try {
      let res: any[] = await db.getAllAsync('SELECT id, name, type FROM breeds ORDER BY name');

      // Fallback : si la table est vide, insérer les races par défaut
      if (res.length === 0) {
        console.log('[AddLot] Aucune race trouvée, insertion des races par défaut...');
        await db.execAsync(`
          INSERT OR IGNORE INTO breeds (name, type, characteristics) VALUES
          ('Goliath',   'Poulet de chair',  'Race à croissance rapide, bonne conformation.'),
          ('Viking',    'Poulet de chair',  'Robuste, adapté aux conditions tropicales.'),
          ('ISA Brown', 'Pondeuse',         'Excellente pondeuse, 300+ oeufs/an.'),
          ('Sasso',     'Poulet de chair',  'Race rustique, chair goûteuse.'),
          ('Local',     'Poulet local',     'Race locale adaptée au terroir.'),
          ('Cobb 500',  'Poulet de chair',  'Croissance très rapide, faible ICB.'),
          ('Ross 308',  'Poulet de chair',  'Standard international de la chair.'),
          ('Autres', 'N/A', 'N/A');
        `);
        res = await db.getAllAsync('SELECT id, name, type FROM breeds ORDER BY name');
      }

      const options = res.map(b => ({
        label: `${b.name} — ${b.type}`,
        value: b.id.toString()
      }));
      setBreedOptions(options);
      if (options.length > 0) setBreed(options[0].value);
      console.log(`[AddLot] ${options.length} races chargées.`);
    } catch (error) {
      console.error('[AddLot] Erreur chargement races:', error);
    }
  };

  const nextStep = () => {
    if (currentStep === 1) {
      if (!title || !quantity || !breed) {
        Alert.alert('Champs requis', 'Veuillez remplir le nom, la race et la quantité.');
        return;
      }
    }
    if (currentStep < 3) setCurrentStep(currentStep + 1);
  };

  const prevStep = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleSave = async () => {
    if (!localUser) return;

    try {
      const qty = parseInt(quantity);
      if (isNaN(qty) || qty <= 0) {
        Alert.alert('Erreur', 'Veuillez saisir une quantité valide.');
        return;
      }

      await db.runAsync(
        'INSERT INTO batches (userId, breedId, title, startDate, initialQuantity, currentQuantity, initialAge, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [localUser.userId, breed, title, formatLocalISO(launchDate), qty, qty, parseInt(currentAge) || 0, 'active']
      );

      Alert.alert('Succès', 'Bande créée avec succès !');
      router.replace('/lots');
    } catch (error) {
      console.error('Error saving lot:', error);
      Alert.alert('Erreur', 'Impossible de créer la bande.');
    }
  };

  const sourceOptions = [
    { label: 'Notre Ferme', value: 'notre_ferme' },
    { label: 'Fournisseur externe', value: 'externe' },
  ];

  const houseOptions = [
    { label: 'Bâtiment A', value: 'batiment_a' },
    { label: 'Bâtiment B', value: 'batiment_b' },
    { label: 'Enclos Nord', value: 'enclos_nord' },
    { label: 'Enclos Autre', value: 'enclos_autre' },
  ];


  const currentLimit = !isSubscribed ? 1 : plan === 'plan_familial' ? 5 : 1000000;
  const isLimitReached = lotCount >= currentLimit;

  if (userLoading || subLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={primary} />
      </View>
    );
  }

  if (isLimitReached) {
    return (
      <Paywall
        title="Limite de Lots Atteinte"
        description={`Votre abonnement actuel vous permet de gérer jusqu'à ${currentLimit === 1 ? 'une seule bande' : currentLimit + ' bandes'} active(s). Passez à un forfait supérieur pour un accès illimité.`}
      />
    );
  }

  const renderStepHeader = () => {
    const steps = [
      { id: 1, label: 'Bases' },
      { id: 2, label: 'Cycle' },
      { id: 3, label: 'Logistique' }
    ];

    return (
      <View style={styles.stepperContainer}>
        {steps.map((s, i) => (
          <React.Fragment key={s.id}>
            <View style={styles.stepItem}>
              <View style={[
                styles.stepCircle,
                currentStep >= s.id ? { backgroundColor: primary } : { backgroundColor: '#F1F5F9' }
              ]}>
                {currentStep > s.id ? (
                  <Package size={14} color="white" />
                ) : (
                  <Text style={[styles.stepNumber, currentStep >= s.id && { color: 'white' }]}>{s.id}</Text>
                )}
              </View>
              <Text style={[styles.stepLabel, currentStep >= s.id && { color: primary, fontWeight: '800' }]}>{s.label}</Text>
            </View>
            {i < steps.length - 1 && (
              <View style={[styles.stepLine, currentStep > s.id && { backgroundColor: primary }]} />
            )}
          </React.Fragment>
        ))}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtnCircle} onPress={() => router.back()}>
          <ChevronLeft size={20} color="#22C55E" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nouvelle Bande</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.maxContainer}>
          {renderStepHeader()}
          <View style={{ gap: 24 }}>
            {currentStep === 1 && (
              <>
                <View style={styles.introBox}>
                  <View style={[styles.introIcon, { backgroundColor: primary + '10' }]}>
                    <Sparkles size={24} color={primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.introTitle}>Configuration Intelligente</Text>
                    <Text style={styles.introText}>AviHealth générera automatiquement votre calendrier de prophylaxie basé sur ces données.</Text>
                  </View>
                </View>

                <Card style={styles.formSection}>
                  <View style={styles.sectionHeader}>
                    <View style={[styles.sectionIcon, { backgroundColor: '#EFF6FF' }]}>
                      <Users size={18} color="#3B82F6" />
                    </View>
                    <Text style={styles.sectionLabel}>INFORMATIONS DE BASE</Text>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Nom de la Bande (Titre)</Text>
                    <Input
                      placeholder="ex: Bande A-2024"
                      value={title}
                      onChangeText={setTitle}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Race ou Souche</Text>
                    <Picker
                      options={breedOptions}
                      value={breed}
                      onValueChange={setBreed}
                      icon={Bird}
                      variant="filled"
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Quantité Initiale</Text>
                    <Input
                      placeholder="0"
                      icon={Users}
                      keyboardType="numeric"
                      value={quantity}
                      onChangeText={setQuantity}
                    />
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Date de Lancement</Text>
                    <DatePicker
                      mode="date"
                      value={launchDate}
                      onChange={(d) => d && setLaunchDate(d)}
                      variant="filled"
                      placeholder="Sélectionner..."
                    />
                  </View>
                </Card>
              </>
            )}

            {currentStep === 2 && (
              <Card style={styles.formSection}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIcon, { backgroundColor: '#FFF7ED' }]}>
                    <Utensils size={18} color="#F59E0B" />
                  </View>
                  <Text style={styles.sectionLabel}>CYCLE ET ALIMENTATION</Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Âge actuel (en jours)</Text>
                  <Input
                    placeholder="0"
                    icon={Clock}
                    keyboardType="numeric"
                    value={currentAge}
                    onChangeText={setCurrentAge}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Durée estimée du cycle (jours)</Text>
                  <Input
                    placeholder="45"
                    icon={TrendingUp}
                    keyboardType="numeric"
                    value={estimatedDays}
                    onChangeText={setEstimatedDays}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Provenance des sujets</Text>
                  <Picker
                    options={sourceOptions}
                    value={source}
                    onValueChange={setSource}
                    icon={Package}
                    variant="filled"
                  />
                </View>
              </Card>
            )}

            {currentStep === 3 && (
              <Card style={styles.formSection}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIcon, { backgroundColor: '#F0FDF4' }]}>
                    <Home size={18} color={primary} />
                  </View>
                  <Text style={styles.sectionLabel}>LOGISTIQUE ET VALIDATION</Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Bâtiment d'Assignation</Text>
                  <Picker
                    options={houseOptions}
                    value={house}
                    onValueChange={setHouse}
                    icon={Home}
                    variant="filled"
                  />
                </View>

                <View style={styles.aiBanner}>
                  <View style={styles.aiBannerContent}>
                    <Sparkles size={20} color="#166534" />
                    <Text style={styles.aiBannerText}>
                      En validant, un plan de prophylaxie personnalisé sera généré pour vos {quantity} sujets.
                    </Text>
                  </View>
                </View>

                <View style={styles.summaryCard}>
                  <Text style={styles.summaryTitle}>Récapitulatif</Text>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Bande:</Text>
                    <Text style={styles.summaryValue}>{title}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Quantité:</Text>
                    <Text style={styles.summaryValue}>{quantity} sujets</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Bâtiment:</Text>
                    <Text style={styles.summaryValue}>{houseOptions.find(o => o.value === house)?.label}</Text>
                  </View>
                </View>
              </Card>
            )}

            <View style={styles.navButtons}>
              {currentStep > 1 && (
                <Button
                  variant="ghost"
                  onPress={prevStep}
                  style={{ flex: 1, height: 56, borderRadius: 16 }}
                >Précédent</Button>
              )}
              {currentStep < 3 ? (
                <Button
                  onPress={nextStep}
                  style={[{ flex: 1, height: 56, borderRadius: 16, backgroundColor: primary }]}
                >Suivant</Button>
              ) : (
                <Button
                  onPress={handleSave}
                  icon={ArrowRight}
                  style={[{ flex: 1, height: 56, borderRadius: 16, backgroundColor: primary }]}
                >Confirmer</Button>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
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
  backBtnCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F0FDF4', borderWidth: 2, borderColor: '#BBF7D0', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  scrollContent: { paddingBottom: 60 },
  maxContainer: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: 24 },
  stepperContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 32, paddingHorizontal: 10 },
  stepItem: { alignItems: 'center', gap: 8 },
  stepCircle: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F1F5F9' },
  stepNumber: { fontSize: 14, fontWeight: '800', color: '#94A3B8' },
  stepLabel: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  stepLine: { flex: 1, height: 2, backgroundColor: '#F1F5F9', marginHorizontal: 12 },
  introBox: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: 'white', padding: 20, borderRadius: 24, marginBottom: 16, borderWidth: 1, borderColor: '#F1F5F9' },
  introIcon: { width: 52, height: 52, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  introTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  introText: { fontSize: 13, color: '#64748B', lineHeight: 18, fontWeight: '500' },
  formSection: { padding: 24, borderRadius: 32, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', gap: 20, elevation: 0 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  sectionIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  sectionLabel: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 1 },
  fieldGroup: { gap: 10 },
  fieldLabel: { fontSize: 14, fontWeight: '800', color: '#334155', marginLeft: 4 },
  aiBanner: { backgroundColor: '#F0FDF4', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#DCFCE7' },
  aiBannerContent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  aiBannerText: { fontSize: 13, fontWeight: '700', color: '#166534', flex: 1 },
  summaryCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 12 },
  summaryTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  summaryValue: { fontSize: 13, color: '#0F172A', fontWeight: '700' },
  navButtons: { flexDirection: 'row', gap: 12, marginTop: 8 }
});
