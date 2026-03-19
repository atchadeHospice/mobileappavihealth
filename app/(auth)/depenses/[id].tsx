import React, { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Dimensions,
  Alert
} from 'react-native';
import {
  ChevronLeft,
  Trash2,
  Calendar,
  Tag,
  Info,
  Layers,
  Receipt
} from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CATEGORY_MAP: Record<string, any> = {
  feed: { label: 'Aliments', icon: Layers },
  meds: { label: 'Santé', icon: Layers },
  equipment: { label: 'Matériel', icon: Layers },
  birds: { label: 'Achat Sujets', icon: Layers },
  labor: { label: 'Main d\'œuvre', icon: Layers },
  transport: { label: 'Transport', icon: Layers },
  other: { label: 'Autre', icon: Layers },
};

import { useLocalUser } from '@/hooks/useLocalUser';

const ExpenseDetailScreen = () => {
  const { id } = useLocalSearchParams();
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [expense, setExpense] = useState<any>(null);
  const [currency, setCurrency] = useState('F');

  useEffect(() => {
    if (localUser) {
      loadData(localUser.userId);
    }
  }, [id, localUser]);

  const loadData = async (userId: string) => {
    try {
      const res: any = await db.getFirstAsync(`
                SELECT e.*, b.title as batch_title 
                FROM expenses e 
                LEFT JOIN batches b ON e.batchId = b.id 
                WHERE e.id = ? AND e.userId = ?
            `, [id as string, userId]);

      if (res) {
        setExpense(res);
      }

      const settings: any = await db.getFirstAsync('SELECT currency FROM settings WHERE userId = ? ORDER BY id ASC LIMIT 1', [userId]);
      if (settings) setCurrency(settings.currency);
    } catch (error) {
      console.error('Error loading expense details:', error);
    }
  };

  const handleDelete = async () => {
    Alert.alert(
      'Supprimer',
      'Voulez-vous vraiment supprimer cette dépense ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await db.runAsync('DELETE FROM expenses WHERE id = ?', [id as string]);
              router.back();
            } catch (e) {
              console.error('Error deleting expense:', e);
            }
          }
        }
      ]
    );
  };

  if (!expense) return null;

  const catInfo = CATEGORY_MAP[expense.category] || CATEGORY_MAP.other;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color={primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Détails de Dépense</Text>
        <TouchableOpacity style={styles.actionBtn} onPress={() => localUser && loadData(localUser.userId)}>
          <Receipt size={20} color="#64748B" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero Card */}
        <Card style={styles.heroCard}>
          <View style={[styles.statusBadge, { backgroundColor: 'rgba(34, 197, 94, 0.1)' }]}>
            <View style={[styles.statusDot, { backgroundColor: '#22C55E' }]} />
            <Text style={styles.statusText}>Enregistré</Text>
          </View>
          <Text style={styles.heroTitle}>{expense.title}</Text>
          <View style={styles.heroAmountRow}>
            <Text style={styles.heroAmount}>{expense.amount.toLocaleString()}</Text>
            <Text style={styles.heroCurrency}>{currency}</Text>
          </View>
        </Card>

        {/* Grid de Détails */}
        <View style={styles.detailsGrid}>
          <DetailItem icon={Calendar} label="Date" value={new Date(expense.date).toLocaleDateString()} />
          <DetailItem icon={Tag} label="Catégorie" value={catInfo.label} />
          <DetailItem icon={Layers} label="Support de Charge" value={expense.batch_title || 'Global Ferme'} />
        </View>

        {/* Section Notes */}
        {expense.observations ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>NOTES DE TRANSACTION</Text>
            <Card style={styles.notesCard}>
              <Info size={18} color="#94A3B8" style={{ marginTop: 2 }} />
              <Text style={styles.notesText}>{expense.observations}</Text>
            </Card>
          </View>
        ) : null}

        {/* Section Gestion */}
        <View style={styles.managementCard}>
          <View style={styles.managerInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(localUser?.name || 'U').charAt(0).toUpperCase()}</Text>
            </View>
            <View>
              <Text style={styles.managerName}>Enregistré par {localUser?.name || 'Administrateur'}</Text>
              <Text style={styles.managerRole}>Éleveur AviHealth</Text>
            </View>
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity style={[styles.deleteBtn, { borderColor: '#FEE2E2', flex: 1 }]} onPress={() => {
              if (!localUser) return;
              Alert.alert(
                'Supprimer',
                'Voulez-vous vraiment supprimer cette dépense ?',
                [
                  { text: 'Annuler', style: 'cancel' },
                  {
                    text: 'Supprimer',
                    style: 'destructive',
                    onPress: async () => {
                      try {
                        await db.runAsync('DELETE FROM expenses WHERE id = ? AND userId = ?', [id as string, localUser.userId]);
                        router.back();
                      } catch (e) {
                        console.error('Error deleting expense:', e);
                      }
                    }
                  }
                ]
              );
            }}>
              <Trash2 size={18} color="#EF4444" />
              <Text style={styles.deleteBtnText}>Supprimer définitivement</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

export default ExpenseDetailScreen;

function DetailItem({ icon: Icon, label, value }: any) {
  return (
    <View style={styles.detailItem}>
      <View style={styles.detailIconBox}>
        <Icon size={20} color="#94A3B8" />
      </View>
      <View>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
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
  actionBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 24 },
  heroCard: {
    padding: 30, borderRadius: 32, backgroundColor: '#0F172A',
    alignItems: 'center', marginBottom: 25, elevation: 12, shadowColor: '#0F172A', shadowOpacity: 0.25
  },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginBottom: 15, backgroundColor: 'rgba(34, 197, 94, 0.1)'
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '800', color: '#22C55E' },
  heroTitle: { fontSize: 16, fontWeight: '700', color: '#94A3B8', textAlign: 'center' },
  heroAmountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 10 },
  heroAmount: { fontSize: 36, fontWeight: '900', color: '#FFFFFF' },
  heroCurrency: { fontSize: 18, fontWeight: '700', color: '#64748B' },
  detailsGrid: { gap: 20, marginBottom: 35 },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  detailIconBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
  detailLabel: { fontSize: 12, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  detailValue: { fontSize: 15, fontWeight: '800', color: '#334155', marginTop: 2 },
  section: { marginBottom: 35 },
  sectionLabel: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 1, marginBottom: 15 },
  notesCard: { flexDirection: 'row', gap: 12, padding: 20, borderRadius: 20, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#F1F5F9', elevation: 0 },
  notesText: { flex: 1, fontSize: 14, color: '#64748B', lineHeight: 22 },
  managementCard: { padding: 20, borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F1F5F9' },
  managerInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 14, fontWeight: '900', color: '#64748B' },
  managerName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  managerRole: { fontSize: 12, color: '#94A3B8', marginTop: 1 },
  actionRow: { flexDirection: 'row', gap: 12 },
  deleteBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: 12, borderWidth: 1 },
  deleteBtnText: { fontSize: 14, fontWeight: '800', color: '#EF4444' }
});
