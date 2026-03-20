import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Platform, Dimensions, Linking, Alert } from 'react-native';
import { Text } from '@/components/ui/text';
import { useColor } from '@/hooks/useColor';
import { useRouter } from 'expo-router';
import {
  ChevronLeft,
  CheckCircle2,
  Zap,
  Calendar,
  Infinity,
  Building2,
  Star,
  ShieldCheck
} from 'lucide-react-native';

const { width } = Dimensions.get('window');

const PLANS = [
  {
    id: 'plan_familial',
    name: 'Ferme Familiale',
    price: '5 000 F',
    period: '/ 1 mois',
    icon: <Calendar size={24} color="#3B82F6" />,
    bgColor: '#DBEAFE',
    features: [
      'Lots & Suivi illimités',
      'Analyse IA',
      'Pharmacie ',
      'Formulation Provendes',
      'Export Excel & Prophylaxie ',
      'Cloud & Multi-appareil',
      'Ajouter des collaborateurs',
    ],
    link: 'https://uqtrfoaw.mychariow.shop/monthly/checkout'
  },
  {
    id: 'plan_expert',
    name: 'Expert Pro',
    price: '24 000 F',
    period: '/ 6 mois',
    mostPopular: true,
    reduction: 'ÉCONOMISEZ 20%',
    icon: <Star size={24} color="#F59E0B" />,
    bgColor: '#FEF3C7',
    features: [
      'Lots & Suivi illimités',
      'Analyse IA illimitée',
      'Pharmacie ',
      'Formulation Provendes',
      'Export Excel & Prophylaxie ',
      'Cloud & Multi-appareil',
      'Ajouter des collaborateurs'
    ],
    link: 'https://uqtrfoaw.mychariow.shop/semestriel/checkout'
  },
  {
    id: 'plan_annuel',
    name: 'Annuel Premium',
    price: '40 000 F',
    period: '/ 1 an',
    reduction: 'ÉCONOMISEZ 33%',
    icon: <Infinity size={24} color="#8B5CF6" />,
    bgColor: '#EDE9FE',
    features: [
      'Lots & Suivi illimités',
      'Analyse IA illimitée',
      'Pharmacie  illimitée',
      'Formulation Provendes',
      'Export Excel & Prophylaxie ',
      'Cloud & Multi-appareil',
      'Ajouter des collaborateurs',
    ],
    link: 'https://uqtrfoaw.mychariow.shop/yearly/checkout'
  },
];

export default function PlansScreen() {
  const primary = useColor('primary');
  const router = useRouter();
  const [selectedPlan, setSelectedPlan] = useState('plan_expert');
  const [activeIndex, setActiveIndex] = useState(1); // On commence sur 'Annuel' qui est à l'index 1

  const handleSubscribe = (link: string) => {
    if (link.startsWith('mailto:')) {
      Linking.openURL(link);
      return;
    }

    Alert.alert(
      "Souscription",
      "Vous allez être redirigé vers notre partenaire de paiement sécurisé Chariow.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Continuer", onPress: () => Linking.openURL(link) }
      ]
    );
  };

  const onScroll = (event: any) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.round(x / (width * 0.85));
    if (index !== activeIndex && index >= 0 && index < PLANS.length) {
      setActiveIndex(index);
      setSelectedPlan(PLANS[index].id);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Plans d'Abonnement</Text>
        <View style={{ width: 44 }} />
      </View>



      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={width * 0.85 + 20}
          decelerationRate="fast"
          contentContainerStyle={styles.horizontalScroll}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {PLANS.map((plan, index) => (
            <TouchableOpacity
              key={plan.id}
              activeOpacity={0.9}
              onPress={() => {
                setSelectedPlan(plan.id);
                setActiveIndex(index);
              }}
              style={[
                styles.planCard,
                selectedPlan === plan.id && { borderColor: primary, borderWidth: 2, transform: [{ scale: 1.02 }] }
              ]}
            >
              {plan.mostPopular && (
                <View style={[styles.popularBadge, { backgroundColor: primary }]}>
                  <Text style={styles.popularText}>PLUS POPULAIRE</Text>
                </View>
              )}

              <View>
                <View style={styles.planHeader}>
                  <View style={[styles.iconBox, { backgroundColor: plan.bgColor }]}>
                    {plan.icon}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.planName}>{plan.name}</Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.planPrice}>{plan.price}</Text>
                      <Text style={styles.planPeriod}>{plan.period}</Text>
                    </View>
                    {plan.reduction && (
                      <View style={styles.reductionBadge}>
                        <Text style={styles.reductionText}>{plan.reduction}</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.featuresContainer}>
                  {plan.features.map((feature, idx) => (
                    <View key={idx} style={styles.featureRow}>
                      <View style={styles.checkWrapper}>
                        <CheckCircle2 size={14} color="#10B981" />
                      </View>
                      <Text style={styles.featureText}>{feature}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.subscribeBtn,
                  { backgroundColor: selectedPlan === plan.id ? primary : '#F1F5F9' }
                ]}
                onPress={() => handleSubscribe(plan.link)}
              >
                <Text style={[
                  styles.subscribeBtnText,
                  { color: selectedPlan === plan.id ? 'white' : '#64748B' }
                ]}>S'abonner Maintenant</Text>
                <Zap size={18} color={selectedPlan === plan.id ? 'white' : '#64748B'} />
              </TouchableOpacity>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Pagination Indicators */}
        <View style={styles.pagination}>
          {PLANS.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                activeIndex === i && { backgroundColor: primary, width: 24 }
              ]}
            />
          ))}
        </View>
      </View>

      <View style={styles.secureSection}>
        <ShieldCheck size={20} color="#94A3B8" />
        <Text style={styles.secureText}>Paiement sécurisé par Chariow</Text>
      </View>

      <View style={{ height: 40 }} />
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    backgroundColor: 'white',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  scrollContent: {
    // paddingVertical: 20,
  },
  horizontalScroll: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    gap: 20,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 10,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 10,
  },
  heroSubtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 30,
    fontWeight: '500',
  },
  planCard: {

    backgroundColor: 'white',
    borderRadius: 32,
    marginTop: 60,
    padding: 28,
    width: width * 0.85,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    position: 'relative',
    height: 520,
    justifyContent: 'space-between',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  popularBadge: {
    position: 'absolute',
    top: -14,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    zIndex: 10,
  },
  popularText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginBottom: 32,
  },
  iconBox: {
    width: 64,
    height: 64,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  planName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 6,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  planPrice: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
  },
  planPeriod: {
    fontSize: 15,
    color: '#94A3B8',
    fontWeight: '600',
  },
  featuresContainer: {
    gap: 16,
    marginBottom: 8,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  checkWrapper: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureText: {
    fontSize: 15,
    color: '#475569',
    fontWeight: '600',
  },
  subscribeBtn: {
    height: 64,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  subscribeBtnText: {
    fontSize: 17,
    fontWeight: '900',
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 30,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
  },
  secureSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 10,
  },
  secureText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '700',
  },
  reductionBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  reductionText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '900',
  }
});
