import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions, SafeAreaView, Platform, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { router } from 'expo-router';
import {
  ArrowRight,
  Layers,
  ClipboardList,
  Scan,
  Thermometer,
  LayoutDashboard,
  CheckCircle2
} from 'lucide-react-native';
import { useColor } from '@/hooks/useColor';
import Animated, { FadeIn, FadeOut, SlideInRight, SlideOutLeft } from 'react-native-reanimated';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const STEPS = [
  {
    title: "Bienvenue sur AviHealth",
    description: "Votre compagnon intelligent pour une gestion avicole moderne et simplifiée.",
    icon: LayoutDashboard,
    color: '#6366F1'
  },
  {
    title: "Commencez par vos Lots",
    description: "La première étape est de créer vos lots (bandes). C'est la base de tout votre suivi sur l'application.",
    icon: Layers,
    color: '#22C55E'
  },
  {
    title: "Suivi Quotidien",
    description: "Enregistrez chaque jour la production d'œufs, les ventes, les dépenses et la mortalité pour garder un œil sur votre rentabilité.",
    icon: ClipboardList,
    color: '#F59E0B'
  },
  {
    title: "Santé & Intelligence Artificielle",
    description: "Utilisez notre outil de scan par IA pour détecter précocement les maladies et protéger votre cheptel.",
    icon: Scan,
    color: '#EF4444'
  },
  {
    title: "Cycles d'Incubation",
    description: "Gérez vos éclosions, surveillez la température et optimisez vos taux de réussite.",
    icon: Thermometer,
    color: '#3B82F6'
  }
];

export default function OnboardingScreen() {
  const [currentStep, setCurrentStep] = useState(0);
  const primary = useColor('primary');

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      router.replace('/account' as any);
    }
  };

  const StepContent = STEPS[currentStep];
  const Icon = StepContent.icon;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.inner}>
        {/* Skip button */}
        <TouchableOpacity
          style={styles.skipBtn}
          onPress={() => router.replace('/account' as any)}
        >
          <Text style={styles.skipText}>Passer</Text>
        </TouchableOpacity>

        <Animated.View
          key={currentStep}
          entering={SlideInRight.duration(400)}
          exiting={SlideOutLeft.duration(400)}
          style={styles.content}
        >
          <View style={[styles.iconBox, { backgroundColor: StepContent.color + '20' }]}>
            <Icon size={48} color={StepContent.color} />
          </View>

          <Text style={styles.title}>{StepContent.title}</Text>
          <Text style={styles.description}>{StepContent.description}</Text>
        </Animated.View>

        <View style={styles.footer}>
          {/* Progress dots */}
          <View style={styles.dotsRow}>
            {STEPS.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  { backgroundColor: i === currentStep ? primary : '#E2E8F0' },
                  i === currentStep && { width: 24 }
                ]}
              />
            ))}
          </View>

          <Button
            style={[styles.nextBtn, { backgroundColor: primary }]}
            onPress={handleNext}
          >
            <Text style={styles.nextBtnText}>
              {currentStep === STEPS.length - 1 ? "J'ai compris" : "Suivant"}
            </Text>
            {currentStep < STEPS.length - 1 && <ArrowRight size={20} color="white" />}
          </Button>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  inner: {
    flex: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  skipBtn: {
    alignSelf: 'flex-end',
    padding: 8,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94A3B8',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  iconBox: {
    width: 120,
    height: 120,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 36,
  },
  description: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '500',
  },
  footer: {
    gap: 32,
    marginBottom: 20,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    width: 8,
    borderRadius: 4,
  },
  nextBtn: {
    height: 60,
    borderRadius: 20,
    flexDirection: 'row',
    gap: 12,
  },
  nextBtnText: {
    color: 'white',
    fontSize: 17,
    fontWeight: '900',
  },
});
