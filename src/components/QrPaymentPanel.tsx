import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { createQrPayment, getQrPaymentStatus, QrPayment } from '../services/qrPayments.service';
import { fg, themedStyles } from '../theme/theme';

type Props = {
  token: string;
  orderId: string;
  title: string;
  /** Called once, after the server has confirmed the payment and given access. */
  onPaid: () => void;
};

const POLL_MS = 4000;
const PAID_MESSAGE_MS = 1500;

// Razorpay sends a tall poster. Only its QR card is shown, so the code is big
// enough to scan. If the poster ever changes shape it is shown whole instead.
const POSTER = { width: 674, height: 1644 };
const CARD = { x: 97, y: 510, width: 480, height: 632 };
const CARD_WIDTH = 280;
const SCALE = CARD_WIDTH / CARD.width;

export default function QrPaymentPanel({ token, orderId, title, onPaid }: Props) {
  const [qr, setQr] = useState<QrPayment | null>(null);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [imageState, setImageState] = useState<'loading' | 'card' | 'whole' | 'failed'>('loading');
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState('');

  const mounted = useRef(true);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  const apply = useCallback((next: QrPayment) => {
    if (!mounted.current) return;
    setQr(next);
    setSecondsLeft(next.secondsLeft);
  }, []);

  const loadQr = useCallback(async () => {
    setQr(null);
    setError('');
    setNotice('');
    setImageState('loading');
    try {
      apply(await createQrPayment(token, orderId));
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : 'Could not create the QR.');
    }
  }, [apply, orderId, token]);

  useEffect(() => {
    mounted.current = true;
    loadQr();
    return () => {
      mounted.current = false;
    };
  }, [loadQr]);

  const qrId = qr?.id;
  const paid = qr?.status === 'paid';
  const expired = !!qr && !paid && secondsLeft <= 0;

  // Keep asking the server, also after the timer ends: UPI can confirm late.
  useEffect(() => {
    if (!qrId || paid) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      clearTimeout(timer);
      try {
        const next = await getQrPaymentStatus(token, qrId);
        if (!stopped) apply(next);
      } catch {
        // No internet for a moment: the next round tries again.
      }
      if (!stopped) {
        clearTimeout(timer);
        timer = setTimeout(poll, POLL_MS);
      }
    };
    timer = setTimeout(poll, POLL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') poll();
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      sub.remove();
    };
  }, [apply, paid, qrId, token]);

  useEffect(() => {
    if (!qrId || paid) return;
    const tick = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(tick);
  }, [paid, qrId]);

  useEffect(() => {
    if (!paid) return;
    const done = setTimeout(() => onPaidRef.current(), PAID_MESSAGE_MS);
    return () => clearTimeout(done);
  }, [paid]);

  const checkNow = async () => {
    if (!qrId) return;
    setChecking(true);
    setNotice('');
    try {
      const next = await getQrPaymentStatus(token, qrId);
      apply(next);
      if (mounted.current && next.status !== 'paid') {
        setNotice('Payment not received yet. If money was deducted, please wait a minute.');
      }
    } catch {
      if (mounted.current) setNotice('Could not check. Please check your internet.');
    } finally {
      if (mounted.current) setChecking(false);
    }
  };

  if (paid) {
    return (
      <View style={styles.center}>
        <Ionicons name="checkmark-circle" size={84} color="#16A34A" />
        <Text style={styles.paidTitle}>Payment received</Text>
        <Text style={styles.muted}>Unlocking {title}…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={56} color={fg('#C0392B')} />
        <Text style={styles.message}>{error}</Text>
        <Pressable style={styles.primaryBtn} onPress={loadQr}>
          <Text style={styles.primaryBtnText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (!qr) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={fg('#16315C')} />
        <Text style={styles.message}>Creating your QR code…</Text>
      </View>
    );
  }

  const time = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title} numberOfLines={2}>{title}</Text>
      <Text style={styles.amount}>₹{qr.amount}</Text>

      <View style={styles.qrFrame}>
        {expired ? (
          <View style={styles.qrFill}>
            <Ionicons name="time-outline" size={48} color="#5B6577" />
            <Text style={styles.expiredText}>This QR has expired</Text>
            <Pressable style={styles.primaryBtn} onPress={loadQr}>
              <Text style={styles.primaryBtnText}>Get a new QR</Text>
            </Pressable>
          </View>
        ) : imageState === 'failed' ? (
          <View style={styles.qrFill}>
            <Text style={styles.expiredText}>QR image could not load</Text>
            <Pressable style={styles.primaryBtn} onPress={loadQr}>
              <Text style={styles.primaryBtnText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Image
              source={{ uri: qr.imageUrl }}
              style={imageState === 'whole' ? StyleSheet.absoluteFill : styles.poster}
              resizeMode="contain"
              accessibilityLabel="Payment QR code"
              onLoad={(e) => {
                const size = e.nativeEvent.source;
                const sameShape =
                  !size?.width ||
                  Math.abs(size.width / size.height - POSTER.width / POSTER.height) < 0.01;
                setImageState(sameShape ? 'card' : 'whole');
              }}
              onError={() => setImageState('failed')}
            />
            {imageState === 'loading' && (
              <View style={styles.qrFill}>
                <ActivityIndicator size="large" color="#16315C" />
              </View>
            )}
          </>
        )}
      </View>

      {!expired && (
        <View style={styles.waitRow}>
          <ActivityIndicator size="small" color={fg('#16315C')} />
          <Text style={styles.waitText}>Waiting for payment · {time}</Text>
        </View>
      )}

      <View style={styles.steps}>
        <Text style={styles.step}>1. Open GPay, PhonePe, Paytm or any UPI app on another phone.</Text>
        <Text style={styles.step}>2. Scan this QR. The amount is already filled in.</Text>
        <Text style={styles.step}>3. Stay on this screen. It unlocks by itself after payment.</Text>
      </View>

      <Pressable style={styles.secondaryBtn} onPress={checkNow} disabled={checking}>
        {checking ? (
          <ActivityIndicator size="small" color={fg('#16315C')} />
        ) : (
          <Text style={styles.secondaryBtnText}>I have paid, check now</Text>
        )}
      </Pressable>
      {!!notice && <Text style={styles.notice}>{notice}</Text>}
    </ScrollView>
  );
}

const styles = themedStyles({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  content: { alignItems: 'center', padding: 20, paddingBottom: 36 },
  title: { fontSize: 15, fontWeight: '700', color: '#16315C', textAlign: 'center' },
  amount: { fontSize: 30, fontWeight: '900', color: '#16315C', marginTop: 2, marginBottom: 12 },
  qrFrame: {
    width: CARD_WIDTH,
    height: CARD.height * SCALE,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  poster: {
    position: 'absolute',
    width: POSTER.width * SCALE,
    height: POSTER.height * SCALE,
    left: -CARD.x * SCALE,
    top: -CARD.y * SCALE,
  },
  qrFill: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#FFFFFF',
  },
  expiredText: { fontSize: 15, fontWeight: '700', color: '#5B6577', marginTop: 8 },
  waitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  waitText: { fontSize: 14, fontWeight: '700', color: '#16315C' },
  steps: { alignSelf: 'stretch', marginTop: 16, gap: 6 },
  step: { fontSize: 13, lineHeight: 19, color: '#5B6577' },
  primaryBtn: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#16315C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  secondaryBtn: {
    alignSelf: 'stretch',
    marginTop: 18,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#16315C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: '#16315C', fontSize: 14, fontWeight: '800' },
  notice: { marginTop: 10, fontSize: 13, color: '#5B6577', textAlign: 'center' },
  message: { marginTop: 14, fontSize: 14, lineHeight: 20, color: '#5B6577', textAlign: 'center' },
  muted: { marginTop: 6, fontSize: 14, color: '#5B6577', textAlign: 'center' },
  paidTitle: { marginTop: 10, fontSize: 20, fontWeight: '900', color: '#16315C' },
});
