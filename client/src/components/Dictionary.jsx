import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { BookA, Plus, Trash2, CheckCircle2, Clock, Award, PlayCircle, Sparkles, ArrowLeft, Coins, ShoppingBag } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export default function Dictionary() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAppContext();
  const [words, setWords] = useState([]);
  const [stats, setStats] = useState({
    totalWords: 0,
    verifiedWords: 0,
    unverifiedWords: 0,
    rewardedMilestones: 0,
    pointsPerMilestone: 50,
    nextMilestoneTarget: 10,
  });
  const [newWord, setNewWord] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Quiz states
  const [quizSession, setQuizSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [isStartingQuiz, setIsStartingQuiz] = useState(false);
  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [showPointsModal, setShowPointsModal] = useState(false);
  const [animatedPoints, setAnimatedPoints] = useState(0);

  useEffect(() => {
    fetchDictionary();
    refreshUser();
  }, []);

  useEffect(() => {
    if (!showPointsModal || !quizResult?.pointsAwarded) return;
    setAnimatedPoints(0);
    const target = quizResult.pointsAwarded;
    const step = Math.max(1, Math.ceil(target / 25));
    const timer = setInterval(() => {
      setAnimatedPoints((prev) => {
        if (prev + step >= target) {
          clearInterval(timer);
          return target;
        }
        return prev + step;
      });
    }, 30);
    return () => clearInterval(timer);
  }, [showPointsModal, quizResult]);

  const fetchDictionary = async () => {
    try {
      const res = await axios.get('/dictionary');
      setWords(res.data.words);
      setStats(res.data.stats);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to load dictionary');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddWord = async (e) => {
    e.preventDefault();
    if (!newWord.trim()) return;
    setIsAdding(true);
    try {
      await axios.post('/dictionary', { word: newWord.trim() });
      toast.success(`Added "${newWord.trim().toLowerCase()}" to your dictionary!`);
      setNewWord('');
      await fetchDictionary();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to add word');
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteWord = async (id) => {
    try {
      await axios.delete(`/dictionary/${id}`);
      toast.success('Word removed');
      await fetchDictionary();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to remove word');
    }
  };

  const handleStartQuiz = async () => {
    setIsStartingQuiz(true);
    setQuizResult(null);
    setAnswers({});
    try {
      const res = await axios.post('/dictionary/quiz/start');
      setQuizSession(res.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to start quiz');
    } finally {
      setIsStartingQuiz(false);
    }
  };

  const handleSelectOption = (questionId, option) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmitQuiz = async () => {
    if (!quizSession) return;
    const unanswered = quizSession.questions.filter((q) => !answers[q.questionId]);
    if (unanswered.length > 0) {
      toast.error(`Please answer all questions (${unanswered.length} remaining).`);
      return;
    }

    setIsSubmittingQuiz(true);
    try {
      const res = await axios.post('/dictionary/quiz/submit', {
        quizId: quizSession.quizId,
        answers,
      });
      setQuizResult(res.data);
      setQuizSession(null);
      setShowPointsModal(true);
      await fetchDictionary();
      await refreshUser();
      if (res.data.pointsAwarded > 0) {
        toast.success(`Congratulations! You earned ${res.data.pointsAwarded} Store points!`);
      } else {
        toast.success(`Quiz completed: ${res.data.passedCount}/${res.data.totalTested} words verified!`);
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to submit quiz');
    } finally {
      setIsSubmittingQuiz(false);
    }
  };

  // Group quiz questions by word for clean display
  const groupedQuizWords = quizSession
    ? quizSession.questions.reduce((acc, q) => {
        if (!acc[q.word]) acc[q.word] = [];
        acc[q.word].push(q);
        return acc;
      }, {})
    : {};

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <BookA className="h-8 w-8 text-primary" />
            English Dictionary &amp; Quiz
          </h1>
          <p className="text-muted-foreground mt-1">
            Add new English words you learned, get their meaning right in the quiz to verify them, and earn {stats.pointsPerMilestone} Store points for every 10 verified words!
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 shadow-sm">
          <Award className="h-5 w-5 text-amber-500" />
          <div className="text-sm">
            <span className="text-muted-foreground">Store Points: </span>
            <span className="font-bold text-amber-600 dark:text-amber-400">{user?.points ?? 0} pts</span>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Words Added</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalWords}</div>
          </CardContent>
        </Card>

        <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Verified Words (Passed Quiz)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.verifiedWords} <span className="text-sm font-normal text-muted-foreground">/ {stats.nextMilestoneTarget} for next +{stats.pointsPerMilestone} pts</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Words Pending Verification</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.unverifiedWords}</div>
            {!quizSession && (
              <Button
                size="sm"
                onClick={handleStartQuiz}
                disabled={stats.unverifiedWords === 0 || isStartingQuiz}
                className="shadow-md"
              >
                <PlayCircle className="h-4 w-4 mr-1.5" />
                {isStartingQuiz ? 'Preparing...' : 'Take Quiz'}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Active Quiz View */}
      {quizSession && (
        <Card className="bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-primary/30 shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Word Verification Quiz ({quizSession.wordCount} {quizSession.wordCount === 1 ? 'word' : 'words'})
              </CardTitle>
              <CardDescription>
                Answer the Meaning and Part of Speech questions for each word. Getting the Meaning right qualifies the word!
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setQuizSession(null)}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Cancel
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            {Object.entries(groupedQuizWords).map(([word, qs], wIdx) => (
              <div key={word} className="rounded-xl border border-white/20 bg-slate-100/60 dark:bg-slate-900/60 p-4 space-y-4">
                <h3 className="text-lg font-bold capitalize">
                  {wIdx + 1}. {word}
                </h3>
                <div className="grid gap-4 md:grid-cols-2">
                  {qs.map((q) => (
                    <div key={q.questionId} className="rounded-lg bg-background/70 p-3.5 border border-white/10 space-y-2.5">
                      <p className="text-sm font-semibold">{q.prompt}</p>
                      <div className="space-y-1.5">
                        {q.options.map((opt) => {
                          const selected = answers[q.questionId] === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleSelectOption(q.questionId, opt)}
                              className={`w-full text-left text-xs p-2.5 rounded-md border transition-all ${
                                selected
                                  ? 'bg-primary text-primary-foreground border-primary font-semibold shadow-sm'
                                  : 'bg-background/50 hover:bg-muted border-input'
                              }`}
                            >
                              {q.type === 'partOfSpeech' ? opt.charAt(0).toUpperCase() + opt.slice(1) : opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <div className="flex justify-end">
              <Button size="lg" onClick={handleSubmitQuiz} disabled={isSubmittingQuiz} className="shadow-lg">
                {isSubmittingQuiz ? 'Grading Quiz...' : 'Submit Quiz'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quiz Results View */}
      {quizResult && (
        <Card className="bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-emerald-500/30 shadow-xl">
          <CardHeader>
            <CardTitle>
              Quiz Results: {quizResult.passedCount} / {quizResult.totalTested} Words Verified
            </CardTitle>
            <CardDescription>
              {quizResult.pointsAwarded > 0
                ? `You unlocked a 10-word milestone and earned +${quizResult.pointsAwarded} Store points!`
                : `You now have ${quizResult.totalVerifiedWords} verified words. Verify 10 words to earn +${stats.pointsPerMilestone} Store points!`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              {quizResult.wordResults.map((wr) => (
                <div
                  key={wr.wordId}
                  className={`p-3.5 rounded-xl border ${
                    wr.passed ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold capitalize">{wr.word}</span>
                    <Badge variant={wr.passed ? 'default' : 'destructive'}>
                      {wr.correctCount}/{wr.totalQuestions} {wr.passed ? 'Verified ✓' : 'Meaning Incorrect'}
                    </Badge>
                  </div>
                  <ul className="space-y-1 text-xs">
                    {wr.details.map((d) => (
                      <li key={d.questionId} className={d.isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                        <strong className="capitalize">{d.type}:</strong> {d.isCorrect ? 'Correct' : `Wrong (Correct: ${d.correctAnswer})`}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Word Form */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
        <CardHeader>
          <CardTitle>Add a New English Word</CardTitle>
          <CardDescription>
            Enter an English word you learned. Its details stay hidden until you verify it in the quiz!
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddWord} className="flex flex-col sm:flex-row gap-3">
            <input
              required
              type="text"
              placeholder="e.g., abundant, resilient, eloquent..."
              className="flex h-10 flex-1 rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
            />
            <Button type="submit" disabled={isAdding}>
              <Plus className="h-4 w-4 mr-1.5" />
              {isAdding ? 'Looking up word...' : 'Add Word'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Words List */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">My Dictionary ({words.length})</h2>
        {isLoading ? (
          <p className="text-muted-foreground">Loading your dictionary...</p>
        ) : words.length === 0 ? (
          <Card className="bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-white/20">
            <CardContent className="py-12 text-center text-muted-foreground">
              Your dictionary is empty. Add your first English word above!
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {words.map((w) => (
              <Card key={w._id} className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg capitalize flex items-center gap-2">
                        {w.word}
                        {w.isVerified && w.phonetic && (
                          <span className="text-xs font-normal text-muted-foreground">{w.phonetic}</span>
                        )}
                      </CardTitle>
                      {w.isVerified && w.partOfSpeech && (
                        <Badge variant="secondary" className="mt-1 capitalize">{w.partOfSpeech}</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {w.isVerified ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Verified
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                          <Clock className="h-3.5 w-3.5 mr-1" /> Needs Quiz
                        </Badge>
                      )}
                      <Button variant="ghost" size="icon" className="text-destructive h-8 w-8" onClick={() => handleDeleteWord(w._id)} aria-label="Delete word">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {w.isVerified ? (
                    <>
                      <p className="text-muted-foreground">{w.meaning}</p>
                      {w.synonyms?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <span className="text-xs font-semibold text-foreground">Synonyms:</span>
                          {w.synonyms.slice(0, 5).map((s) => (
                            <Badge key={s} variant="outline" className="text-xs capitalize">{s}</Badge>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">
                      Get the meaning right in the quiz to unlock full word details.
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Points Allocation Celebration Modal */}
      {showPointsModal && quizResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="fixed inset-0" onClick={() => setShowPointsModal(false)} />
          <Card className="relative z-10 w-full max-w-md mx-4 bg-white/95 dark:bg-slate-900/95 border-amber-500/40 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-400 via-emerald-400 to-indigo-500 animate-pulse" />
            <CardContent className="pt-8 pb-6 px-6 text-center space-y-5">
              <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-amber-400/25 animate-ping" />
                <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg animate-bounce">
                  {quizResult.pointsAwarded > 0 ? (
                    <Coins className="h-8 w-8 text-white" />
                  ) : (
                    <Sparkles className="h-8 w-8 text-white" />
                  )}
                </div>
              </div>

              {quizResult.pointsAwarded > 0 ? (
                <div className="space-y-2">
                  <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-3 py-1 text-xs font-semibold">
                    10-Word Milestone Unlocked!
                  </Badge>
                  <h2 className="text-3xl font-extrabold text-amber-500 tracking-tight">
                    +{animatedPoints} Points Allocated!
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    You verified {quizResult.passedCount} of {quizResult.totalTested} words in this quiz. Your new Store balance is{' '}
                    <strong className="text-foreground">{quizResult.totalPoints} pts</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <h2 className="text-2xl font-bold">
                    {quizResult.passedCount} / {quizResult.totalTested} Words Verified!
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    You now have <strong className="text-foreground">{quizResult.totalVerifiedWords}</strong> verified words. Verify{' '}
                    <strong className="text-amber-500">{10 - (quizResult.totalVerifiedWords % 10)}</strong> more word(s) to unlock{' '}
                    <strong>+{stats.pointsPerMilestone} Store points</strong>!
                  </p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                {quizResult.pointsAwarded > 0 && (
                  <Button onClick={() => navigate('/store')} className="shadow-md">
                    <ShoppingBag className="h-4 w-4 mr-2" /> Redeem in Store
                  </Button>
                )}
                <Button variant="outline" onClick={() => setShowPointsModal(false)}>
                  Continue
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
