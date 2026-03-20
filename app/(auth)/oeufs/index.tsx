import React from 'react';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import { useState, useEffect, useCallback } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useFocusEffect } from 'expo-router';
import {
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import {
  ChevronLeft,
  Plus,
  LayoutDashboard,
  ArrowUpRight,
  CheckCircle2,
  Edit3,
} from 'lucide-react-native';

import { useLocalUser } from '@/hooks/useLocalUser';

export default function EggProductionScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const db = useSQLiteContext();
  const { localUser, loading: userLoading } = useLocalUser();

  const [selectedLot, setSelectedLot] = useState('all');
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [currentDate, setCurrentDate] = useState(new Date());

  const [lots, setLots] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, previousTotal: 0, rate: 0 });
  const [chartData, setChartData] = useState<any[]>([]);

  useEffect(() => {
    if (localUser) {
      loadLots(localUser.userId);
    }
  }, [localUser]);

  useFocusEffect(
    useCallback(() => {
      if (localUser) {
        loadData(localUser.userId);
      }
    }, [selectedLot, period, currentDate, localUser])
  );

  const loadLots = async (userId: string) => {
    try {
      const res: any[] = await db.getAllAsync('SELECT id, title FROM batches WHERE status = "active" AND userId = ?', [userId]);
      setLots([{ id: 'all', title: 'Tous les Lots' }, ...res]);
    } catch (error) {
      console.error('Error loading lots:', error);
    }
  };

  const getWeekRange = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const start = new Date(d.setDate(diff));
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  };

  const getMonthRange = (date: Date) => {
    const start = new Date(date.getFullYear(), date.getMonth(), 1);
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  };
  const loadData = async (userId: string) => {
    try {
      const range = period === 'week' ? getWeekRange(currentDate) : getMonthRange(currentDate);

      const formatDate = (date: Date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      };

      const startStr = formatDate(range.start);
      const endStr = formatDate(range.end);

      let query = `
                SELECT ep.*, b.title as lot_title 
                FROM egg_production ep
                JOIN batches b ON ep.batchId = b.id
                WHERE ep.date BETWEEN ? AND ? AND ep.userId = ?
            `;
      const params: any[] = [startStr, endStr, userId];

      if (selectedLot !== 'all') {
        query += ' AND ep.batchId = ?';
        params.push(parseInt(selectedLot));
      }

      query += ' ORDER BY ep.date DESC';

      const res: any[] = await db.getAllAsync(query, params);
      setRecords(res);

      const total = res.reduce((acc, curr) => acc + curr.quantity, 0);

      let rate = 0;
      if (selectedLot !== 'all') {
        const lot: any = await db.getFirstAsync('SELECT currentQuantity FROM batches WHERE id = ?', [parseInt(selectedLot)]);
        if (lot && lot.currentQuantity > 0) {
          const days = period === 'week' ? 7 : new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
          rate = (total / (lot.currentQuantity * days)) * 100;
        }
      }

      setStats({ total, previousTotal: 0, rate });

      if (period === 'week') {
        const days = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
        const weekData = days.map((day, i) => {
          const dayDate = new Date(range.start);
          dayDate.setDate(range.start.getDate() + i);
          const dateStr = formatDate(dayDate);
          const dayRecord = res.find(r => r.date === dateStr);
          const todayStr = formatDate(new Date());
          return {
            day,
            count: dayRecord ? dayRecord.quantity : 0,
            active: dateStr === todayStr
          };
        });
        setChartData(weekData);
      } else {
        const weeksData = [];
        for (let i = 0; i < 5; i++) {
          const weekTotal = res.filter(r => {
            const d = new Date(r.date);
            const weekNum = Math.floor((d.getDate() - 1) / 7);
            return weekNum === i;
          }).reduce((acc, curr) => acc + curr.quantity, 0);
          weeksData.push({ day: `S${i + 1}`, count: weekTotal, active: false });
        }
        setChartData(weeksData);
      }

    } catch (error) {
      console.error('Error loading egg data:', error);
    }
  };

  const navigatePeriod = (direction: number) => {
    const newDate = new Date(currentDate);
    if (period === 'week') {
      newDate.setDate(currentDate.getDate() + (direction * 7));
    } else {
      newDate.setMonth(currentDate.getMonth() + direction);
    }
    setCurrentDate(newDate);
  };

  const formatDateRange = () => {
    if (period === 'week') {
      const range = getWeekRange(currentDate);
      return `Du ${range.start.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} au ${range.end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
    } else {
      return currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: primary }]} onPress={() => router.back()}>
          <ChevronLeft size={20} color='white' />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Production d'Œufs</Text>
        <TouchableOpacity style={[styles.plusBtn, { backgroundColor: primary }]} onPress={() => router.push('/oeufs/add' as any)}>
          <Plus size={20} color="white" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.periodSwitcher}>
          <TouchableOpacity
            style={[styles.periodBtn, period === 'week' && styles.periodBtnActive]}
            onPress={() => setPeriod('week')}
          >
            <Text style={[styles.periodLabel, period === 'week' && styles.periodLabelActive]}>Semaine</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.periodBtn, period === 'month' && styles.periodBtnActive]}
            onPress={() => setPeriod('month')}
          >
            <Text style={[styles.periodLabel, period === 'month' && styles.periodLabelActive]}>Mois</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.navigationRow}>
          <TouchableOpacity onPress={() => navigatePeriod(-1)}>
            <ChevronLeft size={24} color={primary} />
          </TouchableOpacity>
          <Text style={styles.dateLabel}>{formatDateRange()}</Text>
          <TouchableOpacity onPress={() => navigatePeriod(1)}>
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <ChevronLeft size={24} color={primary} />
            </View>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lotFilters} contentContainerStyle={{ gap: 10, paddingBottom: 5 }}>
          {lots.map(lot => (
            <TouchableOpacity
              key={lot.id}
              style={[styles.lotChip, selectedLot === lot.id.toString() && { backgroundColor: primary, borderColor: primary }]}
              onPress={() => setSelectedLot(lot.id.toString())}
            >
              <Text style={[styles.lotChipLabel, selectedLot === lot.id.toString() && { color: 'white' }]}>{lot.title}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Card style={styles.statsCard}>
          <View style={styles.statsHeader}>
            <View>
              <Text style={styles.statsTitle}>TOTAL {period === 'week' ? 'CETTE SEMAINE' : 'CE MOIS'}</Text>
              <View style={styles.statsMain}>
                <Text style={styles.statsValue}>{stats.total.toLocaleString()}</Text>
                <Text style={styles.statsUnit}>œufs</Text>
              </View>
            </View>
            {selectedLot !== 'all' && (
              <View style={styles.trendBadge}>
                <ArrowUpRight size={14} color={primary} />
                <Text style={styles.trendText}>{stats.rate.toFixed(1)}% de ponte</Text>
              </View>
            )}
          </View>

          <View style={styles.chartContainer}>
            {chartData.map((data, idx) => {
              const max = Math.max(...chartData.map(d => d.count), 1);
              const height = (data.count / max) * 120;
              return (
                <View key={idx} style={styles.chartCol}>
                  <View style={[styles.chartBar, { height: Math.max(height, 5), backgroundColor: data.active ? primary : '#DCFCE7' }]} />
                  <Text style={styles.chartDay}>{data.day}</Text>
                </View>
              );
            })}
          </View>
        </Card>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Enregistrements Quotidiens</Text>
        </View>

        {records.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Aucun enregistrement pour cette période.</Text>
          </View>
        ) : (
          records.map(record => {
            const dateObj = new Date(record.date);
            return (
              <TouchableOpacity key={record.id} style={styles.recordCard} onPress={() => router.push(`/oeufs/${record.id}` as any)}>
                <View style={styles.dateBox}>
                  <Text style={styles.dateMonth}>{dateObj.toLocaleDateString('fr-FR', { month: 'short' }).toUpperCase()}</Text>
                  <Text style={styles.dateDay}>{dateObj.getDate()}</Text>
                </View>
                <View style={styles.recordInfo}>
                  <View style={styles.recordHeader}>
                    <Text style={styles.recordTitle}>
                      {dateObj.toLocaleDateString('fr-FR', { weekday: 'long' })}
                    </Text>
                    <CheckCircle2 size={18} color="#22C55E" />
                  </View>
                  <View style={styles.recordDetails}>
                    <Text style={styles.recordSub}>{"Lot: "}<Text style={styles.recordValue}>{record.lot_title}</Text></Text>
                    <Text style={styles.recordSub}>{"Qte: "}<Text style={styles.recordValue}>{record.quantity}</Text></Text>
                  </View>
                </View>
                {/* <TouchableOpacity style={styles.editBtn}>
                  <Edit3 size={18} color="#94A3B8" />
                </TouchableOpacity> */}
              </TouchableOpacity>
            );
          })
        )}

        {/* <View style={styles.aiInsightCard}>
          <View style={styles.aiIconBox}>
            <LayoutDashboard size={20} color="#22C55E" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.aiTitle}>Analyses IA disponibles</Text>
            <Text style={styles.aiDesc}>{"Production stable. Pensez à vérifier la qualité de l'aliment si le taux baisse."}</Text>
          </View>
        </View> */}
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
  plusBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  periodSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 15,
  },
  periodBtn: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
  periodBtnActive: { backgroundColor: 'white', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2 },
  periodLabel: { fontSize: 14, fontWeight: '700', color: '#94A3B8' },
  periodLabelActive: { color: '#0F172A' },
  navigationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingHorizontal: 10 },
  dateLabel: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  lotFilters: { marginBottom: 20, flexGrow: 0 },
  lotChip: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: 'white',
  },
  lotChipLabel: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  statsCard: { padding: 24, borderRadius: 24, backgroundColor: 'white', elevation: 0, borderWidth: 1, borderColor: '#F1F5F9' },
  statsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 25 },
  statsTitle: { fontSize: 12, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  statsMain: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  statsValue: { fontSize: 32, fontWeight: '900', color: '#0F172A' },
  statsUnit: { fontSize: 16, fontWeight: '600', color: '#64748B' },
  trendBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F0FDF4', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  trendText: { fontSize: 13, fontWeight: '800', color: '#22C55E' },
  chartContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 140 },
  chartCol: { alignItems: 'center', flex: 1 },
  chartBar: { width: '80%', borderRadius: 8, marginBottom: 8 },
  chartDay: { fontSize: 12, fontWeight: '700', color: '#94A3B8' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 30, marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  emptyState: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#94A3B8', fontSize: 14, fontWeight: '600' },
  recordCard: {
    flexDirection: 'row', alignItems: 'center', gap: 15,
    backgroundColor: 'white', padding: 16, borderRadius: 20,
    marginBottom: 12, borderWidth: 1, borderColor: '#F1F5F9',
  },
  dateBox: { width: 55, height: 55, borderRadius: 14, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  dateMonth: { fontSize: 11, fontWeight: '900', color: '#94A3B8' },
  dateDay: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  recordInfo: { flex: 1, gap: 4 },
  recordHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recordTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', textTransform: 'capitalize' },
  recordDetails: { flexDirection: 'row', gap: 12 },
  recordSub: { fontSize: 12, color: '#64748B' },
  recordValue: { fontWeight: '800', color: '#334155' },
  editBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', position: 'absolute', right: 16, top: 16 },
  aiInsightCard: {
    flexDirection: 'row', gap: 15, alignItems: 'center',
    backgroundColor: '#F0FDF4', padding: 20, borderRadius: 24,
    marginTop: 20, borderWidth: 1, borderColor: '#DCFCE7',
  },
  aiIconBox: { width: 44, height: 44, borderRadius: 15, backgroundColor: 'white', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#DCFCE7' },
  aiTitle: { fontSize: 14, fontWeight: '800', color: '#166534' },
  aiDesc: { fontSize: 12, color: '#166534', opacity: 0.8, lineHeight: 18, marginTop: 2 },
});
