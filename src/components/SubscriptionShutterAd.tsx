import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bg, fg, themedStyles } from '../theme/theme';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const OFFSCREEN = Math.round(SCREEN_HEIGHT * 0.6);
const LOGO = require('../../assets/icon.png');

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
  originalPrice = 2999,
  daysLeft = 0,
  expiresLabel,
  onClose,
  onSubscribe,
}: Props) {
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(OFFSCREEN)).current;
  const backdrop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(backdrop, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      translateY.setValue(OFFSCREEN);
      backdrop.setValue(0);
    }
  }, [visible, translateY, backdrop]);

  if (!visible) return null;

  const isExpiry = variant === 'expiry';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Dim backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      {/* Sheet */}
      <Animated.View
        style={[
          styles.sheet,
          { paddingBottom: insets.bottom + 8, transform: [{ translateY }] },
        ]}
      >
        {/* Decorative yellow blob — top-right */}
        <View style={styles.blobTopRight} pointerEvents="none" />
        {/* Decorative yellow blob — bottom-left */}
        <View style={styles.blobBottomLeft} pointerEvents="none" />

        {/* Drag handle */}
        <View style={styles.handle} />

        {/* Close button */}
        <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={12}>
          <View style={styles.closeBtnInner}>
            <Text style={styles.closeBtnText}>✕</Text>
          </View>
        </Pressable>

        {isExpiry ? (
          /* ─── EXPIRY VARIANT ─────────────────────────────────── */
          <View style={styles.body}>
            {/* Brand row */}
            <View style={styles.brandRow}>
              <View style={styles.logoBadge}>
                <Image source={LOGO} style={styles.logoImg} resizeMode="contain" />
              </View>
              <Text style={styles.brandLabel}>{brand}</Text>
            </View>

            {/* Alert icon + headline */}
            <View style={styles.expiryAlertRow}>
              <View style={styles.expiryIconCircle}>
                <Ionicons name="warning" size={22} color={fg('#D97706')} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.expiryHeadline}>Your Plan is Expiring!</Text>
                <Text style={styles.expirySubline}>
                  Only{' '}
                  <Text style={styles.expiryDaysBold}>
                    {daysLeft} day{daysLeft === 1 ? '' : 's'}
                  </Text>{' '}
                  left{expiresLabel ? ` • Expires ${expiresLabel}` : ''}
                </Text>
              </View>
            </View>

            {/* Renew info */}
            <View style={styles.expiryInfoBox}>
              <Ionicons name="rocket" size={16} color={fg('#D97706')} style={{ marginRight: 8 }} />
              <Text style={styles.expiryInfoText}>
                Renew now to keep access to ALL tests, sectional, PYQs &amp; e-books.
              </Text>
            </View>

            {/* Price row */}
            <View style={styles.priceRow}>
              <Text style={styles.priceOnly}>Renew at</Text>
              <View style={styles.pricePill}>
                <Text style={styles.pricePillText}>₹{price}</Text>
              </View>
              <Text style={styles.priceYear}>/year</Text>
              {!!originalPrice && originalPrice > price && (
                <Text style={styles.priceStrike}>₹{originalPrice}</Text>
              )}
            </View>

            {/* CTA */}
            <Pressable onPress={onSubscribe} style={styles.ctaWrap}>
              <LinearGradient
                colors={bg(['#FBBF24', '#F59E0B'])}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.cta}
              >
                <Text style={styles.ctaText}>RENEW NOW</Text>
                <Ionicons name="arrow-forward" size={18} color="#1E3A5F" />
              </LinearGradient>
            </Pressable>

            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={styles.laterText}>Maybe later</Text>
            </Pressable>
          </View>
        ) : (
          /* ─── PROMO VARIANT ──────────────────────────────────── */
          <View style={styles.body}>
            {/* Brand row */}
            <View style={styles.brandRow}>
              <View style={styles.logoBadge}>
                <Image source={LOGO} style={styles.logoImg} resizeMode="contain" />
              </View>
              <Text style={styles.brandLabel}>{brand}</Text>
            </View>

            {/* Headline */}
            <Text style={styles.promoHeadline}>1 Year All-Access Plan</Text>

            {/* Price row */}
            <View style={styles.priceRow}>
              <Text style={styles.priceOnly}>Only</Text>
              <View style={styles.pricePill}>
                <Text style={styles.pricePillText}>₹{price}</Text>
              </View>
              <Text style={styles.priceYear}>/year</Text>
              {!!originalPrice && originalPrice > price && (
                <Text style={styles.priceStrike}>₹{originalPrice}</Text>
              )}
            </View>

            {/* Sub-description */}
            <View style={styles.promoDescRow}>
              <Text style={styles.promoDescEmoji}>🚀</Text>
              <Text style={styles.promoDescText}>
                Unlock ALL tests, sectional, PYQs &amp; e-books — free for a full year.
              </Text>
            </View>

            {/* CTA */}
            <Pressable onPress={onSubscribe} style={styles.ctaWrap}>
              <LinearGradient
                colors={bg(['#FBBF24', '#F59E0B'])}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.cta}
              >
                <Text style={styles.ctaText}>SUBSCRIBE NOW</Text>
                <Ionicons name="arrow-forward" size={18} color="#1E3A5F" />
              </LinearGradient>
            </Pressable>

            <Pressable onPress={onClose} hitSlop={8}>
              <Text style={styles.laterText}>Maybe later</Text>
            </Pressable>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const BLOB_SIZE = 160;

const styles = themedStyles({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },

  /* ── Sheet ── */
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 28,
  },

  /* Decorative blobs */
  blobTopRight: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: BLOB_SIZE,
    height: BLOB_SIZE,
    borderRadius: BLOB_SIZE / 2,
    backgroundColor: '#FEF3C7',
    opacity: 0.9,
  },
  blobBottomLeft: {
    position: 'absolute',
    bottom: -50,
    left: -50,
    width: BLOB_SIZE + 20,
    height: BLOB_SIZE + 20,
    borderRadius: (BLOB_SIZE + 20) / 2,
    backgroundColor: '#FEF3C7',
    opacity: 0.75,
  },

  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 2,
  },

  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 16,
    zIndex: 10,
  },
  closeBtnInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '700',
    lineHeight: 16,
  },

  body: {
    paddingHorizontal: 22,
    paddingTop: 8,
  },

  /* Brand row */
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImg: { width: 34, height: 34, borderRadius: 8 },
  brandLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E3A5F',
    letterSpacing: 0.8,
  },

  /* Promo headline */
  promoHeadline: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1E3A5F',
    marginBottom: 6,
    letterSpacing: -0.3,
  },

  /* Price row — shared */
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  priceOnly: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '600',
  },
  pricePill: {
    backgroundColor: '#FBBF24',
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  pricePillText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1E3A5F',
    letterSpacing: -0.5,
  },
  priceYear: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '600',
  },
  priceStrike: {
    fontSize: 15,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },

  /* Promo description */
  promoDescRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  promoDescEmoji: { fontSize: 16, lineHeight: 20 },
  promoDescText: {
    flex: 1,
    fontSize: 13.5,
    color: '#374151',
    lineHeight: 19,
    fontWeight: '500',
  },

  /* Expiry */
  expiryAlertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  expiryIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiryHeadline: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1E3A5F',
    letterSpacing: -0.3,
  },
  expirySubline: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
    fontWeight: '500',
  },
  expiryDaysBold: {
    color: '#D97706',
    fontWeight: '800',
  },
  expiryInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  expiryInfoText: {
    flex: 1,
    fontSize: 13,
    color: '#92400E',
    lineHeight: 18,
    fontWeight: '500',
  },

  /* CTA */
  ctaWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 4,
    marginBottom: 6,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  cta: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1E3A5F',
    letterSpacing: 0.5,
  },

  laterText: {
    textAlign: 'center',
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 4,
    marginBottom: 2,
  },
}, {
  // Text on the yellow price pill and button stays dark.
  pricePillText: { color: '#1E3A5F' },
  ctaText: { color: '#1E3A5F' },
});
