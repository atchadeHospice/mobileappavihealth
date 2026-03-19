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

export default function AiScanScreen() {
  const router = useRouter();
  const primary = useColor('primary');
  const textMuted = useColor('textMuted');

  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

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
      allowsEditing: true,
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
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
      setPrediction(null);
      setError(null);
    }
  };

  const analyzeImage = async () => {
    if (!image) return;

    setLoading(true);
    setError(null);
    setPrediction(null);

    try {
      const formData = new FormData();

      // Preparation of file to be sent
      const filename = image.split('/').pop() || 'photo.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      // React Native requires this format for FormData
      formData.append('file', {
        uri: Platform.OS === 'android' ? image : image.replace('file://', ''),
        name: filename,
        type: type,
      } as any);

      // Using /predict as root / returns 405 on POST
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
      setPrediction(result);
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
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: 'white',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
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
    elevation: 4,
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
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
    backgroundColor: '#F8FAFC',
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
