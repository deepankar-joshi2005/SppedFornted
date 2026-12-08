import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AdminHeader from '../../components/admin/AdminHeader';
import { resolveAssetUrl } from '../../config/api';
import { AdminNav } from '../../navigation/adminTypes';
import {
  AdminAttemptReview,
  AdminAttemptSolutionQuestion,
  getAttemptReview,
} from '../../services/admin/students.service';
import { ERROR, GOLD, MUTED, NAVY } from '../../theme/colors';

type Props = {
  token: string;
  studentId: string;
  attemptId: string;
  testTitle?: string;
  nav: AdminNav;
};

type StatusFilter = 'all' | 'correct' | 'wrong' | 'skipped';
type Lang = 'English' | 'Hindi';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const SCREEN_WIDTH = Dimensions.get('window').width;
const QUESTION_IMAGE_HEIGHT = Math.min(260, SCREEN_WIDTH * 0.62);
const GREEN = '#2E9E5B';

const questionStatus = (q: AdminAttemptSolutionQuestion): StatusFilter =>
  q.isCorrect === null ? 'skipped' : q.isCorrect ? 'correct' : 'wrong';

export default function AdminAttemptReviewScreen({
  token,
  studentId,
  attemptId,
  testTitle,
  nav,
}: Props) {
  const [data, setData] = useState<AdminAttemptReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [language, setLanguage] = useState<Lang>('English');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getAttemptReview(token, studentId, attemptId);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attempt answers.');
    } finally {
      setLoading(false);
    }
  }, [token, studentId, attemptId]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleQuestions = useMemo(() => {
    if (!data) return [];
    if (filter === 'all') return data.questions;
    return data.questions.filter((q) => questionStatus(q) === filter);
  }, [data, filter]);

  const filterTabs: { key: StatusFilter; label: string; count: number; color: string }[] = data
    ? [
        { key: 'all', label: 'All', count: data.summary.totalQuestions, color: NAVY },
        { key: 'correct', label: 'Correct', count: data.summary.correctCount, color: GREEN },
        { key: 'wrong', label: 'Incorrect', count: data.summary.wrongCount, color: ERROR },
        { key: 'skipped', label: 'Unattempted', count: data.summary.skippedCount, color: MUTED },
      ]
    : [];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <AdminHeader
        title="Answer Review"
        subtitle={data?.testTitle ?? testTitle}
        onBack={() => nav.pop()}
        right={
          !!data && (
            <View style={styles.langToggle}>
              <Pressable
                style={[styles.langBtn, language === 'English' && styles.langBtnActive]}
                onPress={() => setLanguage('English')}
              >
                <Text style={[styles.langText, language === 'English' && styles.langTextActive]}>
                  EN
                </Text>
              </Pressable>
              <Pressable
                style={[styles.langBtn, language === 'Hindi' && styles.langBtnActive]}
                onPress={() => setLanguage('Hindi')}
              >
                <Text style={[styles.langText, language === 'Hindi' && styles.langTextActive]}>
                  हिं
                </Text>
              </Pressable>
            </View>
          )
        }
      />

      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={NAVY} size="large" />
        </View>
      )}

      {!!error && !data && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={load}>
            <Text style={styles.retryText}>Tap to retry</Text>
          </Pressable>
        </View>
      )}

      {data && (
        <>
          <View style={styles.summaryStrip}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{data.summary.totalQuestions}</Text>
              <Text style={styles.summaryLabel}>Total</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: GREEN }]}>
                {data.summary.correctCount}
              </Text>
              <Text style={styles.summaryLabel}>Correct</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: ERROR }]}>{data.summary.wrongCount}</Text>
              <Text style={styles.summaryLabel}>Incorrect</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: MUTED }]}>
                {data.summary.skippedCount}
              </Text>
              <Text style={styles.summaryLabel}>Left</Text>
            </View>
            {data.scorePercent !== null && (
              <>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={[styles.summaryValue, { color: GOLD }]}>{data.scorePercent}%</Text>
                  <Text style={styles.summaryLabel}>Score</Text>
                </View>
              </>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScroll}
            contentContainerStyle={styles.filterRow}
          >
            {filterTabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  style={[styles.filterPill, active && { backgroundColor: tab.color }]}
                  onPress={() => setFilter(tab.key)}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            {visibleQuestions.length === 0 && (
              <Text style={styles.emptyText}>No questions in this category.</Text>
            )}
            {visibleQuestions.map((q) => (
              <QuestionCard key={q.id} question={q} language={language} />
            ))}
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

function QuestionCard({
  question,
  language,
}: {
  question: AdminAttemptSolutionQuestion;
  language: Lang;
}) {
  const status = questionStatus(question);
  const statusColor = status === 'correct' ? GREEN : status === 'wrong' ? ERROR : MUTED;
  const statusLabel =
    status === 'correct' ? 'Correct' : status === 'wrong' ? 'Incorrect' : 'Unattempted';

  const useHindi = language === 'Hindi';
  const displayedText = useHindi && question.textHindi ? question.textHindi : question.text;
  const displayedOptions =
    useHindi && question.optionsHindi ? question.optionsHindi : question.options;
  const displayedExplanation =
    useHindi && question.explanationHindi ? question.explanationHindi : question.explanation;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.qNumWrap}>
          <Text style={styles.qNum}>Q{question.index}</Text>
          <Text style={styles.qSubject} numberOfLines={1}>
            {question.subject}
          </Text>
        </View>
        <View style={[styles.statusChip, { backgroundColor: statusColor }]}>
          <Text style={styles.statusChipText}>{statusLabel}</Text>
        </View>
      </View>

      {question.markedForReview && (
        <View style={styles.reviewFlag}>
          <Ionicons name="flag" size={12} color={GOLD} />
          <Text style={styles.reviewFlagText}>Marked for review by student</Text>
        </View>
      )}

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
          let annotation = '';
          if (isCorrectOption && isSelected) annotation = '(Correct answer • Student ticked this)';
          else if (isCorrectOption) annotation = '(Correct answer)';
          else if (showWrong) annotation = '(Student ticked this)';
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
                {!!annotation && (
                  <Text
                    style={[styles.optionAnnotation, { color: isCorrectOption ? GREEN : ERROR }]}
                  >
                    {annotation}
                  </Text>
                )}
              </View>
              {isCorrectOption && <Ionicons name="checkmark-circle" size={18} color={GREEN} />}
              {showWrong && <Ionicons name="close-circle" size={18} color={ERROR} />}
            </View>
          );
        })}
      </View>

      {status === 'skipped' && (
        <Text style={styles.skippedNote}>Student did not attempt this question.</Text>
      )}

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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F4EF' },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: '#EEEDE6',
    borderRadius: 14,
    padding: 2,
  },
  langBtn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12 },
  langBtnActive: { backgroundColor: NAVY },
  langText: { fontSize: 11, fontWeight: '700', color: MUTED },
  langTextActive: { color: '#FFFFFF' },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorBox: { margin: 20, padding: 16, borderRadius: 12, backgroundColor: '#FBEAE8', alignItems: 'center' },
  errorText: { color: ERROR, fontSize: 13, textAlign: 'center' },
  retryText: { marginTop: 8, color: NAVY, fontWeight: '700', fontSize: 12.5 },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EDEBE4',
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { fontSize: 17, fontWeight: '800', color: NAVY },
  summaryLabel: { fontSize: 10, color: MUTED, marginTop: 2 },
  summaryDivider: { width: 1, height: 28, backgroundColor: '#EDEBE4' },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EDEBE4',
  },
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#F5F4EF',
  },
  filterText: { fontSize: 12, fontWeight: '700', color: MUTED },
  filterTextActive: { color: '#FFFFFF' },
  scrollContent: { padding: 14, paddingBottom: 40 },
  emptyText: { fontSize: 13, color: MUTED, textAlign: 'center', marginTop: 24 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EDEBE4',
    marginBottom: 12,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  qNumWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  qNum: { fontSize: 14, fontWeight: '800', color: NAVY },
  qSubject: { fontSize: 11.5, color: MUTED, flexShrink: 1 },
  statusChip: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  statusChipText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  reviewFlag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 },
  reviewFlagText: { fontSize: 11, fontWeight: '700', color: GOLD },
  questionText: { fontSize: 15, fontWeight: '700', color: '#1E2937', lineHeight: 21 },
  questionImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: QUESTION_IMAGE_HEIGHT,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    marginTop: 12,
  },
  optionsList: { marginTop: 14, gap: 10 },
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
  optionRowCorrect: { borderColor: GREEN, backgroundColor: '#E9F8EF' },
  optionRowWrong: { borderColor: ERROR, backgroundColor: '#FBEAE8' },
  optionBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#EEEDE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBadgeCorrect: { backgroundColor: GREEN },
  optionBadgeWrong: { backgroundColor: ERROR },
  optionLetter: { fontSize: 12, fontWeight: '800', color: MUTED },
  optionLetterLight: { color: '#FFFFFF' },
  optionContent: { flex: 1 },
  optionText: { fontSize: 13.5, color: '#1E2937' },
  optionImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: 180,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    marginTop: 6,
  },
  optionAnnotation: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  skippedNote: { marginTop: 10, fontSize: 12, fontStyle: 'italic', color: MUTED },
  explanationBox: { marginTop: 16, backgroundColor: '#E9F8EF', borderRadius: 14, padding: 16 },
  explanationTitle: { fontSize: 13, fontWeight: '800', color: GREEN, marginBottom: 6 },
  explanationText: { fontSize: 13, color: '#2E5B41', lineHeight: 19 },
  explanationImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: QUESTION_IMAGE_HEIGHT,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
  },
});
