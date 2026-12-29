import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';

const ONBOARDING_STORAGE_KEY = '@miamboxd_onboarding_seen_v1';
const { width } = Dimensions.get('window');

interface Slide {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  accent: string;
  tag: string;
  title: string;
  description: string;
}

const SLIDES: Slide[] = [
  {
    icon: 'verified',
    accent: ScrapbookColors.teal,
    tag: 'ZÉRO FAUX AVIS',
    title: '100 % vérifié par ticket de caisse',
    description:
      'Chaque avis publié sur Miamboxd est validé grâce à une photo du ticket. Fini les faux avis achetés ou gonflés.',
  },
  {
    icon: 'bookmark',
    accent: ScrapbookColors.coral,
    tag: 'TON CARNET FOODIE',
    title: 'Note tes restos & garde tes envies',
    description:
      'Repère les pépites locales autour de toi, ajoute tes prochains dîners à ta liste « À tester » et construis ton journal par ville.',
  },
  {
    icon: 'emoji-events',
    accent: ScrapbookColors.cobalt,
    tag: 'ENTRE AMIS & EN VILLE',
    title: 'Grimpe dans le classement chaque mois',
    description:
      'Suis tes amis, partage tes coups de cœur en story Instagram et tente de décrocher le titre de meilleur foodie de ta ville.',
  },
];

export function OnboardingModal() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const seen = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
        if (active && !seen) {
          setVisible(true);
        }
      } catch (e) {
        console.error('[Onboarding] read error:', e);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const finish = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setVisible(false);
    try {
      await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch (e) {
      console.error('[Onboarding] write error:', e);
    }
  };

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step < SLIDES.length - 1) {
      setStep((s) => s + 1);
    } else {
      finish();
    }
  };

  if (!visible) return null;

  const slide = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Top bar */}
          <View style={styles.topRow}>
            <Text style={styles.brand}>Miamboxd</Text>
            <TouchableOpacity onPress={finish} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Text style={styles.skipText}>Passer</Text>
            </TouchableOpacity>
          </View>

          {/* Icon Badge */}
          <View style={[styles.iconCircle, { backgroundColor: slide.accent }]}>
            <MaterialIcons name={slide.icon} size={42} color="#FFF" />
          </View>

          {/* Tag */}
          <View style={styles.tagPill}>
            <Text style={styles.tagText}>{slide.tag}</Text>
          </View>

          {/* Title & Description */}
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.description}>{slide.description}</Text>

          {/* Dots */}
          <View style={styles.dotsRow}>
            {SLIDES.map((_, idx) => (
              <View
                key={idx}
                style={[styles.dot, idx === step && styles.dotActive]}
              />
            ))}
          </View>

          {/* CTA Button */}
          <TouchableOpacity
            style={[styles.ctaButton, isLast && { backgroundColor: ScrapbookColors.coral }]}
            onPress={handleNext}
            activeOpacity={0.85}
          >
            <Text style={styles.ctaText}>{isLast ? "C'est parti !" : 'Suivant'}</Text>
            <MaterialIcons
              name={isLast ? 'restaurant' : 'arrow-forward'}
              size={18}
              color="#FFF"
            />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 22, 18, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  card: {
    width: Math.min(width - 44, 380),
    backgroundColor: ScrapbookColors.kraft,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    padding: 24,
    alignItems: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 5, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 10,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },
  brand: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 18,
    color: ScrapbookColors.ink,
    letterSpacing: -0.5,
  },
  skipText: {
    fontFamily: ScrapbookFonts.workSansSemiBold,
    fontSize: 13,
    color: ScrapbookColors.ink,
    opacity: 0.65,
  },
  iconCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  tagPill: {
    backgroundColor: ScrapbookColors.sunflower,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 12,
  },
  tagText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 10,
    color: ScrapbookColors.ink,
    letterSpacing: 1,
  },
  title: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 22,
    lineHeight: 27,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    marginBottom: 10,
  },
  description: {
    fontFamily: ScrapbookFonts.workSans,
    fontSize: 14,
    lineHeight: 21,
    color: ScrapbookColors.ink,
    opacity: 0.8,
    textAlign: 'center',
    marginBottom: 22,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: ScrapbookColors.ink,
    opacity: 0.2,
  },
  dotActive: {
    width: 22,
    opacity: 1,
    backgroundColor: ScrapbookColors.coral,
  },
  ctaButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: ScrapbookColors.ink,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    paddingVertical: 14,
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 0,
  },
  ctaText: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 15,
    color: '#FFF',
  },
});
