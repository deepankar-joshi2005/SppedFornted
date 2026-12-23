import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Linking,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import BannerImage, { BANNER_ASPECT_RATIO } from '../components/BannerImage';
import NotificationBell from '../components/NotificationBell';
import SideDrawer from '../components/SideDrawer';
import ThemeToggle from '../components/ThemeToggle';
import SubscriptionShutterAd, { ShutterVariant } from '../components/SubscriptionShutterAd';
import { resolveAssetUrl } from '../config/api';
import { Nav } from '../navigation/types';
import { getMySubscription } from '../services/subscription.service';
import {
  getDashboard,
  DashboardData,
  DashboardCategory,
  BannerItem,
  LiveMockItem,
  SuccessStoryItem,
  ActivityItem,
} from '../services/dashboard.service';
import { AuthUser } from '../services/auth.service';
import { getEbooks } from '../services/ebook.service';
import { getSocialMediaLinks, SocialMediaLink } from '../services/socialMedia.service';
import { getUpcomingMocks, UpcomingMockItem } from '../services/upcomingMock.service';
import { useLanguage } from '../context/LanguageContext';
import { getSocialPlatformMeta } from '../utils/socialPlatforms';
import { CARD_SHADOW, GOLD, GOLD_TINT, MUTED, NAVY, SOFT_SHADOW } from '../theme/colors';
import { DARK, bg, fg, isDark, themedStyles } from '../theme/theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// One slider page spans the content width; on tablets the 16:9 card itself is
// capped so a banner never grows taller than the screen.
const BANNER_PAGE_WIDTH = SCREEN_WIDTH - 36;
const BANNER_CARD_WIDTH = Math.min(BANNER_PAGE_WIDTH, 420);

// Height of the slide-down "Meet the Minds" admin panel — keep this in sync
// with the translateY outputRange below so the panel fully hides when closed.
const TEACHER_PANEL_HEIGHT = 220;

// The 3 "Connect With Us" slots in the admin panel, each with a fallback
// platform tried in order — e.g. YouTube isn't configured yet, so Facebook
// fills that slot until a YouTube link exists under Social Tags.
const SOCIAL_SLOT_PLATFORMS: string[][] = [
  ['telegram'],
  ['whatsapp'],
  ['youtube', 'facebook'],
];

const VISION_TEAM_AVATARS: { bg: string }[] = [
  { bg: '#5B8DEF' },
  { bg: '#8E6FF0' },
  { bg: '#2BB6A3' },
  { bg: '#F2879C' },
];

const OFFER_ITEMS: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string }[] = [
  { icon: 'book-outline', color: '#E3573F', label: 'Free Study\nMaterials' },
  { icon: 'trophy-outline', color: '#D9A441', label: 'Daily Mock\nTests' },
  { icon: 'videocam-outline', color: '#3A6FF7', label: 'Live Doubt\nClasses' },
];

const WHATSAPP_SUPPORT_NUMBER = '919997080097';

// Draggable WhatsApp support bubble — the dragged position (and the hidden
// state) are session-only and reset to the default spot on the next cold start.
const FAB_SIZE = 54;
const FAB_MARGIN_RIGHT = 16;
const FAB_MARGIN_BOTTOM = 40;
const FAB_DRAG_THRESHOLD = 6; // px of movement before a touch counts as a drag, not a tap
const FAB_LONG_PRESS_MS = 450; // hold this long without moving to trigger the hide prompt

function clampFabPosition(x: number, y: number, bounds: { width: number; height: number }) {
  const maxX = Math.max(0, bounds.width - FAB_SIZE);
  const maxY = Math.max(0, bounds.height - FAB_SIZE);
  return {
    x: Math.min(Math.max(x, 0), maxX),
    y: Math.min(Math.max(y, 0), maxY),
  };
}

function getDefaultFabPosition(bounds: { width: number; height: number }) {
  return clampFabPosition(
    bounds.width - FAB_SIZE - FAB_MARGIN_RIGHT,
    bounds.height - FAB_SIZE - FAB_MARGIN_BOTTOM,
    bounds
  );
}

type Props = {
  user: AuthUser;
  token: string;
  nav: Nav;
  onLogout: () => void;
};

const getInitials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

// Quick categories with badges
const QUICK_GRID_ITEMS = [
  { id: 'full', title: 'Full length', icon: 'create-outline', bg: '#E3F2FD', color: '#1E88E5' },
  { id: 'pyp', title: 'PYPs', icon: 'document-text-outline', bg: '#FCE4EC', color: '#E91E63' },
  { id: 'myCourses', title: 'My Courses', icon: 'school-outline', bg: '#F0F4C3', color: '#7CB342' },
  { id: 'ebook', title: 'EBooks', icon: 'library-outline', bg: '#E0F2F1', color: '#00897B' },
  { id: 'live', title: 'Live Mock Test', icon: 'journal-outline', bg: '#EDE7F6', color: '#5E35B1' },
  { id: 'sec', title: 'Sectional Test', icon: 'clipboard-outline', bg: '#F3E5F5', color: '#8E24AA' },
  { id: 'liveClasses', title: 'Live Classes', icon: 'videocam-outline', bg: '#FFEBEE', color: '#D32F2F' },
  { id: 'socialTag', title: 'Social Tag', icon: 'share-social-outline', bg: '#E1F5FE', color: '#0288D1' },
];

// Icon color palette — cycles through for dynamic categories
const CATEGORY_COLORS = [
  '#D32F2F', '#C2185B', '#7B1FA2', '#1976D2',
  '#00796B', '#E65100', '#16A34A', '#F57C00',
  '#0288D1', '#5E35B1', '#2E7D32', '#AD1457',
];

// Icon key palette — cycles through for dynamic categories
const CATEGORY_ICONS: string[] = [
  'ribbon-outline', 'school-outline', 'subway-outline', 'shield-checkmark-outline',
  'hardware-chip-outline', 'train-outline', 'shield-outline', 'trophy-outline',
  'book-outline', 'flash-outline', 'star-outline', 'clipboard-outline',
];

// The subscription shutter ad shows at most once per cold app launch. This
// module-level flag survives tab switches / Home remounts but resets to false
// on a fresh JS launch (app closed & reopened) — exactly the desired cadence.
let shutterShownThisLaunch = false;

export default function HomeScreen({ user, token, nav, onLogout }: Props) {
  const { t } = useLanguage();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [headerHeight, setHeaderHeight] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // ── Panel state ──────────────────────────────────────────────────────────
  // panelAnim: 0 = closed, 1 = open
  // Uses translateY + opacity with useNativeDriver:true → runs on UI thread → zero lag
  const panelAnim = useRef(new Animated.Value(0)).current;
  const isPanelOpenRef = useRef(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const scrollYRef = useRef(0);

  // Auto-sliding banners index
  const bannerFlatListRef = useRef<FlatList>(null);
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);

  // Auto-sliding live mocks index
  const liveMockFlatListRef = useRef<FlatList>(null);
  const [activeLiveMockIndex, setActiveLiveMockIndex] = useState(0);

  // Auto-sliding success stories index
  const storyFlatListRef = useRef<FlatList>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);

  // Upcoming mocks
  const [upcomingMocks, setUpcomingMocks] = useState<UpcomingMockItem[]>([]);
  const upcomingFlatListRef = useRef<FlatList>(null);
  const [activeUpcomingIndex, setActiveUpcomingIndex] = useState(0);

  // ── Subscription shutter ad ────────────────────────────────────────────────
  const [shutterVisible, setShutterVisible] = useState(false);
  const [shutterVariant, setShutterVariant] = useState<ShutterVariant>('promo');
  const [shutterInfo, setShutterInfo] = useState<{
    price: number;
    originalPrice: number;
    daysLeft: number;
    expiresLabel: string;
  }>({ price: 999, originalPrice: 0, daysLeft: 0, expiresLabel: '' });

  useEffect(() => {
    if (shutterShownThisLaunch) return;
    let cancelled = false;
    getMySubscription(token)
      .then((sub) => {
        if (cancelled || shutterShownThisLaunch) return;
        // Active & healthy → no ad. Expiring soon → red renewal shutter.
        // Not subscribed → promo shutter. Shown once per cold launch.
        if (sub.active && !sub.current?.expiringSoon) return;

        if (sub.active && sub.current?.expiringSoon) {
          const expires = new Date(sub.current.expiresAt);
          setShutterVariant('expiry');
          setShutterInfo({
            price: sub.plan.price,
            originalPrice: sub.plan.originalPrice,
            daysLeft: sub.current.daysLeft,
            expiresLabel: Number.isNaN(expires.getTime())
              ? ''
              : expires.toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                }),
          });
        } else {
          setShutterVariant('promo');
          setShutterInfo({
            price: sub.plan.price,
            originalPrice: sub.plan.originalPrice,
            daysLeft: 0,
            expiresLabel: '',
          });
        }
        shutterShownThisLaunch = true;
        setShutterVisible(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Keep ref in sync with animated value at all times
  useEffect(() => {
    const id = panelAnim.addListener(({ value }) => {
      // no-op — not needed with nativeDriver
    });
    return () => panelAnim.removeListener(id);
  }, [panelAnim]);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getDashboard(token);
      setData(result);
      // Fetch upcoming mocks in parallel — best effort
      getUpcomingMocks(token).then(setUpcomingMocks).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const [hasNewEbooks, setHasNewEbooks] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getEbooks(token)
      .then((result) => {
        if (!cancelled) setHasNewEbooks(result.some((e) => e.isNew));
      })
      .catch(() => {
        // best-effort — badge just won't show if this fails
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Social links for the "Connect With Us" pills in the admin panel —
  // best-effort, pills for unconfigured platforms just stay hidden.
  const [socialLinks, setSocialLinks] = useState<SocialMediaLink[]>([]);
  useEffect(() => {
    let cancelled = false;
    getSocialMediaLinks(token)
      .then((result) => {
        if (!cancelled) setSocialLinks(result);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleOpenSocialLink = useCallback(async (link: string) => {
    try {
      const supported = await Linking.canOpenURL(link);
      if (!supported) throw new Error('unsupported');
      await Linking.openURL(link);
    } catch {
      Alert.alert('Unable to Open', 'Please try again later.');
    }
  }, []);

  const handleGridPress = useCallback(
    (id: string) => {
      if (id === 'pyp') {
        nav.push({ name: 'pypsCategories' });
        return;
      }
      if (id === 'myCourses') {
        nav.push({ name: 'myCourses' });
        return;
      }
      if (id === 'ebook') {
        nav.push({ name: 'ebooks' });
        return;
      }
      if (id === 'liveClasses') {
        nav.push({ name: 'liveClasses' });
        return;
      }
      if (id === 'socialTag') {
        nav.push({ name: 'socialMedia' });
        return;
      }
      if (id === 'sec') {
        nav.push({ name: 'sectionalCategories' });
        return;
      }
      if (id === 'live') {
        nav.push({ name: 'liveMocks' });
        return;
      }
      nav.resetToTab('tests');
    },
    [nav]
  );

  const handleBannerPress = useCallback(
    (item: BannerItem) => {
      if (item.category) {
        nav.push({ name: 'seriesList', category: item.category });
      } else {
        nav.resetToTab('tests');
      }
    },
    [nav]
  );

  const snapOpen = () => {
    isPanelOpenRef.current = true;
    setPanelOpen(true);
    Animated.spring(panelAnim, {
      toValue: 1,
      useNativeDriver: true,
      bounciness: 0,
      speed: 20,
    }).start();
  };

  const snapClose = () => {
    isPanelOpenRef.current = false;
    Animated.spring(panelAnim, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 0,
      speed: 20,
    }).start(({ finished }) => {
      if (finished) setPanelOpen(false);
    });
  };

  const toggleHeader = () => {
    if (isPanelOpenRef.current) snapClose(); else snapOpen();
  };

  // Pull-down to open panel — uses RefreshControl gesture (most reliable on Android+iOS)
  // We immediately set refreshing=false so no spinner ever shows
  const handlePullDown = useCallback(() => {
    if (!isPanelOpenRef.current) {
      snapOpen();
    }
  }, []);

  const openWhatsAppSupport = useCallback(() => {
    const message = encodeURIComponent('Hi, I need help with Speed Education.');
    Linking.openURL(`https://wa.me/${WHATSAPP_SUPPORT_NUMBER}?text=${message}`).catch(() => {
      Alert.alert('Unable to open WhatsApp', 'Please make sure WhatsApp is installed on your device.');
    });
  }, []);

  // ── Draggable WhatsApp support bubble ───────────────────────────────────
  const [containerSize, setContainerSize] = useState({ width: SCREEN_WIDTH, height: SCREEN_HEIGHT });
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  const [fabVisible, setFabVisible] = useState(true);

  const containerSizeRef = useRef(containerSize);
  const fabPosRef = useRef<{ x: number; y: number } | null>(null);
  const fabDragRef = useRef({ startX: 0, startY: 0, moved: false });
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);

  useEffect(() => {
    containerSizeRef.current = containerSize;
  }, [containerSize]);

  // Always start at the default bottom-right spot on a fresh app launch —
  // any drag is only remembered for the current session, never persisted.
  useEffect(() => {
    const next = getDefaultFabPosition(containerSizeRef.current);
    fabPosRef.current = next;
    setFabPos(next);
  }, [user.id]);

  // Keep the bubble on-screen if the layout size changes (e.g. rotation).
  useEffect(() => {
    if (!fabPosRef.current) return;
    const next = clampFabPosition(fabPosRef.current.x, fabPosRef.current.y, containerSize);
    if (next.x !== fabPosRef.current.x || next.y !== fabPosRef.current.y) {
      fabPosRef.current = next;
      setFabPos(next);
    }
  }, [containerSize]);

  const fabPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const current = fabPosRef.current ?? getDefaultFabPosition(containerSizeRef.current);
        fabDragRef.current = { startX: current.x, startY: current.y, moved: false };
        longPressFiredRef.current = false;
        longPressTimerRef.current = setTimeout(() => {
          if (!fabDragRef.current.moved) {
            longPressFiredRef.current = true;
            Alert.alert(
              'Hide WhatsApp support?',
              "It'll come back the next time you open the app.",
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Hide', style: 'destructive', onPress: () => setFabVisible(false) },
              ]
            );
          }
        }, FAB_LONG_PRESS_MS);
      },
      onPanResponderMove: (_evt, gesture) => {
        if (Math.abs(gesture.dx) > FAB_DRAG_THRESHOLD || Math.abs(gesture.dy) > FAB_DRAG_THRESHOLD) {
          if (!fabDragRef.current.moved) {
            fabDragRef.current.moved = true;
            if (longPressTimerRef.current) {
              clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
          }
          const next = clampFabPosition(
            fabDragRef.current.startX + gesture.dx,
            fabDragRef.current.startY + gesture.dy,
            containerSizeRef.current
          );
          fabPosRef.current = next;
          setFabPos(next);
        }
      },
      onPanResponderRelease: () => {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        if (!fabDragRef.current.moved && !longPressFiredRef.current) {
          openWhatsAppSupport();
        }
      },
      onPanResponderTerminate: () => {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
      },
    })
  ).current;

  const firstName = user.name.split(' ')[0];

  const teacherInfo = data?.teacherInfo || {
    name: 'Admin Sir',
    title: 'Meet the Minds Behind Speed Education',
    designation: 'Founder & Chief Instructor',
  };

  // Always exactly these 3 slots: Telegram, WhatsApp, YouTube — pulled live
  // from whatever's configured under Social Tags. YouTube isn't set up yet,
  // so Facebook fills that slot until a YouTube link is added, at which point
  // it takes over automatically and Facebook drops off on its own.
  const featuredSocialLinks = SOCIAL_SLOT_PLATFORMS.map((candidates) =>
    candidates.map((platform) => socialLinks.find((l) => l.platform === platform)).find((l) => !!l)
  ).filter((l): l is SocialMediaLink => !!l);

  const bannersList: BannerItem[] = data?.banners?.length ? data.banners : [];

  const liveMocksList: LiveMockItem[] = data?.liveMocks ?? [];

  const activitiesList: ActivityItem[] = data?.myActivities ?? [];

  const storiesList: SuccessStoryItem[] = data?.successStories ?? [];

  // Auto-scroll Banners
  useEffect(() => {
    const bannersCount = bannersList.length;
    if (bannersCount <= 1) return;
    const timer = setInterval(() => {
      setActiveBannerIndex((prev) => {
        const nextIndex = (prev + 1) % bannersCount;
        bannerFlatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
        return nextIndex;
      });
    }, 2500);
    return () => clearInterval(timer);
  }, [bannersList]);

  // Auto-scroll Live Mocks
  useEffect(() => {
    const liveMocksCount = liveMocksList.length;
    if (liveMocksCount <= 1) return;
    const timer = setInterval(() => {
      setActiveLiveMockIndex((prev) => {
        const nextIndex = (prev + 1) % liveMocksCount;
        liveMockFlatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
        return nextIndex;
      });
    }, 3000);
    return () => clearInterval(timer);
  }, [liveMocksList]);

  // Auto-scroll Success Stories
  useEffect(() => {
    const storiesCount = storiesList.length;
    if (storiesCount <= 1) return;
    const timer = setInterval(() => {
      setActiveStoryIndex((prev) => {
        const nextIndex = (prev + 1) % storiesCount;
        storyFlatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
        return nextIndex;
      });
    }, 2500);
    return () => clearInterval(timer);
  }, [storiesList]);

  // Auto-scroll Upcoming Mocks
  useEffect(() => {
    const count = upcomingMocks.length;
    if (count <= 1) return;
    const timer = setInterval(() => {
      setActiveUpcomingIndex((prev) => {
        const nextIndex = (prev + 1) % count;
        upcomingFlatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
        return nextIndex;
      });
    }, 3500);
    return () => clearInterval(timer);
  }, [upcomingMocks]);

  const headerMaxHeight = panelAnim;

  // translateY: panel starts fully hidden above the header, moves to 0 (visible)
  const panelTranslateY = panelAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-TEACHER_PANEL_HEIGHT, 0],
  });
  const panelOpacity = panelAnim;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View
        style={{ flex: 1 }}
        onLayout={(e) =>
          setContainerSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
        }
      >

      {/* ── Fixed Top Header ── */}
      <View
        style={styles.fixedTopHeader}
        onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
      >
        {/* Welcome Row */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Pressable style={styles.menuBtn} onPress={() => setDrawerOpen(true)} hitSlop={8}>
              <Ionicons name="menu" size={24} color={fg(NAVY)} />
            </Pressable>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.welcomeText} numberOfLines={1}>{t('welcome_back', 'Welcome back,')}</Text>
              <Text style={styles.helloText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {t('hello', 'Hello,')} {firstName} 👋
              </Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <ThemeToggle />
            <NotificationBell token={token} onPress={() => nav.push({ name: 'notifications' })} />
            <Pressable style={styles.avatar} onPress={() => nav.resetToTab('profile')}>
              {user.profileImage ? (
                <Image
                  source={{ uri: resolveAssetUrl(user.profileImage) }}
                  style={styles.avatarImage}
                />
              ) : (
                <Text style={styles.avatarText}>{getInitials(user.name)}</Text>
              )}
            </Pressable>
          </View>
        </View>

        {/* Handle Bar Pill — tap to toggle admin panel */}
        <Pressable style={styles.handleBarWrap} onPress={toggleHeader}>
          <View style={styles.handleBarPill} />
        </Pressable>
      </View>

      {/* ── Slide-down Teacher / Admin Info Panel — translateY with nativeDriver ── */}
      {panelOpen && (
        <Animated.View
          style={[
            styles.collapsibleHeaderBox,
            {
              top: headerHeight,
              transform: [{ translateY: panelTranslateY }],
            },
          ]}
          pointerEvents="auto"
        >
          <View style={styles.teacherSectionContainer}>
            <LinearGradient
              colors={isDark() ? ['#1B2740', '#22365A'] : ['#E4F7FB', '#D3F0E8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Svg
              style={styles.decorDots}
              width={64}
              height={48}
              viewBox="0 0 64 48"
              pointerEvents="none"
            >
              {Array.from({ length: 4 }).map((_, row) =>
                Array.from({ length: 6 }).map((_, col) => (
                  <Circle
                    key={`${row}-${col}`}
                    cx={6 + col * 11}
                    cy={6 + row * 12}
                    r={1.6}
                    fill={fg('#16315C')}
                    opacity={0.14}
                  />
                ))
              )}
            </Svg>

            <Text style={styles.teacherHeaderTitle} numberOfLines={1}>
              Meet the Minds Behind <Text style={styles.speedEduHighlight}>Speed Education</Text>
            </Text>

            <View style={styles.teacherContentRow}>
              <View style={styles.visionColumn}>
                <Text style={styles.visionHeading}>Our Vision & Team</Text>
                <View style={styles.avatarStackRow}>
                  {VISION_TEAM_AVATARS.map((avatar, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.avatarStackItem,
                        {
                          backgroundColor: bg(avatar.bg),
                          marginLeft: idx === 0 ? 0 : -9,
                          zIndex: VISION_TEAM_AVATARS.length - idx,
                        },
                      ]}
                    >
                      <Ionicons name="person" size={11} color="#FFFFFF" />
                    </View>
                  ))}
                </View>
                <Text style={styles.visionCaption}>Connect with 15+ Expert Educators</Text>
              </View>

              <View style={styles.adminCenterCol}>
                <View style={styles.adminImageWrap}>
                  {teacherInfo.imageUrl ? (
                    <Image
                      source={{ uri: resolveAssetUrl(teacherInfo.imageUrl) }}
                      style={styles.adminImage}
                    />
                  ) : (
                    <View style={styles.adminImagePlaceholder}>
                      <Ionicons name="person" size={24} color={fg(NAVY)} />
                    </View>
                  )}
                </View>
                <Text style={styles.adminNameText}>{teacherInfo.name.toUpperCase()}</Text>
                <Text style={styles.adminDesignationText}>{teacherInfo.designation}</Text>
                <Text style={styles.adminSubjectTag}>Speed Education Head</Text>
              </View>

              <View style={styles.offerColumn}>
                <Text style={styles.offerHeading}>What We Offer</Text>
                {OFFER_ITEMS.map((item) => (
                  <View style={styles.offerRow} key={item.label}>
                    <View style={styles.offerCheckBox}>
                      <Ionicons name="checkmark" size={9} color="#FFFFFF" />
                    </View>
                    <Ionicons name={item.icon} size={12} color={fg(item.color)} style={styles.offerIcon} />
                    <Text style={styles.offerLabel}>{item.label}</Text>
                  </View>
                ))}
              </View>
            </View>

            {featuredSocialLinks.length > 0 && (
              <>
                <Text style={styles.connectHeading}>Connect With Us</Text>
                <View style={styles.connectRow}>
                  {featuredSocialLinks.map((item) => {
                    const meta = getSocialPlatformMeta(item.platform);
                    return (
                      <Pressable
                        key={item.id}
                        style={[styles.connectPillBtn, { backgroundColor: bg(meta.color) }]}
                        onPress={() => handleOpenSocialLink(item.link)}
                      >
                        <Ionicons name={meta.icon} size={12} color="#FFFFFF" />
                        <Text style={styles.connectPillLabel}>{meta.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <Pressable style={styles.closePanelBtn} onPress={snapClose}>
              <Ionicons name="chevron-up" size={16} color={fg(NAVY)} />
              <Text style={styles.closePanelText}>Close</Text>
            </Pressable>
          </View>
        </Animated.View>
      )}

      {/* Dim overlay — driven by panelAnim directly so it fades with panel, zero delay */}
      {panelOpen && (
        <Animated.View
          style={[styles.panelDimOverlay, { opacity: panelOpacity }]}
          pointerEvents="auto"
        >
          <Pressable style={{ flex: 1 }} onPress={snapClose} />
        </Animated.View>
      )}

      {/* ── Scrollable Content ── */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        scrollEventThrottle={16}
        onScroll={(e) => {
          scrollYRef.current = e.nativeEvent.contentOffset.y;
        }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={handlePullDown}
            tintColor="transparent"
            colors={['transparent']}
            progressBackgroundColor="transparent"
            progressViewOffset={-100}
          />
        }
      >
        {loading && !data && (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={fg(NAVY)} size="large" />
          </View>
        )}

        {!!error && !data && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => load()}>
              <Text style={styles.retryText}>{t('retry', 'Tap to retry')}</Text>
            </Pressable>
          </View>
        )}

        {/* Top Banners Carousel */}
        {bannersList.length > 0 && (
          <View style={styles.bannersSection}>
            <FlatList
              ref={bannerFlatListRef}
              data={bannersList}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id}
              getItemLayout={(_data, index) => ({
                length: BANNER_PAGE_WIDTH,
                offset: BANNER_PAGE_WIDTH * index,
                index,
              })}
              onMomentumScrollEnd={(e) => {
                const index = Math.round(e.nativeEvent.contentOffset.x / BANNER_PAGE_WIDTH);
                setActiveBannerIndex(index);
              }}
              renderItem={({ item }) => (
                <View style={styles.bannerPage}>
                <Pressable style={styles.bannerCardContainer} onPress={() => handleBannerPress(item)}>
                  {item.imageUrl ? (
                    <BannerImage imageUrl={item.imageUrl} />
                  ) : (
                    <View style={styles.bannerGradientCard}>
                      <View style={styles.bannerBadgeRow}>
                        <View style={styles.bannerLogoBadge}>
                          <Ionicons name="trending-up" size={14} color="#FFF" />
                          <Text style={styles.bannerLogoText}>Speed Education</Text>
                        </View>
                        {item.tag && <Text style={styles.bannerTagText}>{item.tag}</Text>}
                      </View>
                      <Text style={styles.bannerMainTitle} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Text style={styles.bannerSubTitle} numberOfLines={2}>
                        {item.subtitle}
                      </Text>
                      <View style={styles.bannerActionRow}>
                        <View style={styles.prizePill}>
                          <Text style={styles.prizePillText}>SPECIAL TEST</Text>
                        </View>
                        <Pressable
                          style={styles.watchVideoBtn}
                          onPress={() => handleBannerPress(item)}
                        >
                          <Ionicons name="play-circle" size={16} color="#FFF" />
                          <Text style={styles.watchVideoText}>START NOW</Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                </Pressable>
                </View>
              )}
            />
            {/* Banner Indicators */}
            <View style={styles.indicatorRow}>
              {bannersList.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.indicatorDot,
                    activeBannerIndex === i && styles.indicatorDotActive,
                  ]}
                />
              ))}
            </View>
          </View>
        )}

        {/* Quick Test Types Grid */}
        <LinearGradient
          colors={isDark() ? ['#1B2740', '#151F32'] : ['#FFFFFF', '#FFF9EA', '#FDF0CF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.quickGridCard}
        >
          <View style={styles.quickGridRow}>
            {QUICK_GRID_ITEMS.slice(0, 4).map((item) => {
              const badgeText = item.id === 'ebook' && hasNewEbooks ? 'NEW' : undefined;
              const badgeBg = '#7C4DFF';
              return (
                <Pressable
                  key={item.id}
                  style={styles.quickGridItem}
                  onPress={() => handleGridPress(item.id)}
                >
                  {badgeText && (
                    <View style={[styles.gridBadge, { backgroundColor: bg(badgeBg) }]}>
                      <Text style={styles.gridBadgeText}>{badgeText}</Text>
                    </View>
                  )}
                  <View style={[styles.gridIconBox, { backgroundColor: bg(item.bg) }]}>
                    <Ionicons name={item.icon as any} size={22} color={fg(item.color)} />
                  </View>
                  <Text style={styles.gridItemLabel}>{item.title}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.quickGridRow}>
            {QUICK_GRID_ITEMS.slice(4).map((item) => {
              // LIVE badge: only show when there are actually live tests running
              const isLiveBadge = item.id === 'live' && (data?.liveMocks?.length ?? 0) > 0;
              const badgeText = isLiveBadge ? 'LIVE' : undefined;
              const badgeBg = isLiveBadge ? '#FF5252' : '#7C4DFF';
              const ebookBadge = item.id === 'ebook' && hasNewEbooks ? 'NEW' : undefined;
              const resolvedBadgeText = badgeText ?? ebookBadge;
              const resolvedBadgeBg = badgeText ? badgeBg : '#7C4DFF';
              return (
                <Pressable
                  key={item.id}
                  style={styles.quickGridItem}
                  onPress={() => handleGridPress(item.id)}
                >
                  {resolvedBadgeText && (
                    <View style={[styles.gridBadge, { backgroundColor: bg(resolvedBadgeBg) }]}>
                      <Text style={styles.gridBadgeText}>{resolvedBadgeText}</Text>
                    </View>
                  )}
                  <View style={[styles.gridIconBox, { backgroundColor: bg(item.bg) }]}>
                    <Ionicons name={item.icon as any} size={22} color={fg(item.color)} />
                  </View>
                  <Text style={styles.gridItemLabel}>{item.title}</Text>
                </Pressable>
              );
            })}
          </View>
        </LinearGradient>

        {/* Live Mock Test Section */}
        {liveMocksList.length > 0 && (
          <>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithAccent}>
                <View style={styles.blueAccentBar} />
                <Text style={styles.sectionTitleText}>Live Mock Test</Text>
              </View>
            </View>

            <View style={styles.liveMocksContainer}>
              <FlatList
                ref={liveMockFlatListRef}
                data={liveMocksList}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => item.id}
                getItemLayout={(_data, index) => ({
                  length: SCREEN_WIDTH - 36,
                  offset: (SCREEN_WIDTH - 36) * index,
                  index,
                })}
                onScrollToIndexFailed={(info) => {
                  liveMockFlatListRef.current?.scrollToOffset({
                    offset: info.averageItemLength * info.index,
                    animated: true,
                  });
                }}
                onMomentumScrollEnd={(e) => {
                  const index = Math.round(e.nativeEvent.contentOffset.x / (SCREEN_WIDTH - 36));
                  setActiveLiveMockIndex(index);
                }}
                renderItem={({ item }) => {
                  // Parse liveTimeLabel as a start date/time string if available
                  const startDateStr = item.liveTimeLabel || null;
                  return (
                    <View style={styles.liveMockCard}>
                      {/* Header: Title + Calendar Icon */}
                      <View style={styles.liveMockHeaderRow}>
                        <Text style={styles.liveMockTitle} numberOfLines={2}>{item.title}</Text>
                        <View style={styles.lmCalendarIconWrap}>
                          <Ionicons name="calendar" size={22} color={fg('#E86B3E')} />
                        </View>
                      </View>

                      {/* Badge pill: category/series name */}
                      <View style={styles.liveMockSubPill}>
                        <Text style={styles.liveMockSubPillText}>• {item.badgeText}</Text>
                      </View>

                      {/* Stats row */}
                      <View style={styles.lmStatsRow}>
                        <View style={styles.lmStatGroup}>
                          <Text style={styles.lmStatMain}>{item.totalQuestions} Ques</Text>
                          <Text style={styles.lmStatSub}>Ques</Text>
                        </View>
                        <View style={styles.lmStatGroup}>
                          <Ionicons name="time-outline" size={13} color={fg(MUTED)} style={{ marginBottom: 1 }} />
                          <Text style={styles.lmStatMain}>{item.durationMinutes} mins</Text>
                          <Text style={styles.lmStatSub}>Mins</Text>
                        </View>
                        <View style={styles.lmStatGroup}>
                          <Ionicons name="person-outline" size={13} color={fg(MUTED)} style={{ marginBottom: 1 }} />
                          <Text style={styles.lmStatMain}>{item.totalMarks}</Text>
                          <Text style={styles.lmStatSub}>Marks</Text>
                        </View>
                        {!!startDateStr && (
                          <Text style={styles.lmStartDateText}>Starts {startDateStr}</Text>
                        )}
                      </View>

                      {/* Divider */}
                      <View style={styles.lmDivider} />

                      {/* Footer: LIVE NOW + Attempt Now + View Details */}
                      <View style={styles.lmFooterRow}>
                        {item.isLive ? (
                          <View style={styles.lmLiveNowWrap}>
                            <View style={styles.lmLiveDot} />
                            <Text style={styles.lmLiveNowText}>LIVE NOW</Text>
                          </View>
                        ) : (
                          <View style={styles.lmLiveNowWrap}>
                            <Ionicons name="calendar-outline" size={13} color={fg('#E86B3E')} />
                            <Text style={[styles.lmLiveNowText, { color: fg('#E86B3E') }]}>UPCOMING</Text>
                          </View>
                        )}
                        <Pressable
                          style={styles.lmAttemptBtn}
                          onPress={() => nav.push({ name: 'testInstructions', testId: item.id })}
                        >
                          <Text style={styles.lmAttemptBtnText}>Attempt Now</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                }}
              />

            </View>
          </>
        )}

        {/* Trending Exams Section — Dynamic from admin categories */}
        {(data?.categories?.length ?? 0) > 0 && (
          <>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithAccent}>
                <View style={styles.blueAccentBar} />
                <Text style={styles.sectionTitleText}>Trending exams</Text>
              </View>
            </View>

            <View style={styles.trendingGridCard}>
              {/* Show up to 7 categories, then always a "Show All" tile as the 8th cell */}
              {(() => {
                const displayCategories = data!.categories.slice(0, 7);
                type Cell =
                  | { type: 'category'; cat: DashboardCategory }
                  | { type: 'showAll' };
                const cells: Cell[] = [
                  ...displayCategories.map((cat) => ({ type: 'category' as const, cat })),
                  { type: 'showAll' as const },
                ];
                const rowCount = Math.ceil(cells.length / 4);
                return Array.from({ length: rowCount }).map((_, rowIdx) => {
                  const rowCells = cells.slice(rowIdx * 4, rowIdx * 4 + 4);
                  return (
                    <View
                      key={rowIdx}
                      style={[styles.trendingGridRow, rowIdx > 0 && { marginTop: 16 }]}
                    >
                      {rowCells.map((cell, idx) => {
                        if (cell.type === 'showAll') {
                          return (
                            <Pressable
                              key="show-all"
                              style={styles.trendingItem}
                              onPress={() => nav.push({ name: 'categories' })}
                            >
                              <View
                                style={[styles.trendingIconCircle, { backgroundColor: bg('#F0F2F5') }]}
                              >
                                <Ionicons name="chevron-forward" size={20} color={fg(NAVY)} />
                              </View>
                              <Text style={styles.trendingShowAllLabel}>Show All</Text>
                            </Pressable>
                          );
                        }
                        const globalIdx = rowIdx * 4 + idx;
                        const cat = cell.cat;
                        const iconName = CATEGORY_ICONS[globalIdx % CATEGORY_ICONS.length];
                        const iconColor = CATEGORY_COLORS[globalIdx % CATEGORY_COLORS.length];
                        return (
                          <Pressable
                            key={cat.name}
                            style={styles.trendingItem}
                            onPress={() =>
                              nav.push({
                                name: 'seriesList',
                                category: cat.name,
                                categoryIcon: cat.iconImage ? resolveAssetUrl(cat.iconImage) : undefined,
                              })
                            }
                          >
                            {cat.iconImage ? (
                              <View style={styles.trendingIconCircle}>
                                <Image
                                  source={{ uri: resolveAssetUrl(cat.iconImage) }}
                                  style={{ width: '100%', height: '100%' }}
                                  resizeMode="cover"
                                />
                              </View>
                            ) : (
                              <View style={styles.trendingIconCircle}>
                                <Ionicons name={iconName as any} size={22} color={fg(iconColor)} />
                              </View>
                            )}
                            <Text style={styles.trendingLabel} numberOfLines={2}>
                              {cat.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  );
                });
              })()}
            </View>
          </>
        )}

        {/* Upcoming Mocks Section */}
        {upcomingMocks.length > 0 && (
          <>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithAccent}>
                <View style={styles.blueAccentBar} />
                <View style={[styles.freeBadgePill, { backgroundColor: bg('#EEF2FF') }]}>
                  <Text style={[styles.freeBadgeText, { color: fg('#4F46E5') }]}>SOON</Text>
                </View>
                <Text style={styles.sectionTitleText}>Upcoming Mocks</Text>
              </View>
            </View>

            <View style={styles.liveMocksContainer}>
              <FlatList
                ref={upcomingFlatListRef}
                data={upcomingMocks}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => item.id}
                onMomentumScrollEnd={(e) => {
                  const index = Math.round(e.nativeEvent.contentOffset.x / (SCREEN_WIDTH - 36));
                  setActiveUpcomingIndex(index);
                }}
                renderItem={({ item }) => {
                  const startDate = new Date(item.startDate);
                  const dateStr = startDate.toLocaleDateString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric',
                  });
                  // startDate is date-only (no time-of-day) — only ever show
                  // a clock time when the test actually has one configured.
                  const timeStr = item.startTimeLabel;
                  return (
                    <View style={styles.liveMockCard}>
                      <View style={styles.liveMockHeaderRow}>
                        <Text style={styles.liveMockTitle}>{item.testTitle}</Text>
                        <View style={[styles.liveBadge, { backgroundColor: bg('#4F46E5') }]}>
                          <Text style={styles.liveBadgeText}>SOON</Text>
                        </View>
                      </View>

                      <View style={[styles.liveMockSubPill, { backgroundColor: bg('#EEF2FF') }]}>
                        <Text style={[styles.liveMockSubPillText, { color: fg('#4F46E5') }]}>
                          • {item.seriesTitle || item.category}
                        </Text>
                      </View>

                      <View style={styles.liveMockDetailsRow}>
                        <View style={styles.mockStatCol}>
                          <Text style={styles.mockStatValue}>{item.totalQuestions}</Text>
                          <Text style={styles.mockStatLabel}>Ques</Text>
                        </View>
                        <View style={styles.mockDivider} />
                        <View style={styles.mockStatCol}>
                          <Text style={styles.mockStatValue}>{item.durationMinutes}</Text>
                          <Text style={styles.mockStatLabel}>mins</Text>
                        </View>
                        <View style={styles.mockDivider} />
                        <View style={styles.mockStatCol}>
                          <Text style={styles.mockStatValue}>{item.totalMarks}</Text>
                          <Text style={styles.mockStatLabel}>Marks</Text>
                        </View>

                        <View style={styles.upcomingDateBox}>
                          <Ionicons name="calendar-outline" size={13} color={fg('#4F46E5')} />
                          <Text style={styles.upcomingDateText}>{dateStr}</Text>
                          {!!timeStr && <Text style={styles.upcomingTimeText}>{timeStr}</Text>}
                        </View>
                      </View>
                    </View>
                  );
                }}
              />
              {/* Upcoming Indicators */}
              <View style={styles.indicatorRow}>
                {upcomingMocks.map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.indicatorDot,
                      activeUpcomingIndex === i && styles.indicatorDotActive,
                    ]}
                  />
                ))}
              </View>
            </View>
          </>
        )}

        {/* My Activities Section */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleWithAccent}>
            <View style={styles.blueAccentBar} />
            <Text style={styles.sectionTitleText}>My Activities</Text>
          </View>
        </View>

        {activitiesList.length > 0 ? (
          <View style={styles.activitiesContainer}>
            {/* Stats summary bar — fully dynamic from API stats */}
            <View style={styles.activityStatsBar}>
              <Text style={styles.activityStatBarText} numberOfLines={1}>
                <Text style={styles.activityStatBarLabel}>Tests Attempted: </Text>
                <Text style={styles.activityStatBarValue}>
                  {data?.stats?.attempted ?? activitiesList.length}
                </Text>
              </Text>
              <View style={styles.activityStatDivider} />
              <Text style={styles.activityStatBarText} numberOfLines={1}>
                <Text style={styles.activityStatBarLabel}>Avg Score: </Text>
                <Text style={styles.activityStatBarValue}>
                  {data?.stats?.avgScore != null
                    ? `${data.stats.avgScore.toFixed(0)}%`
                    : 'N/A'}
                </Text>
              </Text>
              <View style={styles.activityStatDivider} />
              <Text style={styles.activityStatBarText} numberOfLines={1}>
                <Text style={styles.activityStatBarLabel}>Time Spent: </Text>
                <Text style={styles.activityStatBarValue}>
                  {`${Math.max(1, Math.round(
                    activitiesList.reduce((s, a) => s + a.durationMinutes, 0) / 60
                  ))}h`}
                </Text>
              </Text>
            </View>

            {/* Sliding activity cards */}
            <FlatList
              data={activitiesList}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.attemptId}
              getItemLayout={(_data, index) => ({
                length: SCREEN_WIDTH - 36,
                offset: (SCREEN_WIDTH - 36) * index,
                index,
              })}
              renderItem={({ item, index }) => (
                <View style={styles.activityCard}>
                  {/* Title row with Last Test badge */}
                  <View style={styles.activityTitleRow}>
                    <Text style={styles.activityTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    {index === 0 && (
                      <View style={styles.lastTestBadge}>
                        <Text style={styles.lastTestBadgeText}>Last Test</Text>
                      </View>
                    )}
                  </View>

                  {/* Category pill */}
                  <View style={styles.activityPillTag}>
                    <Text style={styles.activityPillText}>• {item.categoryTag}</Text>
                  </View>

                  {/* Score / Rank / Accuracy row */}
                  {item.status === 'completed' && !item.resultLocked && (
                    <View style={styles.activityScoreRow}>
                      <Text style={styles.activityScoreText}>
                        Score: <Text style={styles.activityScoreBold}>{(item.score ?? 0).toFixed(0)}/{item.totalQuestions * (item.totalQuestions > 0 ? 1 : 1)}</Text>
                      </Text>
                      <Text style={styles.activityScoreSep}>|</Text>
                      <Text style={styles.activityScoreText}>
                        Accuracy: <Text style={styles.activityScoreBold}>{(item.accuracy ?? 0).toFixed(0)}%</Text>
                      </Text>
                    </View>
                  )}
                  {item.status === 'completed' && item.resultLocked && (
                    <Text style={styles.activityLockedText}>
                      Submitted • Result at {item.resultAvailableAtLabel}
                    </Text>
                  )}
                  {item.status === 'in-progress' && (
                    <View style={styles.activityScoreRow}>
                      <Text style={styles.activityScoreText}>
                        {item.totalQuestions} Ques  |  {item.durationMinutes} mins
                      </Text>
                    </View>
                  )}

                  {/* Action buttons */}
                  <View style={styles.activityBtnRow}>
                    {item.status === 'completed' ? (
                      <>
                        <Pressable
                          style={styles.activityAnalysisBtn}
                          onPress={() =>
                            nav.push({ name: 'testResult', attemptId: item.attemptId })
                          }
                        >
                          <Text style={styles.activityAnalysisBtnText}>Analysis & Solutions</Text>
                        </Pressable>
                        <Pressable
                          style={styles.activityReAttemptBtn}
                          onPress={() =>
                            nav.push({ name: 'testInstructions', testId: item.testId })
                          }
                        >
                          <Text style={styles.activityReAttemptBtnText}>Re-Attempt</Text>
                        </Pressable>
                      </>
                    ) : (
                      <Pressable
                        style={[styles.activityAnalysisBtn, { flex: 1 }]}
                        onPress={() =>
                          nav.push({
                            name: 'testTaking',
                            attemptId: item.attemptId,
                            testId: item.testId,
                          })
                        }
                      >
                        <Text style={styles.activityAnalysisBtnText}>Resume Test</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}
            />

          </View>
        ) : (
          <View style={styles.activitiesEmptyBox}>
            <Text style={styles.activitiesEmptyText}>
              No activity yet — attempt a test to see it here.
            </Text>
          </View>
        )}

        {/* Success Stories Section — only shown when admin has uploaded stories */}
        {storiesList.length > 0 && (
          <>
            <Pressable
              style={styles.sectionHeaderRow}
              onPress={() => nav.push({ name: 'studentReviews' })}
            >
              <View style={styles.sectionTitleWithAccent}>
                <View style={styles.blueAccentBar} />
                <Text style={styles.sectionTitleText}>Success Stories</Text>
              </View>
            </Pressable>

            <View style={styles.storiesContainer}>
              <FlatList
                ref={storyFlatListRef}
                data={storiesList}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => item.id}
                getItemLayout={(_data, index) => ({
                  length: SCREEN_WIDTH - 36,
                  offset: (SCREEN_WIDTH - 36) * index,
                  index,
                })}
                onScrollToIndexFailed={(info) => {
                  storyFlatListRef.current?.scrollToOffset({
                    offset: info.averageItemLength * info.index,
                    animated: true,
                  });
                }}
                onMomentumScrollEnd={(e) => {
                  const index = Math.round(e.nativeEvent.contentOffset.x / (SCREEN_WIDTH - 36));
                  setActiveStoryIndex(index);
                }}
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.storyCard}
                    onPress={() => nav.push({ name: 'studentReviews' })}
                  >
                    <View style={styles.storyHeaderRow}>
                      {item.studentImage ? (
                        <Image
                          source={{ uri: resolveAssetUrl(item.studentImage) }}
                          style={styles.storyAvatar}
                        />
                      ) : (
                        <View style={styles.storyAvatarPlaceholder}>
                          <Text style={styles.storyAvatarText}>{getInitials(item.studentName)}</Text>
                        </View>
                      )}
                      <View style={styles.storyMetaWrap}>
                        <Text style={styles.storyStudentName}>{item.studentName}</Text>
                        <Text style={styles.storyExamTag}>{item.examTag}</Text>
                      </View>
                    </View>
                    <Text style={styles.storyReviewText}>{item.reviewText}</Text>
                  </Pressable>
                )}
              />

              <Pressable
                style={styles.viewAllReviewsBtn}
                onPress={() => nav.push({ name: 'studentReviews' })}
              >
                <Text style={styles.viewAllReviewsText}>View All Reviews</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      {fabVisible && fabPos && !shutterVisible && (
        <View
          style={[styles.whatsappFab, { left: fabPos.x, top: fabPos.y }]}
          {...fabPanResponder.panHandlers}
          accessibilityRole="button"
          accessibilityLabel="Chat with us on WhatsApp"
          accessibilityHint="Drag to move this button. Press and hold to hide it."
        >
          <Ionicons name="logo-whatsapp" size={30} color="#FFFFFF" />
        </View>
      )}

      <SideDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        user={user}
        nav={nav}
        onLogout={onLogout}
      />

      <SubscriptionShutterAd
        visible={shutterVisible}
        variant={shutterVariant}
        price={shutterInfo.price}
        originalPrice={shutterInfo.originalPrice}
        daysLeft={shutterInfo.daysLeft}
        expiresLabel={shutterInfo.expiresLabel}
        onClose={() => setShutterVisible(false)}
        onSubscribe={() => {
          setShutterVisible(false);
          nav.push({ name: 'subscription' });
        }}
      />
      </View>
    </SafeAreaView>
  );
}

const styles = themedStyles({
  root: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  whatsappFab: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#25D366',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  fixedTopHeader: {
    backgroundColor: '#F5F6FA',
    paddingHorizontal: 18,
    paddingTop: 12,
    zIndex: 10,
  },
  panelDimOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
    zIndex: 8,
  },
  closePanelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    gap: 4,
  },
  closePanelText: {
    fontSize: 12,
    fontWeight: '700',
    color: NAVY,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: GOLD_TINT,
    alignItems: 'center',
    justifyContent: 'center',
    ...SOFT_SHADOW,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  welcomeText: {
    fontSize: 13,
    color: MUTED,
  },
  helloText: {
    fontSize: 19,
    fontWeight: '800',
    color: NAVY,
    marginTop: 2,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: NAVY,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: NAVY,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    marginTop: 14,
    gap: 8,
    ...CARD_SHADOW,
  },
  searchPlaceholder: {
    fontSize: 13,
    color: '#9AA3B2',
  },
  loadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  errorBox: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#FBEAE8',
    alignItems: 'center',
  },
  errorText: {
    color: '#C0392B',
    fontSize: 13,
    textAlign: 'center',
  },
  retryText: {
    marginTop: 8,
    color: NAVY,
    fontWeight: '700',
    fontSize: 12.5,
  },
  handleBarWrap: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 6,
  },
  handleBarPill: {
    width: 46,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#B0BEC5',
  },
  collapsibleHeaderBox: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: TEACHER_PANEL_HEIGHT,
    overflow: 'hidden',
    backgroundColor: '#F5F6FA',
    zIndex: 9,
    paddingHorizontal: 14,
  },
  teacherSectionContainer: {
    flex: 1,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  decorDots: {
    position: 'absolute',
    top: 8,
    left: 8,
  },
  teacherHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: NAVY,
    textAlign: 'center',
    marginBottom: 6,
  },
  speedEduHighlight: {
    color: '#1A73E8',
  },
  teacherContentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    width: '100%',
  },
  visionColumn: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 10,
  },
  visionHeading: {
    fontSize: 9.5,
    fontWeight: '800',
    color: NAVY,
    textAlign: 'center',
  },
  avatarStackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 4,
  },
  avatarStackItem: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visionCaption: {
    fontSize: 9,
    color: MUTED,
    textAlign: 'center',
    lineHeight: 12,
  },
  adminCenterCol: {
    width: 94,
    alignItems: 'center',
  },
  adminImageWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#1A73E8',
    marginBottom: 4,
    backgroundColor: '#FFFFFF',
  },
  adminImage: {
    width: '100%',
    height: '100%',
  },
  adminImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E8F0FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminNameText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NAVY,
    textAlign: 'center',
  },
  adminDesignationText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#1A73E8',
    marginTop: 2,
    textAlign: 'center',
  },
  adminSubjectTag: {
    fontSize: 8.5,
    color: MUTED,
    marginTop: 1,
    textAlign: 'center',
  },
  offerColumn: {
    flex: 1,
    alignItems: 'flex-start',
    paddingTop: 4,
    paddingLeft: 18,
  },
  offerHeading: {
    fontSize: 9.5,
    fontWeight: '800',
    color: NAVY,
    marginBottom: 6,
  },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  offerCheckBox: {
    width: 13,
    height: 13,
    borderRadius: 4,
    backgroundColor: '#1A73E8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 3,
  },
  offerIcon: {
    marginRight: 3,
  },
  offerLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: NAVY,
    flexShrink: 1,
    lineHeight: 11.5,
  },
  connectHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: NAVY,
    textAlign: 'center',
    marginTop: 4,
  },
  connectRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 5,
  },
  connectPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
  },
  connectPillLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bannersSection: {
    marginTop: 6,
  },
  bannerPage: {
    width: BANNER_PAGE_WIDTH,
    alignItems: 'center',
  },
  bannerCardContainer: {
    width: BANNER_CARD_WIDTH,
    aspectRatio: BANNER_ASPECT_RATIO,
    borderRadius: 16,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },
  bannerGradientCard: {
    width: '100%',
    height: '100%',
    backgroundColor: '#1E1B4B',
    padding: 14,
    justifyContent: 'space-between',
    borderRadius: 16,
  },
  bannerBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerLogoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#312E81',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  bannerLogoText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
  },
  bannerTagText: {
    color: '#FCD34D',
    fontSize: 10.5,
    fontWeight: '700',
  },
  bannerMainTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFD700',
    letterSpacing: 0.3,
  },
  bannerSubTitle: {
    fontSize: 11,
    color: '#E0E7FF',
  },
  bannerActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prizePill: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  prizePillText: {
    color: '#FFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  watchVideoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  watchVideoText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  indicatorRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  indicatorDot: {
    width: 20,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
  },
  indicatorDotActive: {
    backgroundColor: '#4F46E5',
    width: 28,
  },
  quickGridCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F3E2B8',
    padding: 14,
    marginTop: 18,
    gap: 14,
  },
  quickGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
  },
  quickGridItem: {
    alignItems: 'center',
    width: '23%',
    position: 'relative',
  },
  gridBadge: {
    position: 'absolute',
    top: -6,
    right: 4,
    zIndex: 10,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gridBadgeText: {
    color: '#FFF',
    fontSize: 8.5,
    fontWeight: '900',
  },
  gridIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  gridItemLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: NAVY,
    textAlign: 'center',
  },
  sectionHeaderRow: {
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitleWithAccent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  blueAccentBar: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: '#2563EB',
  },
  freeBadgePill: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  freeBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
  },
  sectionTitleText: {
    fontSize: 16,
    fontWeight: '800',
    color: NAVY,
  },
  liveMocksContainer: {
    marginTop: 4,
  },
  liveMockCard: {
    width: SCREEN_WIDTH - 36,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    ...SOFT_SHADOW,
  },
  liveMockHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveMockTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: NAVY,
    flex: 1,
  },
  liveBadge: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 6,
  },
  liveBadgeText: {
    color: '#FFF',
    fontSize: 9.5,
    fontWeight: '900',
  },
  infoIcon: {
    marginLeft: 4,
  },
  liveMockSubPill: {
    backgroundColor: '#FDDDD8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  liveMockSubPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#B91C1C',
  },
  liveMockDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  mockStatCol: {
    alignItems: 'center',
  },
  mockStatValue: {
    fontSize: 13,
    fontWeight: '800',
    color: NAVY,
  },
  mockStatLabel: {
    fontSize: 10.5,
    color: MUTED,
  },
  mockDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#E5E7EB',
  },
  startTestGreenBtn: {
    backgroundColor: '#15803D',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
  },
  startTestGreenText: {
    color: '#FFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  // ── Live Mock card — new design ──────────────────────────────────────────
  lmCalendarIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFF3ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    flexShrink: 0,
  },
  lmStatsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 12,
    gap: 16,
    flexWrap: 'wrap',
  },
  lmStatGroup: {
    alignItems: 'flex-start',
  },
  lmStatMain: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NAVY,
  },
  lmStatSub: {
    fontSize: 10.5,
    color: MUTED,
    marginTop: 1,
  },
  lmStartDateText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#374151',
    marginLeft: 'auto' as any,
    alignSelf: 'center',
    flexShrink: 1,
    textAlign: 'right',
  },
  lmDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginTop: 12,
    marginBottom: 12,
  },
  lmFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  lmLiveNowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginRight: 2,
  },
  lmLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DC2626',
  },
  lmLiveNowText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  lmAttemptBtn: {
    backgroundColor: '#15803D',
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lmAttemptBtnText: {
    color: '#FFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  lmViewDetailsBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    paddingVertical: 10,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  lmViewDetailsBtnText: {
    color: NAVY,
    fontSize: 12.5,
    fontWeight: '700',
  },
  upcomingDateBox: {
    alignItems: 'flex-end',
    gap: 2,
    marginLeft: 'auto',
  },
  upcomingDateText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F46E5',
  },
  upcomingTimeText: {
    fontSize: 10.5,
    color: MUTED,
    fontWeight: '600',
  },
  trendingGridCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    ...SOFT_SHADOW,
  },
  trendingGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  trendingItem: {
    alignItems: 'center',
    width: '23%',
  },
  trendingIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    overflow: 'hidden',
  },
  trendingLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: NAVY,
    textAlign: 'center',
  },
  trendingShowAllLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: NAVY,
    textAlign: 'center',
  },
  activitiesContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    ...SOFT_SHADOW,
  },
  activityStatsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
    gap: 4,
  },
  activityStatBarText: {
    flex: 1,
    fontSize: 11.5,
    color: '#374151',
  },
  activityStatBarLabel: {
    color: '#6B7280',
    fontWeight: '600',
  },
  activityStatBarValue: {
    color: '#111827',
    fontWeight: '800',
  },
  activityStatDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#D1D5DB',
  },
  lastTestBadge: {
    backgroundColor: '#6D28D9',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  lastTestBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  activityCard: {
    width: SCREEN_WIDTH - 68,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
  },
  activityTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: NAVY,
    flex: 1,
  },
  activityPillTag: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  activityPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  activityScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  activityScoreText: {
    fontSize: 12,
    color: '#374151',
  },
  activityScoreBold: {
    fontWeight: '800',
    color: NAVY,
  },
  activityScoreSep: {
    color: '#D1D5DB',
    fontWeight: '700',
  },
  activityLockedText: {
    fontSize: 11.5,
    color: MUTED,
    marginBottom: 12,
  },
  activityBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  activityAnalysisBtn: {
    flex: 1,
    backgroundColor: '#2563EB',
    paddingVertical: 9,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityAnalysisBtnText: {
    color: '#FFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  activityReAttemptBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    paddingVertical: 11,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  activityReAttemptBtnText: {
    color: NAVY,
    fontSize: 12.5,
    fontWeight: '700',
  },
  activityFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  activityStatsText: {
    fontSize: 11.5,
    color: MUTED,
  },
  resumeGoldBtn: {
    backgroundColor: '#CA8A04',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  resumeGoldText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
  },
  resultBlueBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  resultBlueText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
  },
  activitiesEmptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
  },
  activitiesEmptyText: {
    fontSize: 12.5,
    color: MUTED,
    textAlign: 'center',
  },
  storiesContainer: {
    marginTop: 4,
  },
  storyCard: {
    width: SCREEN_WIDTH - 36,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#3B82F6',
    ...SOFT_SHADOW,
  },
  storyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  storyAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  storyAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E40AF',
  },
  storyMetaWrap: {
    marginLeft: 12,
  },
  storyStudentName: {
    fontSize: 15,
    fontWeight: '800',
    color: NAVY,
  },
  storyExamTag: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
    marginTop: 2,
  },
  storyReviewText: {
    fontSize: 12.5,
    color: '#374151',
    lineHeight: 18,
  },
  viewAllReviewsBtn: {
    backgroundColor: '#0284C7',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  viewAllReviewsText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },
}, {
  // Neutral, so each exam icon keeps its own color.
  trendingIconCircle: { backgroundColor: DARK.raised },
});
