import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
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
import ToggleRow from '../../components/admin/ToggleRow';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import { resolveAssetUrl } from '../../config/api';
import { AdminNav } from '../../navigation/adminTypes';
import {
  AdminPyqCategory,
  createPyqCategory,
  deletePyqCategory,
  getPyqCategories,
  updatePyqCategory,
} from '../../services/admin/pyqCategories.service';
import { ERROR, MUTED, NAVY, SOFT_SHADOW } from '../../theme/colors';

type Props = {
  token: string;
  nav: AdminNav;
};

export default function AdminPYQScreen({ token, nav }: Props) {
  const [categories, setCategories] = useState<AdminPyqCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<AdminPyqCategory | null>(null);

  const [name, setName] = useState('');
  const [iconImage, setIconImage] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getPyqCategories(token);
      setCategories(data);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to load PYQ categories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setName('');
    setIconImage(null);
    setIsActive(true);
  };

  const handleOpenAdd = () => {
    setEditing(null);
    resetForm();
    setModalVisible(true);
  };

  const handleOpenEdit = (item: AdminPyqCategory) => {
    setEditing(item);
    setName(item.name);
    setIconImage(item.iconImage);
    setIsActive(item.isActive);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Missing name', 'Please enter a category name.');
      return;
    }
    setSaving(true);
    try {
      const payload = { name: name.trim(), iconImage, isActive };
      if (editing) {
        await updatePyqCategory(token, editing.id, payload);
      } else {
        await createPyqCategory(token, payload);
      }
      setModalVisible(false);
      load();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: AdminPyqCategory) => {
    Alert.alert(
      'Delete Category',
      `Delete "${item.name}"?${
        item.paperCount > 0
          ? ` This will also delete ${item.paperCount} paper${item.paperCount === 1 ? '' : 's'} inside it.`
          : ''
      }`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePyqCategory(token, item.id);
              load();
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Failed to delete');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <AdminHeader
        title="Previous Year Papers"
        subtitle="Manage PYQ categories & their papers"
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
          data={categories}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="albums-outline" size={34} color={MUTED} />
              <Text style={styles.emptyText}>
                No PYQ categories yet.{'\n'}Tap + to create your first one.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() =>
                nav.push({ name: 'pyqPapers', category: item.name, categoryIcon: item.iconImage })
              }
            >
              <View style={styles.cardIconWrap}>
                {item.iconImage ? (
                  <Image
                    source={{ uri: resolveAssetUrl(item.iconImage) }}
                    style={styles.cardIconImg}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons name="document-text" size={22} color={NAVY} />
                )}
              </View>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {item.paperCount} paper{item.paperCount === 1 ? '' : 's'}
                </Text>
                {!item.isActive && <Text style={styles.inactiveTag}>Inactive</Text>}
              </View>
              <Pressable onPress={() => handleOpenEdit(item)} style={styles.iconBtn} hitSlop={8}>
                <Ionicons name="create-outline" size={20} color={NAVY} />
              </Pressable>
              <Pressable onPress={() => handleDelete(item)} style={styles.iconBtn} hitSlop={8}>
                <Ionicons name="trash-outline" size={20} color={ERROR} />
              </Pressable>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </Pressable>
          )}
        />
      )}

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>
              {editing ? 'Edit PYQ Category' : 'New PYQ Category'}
            </Text>
            <ScrollView style={{ width: '100%' }} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputLabel}>Category Name</Text>
              <FormInput
                icon="albums-outline"
                placeholder="e.g. SSC, Railway, Banking"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.inputLabel}>Category Icon</Text>
              <ImagePickerBox
                token={token}
                label="Upload Category Icon"
                value={iconImage}
                onChange={setIconImage}
                aspectRatio={3 / 4}
              />

              <View style={{ marginTop: 16 }}>
                <ToggleRow
                  label="Active"
                  description="Show this category to students"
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
                  label={editing ? 'Save Changes' : 'Create Category'}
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
    width: 48,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#EEF1F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  cardIconImg: { width: '100%', height: '100%' },
  cardInfo: { flex: 1, marginRight: 4 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: NAVY },
  cardMeta: { fontSize: 12, color: MUTED, marginTop: 2 },
  inactiveTag: { fontSize: 10.5, fontWeight: '700', color: ERROR, marginTop: 3 },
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
  modalTitle: { fontSize: 17, fontWeight: '800', color: NAVY, marginBottom: 12 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: NAVY, marginTop: 8, marginBottom: 6 },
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
