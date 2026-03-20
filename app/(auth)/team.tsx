import React, { useState, useEffect } from 'react';
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    Alert,
    ActivityIndicator,
    Platform,
    Dimensions
} from 'react-native';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import { useAction, useMutation, useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import {
    ChevronLeft,
    UserPlus,
    Users,
    Mail,
    Lock,
    User,
    Trash2,
    ShieldCheck,
    AlertCircle
} from 'lucide-react-native';
import { useSubscription } from '@/hooks/useSubscription';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const TeamScreen = () => {
    const primary = useColor('primary');
    const router = useRouter();
    const { isSubscribed, loading: subLoading } = useSubscription();

    // Garde-fous si Convex n'est pas encore synchronisé
    const teamMembers = useQuery(api.teams?.getMyTeam as any);
    const addMemberAction = useAction(api.teams?.addMember as any);
    const removeMemberMutation = useMutation(api.teams?.removeMember as any);

    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
    });
    const [loading, setLoading] = useState(false);
    const [showAddForm, setShowAddForm] = useState(false);

    const handleAddMember = async () => {
        if (!addMemberAction) {
            Alert.alert('Erreur', 'Les fonctions de gestion d\'équipe ne sont pas encore prêtes.');
            return;
        }

        if (!form.name || !form.email || !form.password) {
            Alert.alert('Erreur', 'Veuillez remplir tous les champs');
            return;
        }

        if (form.password.length < 8) {
            Alert.alert('Erreur', 'Le mot de passe doit faire au moins 8 caractères');
            return;
        }

        setLoading(true);
        try {
            await addMemberAction({
                name: form.name,
                email: form.email,
                password: form.password,
            });
            Alert.alert('Succès', 'Le membre a été ajouté à votre équipe.');
            setForm({ name: '', email: '', password: '' });
            setShowAddForm(false);
        } catch (error: any) {
            console.error(error);
            Alert.alert('Erreur', error.message || 'Impossible d\'ajouter le membre');
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteMember = (teamLinkId: any, name: string) => {
        if (!removeMemberMutation) return;

        Alert.alert(
            'Supprimer membre',
            `Voulez-vous vraiment retirer ${name} de votre équipe ?`,
            [
                { text: 'Annuler', style: 'cancel' },
                {
                    text: 'Retirer',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await removeMemberMutation({ teamLinkId });
                        } catch (error) {
                            Alert.alert('Erreur', 'Impossible de retirer le membre');
                        }
                    }
                }
            ]
        );
    };

    if (subLoading) return <View style={styles.center}><ActivityIndicator color={primary} /></View>;

    // Si les fonctions Convex n'existent pas encore dans l'objet api
    if (!api.teams) {
        return (
            <View style={styles.center}>
                <AlertCircle size={40} color="#EF4444" />
                <Text style={{ marginTop: 10, textAlign: 'center', padding: 20, color: '#64748B' }}>
                    Configuration Convex non détectée. Veuillez lancer "npx convex dev" pour activer les nouvelles fonctionnalités.
                </Text>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 10 }}>
                    <Text style={{ color: primary, fontWeight: '700' }}>Retour</Text>
                </TouchableOpacity>
            </View>
        );
    }

    if (!isSubscribed) {
        return (
            <View style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                        <ChevronLeft size={20} color={primary} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Ma Team</Text>
                    <View style={{ width: 40 }} />
                </View>
                <View style={styles.emptyContainer}>
                    <AlertCircle size={48} color="#94A3B8" />
                    <Text style={styles.emptyTitle}>Abonnement requis</Text>
                    <Text style={styles.emptySub}>
                        La gestion d'équipe est une fonctionnalité Premium.
                        Abonnez-vous pour partager votre accès avec vos employés.
                    </Text>
                    <TouchableOpacity
                        style={[styles.premiumBtn, { backgroundColor: primary }]}
                        onPress={() => router.push('/plans' as any)}
                    >
                        <Text style={styles.premiumBtnText}>Voir les abonnements</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <ChevronLeft size={20} color={primary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Ma Team</Text>
                <TouchableOpacity
                    style={[styles.addBtn, { backgroundColor: showAddForm ? '#F1F5F9' : primary }]}
                    onPress={() => setShowAddForm(!showAddForm)}
                >
                    {showAddForm ? <ChevronLeft size={20} color="#64748B" /> : <UserPlus size={20} color="white" />}
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                {showAddForm ? (
                    <Card style={styles.formCard}>
                        <Text style={styles.sectionTitle}>Ajouter un membre</Text>
                        <Text style={styles.sectionDesc}>Le membre pourra se connecter avec son email et mot de passe.</Text>

                        <View style={styles.inputGroup}>
                            <User size={18} color="#94A3B8" />
                            <TextInput
                                style={styles.input}
                                placeholder="Nom complet"
                                value={form.name}
                                onChangeText={(t) => setForm(f => ({ ...f, name: t }))}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Mail size={18} color="#94A3B8" />
                            <TextInput
                                style={styles.input}
                                placeholder="Email"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                value={form.email}
                                onChangeText={(t) => setForm(f => ({ ...f, email: t }))}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Lock size={18} color="#94A3B8" />
                            <TextInput
                                style={styles.input}
                                placeholder="Mot de passe"
                                secureTextEntry
                                value={form.password}
                                onChangeText={(t) => setForm(f => ({ ...f, password: t }))}
                            />
                        </View>

                        <TouchableOpacity
                            style={[styles.submitBtn, { backgroundColor: primary }]}
                            onPress={handleAddMember}
                            disabled={loading}
                        >
                            {loading ? <ActivityIndicator color="white" /> : (
                                <>
                                    <ShieldCheck size={18} color="white" />
                                    <Text style={styles.submitBtnText}>Enregistrer le membre</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </Card>
                ) : null}

                <View style={styles.listHeader}>
                    <Users size={18} color="#64748B" />
                    <Text style={styles.listTitle}>Membres de l'équipe ({teamMembers?.length || 0})</Text>
                </View>

                {teamMembers && teamMembers.length > 0 ? (
                    teamMembers.map((member: any) => (
                        <Card key={member._id} style={styles.memberCard}>
                            <View style={styles.memberAvatar}>
                                <Text style={styles.avatarText}>{(member.name || 'U').charAt(0).toUpperCase()}</Text>
                            </View>
                            <View style={styles.memberInfo}>
                                <Text style={styles.memberName}>{member.name}</Text>
                                <Text style={styles.memberEmail}>{member.email}</Text>
                                <View style={styles.roleBadge}>
                                    <Text style={styles.roleText}>{member.ownerId ? 'Membre' : 'Propriétaire'}</Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                style={styles.deleteBtn}
                                onPress={() => handleDeleteMember(member.teamRoleId, member.name)}
                            >
                                <Trash2 size={18} color="#EF4444" />
                            </TouchableOpacity>
                        </Card>
                    ))
                ) : !showAddForm ? (
                    <View style={styles.emptyState}>
                        <Users size={40} color="#E2E8F0" />
                        <Text style={styles.emptyText}>Aucun membre pour le moment</Text>
                        <TouchableOpacity onPress={() => setShowAddForm(true)}>
                            <Text style={{ color: primary, fontWeight: '700', marginTop: 8 }}>Ajouter le premier membre</Text>
                        </TouchableOpacity>
                    </View>
                ) : null}
            </ScrollView>
        </View>
    );
};

export default TeamScreen;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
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
    headerTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', flex: 1, textAlign: 'center' },
    backBtn: {
        width: 40, height: 40, borderRadius: 12,
        backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0',
        justifyContent: 'center', alignItems: 'center',
    },
    addBtn: {
        width: 40, height: 40, borderRadius: 12,
        justifyContent: 'center', alignItems: 'center',
    },
    content: { padding: 20 },
    formCard: { padding: 20, borderRadius: 24, marginBottom: 24, elevation: 0, shadowColor: '#000', shadowOpacity: 0, shadowRadius: 0 },
    sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
    sectionDesc: { fontSize: 13, color: '#64748B', marginBottom: 20 },
    inputGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 14,
        paddingHorizontal: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        height: 52,
    },
    input: { flex: 1, marginLeft: 10, fontSize: 14, color: '#0F172A' },
    submitBtn: {
        flexDirection: 'row',
        height: 52,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        gap: 8,
    },
    submitBtnText: { color: 'white', fontSize: 15, fontWeight: '800' },
    listHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
    listTitle: { fontSize: 12, fontWeight: '900', color: '#64748B', letterSpacing: 1, textTransform: 'uppercase' },
    memberCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 20,
        marginBottom: 12,
        backgroundColor: 'white',
        borderWidth: 1,
        borderColor: '#F1F5F9',
        elevation: 0,
        shadowColor: '#000',
        shadowOpacity: 0,
        shadowRadius: 0,
    },
    memberAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#F1F5F9',
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: { fontSize: 16, fontWeight: '800', color: '#64748B' },
    memberInfo: { flex: 1, marginLeft: 12 },
    memberName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
    memberEmail: { fontSize: 12, color: '#64748B', marginTop: 2 },
    roleBadge: {
        alignSelf: 'flex-start',
        backgroundColor: '#F0FDF4',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
        marginTop: 4
    },
    roleText: { fontSize: 10, fontWeight: '700', color: '#166534' },
    deleteBtn: { padding: 8 },
    emptyState: { alignItems: 'center', marginTop: 40, opacity: 0.5 },
    emptyText: { fontSize: 14, color: '#64748B', marginTop: 10 },
    emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, marginTop: 100 },
    emptyTitle: { fontSize: 20, fontWeight: '900', color: '#0F172A', marginTop: 20 },
    emptySub: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 10, lineHeight: 22 },
    premiumBtn: { marginTop: 30, paddingHorizontal: 24, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center' },
    premiumBtnText: { color: 'white', fontSize: 15, fontWeight: '800' }
});
