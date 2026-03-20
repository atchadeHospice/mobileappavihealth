import React, { useState, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, Platform,
    TouchableOpacity, TextInput, ActivityIndicator,
    Alert, KeyboardAvoidingView
} from 'react-native';
import { Card } from '@/components/ui/card';
import { useColor } from '@/hooks/useColor';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
    ChevronLeft, Users, Truck, UserCog, Phone, Mail,
    Briefcase, Plus, X, Check
} from 'lucide-react-native';
import { useLocalUser } from '@/hooks/useLocalUser';

type Client = {
    customer: string;
    contact: string | null;
    totalOrders: number;
    totalAmount: number;
};

type Supplier = {
    id: number;
    name: string;
    service: string;
    phone: string | null;
    email: string | null;
    notes: string | null;
};

type Employee = {
    id: number;
    name: string;
    role: string;
    phone: string | null;
    notes: string | null;
};

type Tab = 'clients' | 'suppliers' | 'employees';

export default function ContactsScreen() {
    const primary = useColor('primary');
    const router = useRouter();
    const db = useSQLiteContext();
    const { localUser } = useLocalUser();

    const [activeTab, setActiveTab] = useState<Tab>('clients');
    const [loading, setLoading] = useState(true);

    // Data
    const [clients, setClients] = useState<Client[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);

    // Forms
    const [showSupplierForm, setShowSupplierForm] = useState(false);
    const [showEmployeeForm, setShowEmployeeForm] = useState(false);

    const [supplierForm, setSupplierForm] = useState({ name: '', service: '', phone: '', email: '', notes: '' });
    const [employeeForm, setEmployeeForm] = useState({ name: '', role: '', phone: '', notes: '' });
    const [saving, setSaving] = useState(false);

    const loadData = useCallback(async (userId: string) => {
        setLoading(true);
        try {
            const [cli, sup, emp] = await Promise.all([
                db.getAllAsync<Client>(
                    `SELECT customer, contact,
                        COUNT(*) as totalOrders,
                        SUM(price * quantity) as totalAmount
                     FROM sales
                     WHERE userId = ? AND customer IS NOT NULL AND customer != ''
                     GROUP BY customer
                     ORDER BY totalOrders DESC`,
                    [userId]
                ),
                db.getAllAsync<Supplier>(
                    'SELECT * FROM suppliers WHERE userId = ? ORDER BY createdAt DESC',
                    [userId]
                ),
                db.getAllAsync<Employee>(
                    'SELECT * FROM employees WHERE userId = ? ORDER BY createdAt DESC',
                    [userId]
                ),
            ]);
            setClients(cli);
            setSuppliers(sup);
            setEmployees(emp);
        } catch (e) {
            console.error('[Contacts] Erreur chargement:', e);
        } finally {
            setLoading(false);
        }
    }, [db]);

    useFocusEffect(
        useCallback(() => {
            if (localUser?.userId) loadData(localUser.userId);
        }, [localUser])
    );

    const saveSupplier = async () => {
        if (!supplierForm.name.trim() || !supplierForm.service.trim()) {
            Alert.alert('Champs requis', 'Nom et Service sont obligatoires.');
            return;
        }
        setSaving(true);
        try {
            await db.runAsync(
                `INSERT INTO suppliers (userId, name, service, phone, email, notes) VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    localUser!.userId,
                    supplierForm.name.trim(),
                    supplierForm.service.trim(),
                    supplierForm.phone.trim() || null,
                    supplierForm.email.trim() || null,
                    supplierForm.notes.trim() || null,
                ]
            );
            setSupplierForm({ name: '', service: '', phone: '', email: '', notes: '' });
            setShowSupplierForm(false);
            await loadData(localUser!.userId);
        } catch (e) {
            console.error('[Contacts] Erreur sauvegarde fournisseur:', e);
        } finally {
            setSaving(false);
        }
    };

    const saveEmployee = async () => {
        if (!employeeForm.name.trim() || !employeeForm.role.trim()) {
            Alert.alert('Champs requis', 'Nom et Rôle sont obligatoires.');
            return;
        }
        setSaving(true);
        try {
            await db.runAsync(
                `INSERT INTO employees (userId, name, role, phone, notes) VALUES (?, ?, ?, ?, ?)`,
                [
                    localUser!.userId,
                    employeeForm.name.trim(),
                    employeeForm.role.trim(),
                    employeeForm.phone.trim() || null,
                    employeeForm.notes.trim() || null,
                ]
            );
            setEmployeeForm({ name: '', role: '', phone: '', notes: '' });
            setShowEmployeeForm(false);
            await loadData(localUser!.userId);
        } catch (e) {
            console.error('[Contacts] Erreur sauvegarde employé:', e);
        } finally {
            setSaving(false);
        }
    };

    const deleteSupplier = (id: number) => {
        Alert.alert('Supprimer', 'Retirer ce fournisseur ?', [
            { text: 'Annuler', style: 'cancel' },
            {
                text: 'Supprimer', style: 'destructive',
                onPress: async () => {
                    await db.runAsync('DELETE FROM suppliers WHERE id = ?', [id]);
                    loadData(localUser!.userId);
                }
            }
        ]);
    };

    const deleteEmployee = (id: number) => {
        Alert.alert('Supprimer', 'Retirer cet employé ?', [
            { text: 'Annuler', style: 'cancel' },
            {
                text: 'Supprimer', style: 'destructive',
                onPress: async () => {
                    await db.runAsync('DELETE FROM employees WHERE id = ?', [id]);
                    loadData(localUser!.userId);
                }
            }
        ]);
    };

    const TABS: { id: Tab; label: string; icon: any }[] = [
        { id: 'clients', label: 'Clients', icon: Users },
        { id: 'suppliers', label: 'Fournisseurs', icon: Truck },
        { id: 'employees', label: 'Employés', icon: UserCog },
    ];

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={[styles.backBtn, { backgroundColor: primary }]} onPress={() => router.back()}>
                    <ChevronLeft size={22} color="white" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Annuaire</Text>
                {(activeTab === 'suppliers' && !showSupplierForm) ? (
                    <TouchableOpacity style={[styles.addBtn, { backgroundColor: primary }]} onPress={() => setShowSupplierForm(true)}>
                        <Plus size={22} color="white" />
                    </TouchableOpacity>
                ) : (activeTab === 'employees' && !showEmployeeForm) ? (
                    <TouchableOpacity style={[styles.addBtn, { backgroundColor: primary }]} onPress={() => setShowEmployeeForm(true)}>
                        <Plus size={22} color="white" />
                    </TouchableOpacity>
                ) : (
                    <View style={{ width: 44 }} />
                )}
            </View>

            {/* Tab Filters (Tasks style) */}
            <View style={styles.filterSection}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
                    {TABS.map(tab => {
                        const active = activeTab === tab.id;
                        return (
                            <TouchableOpacity
                                key={tab.id}
                                style={[
                                    styles.filterTab,
                                    active && { backgroundColor: primary, borderColor: primary }
                                ]}
                                onPress={() => {
                                    setActiveTab(tab.id as any);
                                    setShowSupplierForm(false);
                                    setShowEmployeeForm(false);
                                }}
                            >
                                <Text style={[
                                    styles.filterTabText,
                                    active && { color: 'white' }
                                ]}>
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </View>

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
            >
                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                    {loading ? (
                        <View style={styles.loadingBox}>
                            <ActivityIndicator size="large" color={primary} />
                        </View>
                    ) : (

                        // ──── CLIENTS ────
                        activeTab === 'clients' ? (
                            clients.length === 0 ? (
                                <View style={styles.emptyState}>
                                    <Users size={42} color="#CBD5E1" />
                                    <Text style={styles.emptyTitle}>Aucun client trouvé</Text>
                                    <Text style={styles.emptySubtitle}>Les clients apparaissent automatiquement depuis les ventes enregistrées.</Text>
                                </View>
                            ) : (
                                <View style={styles.list}>
                                    {clients.map((c, idx) => (
                                        <Card key={idx} style={styles.contactCard}>
                                            <View style={styles.cardInfo}>
                                                <View style={styles.nameRow}>
                                                    <Text style={styles.cardName} numberOfLines={1}>{c.customer}</Text>
                                                    <View style={styles.tagsInline}>
                                                        <View style={styles.tag}>
                                                            <Text style={styles.tagText}>{c.totalOrders} cmd</Text>
                                                        </View>
                                                        <View style={[styles.tag, { backgroundColor: '#DCFCE7' }]}>
                                                            <Text style={[styles.tagText, { color: '#16A34A' }]}>{(c.totalAmount || 0).toLocaleString()}F</Text>
                                                        </View>
                                                    </View>
                                                </View>
                                                {c.contact ? (
                                                    <View style={[styles.infoRow, { marginTop: 8 }]}>
                                                        <Phone size={14} color="#64748B" />
                                                        <Text style={styles.infoText}>{c.contact}</Text>
                                                    </View>
                                                ) : null}
                                            </View>
                                        </Card>
                                    ))}
                                </View>
                            )

                            // ──── FOURNISSEURS ────
                        ) : activeTab === 'suppliers' ? (
                            <View>
                                {showSupplierForm && (
                                    <Card style={styles.formCard}>
                                        <Text style={styles.formTitle}>Nouveau Fournisseur</Text>

                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Nom *</Text>
                                            <TextInput
                                                style={styles.input}
                                                placeholder="Nom du fournisseur"
                                                placeholderTextColor="#CBD5E1"
                                                value={supplierForm.name}
                                                onChangeText={t => setSupplierForm(f => ({ ...f, name: t }))}
                                            />
                                        </View>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Service / Produit fourni *</Text>
                                            <TextInput
                                                style={styles.input}
                                                placeholder="Ex : Aliment poussins, Médicaments..."
                                                placeholderTextColor="#CBD5E1"
                                                value={supplierForm.service}
                                                onChangeText={t => setSupplierForm(f => ({ ...f, service: t }))}
                                            />
                                        </View>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Téléphone</Text>
                                            <TextInput
                                                style={styles.input}
                                                placeholder="Numéro facultatif"
                                                placeholderTextColor="#CBD5E1"
                                                keyboardType="phone-pad"
                                                value={supplierForm.phone}
                                                onChangeText={t => setSupplierForm(f => ({ ...f, phone: t }))}
                                            />
                                        </View>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Email</Text>
                                            <TextInput
                                                style={styles.input}
                                                placeholder="Email facultatif"
                                                placeholderTextColor="#CBD5E1"
                                                keyboardType="email-address"
                                                value={supplierForm.email}
                                                onChangeText={t => setSupplierForm(f => ({ ...f, email: t }))}
                                            />
                                        </View>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Notes</Text>
                                            <TextInput
                                                style={[styles.input, { height: 90, textAlignVertical: 'top', paddingTop: 12 }]}
                                                placeholder="Notes facultatives..."
                                                placeholderTextColor="#CBD5E1"
                                                multiline
                                                value={supplierForm.notes}
                                                onChangeText={t => setSupplierForm(f => ({ ...f, notes: t }))}
                                            />
                                        </View>

                                        <View style={styles.formActions}>
                                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowSupplierForm(false)}>
                                                <X size={18} color="#64748B" />
                                                <Text style={styles.cancelText}>Annuler</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: primary }]} onPress={saveSupplier} disabled={saving}>
                                                {saving ? <ActivityIndicator size="small" color="white" /> : <Check size={18} color="white" />}
                                                <Text style={styles.saveText}>Enregistrer</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </Card>
                                )}

                                {suppliers.length === 0 && !showSupplierForm ? (
                                    <View style={styles.emptyState}>
                                        <Truck size={42} color="#CBD5E1" />
                                        <Text style={styles.emptyTitle}>Aucun fournisseur</Text>
                                        <Text style={styles.emptySubtitle}>Appuyez sur + pour ajouter un fournisseur.</Text>
                                    </View>
                                ) : (
                                    <View style={styles.list}>
                                        {suppliers.map(s => (
                                            <Card key={s.id} style={styles.contactCard}>
                                                <View style={styles.cardInfo}>
                                                    <View style={styles.nameRow}>
                                                        <Text style={styles.cardName} numberOfLines={1}>{s.name}</Text>
                                                    </View>
                                                    <View style={styles.infoRow}>
                                                        <Briefcase size={15} color="#64748B" />
                                                        <Text style={styles.infoText}>{s.service}</Text>
                                                    </View>
                                                    {s.phone ? (
                                                        <View style={styles.infoRow}>
                                                            <Phone size={15} color="#D97706" />
                                                            <Text style={styles.infoText}>{s.phone}</Text>
                                                        </View>
                                                    ) : null}
                                                    {s.email ? (
                                                        <View style={styles.infoRow}>
                                                            <Mail size={15} color="#64748B" />
                                                            <Text style={styles.infoText}>{s.email}</Text>
                                                        </View>
                                                    ) : null}
                                                    {s.notes ? <Text style={styles.notesText}>{s.notes}</Text> : null}
                                                </View>
                                                <TouchableOpacity onPress={() => deleteSupplier(s.id)} style={styles.deleteBtn}>
                                                    <X size={18} color="#EF4444" />
                                                </TouchableOpacity>
                                            </Card>
                                        ))}
                                    </View>
                                )}
                            </View>

                            // ──── EMPLOYÉS ────
                        ) : (
                            <View>
                                {showEmployeeForm && (
                                    <Card style={styles.formCard}>
                                        <Text style={styles.formTitle}>Nouvel Employé</Text>

                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Nom *</Text>
                                            <TextInput
                                                style={styles.input}
                                                placeholder="Nom de l'employé"
                                                placeholderTextColor="#CBD5E1"
                                                value={employeeForm.name}
                                                onChangeText={t => setEmployeeForm(f => ({ ...f, name: t }))}
                                            />
                                        </View>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Rôle *</Text>
                                            <TextInput
                                                style={styles.input}
                                                placeholder="Ex : Gardien, Technicien, Responsable..."
                                                placeholderTextColor="#CBD5E1"
                                                value={employeeForm.role}
                                                onChangeText={t => setEmployeeForm(f => ({ ...f, role: t }))}
                                            />
                                        </View>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Téléphone</Text>
                                            <TextInput
                                                style={styles.input}
                                                placeholder="Contact facultatif"
                                                placeholderTextColor="#CBD5E1"
                                                keyboardType="phone-pad"
                                                value={employeeForm.phone}
                                                onChangeText={t => setEmployeeForm(f => ({ ...f, phone: t }))}
                                            />
                                        </View>
                                        <View style={styles.inputGroup}>
                                            <Text style={styles.label}>Notes</Text>
                                            <TextInput
                                                style={[styles.input, { height: 90, textAlignVertical: 'top', paddingTop: 12 }]}
                                                placeholder="Notes facultatives..."
                                                placeholderTextColor="#CBD5E1"
                                                multiline
                                                value={employeeForm.notes}
                                                onChangeText={t => setEmployeeForm(f => ({ ...f, notes: t }))}
                                            />
                                        </View>

                                        <View style={styles.formActions}>
                                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowEmployeeForm(false)}>
                                                <X size={18} color="#64748B" />
                                                <Text style={styles.cancelText}>Annuler</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: primary }]} onPress={saveEmployee} disabled={saving}>
                                                {saving ? <ActivityIndicator size="small" color="white" /> : <Check size={18} color="white" />}
                                                <Text style={styles.saveText}>Enregistrer</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </Card>
                                )}

                                {employees.length === 0 && !showEmployeeForm ? (
                                    <View style={styles.emptyState}>
                                        <UserCog size={42} color="#CBD5E1" />
                                        <Text style={styles.emptyTitle}>Aucun employé</Text>
                                        <Text style={styles.emptySubtitle}>Appuyez sur + pour ajouter un membre de l'équipe.</Text>
                                    </View>
                                ) : (
                                    <View style={styles.list}>
                                        {employees.map(e => (
                                            <Card key={e.id} style={styles.contactCard}>
                                                <View style={styles.cardInfo}>
                                                    <View style={styles.nameRow}>
                                                        <Text style={styles.cardName} numberOfLines={1}>{e.name}</Text>
                                                    </View>
                                                    <View style={styles.infoRow}>
                                                        <Briefcase size={15} color="#64748B" />
                                                        <Text style={styles.infoText}>{e.role}</Text>
                                                    </View>
                                                    {e.phone ? (
                                                        <View style={styles.infoRow}>
                                                            <Phone size={15} color="#6366F1" />
                                                            <Text style={styles.infoText}>{e.phone}</Text>
                                                        </View>
                                                    ) : null}
                                                    {e.notes ? <Text style={styles.notesText}>{e.notes}</Text> : null}
                                                </View>
                                                <TouchableOpacity onPress={() => deleteEmployee(e.id)} style={styles.deleteBtn}>
                                                    <X size={18} color="#EF4444" />
                                                </TouchableOpacity>
                                            </Card>
                                        ))}
                                    </View>
                                )}
                            </View>
                        )
                    )}
                    <View style={{ height: 10 }} />
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: 16,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
    },
    backBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    addBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
    headerTitle: { fontSize: 19, fontWeight: '900', color: '#0F172A' },

    filterSection: { paddingVertical: 16, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    filterRow: { paddingHorizontal: 24, gap: 12 },
    filterTab: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
    filterTabText: { fontSize: 13, fontWeight: '800', color: '#64748B' },

    scrollContent: { padding: 20, paddingBottom: 10 },
    loadingBox: { padding: 60, alignItems: 'center' },

    emptyState: { padding: 60, alignItems: 'center', gap: 14 },
    emptyTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
    emptySubtitle: { fontSize: 14, color: '#94A3B8', textAlign: 'center', lineHeight: 22 },

    list: { gap: 14 },

    contactCard: {
        flexDirection: 'row', alignItems: 'flex-start', gap: 14,
        padding: 16, borderRadius: 16, backgroundColor: 'white',
        borderWidth: 1, borderColor: '#F1F5F9', elevation: 0, shadowOpacity: 0
    },
    cardInfo: { flex: 1, gap: 5, justifyContent: 'center' },
    nameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
    cardName: { fontSize: 16, fontWeight: '900', color: '#0F172A', flex: 1, marginRight: 8 },
    inlineInfo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    infoText: { fontSize: 14, color: '#64748B', fontWeight: '600' },
    tagsInline: { flexDirection: 'row', gap: 6, alignItems: 'center' },
    tagRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
    tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: '#F1F5F9' },
    tagText: { fontSize: 11, fontWeight: '800', color: '#64748B' },
    notesText: { fontSize: 13, color: '#94A3B8', marginTop: 4, fontStyle: 'italic' },
    deleteBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FEE2E2', justifyContent: 'center', alignItems: 'center' },

    formCard: {
        padding: 24, borderRadius: 20, backgroundColor: 'white',
        borderWidth: 1, borderColor: '#F1F5F9', marginBottom: 20, elevation: 0, shadowOpacity: 0
    },
    formTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginBottom: 20 },
    inputGroup: { marginBottom: 16 },
    label: { fontSize: 13, fontWeight: '800', color: '#33363bff', marginBottom: 8, letterSpacing: 0.4 },
    input: {
        borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12,
        paddingHorizontal: 16, paddingVertical: 14,
        fontSize: 15, color: '#0F172A', backgroundColor: '#FFFFFF',
    },
    formActions: { flexDirection: 'row', gap: 12, marginTop: 12 },
    cancelBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        paddingVertical: 16, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0',
    },
    cancelText: { fontSize: 15, fontWeight: '700', color: '#64748B' },
    saveBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        paddingVertical: 16, borderRadius: 12,
    },
    saveText: { fontSize: 15, fontWeight: '700', color: 'white' },
});
