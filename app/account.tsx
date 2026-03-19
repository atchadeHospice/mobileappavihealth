import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Pressable, Platform, ActivityIndicator, Image, Dimensions } from 'react-native';
import { router, useSegments } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { Colors } from '@/theme/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useAuthActions } from '@convex-dev/auth/react';
import { Mail, Loader2 } from 'lucide-react-native';
import { SignInWithGoogle } from '@/components/auth/google';

const { width: screenWidth } = Dimensions.get('window');

export default function AccountScreen() {
    const { isAuthenticated, isLoading } = useAuth();
    const colorScheme = useColorScheme() || 'light';
    const colors = Colors[colorScheme];
    const { signIn } = useAuthActions();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [authLoading, setAuthLoading] = useState(false);
    const [isSignUp, setIsSignUp] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isLoading && isAuthenticated) {
            router.replace('/dashboard' as any);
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
            await signIn('password', { email, password, flow: isSignUp ? 'signUp' : 'signIn' });
        } catch (err: any) {
            setError(err.message || 'Erreur d\'authentification');
        } finally {
            setAuthLoading(false);
        }
    };

    if (isLoading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center' }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.innerContainer}>
                {/* Header / Logo */}
                <View style={styles.header}>
                    <View style={styles.logoAndBrand}>
                        <View style={styles.cartIconContainer}>
                            <Text style={{ fontSize: 24 }}>🐣</Text>
                        </View>
                        <Text style={[styles.brandText, { color: colors.foreground }]}>AviHealth</Text>
                    </View>
                </View>

                {/* Title Section */}
                <View style={styles.titleSection}>
                    <Text style={[styles.mainTitle, { color: colors.foreground }]}>
                        {isSignUp ? 'Créer un compte' : 'Se connecter'}
                    </Text>
                    <View style={styles.subTitleRow}>
                        <Text style={[styles.subTitle, { color: colors.textMuted }]}>
                            {isSignUp ? 'Déjà un compte ? ' : 'Pas encore de compte ? '}
                        </Text>
                        <Pressable onPress={() => { setIsSignUp(!isSignUp); setError(''); }}>
                            <Text style={[styles.linkText, { color: colors.yellow || '#FFCC00' }]}>
                                {isSignUp ? 'Se connecter' : 'Créer un compte'}
                            </Text>
                        </Pressable>
                    </View>
                </View>

                {/* Social Auth */}
                <View style={styles.socialSection}>
                    <SignInWithGoogle />
                </View>

                {/* Divider */}
                <View style={styles.dividerContainer}>
                    <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                    <Text style={[styles.dividerText, { color: colors.textMuted, backgroundColor: colors.background }]}>Ou</Text>
                </View>

                {/* Form Section */}
                <View style={styles.formSection}>
                    <View style={styles.inputGroup}>
                        <Text style={[styles.label, { color: colors.foreground }]}>
                            Adresse email <Text style={{ color: colors.red }}>*</Text>
                        </Text>
                        <Input
                            placeholder=""
                            value={email}
                            onChangeText={setEmail}
                            autoCapitalize="none"
                            keyboardType="email-address"
                            containerStyle={[styles.inputContainer, { borderColor: colors.border }]}
                            style={styles.input}
                            leftIcon={<Mail size={20} color={colors.textMuted} />}
                        />
                    </View>

                    <View style={[styles.inputGroup, { marginTop: 16 }]}>
                        <Text style={[styles.label, { color: colors.foreground }]}>
                            Mot de passe <Text style={{ color: colors.red }}>*</Text>
                        </Text>
                        <Input
                            placeholder=""
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry
                            containerStyle={[styles.inputContainer, { borderColor: colors.border }]}
                            style={styles.input}
                        />
                        {isSignUp && (
                            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
                                Minimun 8 caractères, une majuscule, une minuscule et un chiffre.
                            </Text>
                        )}
                    </View>

                    {!!error && (
                        <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                    )}

                    <Button
                        style={[styles.mainButton, { backgroundColor: colors.yellow || '#FFCC00' }]}
                        onPress={handleEmailAuth}
                        disabled={authLoading}
                    >
                        {authLoading ? (
                            <ActivityIndicator color="#000" />
                        ) : (
                            <Text style={styles.mainButtonText}>
                                {isSignUp ? 'S\'inscrire' : 'Se connecter'}
                            </Text>
                        )}
                    </Button>
                </View>

                {/* Footer Info */}
                <View style={styles.footerInfo}>
                    <Text style={[styles.footerText, { color: colors.textMuted }]}>
                        Avez-vous besoin d'aide avec votre compte ?
                    </Text>
                </View>
            </View>
        </View>
    );
}


const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    innerContainer: {
        flex: 1,
        paddingHorizontal: 24,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        maxWidth: 500,
        alignSelf: 'center',
        width: '100%',
    },
    header: {
        marginBottom: 40,
    },
    logoAndBrand: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    cartIconContainer: {
        transform: [{ rotate: '-10deg' }],
    },
    brandText: {
        fontSize: 24,
        fontWeight: '900',
        letterSpacing: -1,
    },
    titleSection: {
        marginBottom: 32,
    },
    mainTitle: {
        fontSize: 36,
        fontWeight: '800',
        marginBottom: 8,
    },
    subTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
    },
    subTitle: {
        fontSize: 16,
    },
    linkText: {
        fontSize: 16,
        fontWeight: '700',
    },
    socialSection: {
        marginBottom: 24,
    },
    dividerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
        position: 'relative',
        justifyContent: 'center',
    },
    dividerLine: {
        height: 1,
        flex: 1,
    },
    dividerText: {
        position: 'absolute',
        paddingHorizontal: 16,
        fontSize: 14,
        fontWeight: '500',
    },
    formSection: {
        gap: 16,
    },
    inputGroup: {
        gap: 8,
    },
    label: {
        fontSize: 16,
        fontWeight: '700',
    },
    inputContainer: {
        height: 58,
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 16,
    },
    input: {
        fontSize: 16,
    },
    errorText: {
        fontSize: 14,
        textAlign: 'center',
        marginTop: 4,
    },
    mainButton: {
        height: 58,
        borderRadius: 20,
        marginTop: 16,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 0,
        shadowOpacity: 0,
    },
    mainButtonText: {
        color: '#000',
        fontSize: 18,
        fontWeight: '800',
    },
    footerInfo: {
        marginTop: 32,
        alignItems: 'center',
        paddingBottom: 40,
    },
    footerText: {
        fontSize: 15,
        fontWeight: '500',
    }
});
