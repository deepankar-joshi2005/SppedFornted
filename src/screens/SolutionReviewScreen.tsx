import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  ListRenderItemInfo,
  Pressable,
  ScrollView,
  Text,
  View,
  ViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NotificationBell from '../components/NotificationBell';
import { resolveAssetUrl } from '../config/api';
import { Nav } from '../navigation/types';
import { getResult, getSolutions, SolutionQuestion, SolutionsResponse } from '../services/attempts.service';
import {
  getQuestionForLanguageAsync,
  getQuestionForLanguageSync,
  preloadQuestionTranslations,
  TranslatedQuestionResult,
} from '../services/translate.service';
import { ERROR, GOLD, MUTED, NAVY } from '../theme/colors';
import { bg, fg, themedStyles } from '../theme/theme';

type Props = {
  token: string;
  attemptId: string;
  nav: Nav;
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const SCREEN_WIDTH = Dimensions.get('window').width;
const QUESTION_IMAGE_HEIGHT = Math.min(260, SCREEN_WIDTH * 0.62);
const GREEN = '#2E9E5B';

type StatusFilter = 'all' | 'correct' | 'wrong' | 'skipped';

const questionStatus = (q: SolutionQuestion): Exclude<StatusFilter, 'all'> =>
  q.isCorrect === null ? 'skipped' : q.isCorrect ? 'correct' : 'wrong';

export default function SolutionReviewScreen({ token, attemptId, nav }: Props) {
  const [data, setData] = useState<SolutionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [language, setLanguage] = useState<'Hindi' | 'English'>('English');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  // -1 = all sections; otherwise an index into `sections`.
  const [sectionFilter, setSectionFilter] = useState(-1);
  const [scorePercent, setScorePercent] = useState<number | null>(null);

  const listRef = useRef<FlatList<SolutionQuestion>>(null);

  useEffect(() => {
    (async () => {
      try {
        const result = await getSolutions(token, attemptId);
        setData(result);
        preloadQuestionTranslations(result.questions, 'Hindi');
        preloadQuestionTranslations(result.questions, 'English');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load solutions.');
      } finally {
        setLoading(false);
      }
    })();
  }, [token, attemptId]);

  // Overall score % (accounts for negative marking) only comes from the result
  // endpoint; if it's locked/unavailable we just hide the Score stat.
  useEffect(() => {
    getResult(token, attemptId)
      .then((r) => setScorePercent(r.scorePercent))
      .catch(() => setScorePercent(null));
  }, [token, attemptId]);

  const sections = data?.subjectSections ?? [];
  const questions = data?.questions ?? [];

  // Questions within the selected section (or all, when sectionFilter === -1).
  const sectionQuestions = useMemo(() => {
    if (sectionFilter < 0 || !sections[sectionFilter]) return questions;
    const s = sections[sectionFilter];
    return questions.filter((q) => q.index >= s.startNo && q.index <= s.endNo);
  }, [questions, sections, sectionFilter]);

  // Correct / wrong / skipped tallies for the current section selection, shown
  // in the tappable count strip.
  const counts = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    for (const q of sectionQuestions) {
      const st = questionStatus(q);
      if (st === 'correct') correct += 1;
      else if (st === 'wrong') wrong += 1;
      else skipped += 1;
    }
    return { total: sectionQuestions.length, correct, wrong, skipped };
  }, [sectionQuestions]);

  // Final list shown in the pager = section filter ∩ status filter.
  const visibleQuestions = useMemo(() => {
    if (statusFilter === 'all') return sectionQuestions;
    return sectionQuestions.filter((q) => questionStatus(q) === statusFilter);
  }, [sectionQuestions, statusFilter]);

  const visibleCount = visibleQuestions.length;

  // Whenever a filter changes, jump back to the first matching question.
  useEffect(() => {
    setCurrentIndex(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [statusFilter, sectionFilter]);

  const goToIndex = useCallback(
    (idx: number) => {
      if (visibleCount === 0) return;
      const clamped = Math.max(0, Math.min(idx, visibleCount - 1));
      listRef.current?.scrollToIndex({ index: clamped, animated: true });
      setCurrentIndex(clamped);
    },
    [visibleCount],
  );

  // Keep the active question in sync as the user swipes between pages.
  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 });
  const onViewableItemsChanged = useRef((info: { viewableItems: ViewToken[] }) => {
    const first = info.viewableItems[0];
    if (first?.index != null) setCurrentIndex(first.index);
  });

  const renderQuestion = ({ item: q }: ListRenderItemInfo<SolutionQuestion>) => (
    <View style={[styles.page, { width: SCREEN_WIDTH }]}>
      <ScrollView
        style={styles.pageScroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statusRow}>
          <Text
            style={[
              styles.statusText,
              { color: fg(q.isCorrect === null ? MUTED : q.isCorrect ? '#2E9E5B' : ERROR) },
            ]}
          >
            {q.isCorrect === null
              ? 'Skipped'
              : q.isCorrect
                ? 'Correct'
                : `Incorrect (Option ${OPTION_LETTERS[q.selectedOption ?? 0]} selected)`}
          </Text>
          <View style={styles.qNoPill}>
            <Text style={styles.qNoPillText}>
              Q{q.index} / {q.total}
            </Text>
          </View>
        </View>
        <QuestionBlock question={q} language={language} />
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.headerRow}>
        <Pressable style={styles.iconBtn} onPress={nav.pop} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color={fg(NAVY)} />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Solution Review</Text>
          {!!data && (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {data.testTitle}
            </Text>
          )}
        </View>
        <View style={styles.headerActions}>
          {!!data && (
            <View style={styles.langToggle}>
              <Pressable
                style={[styles.langToggleBtn, language === 'English' && styles.langToggleBtnActive]}
                onPress={() => setLanguage('English')}
              >
                <Text
                  style={[styles.langToggleText, language === 'English' && styles.langToggleTextActive]}
                >
                  EN
                </Text>
              </Pressable>
              <Pressable
                style={[styles.langToggleBtn, language === 'Hindi' && styles.langToggleBtnActive]}
                onPress={() => setLanguage('Hindi')}
              >
                <Text
                  style={[styles.langToggleText, language === 'Hindi' && styles.langToggleTextActive]}
                >
                  हिं
                </Text>
              </Pressable>
            </View>
          )}
          <NotificationBell
            token={token}
            style={styles.iconBtn}
            onPress={() => nav.push({ name: 'notifications' })}
          />
        </View>
      </View>

      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={fg(NAVY)} size="large" />
        </View>
      )}

      {!!error && !data && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Tappable count strip — doubles as the status filter */}
      {!!data && (
        <View style={styles.summaryStrip}>
          <FilterStat
            label="Total"
            value={counts.total}
            color={fg(NAVY)}
            active={statusFilter === 'all'}
            onPress={() => setStatusFilter('all')}
          />
          <View style={styles.summaryDivider} />
          <FilterStat
            label="Correct"
            value={counts.correct}
            color={fg(GREEN)}
            active={statusFilter === 'correct'}
            onPress={() => setStatusFilter('correct')}
          />
          <View style={styles.summaryDivider} />
          <FilterStat
            label="Incorrect"
            value={counts.wrong}
            color={fg(ERROR)}
            active={statusFilter === 'wrong'}
            onPress={() => setStatusFilter('wrong')}
          />
          <View style={styles.summaryDivider} />
          <FilterStat
            label="Left"
            value={counts.skipped}
            color={fg(MUTED)}
            active={statusFilter === 'skipped'}
            onPress={() => setStatusFilter('skipped')}
          />
          {scorePercent !== null && (
            <>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, { color: fg(GOLD) }]}>{scorePercent}%</Text>
                <Text style={styles.summaryLabel}>Score</Text>
                <View style={styles.summaryUnderline} />
              </View>
            </>
          )}
        </View>
      )}

      {/* Section filter — only when the test is split into sections */}
      {!!data && sections.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.subjectTabsScroll}
          contentContainerStyle={styles.subjectTabsRow}
        >
          <Pressable
            style={[styles.subjectTab, sectionFilter === -1 && styles.subjectTabActive]}
            onPress={() => setSectionFilter(-1)}
          >
            <Text
              style={[styles.subjectTabText, sectionFilter === -1 && styles.subjectTabTextActive]}
            >
              All Sections
            </Text>
          </Pressable>
          {sections.map((section, i) => {
            const isActive = i === sectionFilter;
            return (
              <Pressable
                key={`${section.name}-${i}`}
                style={[styles.subjectTab, isActive && styles.subjectTabActive]}
                onPress={() => setSectionFilter(i)}
              >
                <Text style={[styles.subjectTabText, isActive && styles.subjectTabTextActive]}>
                  {section.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {!!data && visibleCount === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No questions in this category.</Text>
        </View>
      )}

      {!!data && visibleCount > 0 && (
        <>
          <FlatList
            ref={listRef}
            data={visibleQuestions}
            keyExtractor={(q) => q.id}
            renderItem={renderQuestion}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.pager}
            initialNumToRender={1}
            windowSize={3}
            getItemLayout={(_, index) => ({
              length: SCREEN_WIDTH,
              offset: SCREEN_WIDTH * index,
              index,
            })}
            onScrollToIndexFailed={({ index }) => {
              setTimeout(() => listRef.current?.scrollToIndex({ index, animated: true }), 60);
            }}
            onViewableItemsChanged={onViewableItemsChanged.current}
            viewabilityConfig={viewabilityConfig.current}
          />

          <View style={styles.navBar}>
            <Pressable
              style={[styles.navBtn, currentIndex === 0 && styles.navBtnDisabled]}
              onPress={() => goToIndex(currentIndex - 1)}
              disabled={currentIndex === 0}
            >
              <Ionicons
                name="chevron-back"
                size={18}
                color={fg(currentIndex === 0 ? MUTED : '#FFFFFF')}
              />
              <Text style={[styles.navBtnText, currentIndex === 0 && styles.navBtnTextDisabled]}>
                Previous
              </Text>
            </Pressable>

            <Text style={styles.navCounter}>
              {currentIndex + 1} / {visibleCount}
            </Text>

            <Pressable
              style={[styles.navBtn, currentIndex === visibleCount - 1 && styles.navBtnDisabled]}
              onPress={() => goToIndex(currentIndex + 1)}
              disabled={currentIndex === visibleCount - 1}
            >
              <Text
                style={[
                  styles.navBtnText,
                  currentIndex === visibleCount - 1 && styles.navBtnTextDisabled,
                ]}
              >
                Next
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={fg(currentIndex === visibleCount - 1 ? MUTED : '#FFFFFF')}
              />
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

function FilterStat({
  label,
  value,
  color,
  active,
  onPress,
}: {
  label: string;
  value: number;
  color: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.summaryItem} onPress={onPress} hitSlop={6}>
      <Text style={[styles.summaryValue, { color }]}>{value}</Text>
      <Text style={[styles.summaryLabel, active && { color, fontWeight: '800' }]}>{label}</Text>
      <View style={[styles.summaryUnderline, active && { backgroundColor: bg(color) }]} />
    </Pressable>
  );
}

function QuestionBlock({
  question,
  language,
}: {
  question: SolutionQuestion;
  language: 'Hindi' | 'English';
}) {
  const [translated, setTranslated] = useState<TranslatedQuestionResult | null>(null);

  useEffect(() => {
    const syncRes = getQuestionForLanguageSync(question, language);
    if (syncRes) {
      setTranslated(syncRes);
    } else {
      let isCancelled = false;
      getQuestionForLanguageAsync(question, language).then((res) => {
        if (!isCancelled) setTranslated(res);
      });
      return () => {
        isCancelled = true;
      };
    }
  }, [question, language]);

  const displayedText =
    translated?.text ??
    (language === 'Hindi' && question.textHindi ? question.textHindi : question.text);
  const displayedOptions =
    translated?.options ??
    (language === 'Hindi' && question.optionsHindi ? question.optionsHindi : question.options);
  const displayedExplanation =
    translated?.explanation ??
    (language === 'Hindi' && question.explanationHindi
      ? question.explanationHindi
      : question.explanation);

  return (
    <>
      {!!displayedText && <Text style={styles.questionText}>{displayedText}</Text>}

      {!!question.image && (
        <Image
          source={{ uri: resolveAssetUrl(question.image) }}
          style={styles.questionImage}
          resizeMode="contain"
        />
      )}

      <View style={styles.optionsList}>
        {displayedOptions.map((option, optIdx) => {
          const isCorrectOption = optIdx === question.correctOptionIndex;
          const isSelected = optIdx === question.selectedOption;
          const showWrong = isSelected && !isCorrectOption;
          return (
            <View
              key={optIdx}
              style={[
                styles.optionRow,
                isCorrectOption && styles.optionRowCorrect,
                showWrong && styles.optionRowWrong,
              ]}
            >
              <View
                style={[
                  styles.optionBadge,
                  isCorrectOption && styles.optionBadgeCorrect,
                  showWrong && styles.optionBadgeWrong,
                ]}
              >
                <Text
                  style={[
                    styles.optionLetter,
                    (isCorrectOption || showWrong) && styles.optionLetterLight,
                  ]}
                >
                  {OPTION_LETTERS[optIdx]}
                </Text>
              </View>
              <View style={styles.optionContent}>
                {!!option && <Text style={styles.optionText}>{option}</Text>}
                {!!question.optionImages?.[optIdx] && (
                  <Image
                    source={{ uri: resolveAssetUrl(question.optionImages[optIdx] as string) }}
                    style={styles.optionImage}
                    resizeMode="contain"
                  />
                )}
                {(isCorrectOption || showWrong) && (
                  <Text
                    style={[
                      styles.optionAnnotation,
                      { color: fg(isCorrectOption ? '#2E9E5B' : ERROR) },
                    ]}
                  >
                    {isCorrectOption ? '(Correct Answer)' : '(Your Answer)'}
                  </Text>
                )}
              </View>
              {isCorrectOption && <Ionicons name="checkmark-circle" size={18} color={fg('#2E9E5B')} />}
              {showWrong && <Ionicons name="close-circle" size={18} color={fg(ERROR)} />}
            </View>
          );
        })}
      </View>

      {!!(displayedExplanation || question.explanationImage) && (
        <View style={styles.explanationBox}>
          <Text style={styles.explanationTitle}>Detailed Solution & Concept:</Text>
          {!!question.explanationImage && (
            <Image
              source={{ uri: resolveAssetUrl(question.explanationImage) }}
              style={styles.explanationImage}
              resizeMode="contain"
            />
          )}
          {!!displayedExplanation && (
            <Text style={styles.explanationText}>{displayedExplanation}</Text>
          )}
        </View>
      )}
    </>
  );
}

const styles = themedStyles({
  root: {
    flex: 1,
    backgroundColor: '#F5F4EF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 6,
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: '#EEEDE6',
    borderRadius: 14,
    padding: 2,
    marginRight: 4,
  },
  langToggleBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  langToggleBtnActive: {
    backgroundColor: NAVY,
  },
  langToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: MUTED,
  },
  langToggleTextActive: {
    color: '#FFFFFF',
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NAVY,
  },
  headerSubtitle: {
    fontSize: 11,
    color: MUTED,
    marginTop: 1,
  },
  loadingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    margin: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#FBEAE8',
  },
  errorText: {
    color: ERROR,
    fontSize: 13,
    textAlign: 'center',
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EDEBE4',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: '800',
    color: NAVY,
  },
  summaryLabel: {
    fontSize: 10,
    color: MUTED,
    marginTop: 2,
  },
  summaryUnderline: {
    marginTop: 4,
    height: 3,
    width: 22,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#EDEBE4',
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 13,
    color: MUTED,
    textAlign: 'center',
  },
  subjectTabsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 56,
    borderTopWidth: 1,
    borderTopColor: '#EDEBE4',
    borderBottomWidth: 1,
    borderBottomColor: '#EDEBE4',
    backgroundColor: '#FFFFFF',
  },
  subjectTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  subjectTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#F5F4EF',
  },
  subjectTabActive: {
    backgroundColor: NAVY,
  },
  subjectTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: MUTED,
  },
  subjectTabTextActive: {
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 32,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
  pageScroll: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: '#EDEBE4',
    backgroundColor: '#FFFFFF',
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NAVY,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minWidth: 112,
    justifyContent: 'center',
  },
  navBtnDisabled: {
    backgroundColor: '#EEEDE6',
  },
  navBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  navBtnTextDisabled: {
    color: MUTED,
  },
  navCounter: {
    fontSize: 13,
    fontWeight: '800',
    color: NAVY,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  qNoPill: {
    backgroundColor: '#EEEDE6',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  qNoPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: NAVY,
  },
  questionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E2937',
    lineHeight: 22,
  },
  questionImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: QUESTION_IMAGE_HEIGHT,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    marginTop: 12,
  },
  optionsList: {
    marginTop: 16,
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#EDEBE4',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#FFFFFF',
  },
  optionRowCorrect: {
    borderColor: '#2E9E5B',
    backgroundColor: '#E9F8EF',
  },
  optionRowWrong: {
    borderColor: ERROR,
    backgroundColor: '#FBEAE8',
  },
  optionBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#EEEDE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBadgeCorrect: {
    backgroundColor: '#2E9E5B',
  },
  optionBadgeWrong: {
    backgroundColor: ERROR,
  },
  optionLetter: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
  },
  optionLetterLight: {
    color: '#FFFFFF',
  },
  optionContent: {
    flex: 1,
  },
  optionText: {
    fontSize: 13.5,
    color: '#1E2937',
  },
  optionImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: 180,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    marginTop: 6,
  },
  optionAnnotation: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  explanationBox: {
    marginTop: 18,
    backgroundColor: '#E9F8EF',
    borderRadius: 14,
    padding: 16,
  },
  explanationTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2E9E5B',
    marginBottom: 6,
  },
  explanationText: {
    fontSize: 13,
    color: '#2E5B41',
    lineHeight: 19,
  },
  explanationImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: QUESTION_IMAGE_HEIGHT,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
  },
}, {
  // Figures are often transparent PNGs with black ink — keep them on white paper.
  questionImage: { backgroundColor: '#FFFFFF' },
  optionImage: { backgroundColor: '#FFFFFF' },
  explanationImage: { backgroundColor: '#FFFFFF' },
});
