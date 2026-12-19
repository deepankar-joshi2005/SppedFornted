import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdminNav } from '../../navigation/adminTypes';
import {
  AdminSubscriptionReport,
  getAdminSubscriptionReport,
  updateAdminSubscriptionPlan,
} from '../../services/subscription.service';
import { ERROR, MUTED, NAVY } from '../../theme/colors';

type Props = {
  token: string;
  nav: AdminNav;
};

type Filter = 'all' | 'active' | 'expired';

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function AdminSubscriptionsScreen({ token, nav }: Props) {
  const [report, setReport] = useState<AdminSubscriptionReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  // Plan editor fields
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (isRefresh?: boolean) => {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError('');
      try {
        const result = await getAdminSubscriptionReport(token);
        setReport(result);
        setTitle(result.plan.title);
        setPrice(String(result.plan.price));
        setOriginalPrice(String(result.plan.originalPrice));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load report.');
      } finally {
        isRefresh ? setRefreshing(false) : setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    load();
  }, [load]);

  const handleSavePlan = async () => {
    const p = Number(price);
    if (!Number.isFinite(p) || p < 0) {
      Alert.alert('Invalid price', 'Please enter a valid yearly price.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateAdminSubscriptionPlan(token, {
        title: title.trim() || undefined,
        price: p,
        originalPrice: Number(originalPrice) || 0,
      });
      setReport((prev) => (prev ? { ...prev, plan: updated } : prev));
      Alert.alert('Saved', 'Subscription price updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to update price.');
    } finally {
      setSaving(false);
    }
  };

  const subscribers = (report?.subscribers ?? []).filter((s) => {
    if (filter === 'all') return true;
    return s.status === filter;
  });

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.headerRow}>
        <Pressable style={styles.iconBtn} onPress={nav.pop} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color={NAVY} />
        </Pressable>
        <Text style={styles.headerTitle}>Subscriptions</Text>
        <View style={styles.iconBtn} />
      </View>

      {loading && !report && (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={NAVY} size="large" />
        </View>
      )}

      {!!error && !report && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={{ marginTop: 8 }}>
            <Text style={styles.retryText}>Tap to retry</Text>
          </Pressable>
        </View>
      )}

      {report && (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={NAVY} />
          }
        >
          {/* Plan price editor */}
          <Text style={styles.sectionTitle}>Yearly Plan Pricing</Text>
          <View style={styles.card}>
            <Text style={styles.inputLabel}>Plan Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="1 Year All-Access Plan"
              placeholderTextColor="#94A3B8"
            />
            <View style={styles.inputRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Price (₹ / year)</Text>
                <TextInput
                  style={styles.input}
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="number-pad"
                  placeholder="999"
                  placeholderTextColor="#94A3B8"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Original Price (₹)</Text>
                <TextInput
                  style={styles.input}
                  value={originalPrice}
                  onChangeText={setOriginalPrice}
                  keyboardType="number-pad"
                  placeholder="2999"
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>
            <Pressable
              style={[styles.saveBtn, saving && { opacity: 0.7 }]}
              onPress={handleSavePlan}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Save Pricing</Text>
              )}
            </Pressable>
          </View>

          {/* Stats */}
          <Text style={styles.sectionTitle}>Subscription Report</Text>
          <View style={styles.statsRow}>
            <View style={styles.statTile}>
              <Text style={[styles.statValue, { color: '#22A559' }]}>{report.stats.activeCount}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
            <View style={styles.statTile}>
              <Text style={[styles.statValue, { color: ERROR }]}>{report.stats.expiredCount}</Text>
              <Text style={styles.statLabel}>Expired</Text>
            </View>
            <View style={styles.statTile}>
              <Text style={styles.statValue}>₹{report.stats.totalRevenue}</Text>
              <Text style={styles.statLabel}>Revenue</Text>
            </View>
          </View>

          {/* Filter pills */}
          <View style={styles.filterRow}>
            {(['all', 'active', 'expired'] as Filter[]).map((f) => (
              <Pressable
                key={f}
                style={[styles.filterPill, filter === f && styles.filterPillActive]}
                onPress={() => setFilter(f)}
              >
                <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                  {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Expired'}
                </Text>
              </Pressable>
            ))}
          </View>

          {subscribers.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="diamond-outline" size={34} color={MUTED} />
              <Text style={styles.emptyText}>No subscribers in this view yet.</Text>
            </View>
          ) : (
            subscribers.map((s) => (
              <View key={s.id} style={styles.subRow}>
                <View style={styles.subAvatar}>
                  <Text style={styles.subAvatarText}>
                    {s.name
                      .split(' ')
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? '')
                      .join('')}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.subName} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={styles.subMeta} numberOfLines={1}>
                    {s.mobile || s.email}
                  </Text>
                  <Text style={styles.subDates}>
                    {formatDate(s.startAt)} → {formatDate(s.expiresAt)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <View
                    style={[
                      styles.statusPill,
                      s.status === 'active' ? styles.statusPillActive : styles.statusPillExpired,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        s.status === 'active'
                          ? styles.statusPillTextActive
                          : styles.statusPillTextExpired,
                      ]}
                    >
                      {s.status === 'active' ? `${s.daysLeft}d left` : 'Expired'}
                    </Text>
                  </View>
                  <Text style={styles.subAmount}>₹{s.amountPaid}</Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F4EF' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 8,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: NAVY },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorBox: { margin: 20, padding: 16, borderRadius: 12, backgroundColor: '#FBEAE8', alignItems: 'center' },
  errorText: { color: ERROR, fontSize: 13, textAlign: 'center' },
  retryText: { fontSize: 12, fontWeight: '700', color: NAVY },
  scrollContent: { padding: 16, paddingBottom: 30 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: NAVY, marginTop: 10, marginBottom: 10 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EDEBE4',
  },
  inputLabel: { fontSize: 12, fontWeight: '700', color: MUTED, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#D8D5CC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
  },
  inputRow: { flexDirection: 'row', gap: 12 },
  saveBtn: {
    backgroundColor: NAVY,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 2,
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  statsRow: { flexDirection: 'row', gap: 12 },
  statTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EDEBE4',
  },
  statValue: { fontSize: 20, fontWeight: '900', color: NAVY },
  statLabel: { fontSize: 11.5, color: MUTED, marginTop: 4, fontWeight: '600' },
  filterRow: { flexDirection: 'row', gap: 8, marginTop: 18, marginBottom: 12 },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDEBE4',
  },
  filterPillActive: { backgroundColor: NAVY, borderColor: NAVY },
  filterText: { fontSize: 12.5, fontWeight: '700', color: MUTED },
  filterTextActive: { color: '#FFFFFF' },
  emptyBox: { alignItems: 'center', paddingVertical: 50, gap: 10 },
  emptyText: { fontSize: 13, color: MUTED },
  subRow: {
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
  subAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EEF1F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subAvatarText: { fontSize: 14, fontWeight: '800', color: NAVY },
  subName: { fontSize: 14, fontWeight: '800', color: '#1E293B' },
  subMeta: { fontSize: 11.5, color: MUTED, marginTop: 2 },
  subDates: { fontSize: 11, color: '#64748B', marginTop: 3, fontWeight: '600' },
  statusPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  statusPillActive: { backgroundColor: '#E1F5EA' },
  statusPillExpired: { backgroundColor: '#FBEAE8' },
  statusPillText: { fontSize: 10.5, fontWeight: '800' },
  statusPillTextActive: { color: '#22A559' },
  statusPillTextExpired: { color: ERROR },
  subAmount: { fontSize: 13, fontWeight: '800', color: NAVY, marginTop: 5 },
});
