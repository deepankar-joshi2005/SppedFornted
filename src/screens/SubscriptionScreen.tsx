import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RazorpayCheckoutModal from '../components/RazorpayCheckoutModal';
import { Nav } from '../navigation/types';
import {
  createSubscriptionOrder,
  getMySubscription,
  MySubscription,
  SubscriptionOrderResponse,
  verifySubscriptionPayment,
} from '../services/subscription.service';
import { ERROR, GOLD, MUTED, NAVY } from '../theme/colors';
import { bg, fg, themedStyles } from '../theme/theme';

type Props = {
  token: string;
  nav: Nav;
};

const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function SubscriptionScreen({ token, nav }: Props) {
  const [data, setData] = useState<MySubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [buying, setBuying] = useState(false);
  const [order, setOrder] = useState<SubscriptionOrderResponse | null>(null);
  const [checkoutVisible, setCheckoutVisible] = useState(false);

  const load = useCallback(
    async (isRefresh?: boolean) => {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError('');
      try {
        const result = await getMySubscription(token);
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load subscription.');
      } finally {
        isRefresh ? setRefreshing(false) : setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    load();
  }, [load]);

  const handleSubscribe = async () => {
    setBuying(true);
    try {
      const created = await createSubscriptionOrder(token);
      setOrder(created);
      setCheckoutVisible(true);
    } catch (err) {
      Alert.alert('Payment Error', err instanceof Error ? err.message : 'Could not start payment.');
    } finally {
      setBuying(false);
    }
  };

  const handleSuccess = async (payload: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => {
    setCheckoutVisible(false);
    setLoading(true);
    try {
      await verifySubscriptionPayment(token, payload);
      await load();
      Alert.alert('Welcome to Premium! 🎉', 'Your 1 Year All-Access Plan is now active.');
    } catch (err) {
      Alert.alert('Error', 'Payment verification failed. Please contact support.');
      setLoading(false);
    }
  };

  const plan = data?.plan;
  const current = data?.current;
  const active = !!data?.active;
  const discountPercent =
    plan && plan.originalPrice > plan.price
      ? Math.round((1 - plan.price / plan.originalPrice) * 100)
      : 0;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable style={styles.iconBtn} onPress={nav.pop} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color={fg(NAVY)} />
        </Pressable>
        <Text style={styles.headerTitle}>Subscription</Text>
        <View style={styles.iconBtn} />
      </View>

      {loading && !data && (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={fg(NAVY)} size="large" />
        </View>
      )}

      {!!error && !data && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={{ marginTop: 8 }}>
            <Text style={styles.retryText}>Tap to retry</Text>
          </Pressable>
        </View>
      )}

      {data && (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={fg(NAVY)} />
          }
        >
          {/* Expiry warning banner */}
          {active && current?.expiringSoon && (
            <View style={styles.expiryBanner}>
              <Ionicons name="warning" size={20} color="#FFFFFF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.expiryBannerTitle}>Your plan is expiring soon!</Text>
                <Text style={styles.expiryBannerText}>
                  {current.daysLeft} day{current.daysLeft === 1 ? '' : 's'} left • Expires{' '}
                  {formatDate(current.expiresAt)}. Renew now to keep full access.
                </Text>
              </View>
            </View>
          )}

          {active && current ? (
            <>
              {/* Active premium card */}
              <LinearGradient
                colors={bg(['#12255A', '#1C3A7A'])}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.activeCard}
              >
                <View style={styles.activeTopRow}>
                  <View style={styles.crownBadge}>
                    <Ionicons name="diamond" size={18} color="#12255A" />
                  </View>
                  <View style={styles.subscribedTag}>
                    <Ionicons name="checkmark-circle" size={13} color="#0B3D1E" />
                    <Text style={styles.subscribedTagText}>SUBSCRIBED</Text>
                  </View>
                </View>
                <Text style={styles.activeTitle}>1 Year All-Access Plan</Text>
                <Text style={styles.activeSub}>Everything on Speed Education is unlocked for you.</Text>

                <View style={styles.activeRow}>
                  <View style={styles.activeCell}>
                    <Text style={styles.activeCellLabel}>Activated on</Text>
                    <Text style={styles.activeCellValue}>{formatDate(current.startAt)}</Text>
                  </View>
                  <View style={styles.activeCellDivider} />
                  <View style={styles.activeCell}>
                    <Text style={styles.activeCellLabel}>Valid till</Text>
                    <Text style={styles.activeCellValue}>{formatDate(current.expiresAt)}</Text>
                  </View>
                </View>

                <View style={styles.daysLeftPill}>
                  <Ionicons name="time-outline" size={14} color="#12255A" />
                  <Text style={styles.daysLeftText}>{current.daysLeft} days remaining</Text>
                </View>
              </LinearGradient>

              {current.expiringSoon && (
                <Pressable
                  style={[styles.subscribeBtnWrap, buying && { opacity: 0.7 }]}
                  onPress={handleSubscribe}
                  disabled={buying}
                >
                  <LinearGradient
                    colors={bg(['#E4483C', '#B91C1C'])}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.subscribeBtn}
                  >
                    {buying ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.subscribeBtnText}>RENEW NOW</Text>
                    )}
                  </LinearGradient>
                </Pressable>
              )}
            </>
          ) : (
            plan && (
              <>
                {/* Premium offer hero */}
                <LinearGradient
                  colors={bg(['#0F1B3B', '#20306A'])}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.heroCard}
                >
                  <View style={styles.premiumBadge}>
                    <Ionicons name="diamond" size={13} color="#12255A" />
                    <Text style={styles.premiumBadgeText}>PREMIUM</Text>
                  </View>
                  <Text style={styles.heroTitle}>{plan.title}</Text>
                  <Text style={styles.heroSubtitle}>{plan.subtitle}</Text>

                  <View style={styles.priceRow}>
                    <Text style={styles.priceCurrency}>₹</Text>
                    <Text style={styles.priceValue}>{plan.price}</Text>
                    <Text style={styles.priceDuration}>/ year</Text>
                  </View>
                  {discountPercent > 0 && (
                    <View style={styles.priceSubRow}>
                      <Text style={styles.originalPrice}>₹{plan.originalPrice}</Text>
                      <View style={styles.discountBadge}>
                        <Text style={styles.discountText}>{discountPercent}% OFF</Text>
                      </View>
                    </View>
                  )}
                </LinearGradient>

                {/* Features */}
                <View style={styles.featuresCard}>
                  <Text style={styles.featuresTitle}>What you get</Text>
                  {plan.features.map((f, i) => (
                    <View key={i} style={styles.featureRow}>
                      <Ionicons name="checkmark-circle" size={20} color={fg('#22A559')} />
                      <Text style={styles.featureText}>{f}</Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  style={[styles.subscribeBtnWrap, buying && { opacity: 0.7 }]}
                  onPress={handleSubscribe}
                  disabled={buying}
                >
                  <LinearGradient
                    colors={bg(['#072A54', '#0E447E', '#185B9E', '#EAA510'])}
                    locations={[0, 0.45, 0.72, 1]}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={styles.subscribeBtn}
                  >
                    {buying ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <View style={styles.subscribeBtnRow}>
                        <Text style={styles.subscribeBtnText}>SUBSCRIBE NOW • ₹{plan.price}</Text>
                        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                      </View>
                    )}
                  </LinearGradient>
                </Pressable>

                <View style={styles.secureRow}>
                  <Ionicons name="lock-closed-outline" size={13} color={fg(MUTED)} />
                  <Text style={styles.secureText}>100% Secure Checkout | UPI, GPay, Cards</Text>
                </View>
              </>
            )
          )}

          {/* History */}
          {data.history.length > 0 && (
            <>
              <Text style={styles.historyHeading}>Your Plans</Text>
              {data.history.map((h) => (
                <View key={h.id} style={styles.historyRow}>
                  <View style={styles.historyIconWrap}>
                    <Ionicons name="receipt-outline" size={18} color={fg(NAVY)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyTitle}>1 Year All-Access Plan</Text>
                    <Text style={styles.historyDate}>
                      {formatDate(h.startAt)} → {formatDate(h.expiresAt)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.historyAmount}>₹{h.amountPaid}</Text>
                    <View
                      style={[
                        styles.statusPill,
                        h.status === 'active' ? styles.statusPillActive : styles.statusPillExpired,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          h.status === 'active'
                            ? styles.statusPillTextActive
                            : styles.statusPillTextExpired,
                        ]}
                      >
                        {h.status === 'active' ? 'Active' : 'Expired'}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}

      <RazorpayCheckoutModal
        visible={checkoutVisible}
        token={token}
        onQrPaid={() => {
          setCheckoutVisible(false);
          load();
          Alert.alert('Welcome to Premium! 🎉', 'Your 1 Year All-Access Plan is now active.');
        }}
        orderData={order}
        onSuccess={handleSuccess}
        onCancel={() => setCheckoutVisible(false)}
        onError={(msg) => {
          setCheckoutVisible(false);
          Alert.alert('Payment Error', msg);
        }}
      />
    </SafeAreaView>
  );
}

const styles = themedStyles({
  root: { flex: 1, backgroundColor: '#F5F4EF' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 8,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '800', color: NAVY },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorBox: { margin: 20, padding: 16, borderRadius: 12, backgroundColor: '#FBEAE8', alignItems: 'center' },
  errorText: { color: ERROR, fontSize: 13, textAlign: 'center' },
  retryText: { fontSize: 12, fontWeight: '700', color: NAVY },
  scrollContent: { padding: 16, paddingBottom: 32 },

  expiryBanner: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: '#C0392B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  expiryBannerTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  expiryBannerText: { color: '#FFE2DD', fontSize: 12, marginTop: 2, lineHeight: 16 },

  activeCard: { borderRadius: 20, padding: 18 },
  activeTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  crownBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subscribedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#5CE49A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  subscribedTagText: { fontSize: 10.5, fontWeight: '900', color: '#0B3D1E', letterSpacing: 0.5 },
  activeTitle: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', marginTop: 14 },
  activeSub: { fontSize: 12.5, color: '#C5D2F0', marginTop: 4 },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 16,
  },
  activeCell: { flex: 1, alignItems: 'center' },
  activeCellDivider: { width: 1, height: 32, backgroundColor: 'rgba(255,255,255,0.15)' },
  activeCellLabel: { fontSize: 11, color: '#A9B8DE' },
  activeCellValue: { fontSize: 14, fontWeight: '800', color: '#FFFFFF', marginTop: 3 },
  daysLeftPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: GOLD,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 14,
  },
  daysLeftText: { fontSize: 12.5, fontWeight: '800', color: '#12255A' },

  heroCard: { borderRadius: 20, padding: 20 },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: GOLD,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  premiumBadgeText: { fontSize: 10.5, fontWeight: '900', color: '#12255A', letterSpacing: 0.8 },
  heroTitle: { fontSize: 24, fontWeight: '900', color: '#FFFFFF', marginTop: 14, letterSpacing: -0.5 },
  heroSubtitle: { fontSize: 13, color: '#C5D2F0', marginTop: 6, lineHeight: 18 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 18 },
  priceCurrency: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginBottom: 6 },
  priceValue: { fontSize: 48, fontWeight: '900', color: '#FFFFFF', letterSpacing: -1, lineHeight: 52 },
  priceDuration: { fontSize: 14, color: '#C5D2F0', fontWeight: '600', marginBottom: 8, marginLeft: 4 },
  priceSubRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  originalPrice: {
    fontSize: 16,
    color: '#A9B8DE',
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  discountBadge: { backgroundColor: '#22C55E', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  discountText: { fontSize: 11, fontWeight: '900', color: '#FFFFFF' },

  featuresCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#EDEBE4',
  },
  featuresTitle: { fontSize: 15, fontWeight: '800', color: NAVY, marginBottom: 12 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 11 },
  featureText: { flex: 1, fontSize: 13.5, fontWeight: '600', color: '#1E293B' },

  subscribeBtnWrap: {
    marginTop: 18,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#0A3464',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  subscribeBtn: { height: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  subscribeBtnRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subscribeBtnText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '900', letterSpacing: 0.3 },
  secureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 12 },
  secureText: { fontSize: 11.5, color: MUTED, fontWeight: '500' },

  historyHeading: { fontSize: 16, fontWeight: '800', color: NAVY, marginTop: 24, marginBottom: 10 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EDEBE4',
  },
  historyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF1F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyTitle: { fontSize: 13.5, fontWeight: '700', color: '#1E293B' },
  historyDate: { fontSize: 11.5, color: MUTED, marginTop: 3 },
  historyAmount: { fontSize: 14, fontWeight: '800', color: NAVY },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginTop: 4 },
  statusPillActive: { backgroundColor: '#E1F5EA' },
  statusPillExpired: { backgroundColor: '#F1F1EC' },
  statusPillText: { fontSize: 10, fontWeight: '800' },
  statusPillTextActive: { color: '#22A559' },
  statusPillTextExpired: { color: MUTED },
}, {
  // These sit on gold / green pills that stay bright, so the text stays dark.
  subscribedTagText: { color: '#0B3D1E' },
  daysLeftText: { color: '#12255A' },
  premiumBadgeText: { color: '#12255A' },
});
