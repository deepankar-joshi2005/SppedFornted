import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { resolveAssetUrl } from '../config/api';

/**
 * Width / height of the home slider banners, chosen to match the height of the
 * two-row "Trending exams" card on phones. The admin crop box, the admin
 * preview and the student slider all read this one value.
 */
export const BANNER_ASPECT_RATIO = 16 / 9;

type Props = { imageUrl: string; style?: StyleProp<ViewStyle> };

/**
 * Renders a home banner identically in the admin and student panels. A 16:9
 * image fills the frame; an older banner in another shape is shown whole over
 * a blurred copy of itself instead of having its sides cut off.
 */
export default function BannerImage({ imageUrl, style }: Props) {
  const source = { uri: resolveAssetUrl(imageUrl) };
  return (
    <View style={[styles.frame, style]}>
      <Image source={source} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={18} />
      <Image source={source} style={StyleSheet.absoluteFill} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: BANNER_ASPECT_RATIO, overflow: 'hidden' },
});
