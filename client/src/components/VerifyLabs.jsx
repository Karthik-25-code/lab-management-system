import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Check, X, Clock, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function VerifyLabs() {
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pending');

  const fetchRequests = async () => {
    try {
      const res = await axios.get(`/lab-requests`);
      setRequests(res.data);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to fetch requests');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleAction = async (id, action, rejectionReason) => {
    try {
      await axios.post(`/lab-requests/${id}/action`, {
        action,
        rejectionReason
      });
      toast.success(`Lab request ${action}d successfully!`);
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.error || `Failed to ${action} request`);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">Loading verification queue...</div>;
  }

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const historyRequests = requests.filter(r => r.status !== 'pending');
  const displayedRequests = activeTab === 'pending' ? pendingRequests : historyRequests;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <ShieldCheck className="h-8 w-8 text-primary" /> Lab Verification Queue
        </h1>
        <p className="text-muted-foreground">Review and action lab completion requests or view historical actions.</p>
      </div>

      <div className="flex gap-2">
        <Button 
          variant={activeTab === 'pending' ? 'default' : 'outline'}
          onClick={() => setActiveTab('pending')}
          size="sm"
          className="rounded-full px-4"
        >
          Pending Queue ({pendingRequests.length})
        </Button>
        <Button 
          variant={activeTab === 'history' ? 'default' : 'outline'}
          onClick={() => setActiveTab('history')}
          size="sm"
          className="rounded-full px-4"
        >
          History Log ({historyRequests.length})
        </Button>
      </div>

      <Card className="bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-white/20 shadow-xl overflow-hidden">
        <CardHeader className="bg-muted/20 border-b pb-4">
          <CardTitle className="text-lg">
            {activeTab === 'pending' ? 'Pending Lab Verifications' : 'Verification History'} ({displayedRequests.length})
          </CardTitle>
          <CardDescription>
            {activeTab === 'pending' 
              ? 'Verify circuit builds or code completion as requested by peers or students.' 
              : 'Log of all previously processed lab verifications.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Student ID</TableHead>
                <TableHead>Lecture/Lab Title</TableHead>
                <TableHead>Requested Time</TableHead>
                {activeTab === 'pending' ? (
                  <TableHead className="text-right">Actions</TableHead>
                ) : (
                  <>
                    <TableHead>Status</TableHead>
                    <TableHead>Verifier</TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={activeTab === 'pending' ? 5 : 6} className="h-32 text-center text-muted-foreground">
                    <Clock className="h-8 w-8 mx-auto mb-2 opacity-50 animate-pulse" />
                    No requests found.
                  </TableCell>
                </TableRow>
              ) : (
                displayedRequests.map((req) => (
                  <TableRow key={req._id}>
                    <TableCell className="font-semibold">{req.studentId?.name}</TableCell>
                    <TableCell>{req.studentId?.studentId || 'N/A'}</TableCell>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-200">
                      <div>{req.lectureId?.title}</div>
                      <div className="flex gap-2 mt-1.5 flex-wrap">
                        <Badge variant="outline" className={`text-[9px] px-1.5 py-0 ${
                          req.daStatus === 'approved' ? 'bg-green-50 dark:bg-emerald-950/50 text-green-600 dark:text-emerald-400 border-green-200 dark:border-emerald-800/60' :
                          req.daStatus === 'rejected' ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800/60' : 'bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700'
                        }`}>
                          DA: {req.daStatus === 'approved' ? 'da-verified' : req.daStatus}
                        </Badge>
                        <Badge variant="outline" className={`text-[9px] px-1.5 py-0 ${
                          req.teacherStatus === 'approved' ? 'bg-green-50 dark:bg-emerald-950/50 text-green-600 dark:text-emerald-400 border-green-200 dark:border-emerald-800/60' :
                          req.teacherStatus === 'rejected' ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800/60' : 'bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700'
                        }`}>
                          Teacher: {req.teacherStatus}
                        </Badge>
                        <Badge variant="outline" className={`text-[9px] px-1.5 py-0 ${
                          req.adminStatus === 'approved' ? 'bg-green-50 dark:bg-emerald-950/50 text-green-600 dark:text-emerald-400 border-green-200 dark:border-emerald-800/60' :
                          req.adminStatus === 'rejected' ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800/60' : 'bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700'
                        }`}>
                          Admin: {req.adminStatus}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>{format(new Date(req.createdAt), 'MMM d, h:mm a')}</TableCell>
                    {activeTab === 'pending' ? (
                      <TableCell className="text-right flex justify-end gap-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="text-green-500 border-green-500 hover:bg-green-500/10"
                          onClick={() => handleAction(req._id, 'approve')}
                        >
                          <Check className="mr-1 h-4 w-4" /> Approve
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="text-destructive border-destructive hover:bg-destructive/10"
                          onClick={() => {
                            const reason = window.prompt('Enter rejection reason (optional):');
                            if (reason !== null) {
                              handleAction(req._id, 'reject', reason);
                            }
                          }}
                        >
                          <X className="mr-1 h-4 w-4" /> Reject
                        </Button>
                      </TableCell>
                    ) : (
                      <>
                        <TableCell>
                          <Badge variant={req.status === 'approved' ? 'default' : 'destructive'} className="uppercase">
                            {req.status}
                          </Badge>
                          {req.status === 'rejected' && req.rejectionReason && (
                            <p className="text-[11px] text-destructive mt-1 max-w-xs">{req.rejectionReason}</p>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {req.actionedBy ? (
                            <span>{req.actionedBy.name} ({req.actionedBy.role?.toUpperCase()})</span>
                          ) : 'N/A'}
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
