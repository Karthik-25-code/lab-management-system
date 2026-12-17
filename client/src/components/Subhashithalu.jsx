import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { BookOpen, CheckCircle2, Sparkles, Award, Clock, RotateCcw, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppContext } from '../context/AppContext';

export default function Subhashithalu() {
  const { user, refreshUser } = useAppContext();
  const [padhyalu, setPadhyalu] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [verifiers, setVerifiers] = useState([]);
  const [selectedVerifiers, setSelectedVerifiers] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [requestingId, setRequestingId] = useState(null);

  useEffect(() => {
    fetchData();
    refreshUser();
  }, []);

  const fetchData = async () => {
    try {
      const [padhyaluRes, reqRes, verifiersRes] = await Promise.all([
        axios.get('/subhashithalu'),
        axios.get('/subhashithalu/requests/my'),
        axios.get('/users/verifiers'),
      ]);
      setPadhyalu(padhyaluRes.data);
      setMyRequests(reqRes.data);
      setVerifiers(
        (verifiersRes.data || []).filter(
          (v) => (v.role === 'teacher' || v.role === 'admin') && v._id !== user?._id
        )
      );
    } catch (error) {
      toast.error(error.response?.data?.error || 'సుభాషితాలను లోడ్ చేయడంలో లోపం జరిగింది');
    } finally {
      setIsLoading(false);
    }
  };

  const completedIds = (user?.completedPadhyalu || []).map(id =>
    typeof id === 'object' ? id._id : id
  );

  // Latest request for each padhyam (myRequests is sorted newest first)
  const getLatestRequest = (padhyamId) => {
    return myRequests.find(
      (r) => (r.subhashithamId?._id || r.subhashithamId) === padhyamId
    );
  };

  const handleRequestVerification = async (item) => {
    setRequestingId(item._id);
    try {
      const verifierId = selectedVerifiers[item._id] || null;
      await axios.post(`/subhashithalu/${item._id}/request-verification`, { verifierId });
      toast.success('ధృవీకరణ అభ్యర్థన పంపబడింది! ఉపాధ్యాయుడు లేదా అడ్మిన్ ఆమోదించిన తర్వాత పాయింట్లు లభిస్తాయి.');
      await fetchData();
      await refreshUser();
    } catch (error) {
      toast.error(error.response?.data?.error || 'అభ్యర్థన పంపడంలో లోపం జరిగింది');
    } finally {
      setRequestingId(null);
    }
  };

  const completedCount = padhyalu.filter(p => completedIds.includes(p._id)).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <BookOpen className="h-8 w-8 text-primary" />
            సుభాషితాలు
          </h1>
          <p className="text-muted-foreground mt-1">
            తెలుగు పద్యాలను నేర్చుకుని ఉపాధ్యాయుడు లేదా అడ్మిన్ ద్వారా ధృవీకరణ పొంది పాయింట్లు గెలుచుకోండి.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 shadow-sm">
            <Award className="h-5 w-5 text-amber-500" />
            <div className="text-sm">
              <span className="text-muted-foreground">మీ పాయింట్లు: </span>
              <span className="font-bold text-amber-600 dark:text-amber-400">
                {user?.points ?? 0}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 shadow-sm">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <div className="text-sm">
              <span className="text-muted-foreground">పూర్తయినవి: </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {completedCount} / {padhyalu.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2].map(i => (
            <Card key={i} className="bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-white/20 animate-pulse h-56" />
          ))}
        </div>
      ) : padhyalu.length === 0 ? (
        <Card className="bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-white/20">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <BookOpen className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold">ప్రస్తుతం సుభాషితాలు ఏవీ లేవు</h3>
            <p className="text-sm text-muted-foreground mt-1">
              అడ్మిన్ కొత్త పద్యాలను జోడించిన తర్వాత అవి ఇక్కడ కనిపిస్తాయి.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {padhyalu.map((item) => {
            const isCompleted = completedIds.includes(item._id);
            const latestReq = getLatestRequest(item._id);
            const isPending = !isCompleted && latestReq?.status === 'pending';
            const needsLearnAgain = !isCompleted && latestReq?.status === 'needs_to_learn_again';

            return (
              <Card
                key={item._id}
                className={`flex flex-col justify-between bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20 shadow-lg transition-all duration-300 ${
                  isCompleted
                    ? 'ring-1 ring-emerald-500/40'
                    : isPending
                    ? 'ring-1 ring-amber-500/40'
                    : needsLearnAgain
                    ? 'ring-1 ring-orange-500/40'
                    : 'hover:shadow-xl'
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle className="text-xl leading-snug">{item.title}</CardTitle>
                    <Badge
                      variant="outline"
                      className="shrink-0 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold"
                    >
                      <Sparkles className="h-3.5 w-3.5 mr-1" />
                      +{item.points} పాయింట్లు
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="rounded-xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800/60 p-4">
                      <p className="text-xs font-semibold text-muted-foreground mb-1.5">పద్యం:</p>
                      <p className="whitespace-pre-line text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                        {item.padhyam}
                      </p>
                    </div>

                    {item.meaning && (
                      <div className="rounded-xl bg-primary/5 border border-primary/15 p-3.5">
                        <p className="text-xs font-semibold text-primary mb-1">భావం:</p>
                        <p className="whitespace-pre-line text-sm text-muted-foreground leading-relaxed">
                          {item.meaning}
                        </p>
                      </div>
                    )}

                    {item.bookDetailsId && (
                      <div className="rounded-xl bg-indigo-500/5 border border-indigo-500/20 p-3.5 space-y-1">
                        <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">పుస్తక వివరణ (Book Details):</p>
                        <p className="text-sm font-medium">
                          పుస్తకం: {item.bookDetailsId.name}
                          {item.bookDetailsId.author ? ` — రచయిత: ${item.bookDetailsId.author}` : ''}
                        </p>
                        {item.bookDetailsId.details && (
                          <p className="whitespace-pre-line text-xs text-muted-foreground leading-relaxed">
                            {item.bookDetailsId.details}
                          </p>
                        )}
                      </div>
                    )}

                    {needsLearnAgain && (
                      <div className="rounded-xl bg-orange-500/10 border border-orange-500/30 p-3 text-sm text-orange-700 dark:text-orange-300 space-y-1">
                        <div className="font-semibold flex items-center gap-1.5">
                          <RotateCcw className="h-4 w-4" />
                          మళ్లీ నేర్చుకోవాలి (Needs to Learn Again)
                        </div>
                        {latestReq.remarks && (
                          <p className="text-xs">సూచన: {latestReq.remarks}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 space-y-3">
                    {isCompleted ? (
                      <div className="flex justify-end">
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 px-3 py-1.5 text-sm font-semibold">
                          <CheckCircle2 className="h-4 w-4 mr-1.5" />
                          పూర్తయింది (పాయింట్లు పొందారు)
                        </Badge>
                      </div>
                    ) : isPending ? (
                      <div className="flex justify-end">
                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 px-3 py-1.5 text-sm font-semibold">
                          <Clock className="h-4 w-4 mr-1.5" />
                          ధృవీకరణ పెండింగ్‌లో ఉంది
                        </Badge>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 justify-end">
                        {verifiers.length > 0 && (
                          <select
                            className="h-10 rounded-md border border-input bg-background/60 px-3 text-xs sm:text-sm"
                            value={selectedVerifiers[item._id] || ''}
                            onChange={(e) =>
                              setSelectedVerifiers((prev) => ({
                                ...prev,
                                [item._id]: e.target.value,
                              }))
                            }
                          >
                            <option value="">ఉపాధ్యాయుడు / అడ్మిన్ (ఎవరైనా)</option>
                            {verifiers.map((v) => (
                              <option key={v._id} value={v._id}>
                                {v.name} ({v.role === 'admin' ? 'అడ్మిన్' : 'ఉపాధ్యాయుడు'})
                              </option>
                            ))}
                          </select>
                        )}
                        <Button
                          onClick={() => handleRequestVerification(item)}
                          disabled={requestingId === item._id}
                          className="shadow-md"
                        >
                          <Send className="h-4 w-4 mr-2" />
                          {requestingId === item._id
                            ? 'పంపుతోంది...'
                            : needsLearnAgain
                            ? 'మళ్లీ ధృవీకరణ అభ్యర్థించండి'
                            : `ధృవీకరణ అభ్యర్థించండి (+${item.points} పాయింట్లు)`}
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
