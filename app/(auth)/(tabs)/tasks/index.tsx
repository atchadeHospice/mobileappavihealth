import React, { useState, useCallback, useMemo } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { View } from '@/components/ui/view';
import { useColor } from '@/hooks/useColor';
import { useRouter, useFocusEffect } from 'expo-router';
import {
    FlatList,
    Platform,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Dimensions,
    ScrollView,
} from 'react-native';
import {
    Plus,
    ChevronLeft,
    Calendar as CalendarIcon,
    CheckCircle2,
    Clock,
    User,
    AlertCircle,
    ClipboardList,
    ChevronRight,
    Filter
} from 'lucide-react-native';
import { useLocalUser } from '@/hooks/useLocalUser';
import { formatDisplayDate } from '@/utils/date';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function TasksScreen() {
    const primary = useColor('primary');
    const router = useRouter();
    const db = useSQLiteContext();
    const { localUser, loading: userLoading } = useLocalUser();

    const [isLoading, setIsLoading] = useState(true);
    const [tasks, setTasks] = useState<any[]>([]);
    const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');

    const loadTasks = useCallback(async (userId: string) => {
        try {
            setIsLoading(true);
            // On récupère les tâches où l'utilisateur est soit créateur soit assigné
            const res: any[] = await db.getAllAsync(
                'SELECT t.*, u.name as assigneeName, c.name as creatorName ' +
                'FROM tasks t ' +
                'LEFT JOIN users u ON t.assigneeId = u.userId ' +
                'LEFT JOIN users c ON t.creatorId = c.userId ' +
                'WHERE t.creatorId = ? OR t.assigneeId = ? ' +
                'ORDER BY t.date DESC, t.time DESC',
                [userId, userId]
            );
            setTasks(res);
        } catch (error) {
            console.error('[Tasks] Erreur chargement tâches:', error);
        } finally {
            setIsLoading(false);
        }
    }, [db]);

    useFocusEffect(
        useCallback(() => {
            if (localUser) {
                loadTasks(localUser.userId);
            }
        }, [localUser, loadTasks])
    );

    const filteredTasks = useMemo(() => {
        if (filter === 'all') return tasks;
        return tasks.filter(t => t.status === filter);
    }, [tasks, filter]);

    const renderTaskItem = ({ item }: { item: any }) => {
        const isAssignee = localUser?.userId === item.assigneeId;
        const isCreator = localUser?.userId === item.creatorId;

        const statusColors: any = {
            pending: { bg: '#FEF3C7', text: '#D97706', icon: <Clock size={14} color="#D97706" /> },
            done: { bg: '#DCFCE7', text: '#15803d', icon: <CheckCircle2 size={14} color="#15803d" /> },
            missed: { bg: '#FEE2E2', text: '#B91C1C', icon: <AlertCircle size={14} color="#B91C1C" /> },
        };

        const statusStyle = statusColors[item.status] || statusColors.pending;

        return (
            <TouchableOpacity
                style={styles.taskCardWrapper}
                onPress={() => router.push(`/tasks/${item.id}`)}
            >
                <Card style={styles.taskCard}>
                    <View style={styles.taskHeader}>
                        <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                            {statusStyle.icon}
                            <Text style={[styles.statusText, { color: statusStyle.text }]}>
                                {item.status.toUpperCase()}
                            </Text>
                        </View>
                        <Text style={styles.taskDate}>{formatDisplayDate(item.date)}</Text>
                    </View>

                    <Text style={styles.taskTitle}>{item.title}</Text>
                    <Text style={styles.taskDesc} numberOfLines={2}>{item.description}</Text>

                    <View style={styles.taskFooter}>
                        <View style={styles.footerInfo}>
                            <User size={14} color="#94A3B8" />
                            <Text style={styles.footerLabel}>
                                {isAssignee ? `Pour moi` : `Assigné à ${item.assigneeName || 'Inconnu'}`}
                            </Text>
                        </View>
                        <View style={styles.footerInfo}>
                            <Clock size={14} color="#94A3B8" />
                            <Text style={styles.footerLabel}>{item.time}</Text>
                        </View>
                    </View>
                </Card>
            </TouchableOpacity>
        );
    };

    if (userLoading || isLoading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={primary} />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <ChevronLeft size={20} color="#0F172A" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Planificateur</Text>
                <TouchableOpacity
                    style={[styles.addBtn, { backgroundColor: primary }]}
                    onPress={() => router.push('/tasks/add')}
                >
                    <Plus size={24} color="white" />
                </TouchableOpacity>
            </View>

            <View style={styles.filterSection}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                    {(['all', 'pending', 'done'] as const).map((f) => (
                        <TouchableOpacity
                            key={f}
                            style={[
                                styles.filterTab,
                                filter === f && { backgroundColor: primary, borderColor: primary }
                            ]}
                            onPress={() => setFilter(f)}
                        >
                            <Text style={[
                                styles.filterTabText,
                                filter === f && { color: 'white' }
                            ]}>
                                {f === 'all' ? 'Toutes' : f === 'pending' ? 'En cours' : 'Terminées'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>

            {filteredTasks.length === 0 ? (
                <View style={styles.emptyState}>
                    <ClipboardList size={64} color="#E2E8F0" />
                    <Text style={styles.emptyTitle}>Aucune tâche</Text>
                    <Text style={styles.emptySubtitle}>Commencez par planifier une tâche pour votre équipe.</Text>
                    <TouchableOpacity
                        style={[styles.emptyBtn, { backgroundColor: primary }]}
                        onPress={() => router.push('/tasks/add')}
                    >
                        <Text style={styles.emptyBtnText}>Créer une tâche</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <FlatList
                    data={filteredTasks}
                    renderItem={renderTaskItem}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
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
    },
    backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
    headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
    addBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8 },
    filterSection: { paddingVertical: 16, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    filterRow: { paddingHorizontal: 24, gap: 12 },
    filterTab: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
    filterTabText: { fontSize: 13, fontWeight: '800', color: '#64748B' },
    listContent: { padding: 20, paddingBottom: 40 },
    taskCardWrapper: { marginBottom: 16 },
    taskCard: { padding: 20, borderRadius: 24, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', gap: 12, elevation: 0 },
    taskHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    statusText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
    taskDate: { fontSize: 12, color: '#94A3B8', fontWeight: '700' },
    taskTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
    taskDesc: { fontSize: 14, color: '#64748B', lineHeight: 20, fontWeight: '500' },
    taskFooter: { flexDirection: 'row', gap: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#FFFFFF' },
    footerInfo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    footerLabel: { fontSize: 12, color: '#94A3B8', fontWeight: '700' },
    emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, gap: 12 },
    emptyTitle: { fontSize: 20, fontWeight: '900', color: '#0F172A', marginTop: 12 },
    emptySubtitle: { fontSize: 14, color: '#64748B', textAlign: 'center', lineHeight: 22, fontWeight: '500' },
    emptyBtn: { marginTop: 12, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16 },
    emptyBtnText: { color: 'white', fontWeight: '900', fontSize: 15 },
});
