import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';
import { NAVY } from '../theme/colors';
import { buildCheckoutHtml } from '../utils/razorpayCheckout';
import { fg, themedStyles } from '../theme/theme';
import QrPaymentPanel from './QrPaymentPanel';

type CheckoutOrder = {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  title: string;
};

type Props = {
  visible: boolean;
  token: string;
  orderData: CheckoutOrder | null;
  onSuccess: (data: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => void;
  /** QR payments are verified by the server, so there is nothing left to verify. */
  onQrPaid: () => void;
  onCancel: () => void;
  onError: (errorMessage: string) => void;
};

export default function RazorpayCheckoutModal({
  visible,
  token,
  orderData,
  onSuccess,
  onQrPaid,
  onCancel,
  onError,
}: Props) {
  const [step, setStep] = useState<'choose' | 'checkout' | 'qr'>('choose');
  const orderId = orderData?.orderId;
  useEffect(() => setStep('choose'), [visible, orderId]);

  if (!orderData) return null;

  const goBack = () => (step === 'qr' ? setStep('choose') : onCancel());

  const html = buildCheckoutHtml({
    keyId: orderData.keyId,
    orderId: orderData.orderId,
    amount: orderData.amount,
    currency: orderData.currency,
    name: 'Speed Education',
    description: orderData.title,
  });

  const handleMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'success') {
        onSuccess({
          razorpay_payment_id: data.razorpay_payment_id,
          razorpay_order_id: data.razorpay_order_id,
          razorpay_signature: data.razorpay_signature,
        });
      } else if (data.type === 'cancelled') {
        onCancel();
      } else if (data.type === 'failed' || data.type === 'error') {
        onError(data.message || 'Razorpay payment was not completed.');
      }
    } catch (e) {
      onError('Payment processing error.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={goBack}>
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Pressable style={styles.closeBtn} onPress={goBack}>
            <Ionicons name="chevron-back" size={24} color={fg(NAVY)} />
          </Pressable>
          <Text style={styles.headerTitle}>
            {step === 'qr' ? 'Scan QR to Pay' : 'Razorpay Secure Payment'}
          </Text>
          <View style={styles.closeBtn} />
        </View>

        {step === 'choose' && (
          <View style={styles.chooser}>
            <Text style={styles.chooserTitle} numberOfLines={2}>{orderData.title}</Text>
            <Text style={styles.chooserAmount}>₹{orderData.amount / 100}</Text>
            <Text style={styles.chooserLabel}>How do you want to pay?</Text>
            <PayOption
              icon="phone-portrait-outline"
              title="Pay on this phone"
              subtitle="UPI apps, card, netbanking or wallet"
              onPress={() => setStep('checkout')}
            />
            <PayOption
              icon="qr-code-outline"
              title="Pay with QR code"
              subtitle="Scan from another phone using any UPI app"
              onPress={() => setStep('qr')}
            />
          </View>
        )}

        {step === 'qr' && (
          <QrPaymentPanel
            token={token}
            orderId={orderData.orderId}
            title={orderData.title}
            onPaid={onQrPaid}
          />
        )}

        {step === 'checkout' && <WebView
          originWhitelist={['*']}
          source={{ html }}
          onMessage={handleMessage}
          style={{ flex: 1 }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          mixedContentMode="always"
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={fg(NAVY)} />
              <Text style={styles.loadingText}>Opening Razorpay Payment Checkout...</Text>
            </View>
          )}
          onError={() => onError('Failed to load payment page. Please try again.')}
        />}
      </SafeAreaView>
    </Modal>
  );
}

function PayOption(props: {
  icon: 'phone-portrait-outline' | 'qr-code-outline';
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.option} onPress={props.onPress} accessibilityRole="button">
      <Ionicons name={props.icon} size={28} color={fg(NAVY)} />
      <View style={styles.optionText}>
        <Text style={styles.optionTitle}>{props.title}</Text>
        <Text style={styles.optionSubtitle}>{props.subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={fg(NAVY)} />
    </Pressable>
  );
}

const styles = themedStyles({
  chooser: { flex: 1, padding: 20 },
  chooserTitle: { fontSize: 15, fontWeight: '700', color: NAVY, textAlign: 'center', marginTop: 8 },
  chooserAmount: { fontSize: 32, fontWeight: '900', color: NAVY, textAlign: 'center', marginTop: 4 },
  chooserLabel: { fontSize: 14, fontWeight: '700', color: '#5B6577', marginTop: 28, marginBottom: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  optionText: { flex: 1 },
  optionTitle: { fontSize: 15, fontWeight: '800', color: NAVY },
  optionSubtitle: { fontSize: 12.5, color: '#5B6577', marginTop: 2 },
  container: {
    flex: 1,
    backgroundColor: '#F5F4EF',
  },
  header: {
    height: 52,
    backgroundColor: '#F5F4EF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EDEBE4',
  },
  headerTitle: {
    color: NAVY,
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F4EF',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '600',
    color: NAVY,
  },
});
