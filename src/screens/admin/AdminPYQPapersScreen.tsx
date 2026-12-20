import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AdminHeader from '../../components/admin/AdminHeader';
import ImagePickerBox from '../../components/admin/ImagePickerBox';
import PdfPickerBox, { PdfUploadResult } from '../../components/admin/PdfPickerBox';
import ToggleRow from '../../components/admin/ToggleRow';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import { AdminNav } from '../../navigation/adminTypes';
import {
  AdminPyq,
  createAdminPyq,
  deleteAdminPyq,
  getAdminPyqs,
  updateAdminPyq,
  uploadPyqPdf,
} from '../../services/admin/pyq.service';
import { ERROR, MUTED, NAVY, SOFT_SHADOW } from '../../theme/colors';

type Props = {
  token: string;
  category: string;
  categoryIcon?: string | null;
  nav: AdminNav;
};

export default function AdminPYQPapersScreen({ token, category, nav }: Props) {
  const [allPyqs, setAllPyqs] = useState<AdminPyq[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<AdminPyq | null>(null);

  const [title, setTitle] = useState('');
  const [paperIcon, setPaperIcon] = useState<string | null>(null);
  const [examName, setExamName] = useState('');
  const [year, setYear] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [accessType, setAccessType] = useState<'free' | 'paid'>('free');
  const [price, setPrice] = useState('');
  const [coachingPrice, setCoachingPrice] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const papers = useMemo(
    () => allPyqs.filter((p) => p.category === category),
    [allPyqs, category]
  );

  const load = async () => {
    setLoading(true);
    try {
      const data = await getAdminPyqs(token);
      setAllPyqs(data);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to load papers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setTitle('');
    setPaperIcon(null);
    setExamName('');
    setYear('');
    setFileUrl('');
    setFileName('');
    setFileSize(0);
    setAccessType('free');
    setPrice('');
    setCoachingPrice('');
    setIsActive(true);
  };

  const handleOpenAdd = () => {
    setEditing(null);
    resetForm();
    setModalVisible(true);
  };

  const handleOpenEdit = (item: AdminPyq) => {
    setEditing(item);
    setTitle(item.title);
    setPaperIcon(item.categoryIcon);
    setExamName(item.examName);
    setYear(String(item.year));
    setFileUrl(item.fileUrl);
    setFileName(item.fileUrl.split('/').pop() ?? '');
    setFileSize(item.fileSize);
    setAccessType(item.accessType);
    setPrice(item.price ? String(item.price) : '');
    setCoachingPrice(item.coachingPrice ? String(item.coachingPrice) : '');
    setIsActive(item.isActive);
    setModalVisible(true);
  };

  const handlePdfChange = (result: PdfUploadResult | null) => {
    setFileUrl(result?.url ?? '');
    setFileName(result?.fileName ?? '');
    setFileSize(result?.fileSize ?? 0);
  };

  const handleSave = async () => {
    if (!title.trim() || !examName.trim() || !year.trim() || !fileUrl) {
      Alert.alert('Missing details', 'Please fill title, exam name, year and upload a PDF.');
      return;
    }
    const yearNum = Number(year);
    if (!Number.isFinite(yearNum) || yearNum < 1990 || yearNum > 2100) {
      Alert.alert('Invalid year', 'Please enter a valid exam year.');
      return;
    }
    if (accessType === 'paid' && (!price || Number(price) <= 0)) {
      Alert.alert('Missing price', 'Please enter a regular price for this paid paper.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        categoryIcon: paperIcon,
        examName: examName.trim(),
        year: yearNum,
        fileUrl,
        fileSize,
        accessType,
        price: accessType === 'paid' ? Number(price) : 0,
        coachingPrice: accessType === 'paid' && coachingPrice ? Number(coachingPrice) : 0,
        isActive,
      };
      if (editing) {
        await updateAdminPyq(token, editing.id, payload);
      } else {
        await createAdminPyq(token, payload);
      }
      setModalVisible(false);
      load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save paper');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Paper', 'Are you sure you want to delete this paper?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAdminPyq(token, id);
            load();
          } catch (err) {
            Alert.alert('Error', err instanceof Error ? err.message : 'Failed to delete');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <AdminHeader
        title={category}
        subtitle="Previous year papers in this category"
        onBack={() => nav.pop()}
        right={
          <Pressable style={styles.addBtn} onPress={handleOpenAdd}>
            <Ionicons name="add" size={24} color="#FFF" />
          </Pressable>
        }
      />

      {loading ? (
        <ActivityIndicator size="large" color={NAVY} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={papers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="document-text-outline" size={34} color={MUTED} />
              <Text style={styles.emptyText}>
                No papers in this category yet.{'\n'}Tap + to upload one.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => handleOpenEdit(item)}>
              <View style={styles.cardIconWrap}>
                <Ionicons name="document-text" size={22} color={NAVY} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {item.examName} • {item.year}
                </Text>
                <View style={styles.cardTagRow}>
                  <Text style={item.accessType === 'paid' ? styles.paidTag : styles.freeTag}>
                    {item.accessType === 'paid' ? `₹${item.price} Paid` : 'Free'}
                  </Text>
                  {!item.isActive && <Text style={styles.inactiveTag}>Inactive</Text>}
                </View>
              </View>
              <Pressable onPress={() => handleDelete(item.id)} style={styles.iconBtn} hitSlop={8}>
                <Ionicons name="trash-outline" size={20} color={ERROR} />
              </Pressable>
            </Pressable>
          )}
        />
      )}

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>{editing ? 'Edit Paper' : 'Upload Paper'}</Text>
            <View style={styles.categoryChip}>
              <Ionicons name="albums-outline" size={13} color={NAVY} />
              <Text style={styles.categoryChipText}>{category}</Text>
            </View>
            <ScrollView style={{ width: '100%' }} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputLabel}>Title</Text>
              <FormInput
                icon="document-text-outline"
                placeholder="e.g. SSC CGL Tier-1 2023 Previous Year Paper"
                value={title}
                onChangeText={setTitle}
              />

              <Text style={styles.inputLabel}>Paper Icon</Text>
              <ImagePickerBox
                token={token}
                label="Upload Paper Icon"
                value={paperIcon}
                onChange={setPaperIcon}
                aspectRatio={3 / 4}
              />

              <Text style={styles.inputLabel}>Exam Name</Text>
              <FormInput
                icon="flag-outline"
                placeholder="e.g. SSC CGL, IBPS PO"
                value={examName}
                onChangeText={setExamName}
              />

              <Text style={styles.inputLabel}>Year</Text>
              <FormInput
                icon="calendar-outline"
                placeholder="e.g. 2023"
                value={year}
                onChangeText={setYear}
                keyboardType="number-pad"
              />

              <Text style={styles.inputLabel}>PYQ PDF File</Text>
              <PdfPickerBox
                label="Tap to upload PYQ PDF"
                fileUrl={fileUrl || null}
                fileName={fileName}
                fileSize={fileSize}
                onUpload={(file) => uploadPyqPdf(token, file)}
                onChange={handlePdfChange}
              />

              <Text style={[styles.inputLabel, { marginTop: 14 }]}>Access</Text>
              <View style={styles.accessRow}>
                <Pressable
                  style={[styles.accessBtn, accessType === 'free' && styles.accessBtnActive]}
                  onPress={() => setAccessType('free')}
                >
                  <Text
                    style={[styles.accessBtnText, accessType === 'free' && styles.accessBtnTextActive]}
                  >
                    Free
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.accessBtn, accessType === 'paid' && styles.accessBtnActive]}
                  onPress={() => setAccessType('paid')}
                >
                  <Text
                    style={[styles.accessBtnText, accessType === 'paid' && styles.accessBtnTextActive]}
                  >
                    Paid
                  </Text>
                </Pressable>
              </View>

              {accessType === 'paid' && (
                <>
                  <Text style={styles.inputLabel}>Regular Price for Outsider Students (₹)</Text>
                  <FormInput
                    icon="pricetag-outline"
                    placeholder="e.g. 49"
                    value={price}
                    onChangeText={setPrice}
                    keyboardType="number-pad"
                  />

                  <Text style={styles.inputLabel}>Discounted Price for Coaching Students (₹)</Text>
                  <FormInput
                    icon="school-outline"
                    placeholder="0 for free for coaching students"
                    value={coachingPrice}
                    onChangeText={setCoachingPrice}
                    keyboardType="number-pad"
                  />
                </>
              )}

              <View style={{ marginTop: 16 }}>
                <ToggleRow
                  label="Active"
                  description="Visible to students"
                  value={isActive}
                  onChange={setIsActive}
                />
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable
                style={[styles.btn, styles.cancelBtn]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label={editing ? 'Save Changes' : 'Upload Paper'}
                  onPress={handleSave}
                  loading={saving}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F4EF' },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: NAVY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: { padding: 16 },
  emptyWrap: { alignItems: 'center', marginTop: 50, gap: 12 },
  emptyText: { textAlign: 'center', color: MUTED, fontSize: 13, lineHeight: 19 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: 14,
    marginBottom: 12,
    ...SOFT_SHADOW,
  },
  cardIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#EEF1F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardInfo: { flex: 1, marginRight: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: NAVY },
  cardMeta: { fontSize: 12, color: MUTED, marginTop: 2 },
  cardTagRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  inactiveTag: { fontSize: 10.5, fontWeight: '700', color: ERROR },
  freeTag: { fontSize: 10.5, fontWeight: '700', color: '#2E9E5B' },
  paidTag: { fontSize: 10.5, fontWeight: '700', color: '#92400E' },
  iconBtn: { padding: 6 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    width: '100%',
    maxHeight: '90%',
    backgroundColor: '#FFF',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: NAVY, marginBottom: 8 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF1F7',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 10,
  },
  categoryChipText: { fontSize: 12, fontWeight: '700', color: NAVY },
  inputLabel: { fontSize: 12, fontWeight: '700', color: NAVY, marginTop: 8, marginBottom: 6 },
  accessRow: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  accessBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D9D6CC',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  accessBtnActive: { backgroundColor: NAVY, borderColor: NAVY },
  accessBtnText: { fontSize: 12.5, fontWeight: '700', color: MUTED },
  accessBtnTextActive: { color: '#FFFFFF' },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
    marginTop: 16,
    gap: 10,
  },
  btn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  cancelBtn: { backgroundColor: '#E2E8F0' },
  cancelBtnText: { color: NAVY, fontWeight: '700' },
});
