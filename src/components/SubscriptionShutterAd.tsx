import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GOLD } from '../theme/colors';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
// Shutter rises from the bottom and covers ~38% of the screen — like an
// in-app ad banner sliding up into view.
const SHUTTER_HEIGHT = Math.round(SCREEN_HEIGHT * 0.38);

export type ShutterVariant = 'promo' | 'expiry';

type Props = {
  visible: boolean;
  variant: ShutterVariant;
  brand?: string;
  price?: number;
  originalPrice?: number;
  daysLeft?: number;
  expiresLabel?: string;
  onClose: () => void;
  onSubscribe: () => void;
};

export default function SubscriptionShutterAd({
  visible,
  variant,
  brand = 'SPEED EDUCATION',
  price = 999,
  originalPrice,
  daysLeft = 0,
  expiresLabel,
  onClose,
  onSubscribe,
}: Props) {
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(SHUTTER_HEIGHT + 60)).current;
  const backdrop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(backdrop, {
          toValue: 1,
          duration: 420,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      translateY.setValue(SHUTTER_HEIGHT + 60);
      backdrop.setValue(0);
    }
  }, [visible, translateY, backdrop]);

  if (!visible) return null;

  const isExpiry = variant === 'expiry';
  const panelHeight = SHUTTER_HEIGHT + insets.bottom;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <Animated.View
        style={[
          styles.shutter,
          { height: panelHeight, paddingBottom: insets.bottom + 14, transform: [{ translateY }] },
        ]}
      >
        <LinearGradient
          colors={isExpiry ? ['#7F1D1D', '#B91C1C'] : ['#0F1B3B', '#20306A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Close / cut */}
        <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={10}>
          <Ionicons name="close" size={20} color="#FFFFFF" />
        </Pressable>

        <View style={styles.handle} />

        {/* Brand */}
        <View style={styles.brandRow}>
          <View style={styles.brandBadge}>
            <Ionicons name={isExpiry ? 'warning' : 'diamond'} size={16} color="#12255A" />
          </View>
          <Text style={styles.brandText}>{brand}</Text>
        </View>

        {isExpiry ? (
          <>
            <Text style={styles.headline}>Your Plan is Expiring!</Text>
            <Text style={styles.subline}>
              Only {daysLeft} day{daysLeft === 1 ? '' : 's'} left
              {expiresLabel ? ` • Expires ${expiresLabel}` : ''}. Renew now so you don't lose access
              to tests, notes & PYQs.
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.headline}>1 Year All-Access Plan</Text>
            <View style={styles.priceRow}>
              <Text style={styles.priceOnly}>Only</Text>
              <Text style={styles.priceValue}>₹{price}</Text>
              <Text style={styles.priceYear}>/year</Text>
              {!!originalPrice && originalPrice > price && (
                <Text style={styles.priceStrike}>₹{originalPrice}</Text>
              )}
            </View>
            <Text style={styles.subline}>
              Unlock ALL test series, sectional tests, PYQs & premium e-books — everything free for a
              full year.
            </Text>
          </>
        )}

        <Pressable style={styles.ctaWrap} onPress={onSubscribe}>
          <LinearGradient
            colors={isExpiry ? ['#FACC15', '#F59E0B'] : ['#F6C544', '#EAA510']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.cta}
          >
            <Text style={styles.ctaText}>{isExpiry ? 'RENEW NOW' : 'SUBSCRIBE NOW'}</Text>
            <Ionicons name="arrow-forward" size={18} color="#12255A" />
          </LinearGradient>
        </Pressable>

        <Pressable onPress={onClose} hitSlop={8}>
          <Text style={styles.laterText}>Maybe later</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  shutter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    paddingHorizontal: 22,
    paddingTop: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 24,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  handle: {
    width: 42,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.4)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1 },
  headline: { fontSize: 24, fontWeight: '900', color: '#FFFFFF', marginTop: 14, letterSpacing: -0.5 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 8 },
  priceOnly: { fontSize: 14, color: '#C5D2F0', fontWeight: '700', marginBottom: 6 },
  priceValue: { fontSize: 36, fontWeight: '900', color: GOLD, letterSpacing: -1, lineHeight: 38 },
  priceYear: { fontSize: 14, color: '#C5D2F0', fontWeight: '600', marginBottom: 6 },
  priceStrike: {
    fontSize: 15,
    color: '#A9B8DE',
    textDecorationLine: 'line-through',
    fontWeight: '600',
    marginBottom: 7,
    marginLeft: 4,
  },
  subline: { fontSize: 13, color: '#E2E8F7', marginTop: 10, lineHeight: 18 },
  ctaWrap: {
    marginTop: 18,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 4,
  },
  cta: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: { fontSize: 15.5, fontWeight: '900', color: '#12255A', letterSpacing: 0.3 },
  laterText: {
    textAlign: 'center',
    color: '#C5D2F0',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
  },
});
