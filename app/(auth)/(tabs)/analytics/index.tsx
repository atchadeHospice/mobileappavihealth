import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useRouter, useFocusEffect, usePathname } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
    Platform,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator
} from 'react-native';
import {
    ChevronLeft,
    Wallet,
    TrendingUp,
    Calendar,
    Activity,
    Plus, Eye
} from 'lucide-react-native';

import { useLocalUser } from '@/hooks/useLocalUser';

type Batch = {
    id: string | number;
    title: string;
};

export default function AnalyticsScreen() {
    const primary = useColor('primary');
    const router = useRouter();
    const db = useSQLiteContext();
    const { localUser, loading: userLoading } = useLocalUser();

    const [selectedBatch, setSelectedBatch] = useState<string | number>('all');
    const [period, setPeriod] = useState<'week' | 'month'>('week');
    const [currentDate, setCurrentDate] = useState(new Date());

    const [batches, setBatches] = useState<Batch[]>([]);
    const [loading, setLoading] = useState(true);

    // Stats
    const [expensesStats, setExpensesStats] = useState({ total: 0 });
    const [salesStats, setSalesStats] = useState({ total: 0 });
    const [mortalityStats, setMortalityStats] = useState({ totalDead: 0, currentLiving: 0 });

    // Charts Data
    const [expensesChart, setExpensesChart] = useState<any[]>([]);
    const [salesChart, setSalesChart] = useState<any[]>([]);
    const [deadChart, setDeadChart] = useState<any[]>([]);
    const [livingChart, setLivingChart] = useState<any[]>([]);

    useEffect(() => {
        if (localUser) {
            loadBatches(localUser.userId);
        }
    }, [localUser]);

    useFocusEffect(
        useCallback(() => {
            if (localUser) {
                loadData(localUser.userId);
            }
        }, [selectedBatch, period, currentDate, localUser])
    );

    const loadBatches = async (userId: string) => {
        try {
            const res = await db.getAllAsync<Batch>('SELECT id, title FROM batches WHERE userId = ?', [userId]);
            setBatches(res);
        } catch (error) {
            console.error('loadBatches error:', error);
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

    const formatDate = (date: Date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    const loadData = async (userId: string) => {
        setLoading(true);
        try {
            const range = period === 'week' ? getWeekRange(currentDate) : getMonthRange(currentDate);
            const startStr = formatDate(range.start);
            const endStr = formatDate(range.end);
            const todayStr = formatDate(new Date());

            // NOTE: batchId est le bon nom dans expenses / sales / mortality
            // Pour filtrer sur batches on utilise "id" (pas batchId)
            const batchFilter = selectedBatch !== 'all' ? Number(selectedBatch) : null;

            const batchSqlFilter = batchFilter !== null ? `AND batchId = ?` : '';
            const batchInitSqlFilter = batchFilter !== null ? `AND id = ?` : '';

            const buildParams = (base: any[]) =>
                batchFilter !== null ? [...base, batchFilter] : base;

            const [expensesRes, salesRes, mortRes] = await Promise.all([
                db.getAllAsync<any>(
                    `SELECT date, amount FROM expenses WHERE date BETWEEN ? AND ? AND userId = ? ${batchSqlFilter}`,
                    buildParams([startStr, endStr, userId])
                ),
                db.getAllAsync<any>(
                    `SELECT date, (price * quantity) as amount FROM sales WHERE date BETWEEN ? AND ? AND userId = ? ${batchSqlFilter}`,
                    buildParams([startStr, endStr, userId])
                ),
                db.getAllAsync<any>(
                    `SELECT date, quantity FROM mortality WHERE date BETWEEN ? AND ? AND userId = ? ${batchSqlFilter}`,
                    buildParams([startStr, endStr, userId])
                ),
            ]);

            // Historique COMPLET des morts et ventes (toutes dates) pour courbe des vivants
            const [mortAllHistory, salesQtyAllHistory] = await Promise.all([
                db.getAllAsync<any>(
                    `SELECT date, quantity FROM mortality WHERE userId = ? ${batchSqlFilter}`,
                    buildParams([userId])
                ),
                db.getAllAsync<any>(
                    `SELECT date, quantity FROM sales WHERE userId = ? ${batchSqlFilter}`,
                    buildParams([userId])
                ),
            ]);

            // Fonction: somme cumulée jusqu'à une date donnée (incluse)
            const cumUntil = (records: any[], valueKey: string, untilDateStr: string): number =>
                records
                    .filter(r => r.date <= untilDateStr)
                    .reduce((sum, r) => sum + (r[valueKey] || 0), 0);

            // Totaux all-time pour calculer le nombre de vivants
            const initRes = await db.getFirstAsync<any>(
                `SELECT SUM(initialQuantity) as totalInit FROM batches WHERE userId = ? ${batchInitSqlFilter}`,
                batchFilter !== null ? [userId, batchFilter] : [userId]
            );

            const totalInit = initRes?.totalInit || 0;

            // Vivants aujourd'hui = init - tout ce qui est mort - tout ce qui est vendu
            const totalMortAllTime = cumUntil(mortAllHistory, 'quantity', formatDate(new Date()));
            const totalSalesAllTime = cumUntil(salesQtyAllHistory, 'quantity', formatDate(new Date()));
            const currentLiving = Math.max(0, totalInit - totalMortAllTime - totalSalesAllTime);

            // Totaux sur la période
            const totalExpenses = expensesRes.reduce((acc: number, curr: any) => acc + (curr.amount || 0), 0);
            const totalSales = salesRes.reduce((acc: number, curr: any) => acc + (curr.amount || 0), 0);
            const totalDead = mortRes.reduce((acc: number, curr: any) => acc + (curr.quantity || 0), 0);

            setExpensesStats({ total: totalExpenses });
            setSalesStats({ total: totalSales });
            setMortalityStats({ totalDead, currentLiving });

            // Construire les données de graphiques
            const buildChart = (records: any[], valueKey: string) => {
                if (period === 'week') {
                    const days = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
                    return days.map((day, i) => {
                        const dayDate = new Date(range.start);
                        dayDate.setDate(range.start.getDate() + i);
                        const dateStr = formatDate(dayDate);
                        const total = records
                            .filter(r => r.date === dateStr)
                            .reduce((sum, r) => sum + (r[valueKey] || 0), 0);
                        return { day, value: total, active: dateStr === todayStr };
                    });
                } else {
                    return [0, 1, 2, 3, 4].map(i => {
                        const total = records
                            .filter(r => {
                                const d = new Date(r.date);
                                return Math.floor((d.getDate() - 1) / 7) === i;
                            })
                            .reduce((sum, r) => sum + (r[valueKey] || 0), 0);
                        return { day: `S${i + 1}`, value: total, active: false };
                    });
                }
            };

            setExpensesChart(buildChart(expensesRes, 'amount'));
            setSalesChart(buildChart(salesRes, 'amount'));
            setDeadChart(buildChart(mortRes, 'quantity'));

            // Graphique vivants : calcul cumulatif JOUR PAR JOUR
            if (period === 'week') {
                const days = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
                const livingData = days.map((day, i) => {
                    const dayDate = new Date(range.start);
                    dayDate.setDate(range.start.getDate() + i);
                    const dateStr = formatDate(dayDate);
                    // Vivants ce jour = init - cumul morts jusqu'à ce jour - cumul vendus jusqu'à ce jour
                    const mortCum = cumUntil(mortAllHistory, 'quantity', dateStr);
                    const salesCum = cumUntil(salesQtyAllHistory, 'quantity', dateStr);
                    const living = Math.max(0, totalInit - mortCum - salesCum);
                    return { day, value: living, active: dateStr === todayStr };
                });
                setLivingChart(livingData);
            } else {
                // Par semaine du mois : on prend le dernier jour de chaque semaine
                const weeksData = [0, 1, 2, 3, 4].map(i => {
                    // Dernier jour de la semaine i dans ce mois
                    const lastDay = new Date(range.start);
                    lastDay.setDate(range.start.getDate() + (i + 1) * 7 - 1);
                    // Ne pas dépasser la fin du mois
                    const capDate = lastDay > range.end ? range.end : lastDay;
                    const dateStr = formatDate(capDate);
                    const mortCum = cumUntil(mortAllHistory, 'quantity', dateStr);
                    const salesCum = cumUntil(salesQtyAllHistory, 'quantity', dateStr);
                    const living = Math.max(0, totalInit - mortCum - salesCum);
                    return { day: `S${i + 1}`, value: living, active: false };
                });
                setLivingChart(weeksData);
            }

        } catch (error) {
            console.error('[Analytics] Erreur chargement:', error);
        } finally {
            setLoading(false);
        }
    };

    const navigatePeriod = (direction: number) => {
        const newDate = new Date(currentDate);
        if (period === 'week') {
            newDate.setDate(currentDate.getDate() + direction * 7);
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

    const formatVal = (val: number) => {
        if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M';
        if (val >= 1000) return (val / 1000).toFixed(1) + 'k';
        return Math.round(val).toString();
    };

    if (userLoading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={primary} />
            </View>
        );
    }

    // Composant de graphique en barres réutilisable
    const BarChart = ({ data, barColor, emptyColor }: { data: any[], barColor: string, emptyColor: string }) => {
        const max = Math.max(...data.map(d => d.value), 1);
        return (
            <View style={styles.chartContainer}>
                {data.map((item, idx) => {
                    const h = Math.max((item.value / max) * 120, item.value > 0 ? 5 : 0);
                    return (
                        <View key={idx} style={styles.chartCol}>
                            <Text style={styles.chartDataLabel}>{formatVal(item.value)}</Text>
                            <View style={[styles.chartBar, {
                                height: Math.max(h, 5),
                                backgroundColor: item.active ? barColor : emptyColor
                            }]} />
                            <Text style={styles.chartDay}>{item.day}</Text>
                        </View>
                    );
                })}
            </View>
        );
    };

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={[styles.backBtn, { backgroundColor: primary }]} onPress={() => router.back()}>
                    <ChevronLeft size={20} color='white' />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Analyses</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* Période Switcher */}
                <View style={styles.periodSwitcher}>
                    {(['week', 'month'] as const).map(p => (
                        <TouchableOpacity
                            key={p}
                            style={[styles.periodBtn, period === p && styles.periodBtnActive]}
                            onPress={() => setPeriod(p)}
                        >
                            <Text style={[styles.periodLabel, period === p && styles.periodLabelActive]}>
                                {p === 'week' ? 'Semaine' : 'Mois'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Navigation Temporelle */}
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

                {/* Filtre Lots */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lotFilters} contentContainerStyle={{ gap: 10, paddingBottom: 5 }}>
                    <TouchableOpacity
                        style={[styles.lotChip, selectedBatch === 'all' && { backgroundColor: primary, borderColor: primary }]}
                        onPress={() => setSelectedBatch('all')}
                    >
                        <Text style={[styles.lotChipLabel, selectedBatch === 'all' && { color: 'white' }]}>Tous les Lots</Text>
                    </TouchableOpacity>
                    {batches.map(lot => (
                        <TouchableOpacity
                            key={lot.id}
                            style={[styles.lotChip, selectedBatch === lot.id.toString() && { backgroundColor: primary, borderColor: primary }]}
                            onPress={() => setSelectedBatch(lot.id.toString())}
                        >
                            <Text style={[styles.lotChipLabel, selectedBatch === lot.id.toString() && { color: 'white' }]}>{lot.title}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                {loading ? (
                    <View style={styles.loadingBox}>
                        <ActivityIndicator size="large" color={primary} />
                    </View>
                ) : (
                    <View style={styles.chartsContainerWrapper}>

                        {/* ── DÉPENSES ── */}
                        <Card style={styles.statsCard}>
                            <View style={styles.statsHeader}>
                                <Wallet size={22} color="#EF4444" />
                                <View style={{ flex: 1, marginLeft: 12 }}>
                                    <Text style={styles.statsTitle}>DÉPENSES {period === 'week' ? 'CETTE SEMAINE' : 'CE MOIS'}</Text>
                                    <Text style={styles.statsValue}>{expensesStats.total.toLocaleString()} F</Text>
                                </View>
                                <View style={styles.headerActions}>
                                    <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/depenses')}>
                                        <Eye size={18} color="#64748B" />
                                    </TouchableOpacity>
                                    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#FEE2E2' }]} onPress={() => router.push('/depenses/add')}>
                                        <Plus size={18} color="#EF4444" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                            <BarChart data={expensesChart} barColor="#EF4444" emptyColor="#FEE2E2" />
                        </Card>

                        {/* ── REVENUS ── */}
                        <Card style={styles.statsCard}>
                            <View style={styles.statsHeader}>
                                <TrendingUp size={22} color="#22C55E" />
                                <View style={{ flex: 1, marginLeft: 12 }}>
                                    <Text style={styles.statsTitle}>REVENUS {period === 'week' ? 'CETTE SEMAINE' : 'CE MOIS'}</Text>
                                    <Text style={styles.statsValue}>{salesStats.total.toLocaleString()} F</Text>
                                </View>
                                <View style={styles.headerActions}>
                                    <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/sales-history')}>
                                        <Eye size={18} color="#64748B" />
                                    </TouchableOpacity>
                                    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#DCFCE7' }]} onPress={() => router.push('/lots/record-sale')}>
                                        <Plus size={18} color="#22C55E" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                            <BarChart data={salesChart} barColor="#22C55E" emptyColor="#DCFCE7" />
                        </Card>

                        {/* ── MORTALITÉ (Morts) ── */}
                        <Card style={styles.statsCard}>
                            <View style={styles.statsHeader}>
                                <Activity size={22} color="#EF4444" />
                                <View style={{ flex: 1, marginLeft: 12 }}>
                                    <Text style={styles.statsTitle}>MORTALITÉ (Morts)</Text>
                                    <Text style={styles.statsValue}>{mortalityStats.totalDead.toLocaleString()} <Text style={styles.statsUnit}>pertes</Text></Text>
                                </View>
                                <View style={styles.headerActions}>
                                    <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/mortality-history')}>
                                        <Eye size={18} color="#64748B" />
                                    </TouchableOpacity>
                                    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#FEE2E2' }]} onPress={() => router.push('/lots/report-mortality')}>
                                        <Plus size={18} color="#EF4444" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                            <BarChart data={deadChart} barColor="#EF4444" emptyColor="#FEE2E2" />
                        </Card>

                        {/* ── VIVANTS (Restants) ── */}
                        <Card style={styles.statsCard}>
                            <View style={styles.statsHeader}>
                                <Calendar size={22} color="#3B82F6" />
                                <View style={{ flex: 1, marginLeft: 12 }}>
                                    <Text style={styles.statsTitle}>EFFECTIF VIVANT ACTUEL</Text>
                                    <Text style={styles.statsValue}>{mortalityStats.currentLiving.toLocaleString()} <Text style={styles.statsUnit}>oiseaux</Text></Text>
                                </View>
                                <View style={styles.headerActions}>
                                    <TouchableOpacity style={styles.actionBtn} onPress={() => router.push('/lots')}>
                                        <Eye size={18} color="#64748B" />
                                    </TouchableOpacity>
                                    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#DBEAFE' }]} onPress={() => router.push('/add-lot')}>
                                        <Plus size={18} color="#3B82F6" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                            <BarChart data={livingChart} barColor="#3B82F6" emptyColor="#DBEAFE" />
                        </Card>

                    </View>
                )}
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
        justifyContent: 'center', alignItems: 'center',
    },
    headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
    scrollContent: { padding: 20, paddingBottom: 12 },
    periodSwitcher: {
        flexDirection: 'row',
        backgroundColor: '#F1F5F9',
        borderRadius: 14,
        padding: 4,
        marginBottom: 15,
    },
    periodBtn: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
    periodBtnActive: {
        backgroundColor: 'white', elevation: 2,
        shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1, shadowRadius: 2
    },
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

    loadingBox: { padding: 40, alignItems: 'center', justifyContent: 'center' },
    chartsContainerWrapper: { gap: 20 },

    statsCard: { padding: 20, borderRadius: 24, backgroundColor: 'white', elevation: 0, borderWidth: 1, borderColor: '#F1F5F9' },
    statsHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
    headerActions: { flexDirection: 'row', gap: 8 },
    actionBtn: {
        width: 36, height: 36, borderRadius: 10,
        backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center'
    },
    statsTitle: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 0.8 },
    statsValue: { fontSize: 22, fontWeight: '900', color: '#0F172A', marginTop: 2 },
    statsUnit: { fontSize: 14, fontWeight: '600', color: '#64748B' },

    chartContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 155 },
    chartCol: { alignItems: 'center', flex: 1 },
    chartBar: { width: '75%', borderRadius: 8, marginBottom: 8 },
    chartDay: { fontSize: 12, fontWeight: '700', color: '#94A3B8' },
    chartDataLabel: { fontSize: 10, fontWeight: '800', color: '#CBD5E1', marginBottom: 4 }
});
