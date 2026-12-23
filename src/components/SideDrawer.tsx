import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { resolveAssetUrl } from '../config/api';
import { Nav, Route, TabKey } from '../navigation/types';
import { AuthUser } from '../services/auth.service';
import { CREAM, ERROR, GOLD, GOLD_LIGHT, GOLD_TINT, MUTED, NAVY } from '../theme/colors';
import { bg, fg, themedStyles } from '../theme/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;
const DRAWER_WIDTH = Math.min(296, SCREEN_WIDTH * 0.76);

type Props = {
  visible: boolean;
  onClose: () => void;
  user: AuthUser;
  nav: Nav;
  onLogout: () => void;
};

type Action = { tab: TabKey } | { route: Route };

type Item = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  bg: string;
  action: Action;
};

const getInitials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

// Grouped nav items — mirrors the Profile menu plus quick access to the main
// learning sections, all driven through the existing nav stack.
const SECTIONS: { title: string; items: Item[] }[] = [
  {
    title: 'Learn',
    items: [
      { icon: 'home', label: 'Home', color: '#2563EB', bg: '#E0ECFF', action: { tab: 'home' } },
      { icon: 'school', label: 'My Courses', color: '#7CB342', bg: '#EEF6DA', action: { route: { name: 'myCourses' } } },
      { icon: 'document-text', label: 'Previous Year Papers', color: '#E91E63', bg: '#FCE4EC', action: { route: { name: 'pypsCategories' } } },
      { icon: 'library', label: 'E-Books', color: '#00897B', bg: '#D9F2EF', action: { route: { name: 'ebooks' } } },
      { icon: 'clipboard', label: 'Sectional Tests', color: '#8E24AA', bg: '#F3E5F5', action: { route: { name: 'sectionalCategories' } } },
      { icon: 'journal', label: 'Live Mock Tests', color: '#5E35B1', bg: '#EDE7F6', action: { route: { name: 'liveMocks' } } },
    ],
  },
  {
    title: 'My Account',
    items: [
      { icon: 'diamond', label: 'My Subscription', color: '#D4A237', bg: GOLD_TINT, action: { route: { name: 'subscription' } } },
      { icon: 'receipt', label: 'My Orders', color: '#16A34A', bg: '#DCFCE7', action: { route: { name: 'myOrders' } } },
      { icon: 'download', label: 'My Downloads', color: '#0284C7', bg: '#DDF0FF', action: { route: { name: 'myDownloads' } } },
      { icon: 'person', label: 'Edit Profile', color: '#EA580C', bg: '#FFEDD5', action: { tab: 'profile' } },
    ],
  },
  {
    title: 'More',
    items: [
      { icon: 'notifications', label: 'Notifications', color: '#CA8A04', bg: '#FEF9C3', action: { route: { name: 'notifications' } } },
      { icon: 'star', label: 'Success Stories', color: '#DB2777', bg: '#FCE7F3', action: { route: { name: 'studentReviews' } } },
      { icon: 'share-social', label: 'Social Media', color: '#0288D1', bg: '#E1F5FE', action: { route: { name: 'socialMedia' } } },
      { icon: 'language', label: 'Language', color: '#0D9488', bg: '#CCFBF1', action: { route: { name: 'language' } } },
      { icon: 'key', label: 'Change Password', color: '#9333EA', bg: '#F3E8FF', action: { route: { name: 'changePassword' } } },
      { icon: 'help-circle', label: 'Help & Support', color: '#EF4444', bg: '#FEE2E2', action: { route: { name: 'help' } } },
    ],
  },
];

export default function SideDrawer({ visible, onClose, user, nav, onLogout }: Props) {
  const [render, setRender] = useState(visible);
  const tx = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const overlay = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setRender(true);
      Animated.parallel([
        Animated.timing(tx, {
          toValue: 0,
          duration: 270,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(overlay, { toValue: 1, duration: 270, useNativeDriver: true }),
      ]).start();
    } else if (render) {
      Animated.parallel([
        Animated.timing(tx, {
          toValue: -DRAWER_WIDTH,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(overlay, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setRender(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const go = (action: Action) => {
    onClose();
    // Let the close animation begin before the stack changes.
    setTimeout(() => {
      if ('tab' in action) nav.resetToTab(action.tab);
      else nav.push(action.route);
    }, 60);
  };

  const handleLogout = () => {
    onClose();
    setTimeout(onLogout, 60);
  };

  if (!render) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.fill}>
        <Animated.View style={[styles.overlay, { opacity: overlay }]}>
          <Pressable style={styles.fill} onPress={onClose} />
        </Animated.View>

        <Animated.View style={[styles.drawer, { transform: [{ translateX: tx }] }]}>
          <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
            {/* Header */}
            <LinearGradient
              colors={bg([GOLD_LIGHT, GOLD])}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.header}
            >
              <View style={styles.avatar}>
                {user.profileImage ? (
                  <Image source={{ uri: resolveAssetUrl(user.profileImage) }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarText}>{getInitials(user.name) || 'S'}</Text>
                )}
              </View>
              <View style={styles.headerInfo}>
                <Text style={styles.headerName} numberOfLines={1}>
                  {user.name || 'Student'}
                </Text>
                {!!user.email && (
                  <Text style={styles.headerEmail} numberOfLines={1}>
                    {user.email}
                  </Text>
                )}
                <Pressable style={styles.profileBtn} onPress={() => go({ tab: 'profile' })}>
                  <Text style={styles.profileBtnText}>View Profile</Text>
                  <Ionicons name="chevron-forward" size={12} color={NAVY} />
                </Pressable>
              </View>
              <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
                <Ionicons name="close" size={20} color={NAVY} />
              </Pressable>
            </LinearGradient>

            <ScrollView
              style={styles.fill}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {SECTIONS.map((section) => (
                <View key={section.title} style={styles.section}>
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  {section.items.map((item) => (
                    <Pressable
                      key={item.label}
                      style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
                      onPress={() => go(item.action)}
                    >
                      <View style={[styles.itemIcon, { backgroundColor: bg(item.bg) }]}>
                        <Ionicons name={item.icon} size={18} color={fg(item.color)} />
                      </View>
                      <Text style={styles.itemLabel}>{item.label}</Text>
                      <Ionicons name="chevron-forward" size={16} color={fg('#C3BCA9')} />
                    </Pressable>
                  ))}
                </View>
              ))}

              <Pressable style={styles.logoutBtn} onPress={handleLogout}>
                <Ionicons name="log-out-outline" size={18} color={fg(ERROR)} />
                <Text style={styles.logoutText}>Logout</Text>
              </Pressable>

              <Text style={styles.brandText}>Speed Education</Text>
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = themedStyles({
  fill: { flex: 1 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(12,18,35,0.45)',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: DRAWER_WIDTH,
    backgroundColor: CREAM,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 18,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarText: { fontSize: 18, fontWeight: '800', color: GOLD },
  headerInfo: { flex: 1, marginLeft: 12 },
  headerName: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  headerEmail: { fontSize: 11.5, color: 'rgba(255,255,255,0.9)', marginTop: 1 },
  profileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    marginTop: 7,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  profileBtnText: { fontSize: 11, fontWeight: '800', color: NAVY },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  scrollContent: { paddingVertical: 10, paddingHorizontal: 12 },
  section: { marginBottom: 6 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: MUTED,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginLeft: 8,
    marginTop: 10,
    marginBottom: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  itemPressed: { backgroundColor: GOLD_TINT },
  itemIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: { flex: 1, marginLeft: 13, fontSize: 14, fontWeight: '600', color: '#1E293B' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    marginHorizontal: 4,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FADBD8',
  },
  logoutText: { color: ERROR, fontWeight: '800', fontSize: 13.5 },
  brandText: {
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#C3BCA9',
    marginTop: 16,
  },
}, {
  // The gold header stays bright, so its white pill keeps navy text.
  profileBtnText: { color: NAVY },
});
