import React from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions, Platform } from 'react-native';
import { Text } from './text';
import { useColor } from '@/hooks/useColor';
import { Crown, Lock, ChevronRight, CheckCircle2, Zap, BarChart3, FlaskConical, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';

const { width, height } = Dimensions.get('window');

interface PaywallProps {
    title?: string;
    description?: string;
    onPress?: () => void;
}

export function Paywall({
    title = "AviHealth Premium",
    description = "Débloquez toutes les fonctionnalités avancées pour booster votre élevage.",
    onPress
}: PaywallProps) {
    const primary = useColor('primary');
    const router = useRouter();

    const handlePress = () => {
        if (onPress) {
            onPress();
        } else {
            router.push('/plans');
        }
    };

    const premiumFeatures = [
        { title: "Santé par IA", icon: <Zap size={18} color="#22C55E" /> },
        { title: "Finance Pro", icon: <BarChart3 size={18} color="#3B82F6" /> },
        { title: "Expertise Bio", icon: <FlaskConical size={18} color="#F59E0B" /> },
        { title: "Cloud Sécurisé", icon: <ShieldCheck size={18} color="#6366F1" /> }
    ];

    return (
        <View style={styles.container}>
            <View style={styles.card}>
                {/* Header Section */}
                <View style={styles.header}>
                    <View style={[styles.iconCircle, { borderColor: primary + '30' }]}>
                        <Crown size={50} color={primary} />
                        <View style={[styles.lockBadge, { backgroundColor: '#EF4444' }]}>
                            <Lock size={14} color="white" />
                        </View>
                    </View>
                    <Text style={styles.title}>{title}</Text>
                    <Text style={styles.subtitle}>{description}</Text>
                </View>

                {/* Simplified Feature List to fit without scroll */}
                <View style={styles.featuresContainer}>
                    {premiumFeatures.map((f, i) => (
                        <View key={i} style={styles.featureItem}>
                            <View style={styles.featureIconBox}>{f.icon}</View>
                            <Text style={styles.featureText}>{f.title}</Text>
                            <CheckCircle2 size={16} color="#10B981" />
                        </View>
                    ))}
                </View>

                {/* Footer / CTA Section */}
                <View style={styles.footer}>
                    <TouchableOpacity
                        activeOpacity={0.9}
                        onPress={handlePress}
                        style={[styles.ctaButton, { backgroundColor: primary }]}
                    >
                        <Text style={styles.ctaText}>S'abonner Maintenant</Text>
                        <ChevronRight size={22} color="white" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={() => router.back()}
                        style={styles.backBtn}
                    >
                        <Text style={styles.backBtnText}>Plus tard</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF', // Fond unifié
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    card: {
        width: '100%',
        backgroundColor: '#FFFFFF', // Même couleur que le container
        borderRadius: 32,
        padding: 24,
        alignItems: 'center',
        // Suppression des bordures et de l'élévation
    },
    header: {
        alignItems: 'center',
        marginBottom: 32,
    },
    iconCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#F8FAFC', // Léger contraste pour l'icône
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    lockBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: '#FFFFFF',
    },
    title: {
        fontSize: 28,
        fontWeight: '900',
        color: '#0F172A',
        textAlign: 'center',
        marginBottom: 10,
    },
    subtitle: {
        fontSize: 16,
        color: '#64748B',
        textAlign: 'center',
        lineHeight: 24,
        fontWeight: '500',
        paddingHorizontal: 10,
    },
    featuresContainer: {
        width: '100%',
        backgroundColor: '#F8FAFC',
        borderRadius: 24,
        padding: 20,
        gap: 14,
        marginBottom: 32,
    },
    featureItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    featureIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: 'white',
        justifyContent: 'center',
        alignItems: 'center',
    },
    featureText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '700',
        color: '#334155',
    },
    footer: {
        width: '100%',
        alignItems: 'center',
    },
    ctaButton: {
        width: '100%',
        height: 64,
        borderRadius: 22,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        marginBottom: 16,
    },
    ctaText: {
        fontSize: 17,
        fontWeight: '900',
        color: 'white',
    },
    backBtn: {
        paddingVertical: 10,
        marginBottom: 10,
    },
    backBtnText: {
        color: '#94A3B8',
        fontSize: 15,
        fontWeight: '700',
    }
});
