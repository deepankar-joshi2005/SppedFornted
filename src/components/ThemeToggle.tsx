import { Ionicons } from '@expo/vector-icons';
import { useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import { themedStyles, useTheme } from '../theme/theme';

/** Sun in light mode, moon in dark mode. Tap to switch. */
export default function ThemeToggle() {
  const { mode, toggleTheme } = useTheme();
  const spin = useRef(new Animated.Value(1)).current;
  const dark = mode === 'dark';

  const handlePress = () => {
    toggleTheme();
    spin.setValue(0);
    Animated.spring(spin, { toValue: 1, useNativeDriver: true, bounciness: 10, speed: 12 }).start();
  };

  return (
    <Pressable
      style={styles.wrap}
      onPress={handlePress}
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityState={{ checked: dark }}
      accessibilityLabel="Dark mode"
    >
      <Animated.View
        style={{
          transform: [
            { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] }) },
            { scale: spin.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
          ],
        }}
      >
        <Ionicons name={dark ? 'moon' : 'sunny'} size={19} color={dark ? '#E9C468' : '#E59A0C'} />
      </Animated.View>
    </Pressable>
  );
}

const styles = themedStyles(
  {
    wrap: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FFF6E0',
      borderWidth: 1,
      borderColor: '#F3E2B8',
    },
  },
  { wrap: { backgroundColor: '#1F2B42', borderColor: '#33425E' } }
);
