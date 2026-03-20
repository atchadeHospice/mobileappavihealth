import React, { useState, useEffect } from 'react';
import { View } from '@/components/ui/view';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import {
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    Platform,
    ActivityIndicator,
    Animated,
    Easing,
    Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    ChevronLeft,
    RefreshCw,
    CloudUpload,
    CloudDownload,
    CheckCircle2,
    AlertCircle,
    Database,
    Clock,
    ShieldCheck,
} from 'lucide-react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSync } from '@/hooks/useSync';
import { useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';

export default function SyncScreen() {
    const primary = useColor('primary');
    const router = useRouter();
    const db = useSQLiteContext();
    const insets = useSafeAreaInsets();
    const { sqlitetoconvex, convextosqlite } = useSync();

    // On récupère l'ID utilisateur Convex
    const convexUser = useQuery(api.users.get);

    const [syncing, setSyncing] = useState(false);
    const [lastSync, setLastSync] = useState<string | null>(null);
    const [status, setStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
    const [progress] = useState(new Animated.Value(0));
    const spinValue = new Animated.Value(0);

    useEffect(() => {
        loadSyncInfo();
    }, []);

    const loadSyncInfo = async () => {
        try {
            const meta: any = await db.getFirstAsync('SELECT lastSyncedAt FROM sync_metadata ORDER BY lastSyncedAt DESC LIMIT 1');
            if (meta?.lastSyncedAt) {
                setLastSync(new Date(meta.lastSyncedAt).toLocaleString());
            }
        } catch (error) {
            console.error('Error loading sync info:', error);
        }
    };

    const startSpin = () => {
        spinValue.setValue(0);
        Animated.loop(
            Animated.timing(spinValue, {
                toValue: 1,
                duration: 2000,
                easing: Easing.linear,
                useNativeDriver: true,
            })
        ).start();
    };

    const handleSync = async () => {
        if (!convexUser?._id) {
            Alert.alert("Authentification requise", "Vous devez être connecté pour synchroniser vos données.");
            return;
        }

        setSyncing(true);
        setStatus('syncing');
        startSpin();
        progress.setValue(0);

        Animated.timing(progress, {
            toValue: 0.5,
            duration: 2000,
            useNativeDriver: false,
        }).start();

        try {
            const userId = convexUser._id;

            // 1. Envoyer les données locales vers le Cloud
            console.log("[SYNC] Départ SQLITE -> CONVEX");
            await sqlitetoconvex('breeds', api.sync_logic.syncTable, userId);
            await sqlitetoconvex('batches', api.sync_logic.syncTable, userId);
            await sqlitetoconvex('sales', api.sync_logic.syncTable, userId);
            await sqlitetoconvex('expenses', api.sync_logic.syncTable, userId);
            await sqlitetoconvex('mortality', api.sync_logic.syncTable, userId);
            await sqlitetoconvex('egg_production', api.sync_logic.syncTable, userId);
            await sqlitetoconvex('incubations', api.sync_logic.syncTable, userId);
            await sqlitetoconvex('ai_scans', api.sync_logic.syncTable, userId);
            await sqlitetoconvex('tasks', api.sync_logic.syncTable, userId);

            progress.setValue(0.7);

            // 0. Récupérer les membres de l'équipe (users) pour les joins
            console.log("[SYNC] Récupération de l'équipe...");
            await convextosqlite('users', api.teams.getEntireTeam, userId);

            // 2. Récupérer les données du Cloud
            console.log("[SYNC] Départ CONVEX -> SQLite");
            await convextosqlite('breeds', api.sync_logic.getBreeds, userId);

            await convextosqlite('batches', api.sync_logic.getBatches, userId);
            await convextosqlite('sales', api.sync_logic.getSales, userId);
            await convextosqlite('mortality', api.sync_logic.getMortalities, userId);
            await convextosqlite('expenses', api.sync_logic.getExpenses, userId);
            await convextosqlite('egg_production', api.sync_logic.getEggProductions, userId);
            await convextosqlite('incubations', api.sync_logic.getIncubations, userId);
            await convextosqlite('ai_scans', api.sync_logic.getAiScans, userId);
            await convextosqlite('tasks', api.sync_logic.getTasks, userId);
            await convextosqlite('subscriptions', api.sync_logic.getSubscriptions, userId);

            progress.setValue(1);

            const now = new Date();
            await db.runAsync('UPDATE settings SET lastSync = ?', [now.toISOString()]);
            setLastSync(now.toLocaleString());
            setStatus('success');
            Alert.alert("Succès", "Synchronisation terminée avec succès.");
        } catch (error) {
            console.error('Sync failed:', error);
            setStatus('error');
            Alert.alert("Erreur", "La synchronisation a échoué. Vérifiez votre connexion.");
        } finally {
            setSyncing(false);
            spinValue.stopAnimation();
        }
    };

    const spin = spinValue.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <ChevronLeft size={24} color="#0F172A" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Synchronisation</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                {/* Sync Status Card */}
                <Card style={styles.statusCard}>
                    <View style={styles.statusHeader}>
                        <View style={[styles.iconContainer, { backgroundColor: syncing ? '#F1F5F9' : '#F0FDF4' }]}>
                            {syncing ? (
                                <Animated.View style={{ transform: [{ rotate: spin }] }}>
                                    <RefreshCw size={32} color={primary} />
                                </Animated.View>
                            ) : (
                                <CloudUpload size={32} color={primary} />
                            )}
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.statusLabel}>État de la synchronisation</Text>
                            <Text style={styles.statusText}>
                                {status === 'syncing' ? 'Synchronisation en cours...' :
                                    status === 'success' ? 'Données à jour' :
                                        status === 'error' ? 'Erreur de synchronisation' : 'Prêt à synchroniser'}
                            </Text>
                        </View>
                    </View>

                    {syncing && (
                        <View style={styles.progressContainer}>
                            <View style={styles.progressBarBg}>
                                <Animated.View
                                    style={[
                                        styles.progressBarFill,
                                        {
                                            backgroundColor: primary, width: progress.interpolate({
                                                inputRange: [0, 1],
                                                outputRange: ['0%', '100%']
                                            })
                                        }
                                    ]}
                                />
                            </View>
                            <Text style={styles.progressText}>Transfert sécurisé vers le Cloud...</Text>
                        </View>
                    )}

                    <View style={styles.infoRow}>
                        <View style={styles.infoItem}>
                            <Clock size={16} color="#64748B" />
                            <Text style={styles.infoValue}>{lastSync || 'Jamais'}</Text>
                            <Text style={styles.infoLabel}>Dernière synchro</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.infoItem}>
                            <Database size={16} color="#64748B" />
                            <Text style={styles.infoValue}>Local & Cloud</Text>
                            <Text style={styles.infoLabel}>Mode actif</Text>
                        </View>
                    </View>
                </Card>

                {/* Features List */}
                <Text style={styles.sectionTitle}>Pourquoi synchroniser ?</Text>
                <View style={styles.featureList}>
                    <SyncFeature
                        icon={<ShieldCheck size={20} color="#10B981" />}
                        title="Sauvegarde de sécurité"
                        desc="Vos données sont protégées même en cas de perte de votre téléphone."
                    />
                    <SyncFeature
                        icon={<RefreshCw size={20} color="#6366F1" />}
                        title="Multi-appareils"
                        desc="Retrouvez votre exploitation sur votre tablette ou autre appareil."
                    />
                    <SyncFeature
                        icon={<CloudDownload size={20} color="#F59E0B" />}
                        title="Mises à jour IA"
                        desc="Récupérez les derniers modèles pour l'analyse de santé par IA."
                    />
                </View>

            </ScrollView>

            <View style={[styles.footer, { paddingBottom: 16 }]}>
                {status === 'success' && (
                    <View style={styles.successMessage}>
                        <CheckCircle2 size={18} color="#10B981" />
                        <Text style={styles.successText}>Données synchronisées avec succès.</Text>
                    </View>
                )}

                {status === 'error' && (
                    <View style={styles.errorMessage}>
                        <AlertCircle size={18} color="#EF4444" />
                        <Text style={styles.errorText}>Erreur de connexion cloud.</Text>
                    </View>
                )}

                {/* Sync Button */}
                <Button
                    style={[styles.syncBtn, { backgroundColor: primary }]}
                    onPress={handleSync}
                    disabled={syncing}
                >
                    {syncing ? (
                        <ActivityIndicator color="white" style={{ marginRight: 10 }} />
                    ) : (
                        <RefreshCw size={20} color="white" style={{ marginRight: 10 }} />
                    )}
                    <Text style={styles.syncBtnText}>
                        {syncing ? 'Synchronisation...' : 'Lancer la synchronisation'}
                    </Text>
                </Button>
            </View>
        </View>
    );
}

function SyncFeature({ icon, title, desc }: { icon: any, title: string, desc: string }) {
    return (
        <View style={styles.featureItem}>
            <View style={styles.featureIcon}>{icon}</View>
            <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{title}</Text>
                <Text style={styles.featureDesc}>{desc}</Text>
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
        paddingBottom: 20,
        backgroundColor: 'white',
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#F1F5F9',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
    content: { padding: 20, paddingBottom: 40 },
    statusCard: {
        padding: 24,
        borderRadius: 24,
        backgroundColor: 'white',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        elevation: 0,
        marginBottom: 32,
    },
    statusHeader: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24 },
    iconContainer: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    statusLabel: { fontSize: 13, fontWeight: '700', color: '#64748B', marginBottom: 4 },
    statusText: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
    progressContainer: { marginBottom: 24 },
    progressBarBg: { height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden', marginBottom: 8 },
    progressBarFill: { height: '100%', borderRadius: 4 },
    progressText: { fontSize: 12, color: '#64748B', fontStyle: 'italic' },
    infoRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 20 },
    infoItem: { flex: 1, alignItems: 'center', gap: 4 },
    infoValue: { fontSize: 13, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
    infoLabel: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
    divider: { width: 1, height: 30, backgroundColor: '#F1F5F9' },
    sectionTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', marginBottom: 16 },
    featureList: { gap: 16, marginBottom: 32 },
    featureItem: { flexDirection: 'row', gap: 16, backgroundColor: 'white', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#F1F5F9' },
    featureIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
    featureTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 2 },
    featureDesc: { fontSize: 12, color: '#64748B', lineHeight: 18 },
    syncBtn: {
        height: 56,
        borderRadius: 18,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 0,
    },
    syncBtnText: { color: 'white', fontSize: 16, fontWeight: '900' },
    successMessage: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, justifyContent: 'center' },
    successText: { fontSize: 13, color: '#10B981', fontWeight: '600' },
    errorMessage: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, justifyContent: 'center' },
    errorText: { fontSize: 13, color: '#EF4444', fontWeight: '600' },
    footer: {
        padding: 20,
        backgroundColor: 'white',
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
});
