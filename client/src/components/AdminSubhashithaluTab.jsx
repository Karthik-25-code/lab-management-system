import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { BookOpen, Plus, Pencil, Trash2, X, Sparkles, CheckCircle2, RotateCcw, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useAppContext } from '../context/AppContext';

export default function AdminSubhashithaluTab() {
  const { user } = useAppContext();
  const isAdmin = user?.role === 'admin';

  const [padhyalu, setPadhyalu] = useState([]);
  const [bookDetailsList, setBookDetailsList] = useState([]);
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    padhyam: '',
    meaning: '',
    points: 10,
    bookDetailsId: '',
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [padhyaluRes, reqRes, bookDetailsRes] = await Promise.all([
        axios.get('/subhashithalu'),
        axios.get('/subhashithalu/requests'),
        axios.get('/book-details'),
      ]);
      setPadhyalu(padhyaluRes.data);
      setRequests(reqRes.data);
      setBookDetailsList(bookDetailsRes.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'సుభాషితాలను లోడ్ చేయడంలో లోపం');
    } finally {
      setIsLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({ title: '', padhyam: '', meaning: '', points: 10, bookDetailsId: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      title: item.title || '',
      padhyam: item.padhyam || '',
      meaning: item.meaning || '',
      points: item.points || 10,
      bookDetailsId: item.bookDetailsId?._id || item.bookDetailsId || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await axios.put(`/subhashithalu/${editingItem._id}`, formData);
        toast.success('పద్యం నవీకరించబడింది!');
      } else {
        await axios.post('/subhashithalu', formData);
        toast.success('కొత్త పద్యం జోడించబడింది!');
      }
      setIsModalOpen(false);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'పద్యాన్ని సేవ్ చేయడంలో లోపం');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('మీరు ఈ పద్యాన్ని తొలగించాలనుకుంటున్నారా?')) return;
    try {
      await axios.delete(`/subhashithalu/${id}`);
      toast.success('పద్యం తొలగించబడింది');
      setPadhyalu(prev => prev.filter(p => p._id !== id));
    } catch (error) {
      toast.error(error.response?.data?.error || 'తొలగించడంలో లోపం');
    }
  };

  const handleVerify = async (requestId, status) => {
    let remarks = '';
    if (status === 'needs_to_learn_again') {
      const input = window.prompt('సూచన / కారణం (ఐచ్ఛికం - Optional remarks):', '');
      if (input === null) return;
      remarks = input;
    }

    setVerifyingId(requestId);
    try {
      await axios.post(`/subhashithalu/requests/${requestId}/verify`, { status, remarks });
      toast.success(
        status === 'completed'
          ? 'పూర్తయిందిగా ధృవీకరించబడింది! విద్యార్థికి పాయింట్లు జమ చేయబడ్డాయి.'
          : 'మళ్లీ నేర్చుకోవాలని గుర్తించబడింది.'
      );
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'ధృవీకరణలో లోపం జరిగింది');
    } finally {
      setVerifyingId(null);
    }
  };

  const getStatusBadge = (status) => {
    if (status === 'completed') {
      return (
        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> పూర్తయింది (Completed)
        </Badge>
      );
    }
    if (status === 'needs_to_learn_again') {
      return (
        <Badge className="bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30">
          <RotateCcw className="h-3.5 w-3.5 mr-1" /> మళ్లీ నేర్చుకోవాలి
        </Badge>
      );
    }
    return (
      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
        <Clock className="h-3.5 w-3.5 mr-1" /> పెండింగ్ (Pending)
      </Badge>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            సుభాషితాలు నిర్వహణ &amp; ధృవీకరణ (Subhashithalu)
          </h2>
          <p className="text-muted-foreground text-sm">
            విద్యార్థుల సుభాషితాల ధృవీకరణ అభ్యర్థనలను పరిశీలించి &quot;పూర్తయింది&quot; లేదా &quot;మళ్లీ నేర్చుకోవాలి&quot; అని ఎంచుకోండి.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openAddModal} className="shadow-lg">
            <Plus className="mr-2 h-4 w-4" /> కొత్త పద్యం జోడించండి
          </Button>
        )}
      </div>

      {/* Student Verification Requests */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
        <CardHeader>
          <CardTitle>విద్యార్థుల ధృవీకరణ అభ్యర్థనలు (Verification Requests)</CardTitle>
          <CardDescription>
            విద్యార్థి పద్యాన్ని సరిగ్గా నేర్చుకున్నట్లయితే &quot;పూర్తయింది&quot; క్లిక్ చేయండి — అప్పుడు మాత్రమే పాయింట్లు జమ అవుతాయి.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              ప్రస్తుతం ధృవీకరణ అభ్యర్థనలు ఏవీ లేవు.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>విద్యార్థి (Student)</TableHead>
                    <TableHead>పద్యం (Padhyam)</TableHead>
                    <TableHead>పాయింట్లు</TableHead>
                    <TableHead>అభ్యర్థించిన తేదీ</TableHead>
                    <TableHead>స్థితి (Status)</TableHead>
                    <TableHead className="text-right">చర్యలు (Actions)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req) => (
                    <TableRow key={req._id}>
                      <TableCell>
                        <div className="font-medium">{req.studentId?.name || 'Unknown'}</div>
                        <div className="text-xs text-muted-foreground">{req.studentId?.email}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{req.subhashithamId?.title || 'Deleted Padhyam'}</div>
                        {req.requestedVerifierId && (
                          <div className="text-xs text-muted-foreground">
                            కోరినవారు: {req.requestedVerifierId.name}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">+{req.subhashithamId?.points ?? 0} pts</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {req.createdAt ? format(new Date(req.createdAt), 'MMM d, yyyy h:mm a') : '-'}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {getStatusBadge(req.status)}
                          {req.remarks && (
                            <div className="text-xs text-muted-foreground">సూచన: {req.remarks}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {req.status === 'pending' && (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              disabled={verifyingId === req._id}
                              onClick={() => handleVerify(req._id, 'completed')}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> పూర్తయింది (Completed)
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={verifyingId === req._id}
                              onClick={() => handleVerify(req._id, 'needs_to_learn_again')}
                              className="text-orange-600 border-orange-500/40 hover:bg-orange-500/10"
                            >
                              <RotateCcw className="h-3.5 w-3.5 mr-1" /> మళ్లీ నేర్చుకోవాలి
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Padhyalu List */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map(i => (
            <Card key={i} className="bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-white/20 animate-pulse h-44" />
          ))}
        </div>
      ) : padhyalu.length === 0 ? (
        <Card className="bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-white/20">
          <CardContent className="py-12 text-center text-muted-foreground">
            ఇంకా పద్యాలు ఏవీ జోడించబడలేదు.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {padhyalu.map((item) => (
            <Card key={item._id} className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">{item.title}</CardTitle>
                    <Badge
                      variant="outline"
                      className="mt-1.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                    >
                      <Sparkles className="h-3 w-3 mr-1" />
                      {item.points} పాయింట్లు
                    </Badge>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEditModal(item)} aria-label="Edit Padhyam">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleDelete(item._id)}
                        aria-label="Delete Padhyam"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="whitespace-pre-line text-sm font-medium bg-slate-100/70 dark:bg-slate-900/60 p-3 rounded-lg">
                  {item.padhyam}
                </p>
                {item.meaning && (
                  <p className="whitespace-pre-line text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">భావం: </span>
                    {item.meaning}
                  </p>
                )}
                {item.bookDetailsId && (
                  <div className="rounded-lg bg-indigo-500/5 border border-indigo-500/20 p-2.5 text-xs space-y-0.5">
                    <p className="font-semibold text-indigo-600 dark:text-indigo-400">
                      పుస్తక వివరణ: {item.bookDetailsId.name}
                      {item.bookDetailsId.author ? ` (${item.bookDetailsId.author})` : ''}
                    </p>
                    {item.bookDetailsId.details && (
                      <p className="text-muted-foreground">{item.bookDetailsId.details}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {isModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in">
          <div className="fixed inset-0" onClick={() => setIsModalOpen(false)} />
          <Card className="relative w-full max-w-lg shadow-2xl border-white/20 z-10 mx-4 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
            <CardHeader>
              <CardTitle>{editingItem ? 'పద్యం సవరించండి' : 'కొత్త పద్యం జోడించండి'}</CardTitle>
              <CardDescription>తెలుగు సుభాషితం మరియు దాని పాయింట్లను నమోదు చేయండి.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">శీర్షిక (Title)</label>
                  <input
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                    placeholder="ఉదా: వినయం - సుమతి శతకం"
                    value={formData.title}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">పద్యం (Padhyam)</label>
                  <textarea
                    required
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                    placeholder="తెలుగు పద్యాన్ని ఇక్కడ వ్రాయండి..."
                    value={formData.padhyam}
                    onChange={e => setFormData({ ...formData, padhyam: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">భావం (Meaning - ఐచ్ఛికం)</label>
                  <textarea
                    rows={2}
                    className="flex w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                    placeholder="పద్యం యొక్క భావం..."
                    value={formData.meaning}
                    onChange={e => setFormData({ ...formData, meaning: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">పాయింట్లు (Points Awarded)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                    value={formData.points}
                    onChange={e => setFormData({ ...formData, points: parseInt(e.target.value, 10) || 1 })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">పుస్తక వివరణ (Book Details - ఐచ్ఛికం)</label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                    value={formData.bookDetailsId}
                    onChange={e => setFormData({ ...formData, bookDetailsId: e.target.value })}
                  >
                    <option value="">-- పుస్తకం ఎంచుకోండి --</option>
                    {bookDetailsList.map((bd) => (
                      <option key={bd._id} value={bd._id}>
                        {bd.name}{bd.author ? ` (${bd.author})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
                    రద్దు చేయండి
                  </Button>
                  <Button type="submit" disabled={isSaving}>
                    {isSaving ? 'సేవ్ చేస్తోంది...' : editingItem ? 'నవీకరించండి' : 'జోడించండి'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
