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
    Alert,
    ActivityIndicator,
    KeyboardAvoidingView
} from 'react-native';
import {
    ChevronLeft,
    Trash2,
    Calendar,
    Clock,
    User,
    Info,
    CheckCircle2,
    AlertCircle
} from 'lucide-react-native';
import { useLocalUser } from '@/hooks/useLocalUser';
import { formatDisplayDate } from '@/utils/date';

const TaskDetailScreen = () => {
    const { id } = useLocalSearchParams();
    const primary = useColor('primary');
    const router = useRouter();
    const db = useSQLiteContext();
    const { localUser, loading: userLoading } = useLocalUser();

    const [task, setTask] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (localUser) {
            loadData(localUser.userId);
        }
    }, [id, localUser]);

    const loadData = async (userId: string) => {
        try {
            setLoading(true);
            const res: any = await db.getFirstAsync(`
                SELECT t.*, u.name as assigneeName, c.name as creatorName 
                FROM tasks t 
                LEFT JOIN users u ON t.assigneeId = u.userId 
                LEFT JOIN users c ON t.creatorId = c.userId 
                WHERE t.id = ? AND (t.creatorId = ? OR t.assigneeId = ?)
            `, [id as string, userId, userId]);

            if (res) {
                setTask(res);
            }
        } catch (error) {
            console.error('Error loading task details:', error);
        } finally {
            setLoading(false);
        }
    };

    const updateStatus = async (newStatus: 'done' | 'pending' | 'missed') => {
        try {
            await db.runAsync('UPDATE tasks SET status = ? WHERE id = ?', [newStatus, id as string]);
            loadData(localUser!.userId);
        } catch (e) {
            console.error('Error updating status:', e);
        }
    };

    const handleDelete = async () => {
        Alert.alert(
            'Supprimer',
            'Voulez-vous vraiment supprimer cette tâche ?',
            [
                { text: 'Annuler', style: 'cancel' },
                {
                    text: 'Supprimer',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await db.runAsync('DELETE FROM tasks WHERE id = ?', [id as string]);
                            router.back();
                        } catch (e) {
                            console.error('Error deleting task:', e);
                        }
                    }
                }
            ]
        );
    };

    if (loading || userLoading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={primary} />
            </View>
        );
    }

    if (!task) return null;

    const statusColors: any = {
        pending: { bg: '#FEF3C7', text: '#D97706', label: 'En cours', icon: <Clock size={16} color="#D97706" /> },
        done: { bg: '#DCFCE7', text: '#15803d', label: 'Terminée', icon: <CheckCircle2 size={16} color="#15803d" /> },
        missed: { bg: '#FEE2E2', text: '#B91C1C', label: 'Ratée', icon: <AlertCircle size={16} color="#B91C1C" /> },
    };

    const currentStatus = statusColors[task.status] || statusColors.pending;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <ChevronLeft size={20} color="#0F172A" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Détails de Tâche</Text>
                <TouchableOpacity style={styles.deleteHeaderBtn} onPress={handleDelete}>
                    <Trash2 size={20} color="#EF4444" />
                </TouchableOpacity>
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <Card style={styles.heroCard}>
                        <View style={[styles.statusBadge, { backgroundColor: currentStatus.bg }]}>
                            {currentStatus.icon}
                            <Text style={[styles.statusText, { color: currentStatus.text }]}>{currentStatus.label}</Text>
                        </View>
                        <Text style={styles.heroTitle}>{task.title}</Text>
                        <Text style={styles.heroDate}>{formatDisplayDate(task.date)} à {task.time}</Text>
                    </Card>

                    <View style={styles.section}>
                        <Text style={styles.sectionLabel}>ASSIGNATION</Text>
                        <Card style={styles.infoCard}>
                            <View style={styles.infoRow}>
                                <View style={styles.iconBox}>
                                    <User size={20} color="#64748B" />
                                </View>
                                <View>
                                    <Text style={styles.infoLabelText}>Responsable</Text>
                                    <Text style={styles.infoValueText}>
                                        {localUser?.userId === task.assigneeId ? 'Moi-même' : task.assigneeName || 'Utilisateur inconnu'}
                                    </Text>
                                </View>
                            </View>
                            <View style={[styles.infoRow, { marginTop: 16 }]}>
                                <View style={styles.iconBox}>
                                    <Info size={20} color="#64748B" />
                                </View>
                                <View>
                                    <Text style={styles.infoLabelText}>Créé par</Text>
                                    <Text style={styles.infoValueText}>{task.creatorName || 'Administrateur'}</Text>
                                </View>
                            </View>
                        </Card>
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionLabel}>DESCRIPTION</Text>
                        <Card style={styles.descCard}>
                            <Text style={styles.descText}>{task.description || 'Aucune description fournie.'}</Text>
                        </Card>
                    </View>

                    <View style={styles.actionSection}>
                        {task.status !== 'done' && (
                            <TouchableOpacity
                                style={[styles.mainActionBtn, { backgroundColor: primary }]}
                                onPress={() => updateStatus('done')}
                            >
                                <CheckCircle2 size={22} color="white" />
                                <Text style={styles.mainActionBtnText}>VALIDER LE TRAVAIL</Text>
                            </TouchableOpacity>
                        )}

                        {task.status === 'done' && (
                            <TouchableOpacity
                                style={[styles.mainActionBtn, { backgroundColor: '#F1F5F9' }]}
                                onPress={() => updateStatus('pending')}
                            >
                                <Clock size={22} color="#64748B" />
                                <Text style={[styles.mainActionBtnText, { color: '#64748B' }]}>REMETTRE EN COURS</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <View style={{ height: 40 }} />
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' },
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
    backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
    headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
    deleteHeaderBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
    content: { padding: 20 },
    heroCard: { padding: 24, borderRadius: 20, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 24, elevation: 0, shadowOpacity: 0 },
    statusBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, marginBottom: 16 },
    statusText: { fontSize: 12, fontWeight: '900', letterSpacing: 0.4 },
    heroTitle: { fontSize: 22, fontWeight: '900', color: '#0F172A', marginBottom: 6 },
    heroDate: { fontSize: 14, color: '#94A3B8', fontWeight: '700' },
    section: { marginBottom: 24 },
    sectionLabel: { fontSize: 11, fontWeight: '900', color: '#94A3B8', letterSpacing: 1, marginBottom: 12, marginLeft: 4 },
    infoCard: { padding: 20, borderRadius: 20, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', elevation: 0, shadowOpacity: 0 },
    infoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    iconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center' },
    infoLabelText: { fontSize: 12, color: '#94A3B8', fontWeight: '700', marginBottom: 2 },
    infoValueText: { fontSize: 15, fontWeight: '800', color: '#334155' },
    descCard: { padding: 20, borderRadius: 20, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', elevation: 0, shadowOpacity: 0 },
    descText: { fontSize: 15, color: '#64748B', lineHeight: 24, fontWeight: '500' },
    actionSection: { marginTop: 8 },
    mainActionBtn: { height: 60, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, elevation: 0, shadowOpacity: 0 },
    mainActionBtnText: { fontSize: 16, fontWeight: '900', color: 'white' },
});

export default TaskDetailScreen;
