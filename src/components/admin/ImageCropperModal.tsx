import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NAVY, GOLD } from '../../theme/colors';

type Props = {
  visible: boolean;
  imageUri: string | null;
  aspectRatio?: number;
  onCrop: (croppedUri: string) => void;
  onCancel: () => void;
};

export default function ImageCropperModal({
  visible,
  imageUri,
  aspectRatio = 16 / 9,
  onCrop,
  onCancel,
}: Props) {
  const [scale, setScale] = useState(1);
  const [translateX, setTranslateX] = useState(0);
  const [translateY, setTranslateY] = useState(0);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [processing, setProcessing] = useState(false);

  const { width: windowWidth, height: windowHeight } = Dimensions.get('window');
  // Fit the crop box to the screen — portrait ratios are limited by height so
  // the header and zoom controls (~280px) always stay visible.
  const cropBoxWidth = Math.min(
    windowWidth - 40,
    480,
    Math.max(windowHeight - 280, 200) * aspectRatio
  );
  const cropBoxHeight = cropBoxWidth / aspectRatio;

  const panRef = useRef({ x: 0, y: 0 });
  // Where the image was when the drag began; gesture dx/dy are totals from there.
  const panStartRef = useRef({ x: 0, y: 0 });
  panRef.current = { x: translateX, y: translateY };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        panStartRef.current = panRef.current;
      },
      onPanResponderMove: (_evt, gestureState) => {
        setTranslateX(panStartRef.current.x + gestureState.dx);
        setTranslateY(panStartRef.current.y + gestureState.dy);
      },
      onPanResponderRelease: () => {
        // Position stays as updated
      },
    })
  ).current;

  useEffect(() => {
    if (!imageUri || !visible) {
      setScale(1);
      setTranslateX(0);
      setTranslateY(0);
      setImageSize(null);
      return;
    }

    Image.getSize(
      imageUri,
      (width, height) => {
        setImageSize({ width, height });
        setScale(1);
        setTranslateX(0);
        setTranslateY(0);
      },
      () => {
        // Fallback default dimensions if size couldn't be loaded
        setImageSize({ width: 800, height: 600 });
      }
    );
  }, [imageUri, visible]);

  const handleApplyCrop = async () => {
    if (!imageUri || !imageSize) return;

    if (Platform.OS === 'web') {
      setProcessing(true);
      try {
        const croppedDataUrl = await cropOnWeb(
          imageUri,
          imageSize,
          cropBoxWidth,
          cropBoxHeight,
          scale,
          translateX,
          translateY
        );
        onCrop(croppedDataUrl);
      } catch (err) {
        console.error('Web crop failed:', err);
        // Fallback to original image if crop canvas fails
        onCrop(imageUri);
      } finally {
        setProcessing(false);
      }
    } else {
      // On native, this modal is only a fallback if native editor was bypassed
      onCrop(imageUri);
    }
  };

  if (!visible || !imageUri) return null;

  // Base display dimensions inside crop viewport
  let baseDisplayWidth = cropBoxWidth;
  let baseDisplayHeight = cropBoxHeight;
  if (imageSize && imageSize.width > 0 && imageSize.height > 0) {
    const imgRatio = imageSize.width / imageSize.height;
    if (imgRatio > aspectRatio) {
      // Image is wider than crop box: fit height
      baseDisplayHeight = cropBoxHeight;
      baseDisplayWidth = cropBoxHeight * imgRatio;
    } else {
      // Image is taller than crop box: fit width
      baseDisplayWidth = cropBoxWidth;
      baseDisplayHeight = cropBoxWidth / imgRatio;
    }
  }

  const displayedW = baseDisplayWidth * scale;
  const displayedH = baseDisplayHeight * scale;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={onCancel} style={styles.headerBtn} hitSlop={10}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </Pressable>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>Crop Image</Text>
            <Text style={styles.headerSub}>App View ({aspectRatio === 1 ? '1:1' : Math.abs(aspectRatio - 3 / 4) < 0.05 ? '3:4' : '16:9'})</Text>
          </View>
          <Pressable
            onPress={handleApplyCrop}
            style={[styles.headerBtn, styles.doneBtn]}
            disabled={processing}
          >
            {processing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.doneBtnText}>Crop & Save</Text>
            )}
          </Pressable>
        </View>

        {/* Viewport container */}
        <View style={styles.cropAreaContainer}>
          <View
            style={[
              styles.cropBox,
              {
                width: cropBoxWidth,
                height: cropBoxHeight,
              },
            ]}
            {...panResponder.panHandlers}
          >
            <View
              style={[
                styles.imageWrap,
                {
                  width: displayedW,
                  height: displayedH,
                  transform: [{ translateX }, { translateY }],
                },
              ]}
            >
              <Image
                source={{ uri: imageUri }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="contain"
              />
            </View>

            {/* Grid overlay for guidance */}
            <View style={styles.gridContainer} pointerEvents="none">
              <View style={[styles.gridLineH, { top: '33.33%' }]} />
              <View style={[styles.gridLineH, { top: '66.66%' }]} />
              <View style={[styles.gridLineV, { left: '33.33%' }]} />
              <View style={[styles.gridLineV, { left: '66.66%' }]} />
            </View>
          </View>
          <Text style={styles.guideText}>
            Drag image to reposition • Use slider below to zoom
          </Text>
        </View>

        {/* Zoom Controls */}
        <View style={styles.controlsBar}>
          <Pressable
            style={styles.zoomBtn}
            onPress={() => setScale((s) => Math.max(0.5, s - 0.15))}
          >
            <Ionicons name="remove-circle-outline" size={26} color="#FFFFFF" />
          </Pressable>

          <Text style={styles.zoomLabel}>{Math.round(scale * 100)}%</Text>

          <Pressable
            style={styles.zoomBtn}
            onPress={() => setScale((s) => Math.min(3, s + 0.15))}
          >
            <Ionicons name="add-circle-outline" size={26} color="#FFFFFF" />
          </Pressable>

          <Pressable
            style={styles.resetBtn}
            onPress={() => {
              setScale(1);
              setTranslateX(0);
              setTranslateY(0);
            }}
          >
            <Ionicons name="refresh-outline" size={18} color={GOLD} />
            <Text style={styles.resetText}>Reset</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Web Canvas cropping helper
 */
async function cropOnWeb(
  imageUri: string,
  imageSize: { width: number; height: number },
  cropBoxWidth: number,
  cropBoxHeight: number,
  scale: number,
  translateX: number,
  translateY: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = document.createElement('img');
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        // Output at high quality matching the aspect ratio (up to 1280px wide)
        const targetWidth = Math.min(1280, Math.max(imageSize.width, 800));
        const targetHeight = targetWidth / (cropBoxWidth / cropBoxHeight);

        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imageUri);
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);

        // Calculate geometry:
        // baseDisplay size:
        const imgRatio = imageSize.width / imageSize.height;
        const targetRatio = cropBoxWidth / cropBoxHeight;
        let baseW = cropBoxWidth;
        let baseH = cropBoxHeight;
        if (imgRatio > targetRatio) {
          baseH = cropBoxHeight;
          baseW = cropBoxHeight * imgRatio;
        } else {
          baseW = cropBoxWidth;
          baseH = cropBoxWidth / imgRatio;
        }

        const currentW = baseW * scale;
        const currentH = baseH * scale;

        // Image center relative to crop box center:
        // When translateX = 0, translateY = 0, center of image aligns with center of crop box.
        const cropCenterX = cropBoxWidth / 2;
        const cropCenterY = cropBoxHeight / 2;

        const imgLeftInBox = cropCenterX - currentW / 2 + translateX;
        const imgTopInBox = cropCenterY - currentH / 2 + translateY;

        // Map from crop box coordinate space to canvas output coordinate space:
        const scaleFactor = targetWidth / cropBoxWidth;

        const destX = imgLeftInBox * scaleFactor;
        const destY = imgTopInBox * scaleFactor;
        const destW = currentW * scaleFactor;
        const destH = currentH * scaleFactor;

        ctx.drawImage(img, destX, destY, destW, destH);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = (err) => reject(err);
    img.src = imageUri;
  });
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 15, 30, 0.94)',
    justifyContent: 'space-between',
    paddingVertical: 30,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  headerBtn: {
    padding: 8,
  },
  headerTitleWrap: {
    alignItems: 'center',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  headerSub: {
    color: GOLD,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  doneBtn: {
    backgroundColor: '#2E9E5B',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  cropAreaContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  cropBox: {
    overflow: 'hidden',
    backgroundColor: '#1E293B',
    borderWidth: 2,
    borderColor: GOLD,
    borderRadius: 12,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  guideText: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 12,
    textAlign: 'center',
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 12,
    backgroundColor: '#1E293B',
    borderRadius: 14,
    marginHorizontal: 10,
  },
  zoomBtn: {
    padding: 6,
  },
  zoomLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    minWidth: 46,
    textAlign: 'center',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  resetText: {
    color: GOLD,
    fontSize: 12,
    fontWeight: '600',
  },
});
