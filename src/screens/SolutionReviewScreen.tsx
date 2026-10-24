import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NotificationBell from '../components/NotificationBell';
import { resolveAssetUrl } from '../config/api';
import { Nav } from '../navigation/types';
import { getSolutions, SolutionQuestion, SolutionsResponse } from '../services/attempts.service';
import {
  getQuestionForLanguageAsync,
  getQuestionForLanguageSync,
  preloadQuestionTranslations,
  TranslatedQuestionResult,
} from '../services/translate.service';
import { ERROR, MUTED, NAVY } from '../theme/colors';

type Props = {
  token: string;
  attemptId: string;
  nav: Nav;
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const SCREEN_WIDTH = Dimensions.get('window').width;
const QUESTION_IMAGE_HEIGHT = Math.min(260, SCREEN_WIDTH * 0.62);

export default function SolutionReviewScreen({ token, attemptId, nav }: Props) {
  const [data, setData] = useState<SolutionsResponse | null>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fullView, setFullView] = useState(false);
  const [language, setLanguage] = useState<'Hindi' | 'English'>('English');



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

  const question = data?.questions[index];

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.headerRow}>
        <Pressable style={styles.iconBtn} onPress={nav.pop} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color={NAVY} />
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
            <>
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
              <Pressable
                style={styles.iconBtn}
                onPress={() => setFullView((v) => !v)}
                hitSlop={8}
              >
                <Ionicons
                  name={fullView ? 'reader-outline' : 'list-outline'}
                  size={20}
                  color={NAVY}
                />
              </Pressable>
            </>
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
          <ActivityIndicator color={NAVY} size="large" />
        </View>
      )}

      {!!error && !data && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {!fullView && !!data && data.subjectSections.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.subjectTabsScroll}
          contentContainerStyle={styles.subjectTabsRow}
        >
          {data.subjectSections.map((section, i) => {
            const isActive =
              !!question && question.index >= section.startNo && question.index <= section.endNo;
            return (
              <Pressable
                key={`${section.name}-${i}`}
                style={[styles.subjectTab, isActive && styles.subjectTabActive]}
                onPress={() => setIndex(section.startNo - 1)}
              >
                <Text style={[styles.subjectTabText, isActive && styles.subjectTabTextActive]}>
                  {section.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {!fullView && question && (
        <>
          <View style={styles.statusRow}>
            <Text
              style={[
                styles.statusText,
                {
                  color:
                    question.isCorrect === null ? MUTED : question.isCorrect ? '#2E9E5B' : ERROR,
                },
              ]}
            >
              {question.isCorrect === null
                ? 'Skipped'
                : question.isCorrect
                  ? 'Correct'
                  : `Incorrect (Option ${OPTION_LETTERS[question.selectedOption ?? 0]} selected)`}
            </Text>
            <Text style={styles.counterText}>
              Question {question.index} of {question.total}
            </Text>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            <QuestionBlock question={question} language={language} />
          </ScrollView>

          <View style={styles.bottomBar}>
            <Pressable
              style={[styles.navBtn, styles.navBtnOutline]}
              onPress={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
            >
              <Text style={styles.navBtnOutlineText}>Previous</Text>
            </Pressable>
            <Pressable
              style={[styles.navBtn, styles.navBtnPrimary]}
              onPress={() => setIndex((i) => Math.min((data?.questions.length ?? 1) - 1, i + 1))}
              disabled={index === (data?.questions.length ?? 1) - 1}
            >
              <Text style={styles.navBtnPrimaryText}>Next Question</Text>
            </Pressable>
          </View>
        </>
      )}

      {fullView && !!data && (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {data.questions.map((q) => (
            <View key={q.id} style={styles.fullViewBlock}>
              <View style={[styles.statusRow, styles.statusRowNested]}>
                <Text
                  style={[
                    styles.statusText,
                    { color: q.isCorrect === null ? MUTED : q.isCorrect ? '#2E9E5B' : ERROR },
                  ]}
                >
                  {q.isCorrect === null ? 'Skipped' : q.isCorrect ? 'Correct' : 'Incorrect'}
                </Text>
                <Text style={styles.counterText}>
                  Question {q.index} of {q.total}
                </Text>
              </View>
              <QuestionBlock question={q} language={language} />
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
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
                      { color: isCorrectOption ? '#2E9E5B' : ERROR },
                    ]}
                  >
                    {isCorrectOption ? '(Correct Answer)' : '(Your Answer)'}
                  </Text>
                )}
              </View>
              {isCorrectOption && <Ionicons name="checkmark-circle" size={18} color="#2E9E5B" />}
              {showWrong && <Ionicons name="close-circle" size={18} color={ERROR} />}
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

const styles = StyleSheet.create({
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
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  statusText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  counterText: {
    fontSize: 12,
    color: MUTED,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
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
  fullViewBlock: {
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#EDEBE4',
  },
  statusRowNested: {
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  bottomBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EDEBE4',
    backgroundColor: '#FFFFFF',
  },
  navBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  navBtnOutline: {
    borderWidth: 1.3,
    borderColor: '#D8D5CC',
  },
  navBtnOutlineText: {
    color: NAVY,
    fontWeight: '700',
    fontSize: 13,
  },
  navBtnPrimary: {
    backgroundColor: NAVY,
  },
  navBtnPrimaryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
