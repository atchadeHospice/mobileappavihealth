import React, { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useConvex } from 'convex/react';
import { api } from '@/convex/_generated/api';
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
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView
} from 'react-native';
import {
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    User,
    Calendar,
    Clock,
    Layout,
    FileText,
    Sparkles
} from 'lucide-react-native';
import { useLocalUser } from '@/hooks/useLocalUser';

const MAX_WIDTH = 800;

export default function AddTaskScreen() {
    const primary = useColor('primary');
    const router = useRouter();
    const convex = useConvex();
    const db = useSQLiteContext();
    const { localUser, loading: userLoading } = useLocalUser();

    const [currentStep, setCurrentStep] = useState(1);
    const [teamMembers, setTeamMembers] = useState<any[]>([]);
    const [loadingMembers, setLoadingMembers] = useState(true);

    // Form State
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [assigneeId, setAssigneeId] = useState('');
    const [date, setDate] = useState(new Date());
    const [time, setTime] = useState('08:00');

    useEffect(() => {
        if (localUser) {
            loadTeamMembers();
        }
    }, [localUser]);

    const loadTeamMembers = async () => {
        try {
            setLoadingMembers(true);
            // On récupère l'équipe depuis Convex pour avoir les infos les plus fraîches
            // car la table team locale n'est peut-être pas complète
            const members = await convex.query(api.teams.getMyTeam, {});

            // On persiste les membres localement pour que les joins fonctionnent
            for (const m of members) {
                const uid = m._id || m.userId;
                if (uid) {
                    await db.runAsync(
                        'INSERT OR IGNORE INTO users (userId, name, email) VALUES (?, ?, ?)',
                        [uid, m.name || 'Collaborateur', m.email || '']
                    );
                    // On met à jour le nom si déjà présent mais incomplet (Inconnu)
                    await db.runAsync(
                        'UPDATE users SET name = ? WHERE userId = ? AND (name = "" OR name IS NULL OR name = "Éleveur" OR name = "Collaborateur")',
                        [m.name || 'Collaborateur', uid]
                    );
                }
            }

            const options = members.map((m: any) => ({
                label: m.name || m.email,
                value: m._id || m.userId
            }));

            // S'ajouter soi-même par défaut
            options.unshift({ label: 'Moi-même', value: localUser?.userId });
            setTeamMembers(options);
            if (options.length > 0) setAssigneeId(options[0].value);
        } catch (error) {
            console.error('[AddTask] Erreur chargement équipe:', error);
            // Fallback local
            const localUsers = await db.getAllAsync('SELECT userId, name, email FROM users');
            const localOptions = localUsers.map((u: any) => ({
                label: u.name || u.email,
                value: u.userId
            }));
            setTeamMembers(localOptions);
            if (localOptions.length > 0) setAssigneeId(localOptions[0].value);
        } finally {
            setLoadingMembers(false);
        }
    };

    const handleNext = () => {
        if (currentStep === 1) {
            if (!title.trim() || !description.trim()) {
                Alert.alert('Champs requis', 'Veuillez remplir le titre et la description.');
                return;
            }
        }
        if (currentStep < 3) setCurrentStep(currentStep + 1);
    };

    const handlePrev = () => {
        if (currentStep > 1) setCurrentStep(currentStep - 1);
    };

    const handleSave = async () => {
        if (!localUser) return;

        try {
            const taskData = {
                userId: localUser.userId,
                creatorId: localUser.userId,
                assigneeId: assigneeId,
                title: title,
                description: description,
                date: formatLocalISO(date),
                time: time,
                status: 'pending',
                observations: '',
                createdAt: Date.now(),
            };

            await db.runAsync(
                'INSERT INTO tasks (userId, creatorId, assigneeId, title, description, date, time, status, observations, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    taskData.userId,
                    taskData.creatorId,
                    taskData.assigneeId,
                    taskData.title,
                    taskData.description,
                    taskData.date,
                    taskData.time,
                    taskData.status,
                    taskData.observations,
                    taskData.createdAt
                ]
            );

            Alert.alert('Succès', 'Tâche planifiée avec succès !');
            router.replace('/tasks');
        } catch (error) {
            console.error('[AddTask] Erreur sauvegarde:', error);
            Alert.alert('Erreur', 'Impossible de planifier la tâche.');
        }
    };

    const renderStepper = () => {
        const steps = [
            { id: 1, label: 'Détails', icon: Layout },
            { id: 2, label: 'Assigné', icon: User },
            { id: 3, label: 'Horaire', icon: Calendar },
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
                                <s.icon size={16} color={currentStep >= s.id ? 'white' : '#94A3B8'} />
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
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.container}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <ChevronLeft size={20} color="#0F172A" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Nouvelle Tâche</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.maxContainer}>
                    {renderStepper()}

                    <Card style={styles.formCard}>
                        {currentStep === 1 && (
                            <View style={styles.stepContent}>
                                <View style={[styles.sectionIcon, { backgroundColor: '#EFF6FF' }]}>
                                    <Layout size={24} color="#3B82F6" />
                                </View>
                                <Text style={styles.stepTitle}>Quelles sont les consignes ?</Text>
                                <Text style={styles.stepSub}>Décrivez précisément le travail à effectuer.</Text>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Titre court</Text>
                                    <Input
                                        placeholder="ex: Nettoyage bâtiment A"
                                        value={title}
                                        onChangeText={setTitle}
                                        variant="filled"
                                    />
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Instructions détaillées</Text>
                                    <Input
                                        placeholder="Décrivez les étapes du travail..."
                                        value={description}
                                        onChangeText={setDescription}
                                        type="textarea"
                                        rows={4}
                                        variant="filled"
                                    />
                                </View>
                            </View>
                        )}

                        {currentStep === 2 && (
                            <View style={styles.stepContent}>
                                <View style={[styles.sectionIcon, { backgroundColor: '#F0FDF4' }]}>
                                    <User size={24} color="#22C55E" />
                                </View>
                                <Text style={styles.stepTitle}>Qui s'en occupe ?</Text>
                                <Text style={styles.stepSub}>Sélectionnez le membre de l'équipe responsable.</Text>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Responsable de la tâche</Text>
                                    {loadingMembers ? (
                                        <ActivityIndicator color={primary} />
                                    ) : (
                                        <Picker
                                            options={teamMembers}
                                            value={assigneeId}
                                            onValueChange={setAssigneeId}
                                            variant="filled"
                                        />
                                    )}
                                </View>

                                <View style={styles.infoBox}>
                                    <Sparkles size={16} color={primary} />
                                    <Text style={styles.infoText}>
                                        Cette tâche apparaîtra uniquement dans le planning de la personne choisie.
                                    </Text>
                                </View>
                            </View>
                        )}

                        {currentStep === 3 && (
                            <View style={styles.stepContent}>
                                <View style={[styles.sectionIcon, { backgroundColor: '#FFF7ED' }]}>
                                    <Calendar size={24} color="#F59E0B" />
                                </View>
                                <Text style={styles.stepTitle}>Quand l'exécuter ?</Text>
                                <Text style={styles.stepSub}>Définissez le jour et l'heure prévus.</Text>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Date prévue</Text>
                                    <DatePicker
                                        value={date}
                                        onChange={d => d && setDate(d)}
                                        variant="filled"
                                    />
                                </View>

                                <View style={styles.inputGroup}>
                                    <Text style={styles.label}>Heure prévue (HH:mm)</Text>
                                    <Input
                                        placeholder="08:00"
                                        value={time}
                                        onChangeText={setTime}
                                        variant="filled"
                                        icon={Clock}
                                    />
                                </View>

                                <View style={styles.summaryBox}>
                                    <Text style={styles.summaryTitle}>Résumé du planning</Text>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Pour:</Text>
                                        <Text style={styles.summaryVal}>{teamMembers.find(t => t.value === assigneeId)?.label}</Text>
                                    </View>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Le:</Text>
                                        <Text style={styles.summaryVal}>{date.toLocaleDateString()} à {time}</Text>
                                    </View>
                                </View>
                            </View>
                        )}

                        <View style={styles.navButtons}>
                            {currentStep > 1 && (
                                <Button variant="outline" onPress={handlePrev} style={styles.navBtn}>
                                    Retour
                                </Button>
                            )}
                            {currentStep < 3 ? (
                                <Button onPress={handleNext} style={[styles.navBtn, { backgroundColor: primary }]}>
                                    <Text style={styles.btnText}>Suivant</Text>
                                    <ChevronRight size={18} color="white" />
                                </Button>
                            ) : (
                                <Button onPress={handleSave} style={[styles.navBtn, { backgroundColor: primary }]}>
                                    <ClipboardCheck size={20} color="white" />
                                    <Text style={styles.btnText}>Confirmer</Text>
                                </Button>
                            )}
                        </View>
                    </Card>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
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
    },
    backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
    headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
    scrollContent: { paddingBottom: 60 },
    maxContainer: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: 24 },
    stepperContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 32, paddingHorizontal: 20 },
    stepItem: { alignItems: 'center', gap: 6 },
    stepCircle: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F1F5F9' },
    stepLabel: { fontSize: 11, fontWeight: '700', color: '#94A3B8' },
    stepLine: { flex: 1, height: 2, backgroundColor: '#F1F5F9', marginHorizontal: 12 },
    formCard: { padding: 24, borderRadius: 32, backgroundColor: 'white', borderWidth: 1, borderColor: '#F1F5F9', elevation: 0, shadowColor: '#000', shadowOpacity: 0, shadowRadius: 0 },
    stepContent: { gap: 20 },
    sectionIcon: { width: 56, height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    stepTitle: { fontSize: 22, fontWeight: '900', color: '#0F172A' },
    stepSub: { fontSize: 14, color: '#64748B', fontWeight: '500', marginBottom: 8 },
    inputGroup: { gap: 8 },
    label: { fontSize: 13, fontWeight: '800', color: '#334155', marginLeft: 4 },
    infoBox: { flexDirection: 'row', gap: 12, backgroundColor: '#F0FDF4', padding: 16, borderRadius: 16, borderLeftWidth: 4, borderLeftColor: '#22C55E' },
    infoText: { flex: 1, fontSize: 13, color: '#166534', fontWeight: '600', lineHeight: 20 },
    summaryBox: { backgroundColor: '#FFFFFF', padding: 20, borderRadius: 20, gap: 12, borderWidth: 1, borderColor: '#F1F5F9' },
    summaryTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A', marginBottom: 4 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
    summaryLabel: { fontSize: 13, color: '#94A3B8', fontWeight: '600' },
    summaryVal: { fontSize: 13, color: '#0F172A', fontWeight: '800' },
    navButtons: { flexDirection: 'row', gap: 12, marginTop: 12 },
    navBtn: { flex: 1, height: 56, borderRadius: 16, flexDirection: 'row', gap: 8 },
    btnText: { color: 'white', fontSize: 16, fontWeight: '900' },
});
