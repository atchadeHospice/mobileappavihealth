import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Pressable, Platform, Dimensions, KeyboardAvoidingView, ScrollView, TouchableOpacity, Image } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { Colors } from '@/theme/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAuthActions } from '@convex-dev/auth/react';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react-native';
import { SignInWithGoogle } from '@/components/auth/google';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function AccountScreen() {
    const { isAuthenticated, isLoading } = useAuth();
    const colorScheme = useColorScheme() || 'light';
    const colors = Colors[colorScheme];
    const { signIn } = useAuthActions();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [authLoading, setAuthLoading] = useState(false);
    const [showTeamLogin, setShowTeamLogin] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isLoading && isAuthenticated) {
            router.replace('/(tabs)/dashboard' as any);
        }
    }, [isAuthenticated, isLoading]);

    const handleEmailAuth = async () => {
        if (!email || !password) {
            setError('Veuillez remplir tous les champs');
            return;
        }

        setAuthLoading(true);
        setError('');
        try {
            await signIn('password', { email, password, flow: 'signIn' });
        } catch (err: any) {
            setError('Erreur d\'authentification. Veuillez vérifier vos identifiants.');
        } finally {
            setAuthLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[styles.container, { backgroundColor: colors.background }]}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.innerContainer}>
                    {/* Header / Logo */}
                    <View style={styles.header}>
                        <View style={styles.logoAndBrand}>
                            <Image
                                source={require('@/assets/images/icon.png')}
                                style={styles.logoImage}
                                resizeMode="contain"
                            />
                        </View>
                    </View>

                    {/* Main Auth Section */}
                    <View style={[styles.socialSection, { marginBottom: showTeamLogin ? 16 : 32 }]}>
                        <Text style={[styles.mainTitle, { color: colors.foreground }]}>
                            Bienvenue sur AviHealth
                        </Text>
                        <Text style={[styles.titleSub, { color: colors.textMuted, marginBottom: showTeamLogin ? 0 : 32 }]}>
                            Gérez votre ferme intelligemment dès aujourd'hui.
                        </Text>

                        {!showTeamLogin && (
                            <>
                                <View style={{ marginBottom: 16 }}>
                                    <SignInWithGoogle />
                                </View>

                                <TouchableOpacity
                                    style={[styles.onboardingBtn, { borderColor: colors.primary }]}
                                    onPress={() => router.push('/onboarding' as any)}
                                >
                                    <Text style={[styles.onboardingBtnText, { color: colors.primary }]}>Comment ça marche ?</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>

                    {!showTeamLogin ? (
                        <TouchableOpacity
                            style={styles.teamTrigger}
                            onPress={() => setShowTeamLogin(true)}
                        >
                            <Text style={[styles.teamTriggerText, { color: colors.textMuted }]}>
                                J'appartiens à une team ? <Text style={{ color: colors.primary, fontWeight: '800' }}>Me connecter</Text>
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.formSection}>
                            <View style={styles.dividerContainer}>
                                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                                <Text style={[styles.dividerText, { color: colors.textMuted, backgroundColor: colors.background }]}>Accès Équipe</Text>
                                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={[styles.label, { color: colors.textMuted }]}>ADRESSE EMAIL</Text>
                                <Input
                                    placeholder="votre@email.com"
                                    value={email}
                                    onChangeText={setEmail}
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                    containerStyle={styles.inputContainer}
                                    icon={Mail}
                                    variant="outline"
                                />
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={[styles.label, { color: colors.textMuted }]}>MOT DE PASSE</Text>
                                <Input
                                    placeholder="••••••••"
                                    value={password}
                                    onChangeText={setPassword}
                                    secureTextEntry={!showPassword}
                                    containerStyle={styles.inputContainer}
                                    icon={Lock}
                                    variant="outline"
                                    rightComponent={() => (
                                        <Pressable onPress={() => setShowPassword(!showPassword)} style={{ padding: 8 }}>
                                            {showPassword ? <EyeOff size={20} color={colors.textMuted} /> : <Eye size={20} color={colors.textMuted} />}
                                        </Pressable>
                                    )}
                                />
                            </View>

                            {!!error && (
                                <View style={[styles.errorBox, { backgroundColor: colors.destructive + '10' }]}>
                                    <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                                </View>
                            )}

                            <Button
                                style={[styles.mainButton, { backgroundColor: colors.primary }]}
                                onPress={handleEmailAuth}
                                loading={authLoading}
                            >
                                <Text style={styles.mainButtonText}>Se connecter à l'équipe</Text>
                            </Button>

                            <TouchableOpacity onPress={() => setShowTeamLogin(false)} style={{ alignSelf: 'center', marginTop: 10 }}>
                                <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '600' }}>Retour</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
    },
    innerContainer: {
        paddingHorizontal: 24,
        paddingTop: Platform.OS === 'ios' ? 80 : 60,
        paddingBottom: 40,
        maxWidth: 500,
        alignSelf: 'center',
        width: '100%',
    },
    header: {
        marginBottom: 48,
    },
    logoAndBrand: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    logoImage: {
        width: 100,
        height: 100,
        borderRadius: 24,
    },
    mainTitle: {
        fontSize: 32,
        fontWeight: '900',
        marginBottom: 8,
        textAlign: 'center',
        lineHeight: 40,
        letterSpacing: -1,
    },
    titleSub: {
        fontSize: 15,
        fontWeight: '500',
        textAlign: 'center',
        lineHeight: 22,
        opacity: 0.7,
    },
    socialSection: {
        marginBottom: 32,
    },
    onboardingBtn: {
        marginTop: 16,
        height: 56,
        borderRadius: 18,
        borderWidth: 1.5,
        justifyContent: 'center',
        alignItems: 'center',
        borderStyle: 'dashed',
    },
    onboardingBtnText: {
        fontSize: 15,
        fontWeight: '800',
    },
    teamTrigger: {
        alignItems: 'center',
        marginTop: 20,
    },
    teamTriggerText: {
        fontSize: 14,
        fontWeight: '600',
    },
    dividerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
        gap: 12,
    },
    dividerLine: {
        height: 1,
        flex: 1,
        opacity: 0.2,
    },
    dividerText: {
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 1,
        paddingHorizontal: 8,
    },
    formSection: {
        gap: 20,
    },
    inputGroup: {
        gap: 8,
    },
    label: {
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.5,
        paddingLeft: 4,
    },
    inputContainer: {
        height: 56,
        borderRadius: 16,
    },
    errorBox: {
        padding: 12,
        borderRadius: 12,
        alignItems: 'center',
    },
    errorText: {
        fontSize: 13,
        fontWeight: '700',
        textAlign: 'center',
    },
    mainButton: {
        height: 56,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 8,
    },
    mainButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '900',
    },
});
