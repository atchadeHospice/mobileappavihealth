import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Platform, Alert, Share } from 'react-native';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useColor } from '@/hooks/useColor';
import {
    ChevronLeft,
    Calendar,
    User,
    Phone,
    Package,
    CircleDollarSign,
    Tag,
    Clock,
    Share2,
    Trash2,
    Receipt,
    Download
} from 'lucide-react-native';
import { useLocalUser } from '@/hooks/useLocalUser';
import { useMutation } from 'convex/react';
import { api } from '@/convex/_generated/api';

export default function SaleDetailScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const db = useSQLiteContext();
    const primary = useColor('primary');
    const { localUser } = useLocalUser();
    const deleteCloudRow = useMutation(api.sync_logic.deleteRow);

    const saleId = Array.isArray(id) ? id[0] : id;

    const [sale, setSale] = useState<any>(null);
    const [currency, setCurrency] = useState('F');
    const [loading, setLoading] = useState(true);

    const loadSaleDetails = useCallback(async () => {
        if (!saleId || !localUser) return;
        try {
            const query = `
        SELECT s.*, b.title as batch_name, br.name as breed_name
        FROM sales s
        LEFT JOIN batches b ON s.batchId = b.id
        LEFT JOIN breeds br ON b.breedId = br.id
        WHERE s.id = ? AND s.userId = ?
      `;
            const res: any = await db.getFirstAsync(query, [saleId, localUser.userId]);
            if (res) {
                setSale(res);
            } else {
                router.back();
            }

            const settings: any = await db.getFirstAsync('SELECT currency FROM settings WHERE userId = ? ORDER BY id ASC LIMIT 1', [localUser.userId]);
            if (settings) setCurrency(settings.currency);
        } catch (error) {
            console.error('Error loading sale details:', error);
        } finally {
            setLoading(false);
        }
    }, [saleId, localUser, db, router]);

    useEffect(() => {
        loadSaleDetails();
    }, [loadSaleDetails]);

    const handleDeleteSale = () => {
        Alert.alert(
            'Supprimer la vente',
            'Êtes-vous sûr de vouloir supprimer cette vente ? Cette action est irréversible.',
            [
                { text: 'Annuler', style: 'cancel' },
                {
                    text: 'Supprimer',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            if (!sale) return;

                            // 1. Supprimer sur le Cloud si déjà synchronisé
                            if (sale.convexId) {
                                try {
                                    await deleteCloudRow({ tableName: 'sales', convexId: sale.convexId });
                                } catch (e) {
                                    console.warn('[Cloud Delete] Échec ou hors ligne, suppression locale uniquement:', e);
                                }
                            }

                            await db.withTransactionAsync(async () => {
                                // 2. Mettre à jour la quantité du lot (on rajoute la quantité vendue)
                                await db.runAsync(
                                    'UPDATE batches SET currentQuantity = currentQuantity + ?, status = "active", lastUpdated = CURRENT_TIMESTAMP WHERE id = ?',
                                    [sale.quantity, sale.batchId]
                                );

                                // 3. Supprimer la vente localement
                                await db.runAsync('DELETE FROM sales WHERE id = ?', [saleId]);
                            });

                            router.back();
                        } catch (error) {
                            console.error('Error deleting sale:', error);
                            Alert.alert('Erreur', 'Impossible de supprimer la vente.');
                        }
                    }
                }
            ]
        );
    };

    const handleShare = async () => {
        if (!sale) return;
        try {
            const message = `Facture de Vente - AviHealth\n\nClient: ${sale.customer || 'N/A'}\nProduit: ${sale.batch_name}\nQuantité: ${sale.quantity}\nPrix Unitaire: ${sale.price} ${currency}\nMontant Total: ${(sale.quantity * sale.price).toLocaleString()} ${currency}\nDate: ${new Date(sale.date).toLocaleDateString()}`;
            await Share.share({ message });
        } catch (error) {
            console.error('Error sharing:', error);
        }
    };

    if (loading || !sale) {
        return (
            <View style={styles.loadingContainer}>
                <Text>Chargement...</Text>
            </View>
        );
    }

    const totalAmount = (sale.quantity * sale.price).toLocaleString();

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <ChevronLeft size={24} color="#0F172A" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Détails de la Vente</Text>
                <TouchableOpacity style={styles.deleteBtn} onPress={handleDeleteSale}>
                    <Trash2 size={20} color="#EF4444" />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* Receipt Concept Card */}
                <Card style={styles.receiptCard}>
                    <View style={styles.receiptHeader}>
                        <View style={[styles.receiptIcon, { backgroundColor: primary + '15' }]}>
                            <Receipt size={24} color={primary} />
                        </View>
                        <View>
                            <Text style={styles.receiptId}>Vente #{sale.id.toString().padStart(4, '0')}</Text>
                            <Text style={styles.receiptDate}>{new Date(sale.date).toLocaleDateString()}</Text>
                        </View>
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.amountSection}>
                        <Text style={styles.amountLabel}>Montant Total Payé</Text>
                        <Text style={[styles.amountValue, { color: primary }]}>{totalAmount} {currency}</Text>
                    </View>

                    <View style={styles.divider} />

                    {/* Details List */}
                    <View style={styles.detailsList}>
                        <DetailItem
                            icon={<Package size={18} color="#64748B" />}
                            label="Bande / Lot"
                            value={sale.batch_name || 'N/A'}
                            subValue={sale.breed_name}
                        />
                        <DetailItem
                            icon={<Tag size={18} color="#64748B" />}
                            label="Quantité vendue"
                            value={`${sale.quantity} Sujets`}
                        />
                        <DetailItem
                            icon={<CircleDollarSign size={18} color="#64748B" />}
                            label="Prix unitaire"
                            value={`${sale.price.toLocaleString()} ${currency}`}
                        />
                        <DetailItem
                            icon={<User size={18} color="#64748B" />}
                            label="Nom du Client"
                            value={sale.customer || 'Client inconnu'}
                        />
                        <DetailItem
                            icon={<Phone size={18} color="#64748B" />}
                            label="Contact"
                            value={sale.contact || 'Non renseigné'}
                        />
                        <DetailItem
                            icon={<Calendar size={18} color="#64748B" />}
                            label="Date de transaction"
                            value={new Date(sale.date).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                        />
                    </View>
                </Card>

                {/* Action Buttons */}
                {/* <View style={styles.actionRow}>
                    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F1F5F9' }]} onPress={handleShare}>
                        <Share2 size={20} color="#475569" />
                        <Text style={styles.actionBtnText}>Partager</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: primary }]} onPress={() => { }}>
                        <Download size={20} color="white" />
                        <Text style={[styles.actionBtnText, { color: 'white' }]}>Facture PDF</Text>
                    </TouchableOpacity>
                </View> */}

                <Text style={styles.footerInfo}>
                    Enregistré par {localUser?.name || 'utilisateur'}
                </Text>
            </ScrollView>
        </View>
    );
}

function DetailItem({ icon, label, value, subValue }: { icon: any, label: string, value: string, subValue?: string }) {
    return (
        <View style={styles.detailItem}>
            <View style={styles.detailIconBox}>
                {icon}
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>{label}</Text>
                <Text style={styles.detailValue}>{value}</Text>
                {subValue && <Text style={styles.detailSubValue}>{subValue}</Text>}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: 20,
        backgroundColor: 'white',
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: '#F8FAFC',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: '#0F172A',
    },
    deleteBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    receiptCard: {
        borderRadius: 24,
        padding: 24,
        backgroundColor: 'white',
        borderWidth: 1,
        borderColor: '#F1F5F9',
        elevation: 0,
    },
    receiptHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginBottom: 20,
    },
    receiptIcon: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    receiptId: {
        fontSize: 16,
        fontWeight: '900',
        color: '#0F172A',
    },
    receiptDate: {
        fontSize: 12,
        color: '#64748B',
        fontWeight: '600',
    },
    divider: {
        height: 1,
        backgroundColor: '#F1F5F9',
        marginVertical: 20,
    },
    amountSection: {
        alignItems: 'center',
        gap: 8,
    },
    amountLabel: {
        fontSize: 12,
        fontWeight: '800',
        color: '#94A3B8',
        letterSpacing: 1,
    },
    amountValue: {
        fontSize: 32,
        fontWeight: '900',
    },
    detailsList: {
        gap: 20,
    },
    detailItem: {
        flexDirection: 'row',
        gap: 16,
    },
    detailIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#F8FAFC',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    detailLabel: {
        fontSize: 11,
        fontWeight: '800',
        color: '#94A3B8',
        letterSpacing: 0.5,
        marginBottom: 2,
    },
    detailValue: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0F172A',
    },
    detailSubValue: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 2,
    },
    actionRow: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 24,
    },
    actionBtn: {
        flex: 1,
        height: 54,
        borderRadius: 16,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10,
    },
    actionBtnText: {
        fontSize: 14,
        fontWeight: '800',
        color: '#475569',
    },
    footerInfo: {
        textAlign: 'center',
        color: '#94A3B8',
        fontSize: 11,
        marginTop: 32,
        marginBottom: 12,
        fontWeight: '600',
        fontStyle: 'italic',
    },
});
