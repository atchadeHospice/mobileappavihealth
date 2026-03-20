import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  ScrollView,
  Platform,
  Alert
} from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  Camera,
  Image as ImageIcon,
  Scan,
  ChevronLeft,
  AlertCircle,
  CheckCircle2,
  Info
} from 'lucide-react-native';
import { useSubscription } from '@/hooks/useSubscription';
import { Paywall } from '@/components/ui/paywall';
import { useSQLiteContext } from 'expo-sqlite';
import { useLocalUser } from '@/hooks/useLocalUser';

export default function AiScanScreen() {
  const { isSubscribed, plan, loading: subLoading } = useSubscription();
  const { localUser } = useLocalUser();
  const db = useSQLiteContext();
  const router = useRouter();
  const primary = useColor('primary');
  const textMuted = useColor('textMuted');



  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanCount, setScanCount] = useState(0);

  React.useEffect(() => {
    if (localUser) {
      loadScanCount();
    }
  }, [localUser]);

  const loadScanCount = async () => {
    if (!localUser?.userId) return;
    try {
      const res: any = await db.getFirstAsync(
        "SELECT COUNT(*) as count FROM ai_scans WHERE userId = ? AND strftime('%Y-%m', createdAt) = strftime('%Y-%m', 'now')",
        [localUser.userId]
      );
      setScanCount(res?.count || 0);
    } catch (err) {
      console.error('[AiScan] Error loading scan count:', err);
    }
  };

  const requestPermission = async () => {
    if (Platform.OS !== 'web') {
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      const { status: libraryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (cameraStatus !== 'granted' || libraryStatus !== 'granted') {
        alert('Permission refusée pour accéder à la caméra ou à la galerie.');
        return false;
      }
      return true;
    }
    return true;
  };

  const pickImage = async () => {
    const hasPermission = await requestPermission();
    if (!hasPermission) return;

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.8,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
      setPrediction(null);
      setError(null);
    }
  };

  const takePhoto = async () => {
    const hasPermission = await requestPermission();
    if (!hasPermission) return;

    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.8,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
      setPrediction(null);
      setError(null);
    }
  };

  const analyzeImage = async () => {
    if (!image || !localUser) return;

    // Check limit before analysis
    const currentScanLimit = isSubscribed ? 1000000 : 5;
    if (scanCount >= currentScanLimit) {
      Alert.alert(
        "Limite Atteinte",
        "Vous avez atteint votre limite de 5 scans gratuits. Abonnez-vous pour des scans illimités !",
        [{ text: "Voir les Plans", onPress: () => router.push('/plans') }, { text: "Fermer", style: "cancel" }]
      );
      return;
    }

    setLoading(true);
    setError(null);
    setPrediction(null);

    try {
      const formData = new FormData();

      const filename = image.split('/').pop() || 'photo.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      formData.append('file', {
        uri: Platform.OS === 'android' ? image : image.replace('file://', ''),
        name: filename,
        type: type,
      } as any);

      const response = await fetch('https://deaseasapi.vercel.app/predict', {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (!response.ok) {
        throw new Error(`Erreur serveur: ${response.status}`);
      }

      const result = await response.json();
      const confidence = (result.confidence || 0) * 100;

      if (confidence <= 50) {
        setError("La photo n'est pas assez claire ou la maladie n'a pas pu être détectée avec certitude. Veuillez envoyer une photo plus nette et bien éclairée pour éviter un mauvais diagnostic.");
        setPrediction(null);
        setLoading(false);
        return;
      }

      setPrediction(result);

      // SAVE TO DB: Increment/Record the scan
      try {
        await db.runAsync(
          'INSERT INTO ai_scans (userId, diseaseLabel, confidence, imageUri) VALUES (?, ?, ?, ?)',
          [localUser.userId, result.prediction || result.label || 'Unknown', result.confidence || 0, image]
        );
        loadScanCount(); // Update the local counter
      } catch (dbErr) {
        console.error('[AiScan] Error saving scan to DB:', dbErr);
      }

    } catch (err: any) {
      console.error('Scan Error:', err);
      setError("Impossible d'analyser l'image. Vérifiez votre connexion internet.");
    } finally {
      setLoading(false);
    }
  };

  const getDiagnosisInfo = (prediction: any) => {
    if (!prediction) return null;

    // Define the classes in the order provided by the user
    const CLASS_MAPPING = ['Coccidiosis', 'Healthy', 'New Castle Disease', 'Salmonella'];

    // The provided API source code returns: { "prediction": string, "confidence": float, "status": "Healthy" | "Infected" }
    const label = (prediction.prediction || prediction.label || '').toLowerCase();
    const confidence = (prediction.confidence || 0) * 100;

    const diseases: Record<string, { title: string; advice: string; color: string; isHealthy: boolean }> = {
      'healthy': {
        title: 'Sain 🟢',
        advice: 'L\'oiseau ne présente pas de signes de maladie. Continuez une bonne hygiène et une alimentation équilibrée.',
        color: '#10B981',
        isHealthy: true
      },
      'coccidiosis': {
        title: 'Coccidiose ⚠️',
        advice: 'Parasite intestinal détecté. Nettoyez les litières, évitez l\'humidité et consultez pour un traitement anticoccidien.',
        color: '#F59E0B',
        isHealthy: false
      },
      'new castle disease': {
        title: 'Maladie de Newcastle 🚨',
        advice: 'Maladie virale grave. Isolez immédiatement les oiseaux atteints et contactez un vétérinaire. Vérifiez le protocole de vaccination.',
        color: '#EF4444',
        isHealthy: false
      },
      'newcastle disease': { // Alias just in case
        title: 'Maladie de Newcastle 🚨',
        advice: 'Maladie virale grave. Isolez immédiatement les oiseaux atteints et contactez un vétérinaire. Vérifiez le protocole de vaccination.',
        color: '#EF4444',
        isHealthy: false
      },
      'salmonella': {
        title: 'Salmonellose ⚠️',
        advice: 'Infection bactérienne. Améliorez l\'hygiène de l\'eau et des aliments. Un traitement antibiotique peut être nécessaire.',
        color: '#F59E0B',
        isHealthy: false
      }
    };

    // Find match or use default
    const match = Object.keys(diseases).find(key => label.includes(key));
    const info = match ? diseases[match] : {
      title: prediction.class_name || prediction.label || prediction.class || 'Diagnostic Inconnu',
      advice: 'Une condition inhabituelle a été détectée. Surveillez l\'évolution et isolez l\'oiseau par précaution.',
      color: '#6366F1',
      isHealthy: false
    };

    return { ...info, confidence };
  };

  const diagnosis = getDiagnosisInfo(prediction);

  const isScanLimitReached = !isSubscribed && scanCount >= 5;

  if (subLoading) return <View style={styles.container}><ActivityIndicator size="large" color={primary} /></View>;

  if (isScanLimitReached) {
    return (
      <Paywall
        title="Limite de Scans Atteinte"
        description="Vous avez utilisé vos 5 scans gratuits. Abonnez-vous pour profiter d'analyses de santé illimitées par IA."
      />
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Analyse Santé IA</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.infoCard}>
          <Info size={18} color={primary} />
          <Text style={styles.infoText}>
            Prenez une photo nette de l'oiseau ou de ses fientes pour détecter d'éventuels symptômes.
          </Text>
        </View>

        {/* Image Preview Area */}
        <Card style={styles.previewCard}>
          {image ? (
            <View style={styles.imageContainer}>
              <Image source={{ uri: image }} style={styles.previewImage} />
              <TouchableOpacity
                style={styles.removeImageBtn}
                onPress={() => { setImage(null); setPrediction(null); setError(null); }}
              >
                <Text style={{ color: 'white', fontWeight: '900' }}>×</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.placeholderContainer}>
              <View style={[styles.scanCircle, { borderColor: primary + '30' }]}>
                <Scan size={48} color={primary} opacity={0.5} />
              </View>
              <Text style={styles.placeholderText}>Aucune image sélectionnée</Text>
            </View>
          )}
        </Card>

        {/* Actions */}
        <View style={styles.actionsGrid}>
          <TouchableOpacity style={styles.actionItem} onPress={takePhoto}>
            <View style={[styles.actionIconBox, { backgroundColor: '#DCFCE7' }]}>
              <Camera size={24} color="#22C55E" />
            </View>
            <Text style={styles.actionLabel}>Caméra</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionItem} onPress={pickImage}>
            <View style={[styles.actionIconBox, { backgroundColor: '#DBEAFE' }]}>
              <ImageIcon size={24} color="#3B82F6" />
            </View>
            <Text style={styles.actionLabel}>Galerie</Text>
          </TouchableOpacity>
        </View>

        {image && !prediction && !loading && (
          <Button
            style={[styles.analyzeBtn, { backgroundColor: primary }]}
            onPress={analyzeImage}
          >
            <Scan size={20} color="white" style={{ marginRight: 8 }} />
            <Text style={styles.analyzeBtnText}>Lancer l'analyse</Text>
          </Button>
        )}

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={primary} />
            <Text style={styles.loadingText}>Analyse scientifique en cours...</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorContainer}>
            <AlertCircle size={20} color="#EF4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Results Section */}
        {diagnosis && (
          <View style={styles.resultsSection}>
            <Text style={styles.sectionTitle}>Résultats de l'analyse</Text>

            <Card style={styles.resultCard}>
              <View style={styles.resultHeader}>
                {diagnosis.isHealthy ? (
                  <CheckCircle2 size={24} color="#10B981" />
                ) : (
                  <AlertCircle size={24} color={diagnosis.color} />
                )}
                <Text style={[styles.resultLabel, { color: '#0F172A' }]}>
                  {diagnosis.title}
                </Text>
              </View>

              <View style={styles.confidenceContainer}>
                <View style={styles.confidenceBarBackground}>
                  <View
                    style={[
                      styles.confidenceBarFill,
                      {
                        width: `${diagnosis.confidence}%`,
                        backgroundColor: diagnosis.color
                      }
                    ]}
                  />
                </View>
                <Text style={styles.confidenceText}>
                  Confiance: {diagnosis.confidence.toFixed(1)}%
                </Text>
              </View>

              <View style={[styles.treatmentBox, { borderLeftColor: diagnosis.color }]}>
                <Text style={styles.treatmentTitle}>Conseil :</Text>
                <Text style={styles.treatmentText}>
                  {diagnosis.advice}
                </Text>
              </View>
            </Card>

            <Button
              variant="outline"
              style={styles.resetBtn}
              onPress={() => { setImage(null); setPrediction(null); }}
            >
              <Text style={{ fontWeight: '700' }}>Faire un nouveau scan</Text>
            </Button>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: 'white',
    elevation: 0,
    shadowColor: '#000',
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 24,
    paddingBottom: 60,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    padding: 16,
    borderRadius: 16,
    gap: 12,
    marginBottom: 24,
    alignItems: 'center',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#1E40AF',
    lineHeight: 18,
    fontWeight: '500',
  },
  previewCard: {
    height: 300,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    borderStyle: 'dashed',
    borderWidth: 2,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    elevation: 0,
  },
  imageContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  removeImageBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderContainer: {
    alignItems: 'center',
    gap: 16,
  },
  scanCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderStyle: 'dashed',
  },
  placeholderText: {
    fontSize: 14,
    color: '#94A3B8',
    fontWeight: '600',
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  actionItem: {
    flex: 1,
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 20,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  analyzeBtn: {
    height: 58,
    borderRadius: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    elevation: 0,
    shadowColor: '#000',
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  analyzeBtnText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '900',
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 32,
    gap: 16,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  errorContainer: {
    flexDirection: 'row',
    backgroundColor: '#FEF2F2',
    padding: 16,
    borderRadius: 12,
    gap: 10,
    alignItems: 'center',
    marginBottom: 24,
  },
  errorText: {
    fontSize: 13,
    color: '#EF4444',
    fontWeight: '600',
  },
  resultsSection: {
    gap: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  resultCard: {
    padding: 24,
    borderRadius: 24,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 20,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resultLabel: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    flex: 1,
  },
  confidenceContainer: {
    gap: 8,
  },
  confidenceBarBackground: {
    height: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  confidenceBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  confidenceText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '700',
    textAlign: 'right',
  },
  treatmentBox: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#CBD5E1',
  },
  treatmentTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#64748B',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  treatmentText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
    fontWeight: '500',
  },
  resetBtn: {
    height: 54,
    borderRadius: 18,
    marginTop: 16,
  },
});
