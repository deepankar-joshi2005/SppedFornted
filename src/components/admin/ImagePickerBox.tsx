import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { resolveAssetUrl } from '../../config/api';
import { uploadImage } from '../../services/admin/upload.service';
import { GOLD, MUTED, NAVY } from '../../theme/colors';
import ImageCropperModal from './ImageCropperModal';

type Props = {
  token: string;
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  aspectRatio?: number;
  /** Replaces the default letterboxed preview of the uploaded image. */
  renderPreview?: (url: string) => ReactNode;
  onUploadingChange?: (uploading: boolean) => void;
};

const getAspectArray = (ratio?: number): [number, number] => {
  if (!ratio) return [16, 9];
  if (Math.abs(ratio - 16 / 9) < 0.05) return [16, 9];
  if (Math.abs(ratio - 1) < 0.05) return [1, 1];
  if (Math.abs(ratio - 4 / 3) < 0.05) return [4, 3];
  if (Math.abs(ratio - 3 / 4) < 0.05) return [3, 4];
  if (Math.abs(ratio - 3 / 2) < 0.05) return [3, 2];
  if (Math.abs(ratio - 2 / 1) < 0.05) return [2, 1];
  return [Math.round(ratio * 10), 10];
};

const getAspectLabel = (ratio?: number): string => {
  if (!ratio || Math.abs(ratio - 16 / 9) < 0.05) return '16:9 (App View)';
  if (Math.abs(ratio - 1) < 0.05) return '1:1 (Square)';
  if (Math.abs(ratio - 4 / 3) < 0.05) return '4:3';
  if (Math.abs(ratio - 3 / 4) < 0.05) return '3:4';
  return 'App View';
};

const getRecommendedSize = (ratio?: number): string => {
  if (!ratio || Math.abs(ratio - 16 / 9) < 0.05) return '1280 × 720 px';
  if (Math.abs(ratio - 1) < 0.05) return '512 × 512 px';
  if (Math.abs(ratio - 4 / 3) < 0.05) return '1024 × 768 px';
  if (Math.abs(ratio - 3 / 4) < 0.05) return '768 × 1024 px';
  return '';
};

export default function ImagePickerBox({
  token,
  label,
  value,
  onChange,
  aspectRatio = 16 / 9,
  renderPreview,
  onUploadingChange,
}: Props) {
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    onUploadingChange?.(uploading);
  }, [uploading]);

  // Web cropper modal states
  const [showWebCropper, setShowWebCropper] = useState(false);
  const [pendingWebImageUri, setPendingWebImageUri] = useState<string | null>(null);
  const [pendingFileName, setPendingFileName] = useState('image.jpg');
  const [pendingMimeType, setPendingMimeType] = useState('image/jpeg');

  const uploadAsset = async (uri: string, name: string, mimeType?: string | null) => {
    setUploading(true);
    try {
      const url = await uploadImage(token, {
        uri,
        name,
        mimeType,
      });
      onChange(url);
    } catch (error) {
      Alert.alert('Upload failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const pick = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow photo access to upload an image.');
      return;
    }

    const aspect = getAspectArray(aspectRatio);

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: Platform.OS !== 'web',
      aspect,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];

    if (Platform.OS === 'web') {
      setPendingWebImageUri(asset.uri);
      setPendingFileName(asset.fileName ?? `image-${Date.now()}.jpg`);
      setPendingMimeType(asset.mimeType ?? 'image/jpeg');
      setShowWebCropper(true);
      return;
    }

    await uploadAsset(asset.uri, asset.fileName ?? `image-${Date.now()}.jpg`, asset.mimeType);
  };

  const handleWebCropComplete = async (croppedUri: string) => {
    setShowWebCropper(false);
    setPendingWebImageUri(null);
    await uploadAsset(croppedUri, pendingFileName, pendingMimeType);
  };

  return (
    <>
      <Pressable
        style={[styles.box, aspectRatio ? { aspectRatio } : null]}
        onPress={pick}
        disabled={uploading}
      >
        {uploading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={NAVY} size="large" />
            <Text style={styles.loadingText}>Uploading image...</Text>
          </View>
        ) : value ? (
          <View style={styles.previewContainer}>
            {renderPreview ? (
              renderPreview(value)
            ) : (
              <Image
                source={{ uri: resolveAssetUrl(value) }}
                style={styles.preview}
                resizeMode="contain"
              />
            )}
            <View style={styles.previewBadge}>
              <Ionicons name="crop-outline" size={12} color="#FFFFFF" />
              <Text style={styles.previewBadgeText}>{getAspectLabel(aspectRatio)}</Text>
            </View>
            <View style={styles.actionsOverlay}>
              <Pressable style={styles.actionBtn} onPress={pick} hitSlop={6}>
                <Ionicons name="camera-outline" size={14} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Re-crop</Text>
              </Pressable>
              <Pressable
                style={[styles.actionBtn, styles.removeBtn]}
                onPress={() => onChange(null)}
                hitSlop={6}
              >
                <Ionicons name="trash-outline" size={14} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.placeholder}>
            <View style={styles.iconCircle}>
              <Ionicons name="crop-outline" size={22} color={NAVY} />
            </View>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.aspectPill}>
              <Text style={styles.aspectPillText}>{getAspectLabel(aspectRatio)}</Text>
            </View>
            <Text style={styles.hintText}>Tap to pick & crop to exact size</Text>
            {!!getRecommendedSize(aspectRatio) && (
              <Text style={styles.sizeHintText}>
                Recommended: {getRecommendedSize(aspectRatio)} (fills screen, no crop on app)
              </Text>
            )}
          </View>
        )}
      </Pressable>

      {/* Web Cropper Modal */}
      <ImageCropperModal
        visible={showWebCropper}
        imageUri={pendingWebImageUri}
        aspectRatio={aspectRatio}
        onCrop={handleWebCropComplete}
        onCancel={() => {
          setShowWebCropper(false);
          setPendingWebImageUri(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 110,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderStyle: 'dashed',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  loadingWrap: {
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: NAVY,
  },
  placeholder: {
    alignItems: 'center',
    gap: 5,
    padding: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EEF2F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
  },
  aspectPill: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  aspectPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: NAVY,
  },
  hintText: {
    fontSize: 11,
    color: MUTED,
    textAlign: 'center',
  },
  sizeHintText: {
    fontSize: 10,
    color: MUTED,
    textAlign: 'center',
    marginTop: 1,
  },
  previewContainer: {
    width: '100%',
    height: '100%',
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  preview: {
    width: '100%',
    height: '100%',
  },
  previewBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  previewBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionsOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },
  removeBtn: {
    backgroundColor: 'rgba(220, 38, 38, 0.88)',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
