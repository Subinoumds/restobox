import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ScrapbookColors, ScrapbookFonts } from '../constants/Colors';

export interface RouletteCandidate {
  place_id: string;
  name: string;
  rating?: number;
  photoUrl?: string | null;
  city?: string;
}

interface RouletteModalProps {
  visible: boolean;
  onClose: () => void;
  candidates: RouletteCandidate[];
  title?: string;
}

const { width } = Dimensions.get('window');

export function RouletteModal({
  visible,
  onClose,
  candidates,
  title = 'On mange où ce soir ? 🎲',
}: RouletteModalProps) {
  const [spinning, setSpinning] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [winner, setWinner] = useState<RouletteCandidate | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startSpin = () => {
    if (!candidates.length) return;
    clearTimer();
    setSpinning(true);
    setWinner(null);

    const totalTicks = Math.min(20, Math.max(12, candidates.length * 2));
    const finalIndex = Math.floor(Math.random() * candidates.length);
    let tick = 0;

    const runStep = () => {
      tick += 1;
      if (tick >= totalTicks) {
        setCurrentIndex(finalIndex);
        setWinner(candidates[finalIndex]);
        setSpinning(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return;
      }

      const nextIdx = Math.floor(Math.random() * candidates.length);
      setCurrentIndex(nextIdx);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // Progressive slowdown for suspense
      const progress = tick / totalTicks;
      const delay = 55 + Math.floor(progress * progress * 220);
      timerRef.current = setTimeout(runStep, delay);
    };

    runStep();
  };

  useEffect(() => {
    if (visible && candidates.length > 0) {
      startSpin();
    } else {
      clearTimer();
      setSpinning(false);
    }
    return clearTimer;
  }, [visible]);

  if (!visible) return null;

  const displayed = winner || candidates[currentIndex] || candidates[0];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <MaterialIcons name="close" size={20} color={ScrapbookColors.ink} />
            </TouchableOpacity>
          </View>

          {!displayed ? (
            <Text style={styles.emptyText}>Aucun restaurant disponible pour le tirage.</Text>
          ) : (
            <>
              <View style={[styles.polaroid, winner && styles.polaroidWinner]}>
                {displayed.photoUrl ? (
                  <Image
                    source={{ uri: displayed.photoUrl }}
                    style={styles.photo}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.photo, styles.photoPlaceholder]}>
                    <MaterialIcons name="restaurant" size={44} color={ScrapbookColors.ink} style={{ opacity: 0.45 }} />
                  </View>
                )}

                <View style={styles.caption}>
                  <Text style={styles.restoName} numberOfLines={2}>
                    {displayed.name}
                  </Text>
                  <View style={styles.metaRow}>
                    {displayed.rating ? (
                      <View style={styles.ratingPill}>
                        <Text style={styles.ratingText}>★ {Number(displayed.rating).toFixed(1)}</Text>
                      </View>
                    ) : null}
                    {displayed.city ? (
                      <Text style={styles.cityText} numberOfLines={1}>{displayed.city}</Text>
                    ) : null}
                  </View>
                </View>
              </View>

              <Text style={styles.statusText}>
                {spinning
                  ? 'Le destin choisit ton prochain dîner...'
                  : 'C\'est décidé ! Bon appétit 🎉'}
              </Text>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.rerollBtn}
                  onPress={startSpin}
                  disabled={spinning}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="casino" size={18} color={ScrapbookColors.ink} />
                  <Text style={styles.rerollText}>Relancer</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.goBtn, spinning && { opacity: 0.5 }]}
                  disabled={spinning || !winner}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (!winner) return;
                    onClose();
                    router.push(`/restaurant/${winner.place_id}`);
                  }}
                >
                  <Text style={styles.goText}>Voir la fiche</Text>
                  <MaterialIcons name="arrow-forward" size={18} color="#FFF" />
                </TouchableOpacity>
              </View>
            </>
          )}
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
    padding: 20,
  },
  card: {
    width: Math.min(width - 40, 360),
    backgroundColor: ScrapbookColors.kraft,
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    padding: 20,
    alignItems: 'center',
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 5, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 10,
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 18,
    color: ScrapbookColors.ink,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ScrapbookColors.card,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  polaroid: {
    width: '100%',
    backgroundColor: ScrapbookColors.card,
    padding: 10,
    paddingBottom: 14,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: ScrapbookColors.ink,
    transform: [{ rotate: '-1deg' }],
    shadowColor: ScrapbookColors.ink,
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 0,
  },
  polaroidWinner: {
    transform: [{ rotate: '0deg' }],
    borderColor: ScrapbookColors.coral,
  },
  photo: {
    width: '100%',
    height: 160,
    borderRadius: 6,
    backgroundColor: ScrapbookColors.kraftDark,
  },
  photoPlaceholder: {
    backgroundColor: ScrapbookColors.kraft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    marginTop: 12,
    gap: 6,
  },
  restoName: {
    fontFamily: ScrapbookFonts.bricolageExtraBold,
    fontSize: 19,
    color: ScrapbookColors.ink,
    textAlign: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ratingPill: {
    backgroundColor: ScrapbookColors.sunflower,
    borderWidth: 1.5,
    borderColor: ScrapbookColors.ink,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  ratingText: {
    fontFamily: ScrapbookFonts.monoBold,
    fontSize: 11,
    color: ScrapbookColors.ink,
  },
  cityText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 12,
    color: ScrapbookColors.ink,
    opacity: 0.7,
  },
  statusText: {
    fontFamily: ScrapbookFonts.caveat,
    fontSize: 20,
    color: ScrapbookColors.ink,
    marginTop: 14,
    marginBottom: 16,
    textAlign: 'center',
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  rerollBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.card,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    paddingVertical: 12,
  },
  rerollText: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 14,
    color: ScrapbookColors.ink,
  },
  goBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: ScrapbookColors.coral,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: ScrapbookColors.ink,
    paddingVertical: 12,
  },
  goText: {
    fontFamily: ScrapbookFonts.bricolage,
    fontSize: 14,
    color: '#FFF',
  },
  emptyText: {
    fontFamily: ScrapbookFonts.workSansMedium,
    fontSize: 14,
    color: ScrapbookColors.ink,
    textAlign: 'center',
    paddingVertical: 20,
  },
});
