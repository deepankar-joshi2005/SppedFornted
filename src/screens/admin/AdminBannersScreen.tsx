import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BannerImage, { BANNER_ASPECT_RATIO } from '../../components/BannerImage';
import ImagePickerBox from '../../components/admin/ImagePickerBox';
import { AdminNav } from '../../navigation/adminTypes';
import {
  getAdminBanners,
  createAdminBanner,
  updateAdminBanner,
  deleteAdminBanner,
} from '../../services/banner.service';
import { getCategories } from '../../services/admin/categories.service';
import { BannerItem } from '../../services/dashboard.service';
import { NAVY, MUTED, SOFT_SHADOW } from '../../theme/colors';

type Props = {
  token: string;
  nav: AdminNav;
};

export default function AdminBannersScreen({ token, nav }: Props) {
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [categoryNames, setCategoryNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerItem | null>(null);

  const [imageUrl, setImageUrl] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [category, setCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getAdminBanners(token);
      setBanners(data);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to load banners');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => {
    getCategories(token)
      .then((cats) => setCategoryNames(cats.filter((c) => c.isActive).map((c) => c.name)))
      .catch(() => {});
  }, [token]);

  const handleOpenAdd = () => {
    setEditingBanner(null);
    setImageUrl(''); setTitle(''); setSubtitle(''); setLinkUrl(''); setCategory('');
    setModalVisible(true);
  };

  const handleOpenEdit = (b: BannerItem) => {
    setEditingBanner(b);
    setImageUrl(b.imageUrl || ''); setTitle(b.title || '');
    setSubtitle(b.subtitle || ''); setLinkUrl(b.linkUrl || '');
    setCategory(b.category || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!imageUrl) {
      Alert.alert('Image required', 'Please upload a banner image first.');
      return;
    }
    if (!category) {
      Alert.alert('Category required', 'Please select which category this banner belongs to.');
      return;
    }
    setSaving(true);
    try {
      if (editingBanner) {
        await updateAdminBanner(token, editingBanner.id, { imageUrl, title, subtitle, linkUrl, category });
      } else {
        await createAdminBanner(token, { imageUrl, title, subtitle, linkUrl, category });
      }
      setModalVisible(false);
      load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save banner');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Banner', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await deleteAdminBanner(token, id); load(); }
        catch (err) { Alert.alert('Error', err instanceof Error ? err.message : 'Failed'); }
      }},
    ]);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => nav.pop()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={NAVY} />
        </Pressable>
        <Text style={styles.headerTitle}>Manage Home Banners</Text>
        <Pressable style={styles.addBtn} onPress={handleOpenAdd}>
          <Ionicons name="add" size={24} color="#FFF" />
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={NAVY} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={banners}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<Text style={styles.emptyText}>No banners yet. Tap + to add.</Text>}
          renderItem={({ item }) => (
            <View style={styles.bannerCard}>
              {!!item.imageUrl && (
                <BannerImage imageUrl={item.imageUrl} style={styles.bannerThumb} />
              )}
              <View style={styles.bannerInfo}>
                <Text style={styles.bannerTitleText}>{item.title || 'Untitled Banner'}</Text>
                <Text style={styles.bannerSubtitleText} numberOfLines={1}>{item.subtitle || 'No subtitle'}</Text>
                <View style={styles.bannerCategoryTag}>
                  <Text style={styles.bannerCategoryTagText}>
                    {item.category || 'No category'}
                  </Text>
                </View>
              </View>
              <View style={styles.cardActions}>
                <Pressable onPress={() => handleOpenEdit(item)} style={styles.iconBtn}>
                  <Ionicons name="pencil-outline" size={20} color={NAVY} />
                </Pressable>
                <Pressable onPress={() => handleDelete(item.id)} style={styles.iconBtn}>
                  <Ionicons name="trash-outline" size={20} color="#DC2626" />
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>{editingBanner ? 'Edit Banner' : 'Add New Banner'}</Text>
            <ScrollView style={{ width: '100%' }}>

              {/* Image Picker */}
              <Text style={styles.inputLabel}>Banner Image (16:9)</Text>
              <Text style={styles.inputHint}>
                Crop to 16:9 landscape (1280 × 720 px). Students see the banner exactly as previewed here.
              </Text>
              <View style={styles.imagePickerWrap}>
                <ImagePickerBox
                  token={token}
                  label="Upload Banner"
                  value={imageUrl || null}
                  onChange={(url) => setImageUrl(url ?? '')}
                  aspectRatio={BANNER_ASPECT_RATIO}
                  renderPreview={(url) => <BannerImage imageUrl={url} />}
                  onUploadingChange={setUploading}
                />
              </View>

              <Text style={styles.inputLabel}>Category *</Text>
              <Text style={styles.inputHint}>
                Tapping this banner in the student app opens this category's test series.
              </Text>
              <View style={styles.pillRow}>
                {categoryNames.length === 0 && (
                  <Text style={styles.noCategoriesText}>
                    No categories found. Create one under Categories first.
                  </Text>
                )}
                {categoryNames.map((name) => (
                  <Pressable
                    key={name}
                    style={[styles.pill, category === name && styles.pillActive]}
                    onPress={() => setCategory(name)}
                  >
                    <Text style={[styles.pillText, category === name && styles.pillTextActive]}>
                      {name}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.inputLabel}>Title</Text>
              <TextInput style={styles.input} placeholder="Banner Title" value={title} onChangeText={setTitle} />

              <Text style={styles.inputLabel}>Subtitle</Text>
              <TextInput style={styles.input} placeholder="Banner Subtitle" value={subtitle} onChangeText={setSubtitle} />

              <Text style={styles.inputLabel}>Link URL (optional)</Text>
              <TextInput style={styles.input} placeholder="https://..." value={linkUrl} onChangeText={setLinkUrl} />
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable style={[styles.btn, styles.cancelBtn]} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.saveBtn]} onPress={handleSave} disabled={saving || uploading}>
                {saving ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.saveBtnText}>Save Banner</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFF',
    borderBottomWidth: 1, borderColor: '#E2E8F0',
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 16, fontWeight: '800', color: NAVY },
  addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 16 },
  emptyText: { textAlign: 'center', color: MUTED, marginTop: 40 },
  bannerCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 12, borderRadius: 14, marginBottom: 12, ...SOFT_SHADOW },
  bannerThumb: { width: 104, borderRadius: 8, marginRight: 12 },
  bannerInfo: { flex: 1, marginRight: 8 },
  bannerTitleText: { fontSize: 14, fontWeight: '800', color: NAVY },
  bannerSubtitleText: { fontSize: 12, color: MUTED, marginTop: 2 },
  bannerCategoryTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 6,
  },
  bannerCategoryTagText: { fontSize: 10.5, fontWeight: '700', color: '#4F46E5' },
  cardActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { padding: 6 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContainer: { width: '100%', maxHeight: '90%', backgroundColor: '#FFF', borderRadius: 18, padding: 20, alignItems: 'center' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: NAVY, marginBottom: 12 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: NAVY, marginTop: 12, marginBottom: 4 },
  inputHint: { fontSize: 11, color: MUTED, marginBottom: 8 },
  input: { width: '100%', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, backgroundColor: '#F8FAFC' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  pillActive: { backgroundColor: NAVY, borderColor: NAVY },
  pillText: { fontSize: 12.5, fontWeight: '600', color: MUTED },
  pillTextActive: { color: '#FFFFFF' },
  noCategoriesText: { fontSize: 12, color: '#DC2626' },
  imagePickerWrap: { width: 280, maxWidth: '100%', alignSelf: 'center' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', width: '100%', marginTop: 16, gap: 10 },
  btn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  cancelBtn: { backgroundColor: '#E2E8F0' },
  cancelBtnText: { color: NAVY, fontWeight: '700' },
  saveBtn: { backgroundColor: NAVY },
  saveBtnText: { color: '#FFF', fontWeight: '800' },
});
