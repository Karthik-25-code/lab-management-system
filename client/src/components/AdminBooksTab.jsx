import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { BookOpen, Plus, Pencil, Trash2, Check, XCircle, X, Clock, CheckCircle2, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useAppContext } from '../context/AppContext';

const BOOK_CATEGORIES = [
  'Fiction',
  'Non-Fiction',
  'Science',
  'Mathematics',
  'Technology',
  'History',
  'Literature',
  'Telugu',
  'Reference',
  'Other',
];

export default function AdminBooksTab() {
  const { user } = useAppContext();
  const isAdmin = user?.role === 'admin';

  const [books, setBooks] = useState([]);
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    author: '',
    category: 'Science',
    totalQuantity: 1,
    availableQuantity: 1,
    description: '',
    imageUrl: '',
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [booksRes, reqRes] = await Promise.all([
        axios.get('/books'),
        axios.get('/books/requests'),
      ]);
      setBooks(booksRes.data);
      setRequests(reqRes.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to load books data');
    } finally {
      setIsLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingBook(null);
    setFormData({
      title: '',
      author: '',
      category: 'Science',
      totalQuantity: 1,
      availableQuantity: 1,
      description: '',
      imageUrl: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (book) => {
    setEditingBook(book);
    setFormData({
      title: book.title || '',
      author: book.author || '',
      category: book.category || 'Other',
      totalQuantity: book.totalQuantity ?? 1,
      availableQuantity: book.availableQuantity ?? 1,
      description: book.description || '',
      imageUrl: book.imageUrl || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingBook) {
        await axios.put(`/books/${editingBook._id}`, formData);
        toast.success('Book updated!');
      } else {
        await axios.post('/books', { ...formData, availableQuantity: formData.totalQuantity });
        toast.success('Book uploaded!');
      }
      setIsModalOpen(false);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save book');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this book?')) return;
    try {
      await axios.delete(`/books/${id}`);
      toast.success('Book deleted');
      setBooks((prev) => prev.filter((b) => b._id !== id));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete book');
    }
  };

  const handleAccept = async (reqId) => {
    try {
      await axios.post(`/books/requests/${reqId}/accept`);
      toast.success('Book request accepted!');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to accept request');
    }
  };

  const handleReject = async (reqId) => {
    try {
      await axios.post(`/books/requests/${reqId}/reject`);
      toast.success('Book request rejected');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to reject request');
    }
  };

  const handleReturn = async (reqId) => {
    try {
      await axios.post(`/books/requests/${reqId}/return`);
      toast.success('Book marked as returned');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to mark book returned');
    }
  };

  const getStatusBadge = (status) => {
    if (status === 'accepted') {
      return (
        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Accepted
        </Badge>
      );
    }
    if (status === 'rejected') {
      return (
        <Badge className="bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30">
          <XCircle className="h-3.5 w-3.5 mr-1" /> Rejected
        </Badge>
      );
    }
    if (status === 'returned') {
      return (
        <Badge variant="secondary">
          <RotateCcw className="h-3.5 w-3.5 mr-1" /> Returned
        </Badge>
      );
    }
    return (
      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
        <Clock className="h-3.5 w-3.5 mr-1" /> Pending
      </Badge>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            Books Management &amp; Requests
          </h2>
          <p className="text-muted-foreground text-sm">
            {isAdmin
              ? 'Upload books and accept or reject student book requests.'
              : 'Accept or reject student book requests.'}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openAddModal} className="shadow-lg">
            <Plus className="mr-2 h-4 w-4" /> Upload Book
          </Button>
        )}
      </div>

      {/* Book Requests */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
        <CardHeader>
          <CardTitle>Book Requests</CardTitle>
          <CardDescription>Review and accept or reject student book requests.</CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No book requests yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Book</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead>Requested On</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req) => (
                    <TableRow key={req._id}>
                      <TableCell>
                        <div className="font-medium">{req.userId?.name || 'Unknown'}</div>
                        <div className="text-xs text-muted-foreground">
                          {req.userId?.email}
                          {req.userId?.studentClass ? ` • Class: ${req.userId.studentClass}` : ''}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{req.bookId?.title || 'Deleted Book'}</TableCell>
                      <TableCell>{req.quantity}</TableCell>
                      <TableCell>
                        <Badge variant={(req.bookId?.availableQuantity ?? 0) >= req.quantity ? 'secondary' : 'destructive'}>
                          {req.bookId?.availableQuantity ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {req.createdAt ? format(new Date(req.createdAt), 'MMM d, yyyy h:mm a') : '-'}
                      </TableCell>
                      <TableCell>{getStatusBadge(req.status)}</TableCell>
                      <TableCell className="text-right">
                        {req.status === 'pending' && (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              disabled={(req.bookId?.availableQuantity ?? 0) < req.quantity}
                              onClick={() => handleAccept(req._id)}
                            >
                              <Check className="h-3.5 w-3.5 mr-1" /> Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-destructive border-destructive/30 hover:bg-destructive/10"
                              onClick={() => handleReject(req._id)}
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                            </Button>
                          </div>
                        )}
                        {req.status === 'accepted' && (
                          <Button size="sm" variant="outline" onClick={() => handleReturn(req._id)}>
                            <RotateCcw className="h-3.5 w-3.5 mr-1" /> Mark Returned
                          </Button>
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

      {/* Books Inventory */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
        <CardHeader>
          <CardTitle>Books Inventory</CardTitle>
          <CardDescription>All uploaded books and their availability.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Loading...</p>
          ) : books.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No books uploaded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Available / Total</TableHead>
                    {isAdmin && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {books.map((book) => (
                    <TableRow key={book._id}>
                      <TableCell className="font-medium">{book.title}</TableCell>
                      <TableCell className="text-muted-foreground">{book.author || '-'}</TableCell>
                      <TableCell><Badge variant="secondary">{book.category}</Badge></TableCell>
                      <TableCell>
                        <span className="font-semibold">{book.availableQuantity}</span> / {book.totalQuantity}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openEditModal(book)} aria-label="Edit Book">
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDelete(book._id)}
                              aria-label="Delete Book"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upload / Edit Book Modal */}
      {isModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in">
          <div className="fixed inset-0" onClick={() => setIsModalOpen(false)} />
          <Card className="relative w-full max-w-lg shadow-2xl border-white/20 z-10 mx-4 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl">
            <button onClick={() => setIsModalOpen(false)} className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
            <CardHeader>
              <CardTitle>{editingBook ? 'Edit Book' : 'Upload Book'}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-sm font-medium">Title</label>
                    <input
                      required
                      className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Author</label>
                    <input
                      className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                      value={formData.author}
                      onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Category</label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    >
                      {BOOK_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Total Quantity</label>
                    <input
                      required
                      type="number"
                      min="1"
                      className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                      value={formData.totalQuantity}
                      onChange={(e) => setFormData({ ...formData, totalQuantity: parseInt(e.target.value, 10) || 1 })}
                    />
                  </div>
                  {editingBook && (
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Available Quantity</label>
                      <input
                        required
                        type="number"
                        min="0"
                        max={formData.totalQuantity}
                        className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                        value={formData.availableQuantity}
                        onChange={(e) => setFormData({ ...formData, availableQuantity: parseInt(e.target.value, 10) || 0 })}
                      />
                    </div>
                  )}
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-sm font-medium">Image URL (optional)</label>
                    <input
                      className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                      placeholder="https://..."
                      value={formData.imageUrl}
                      onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-sm font-medium">Description</label>
                    <textarea
                      rows={2}
                      className="flex w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={isSaving}>
                    {isSaving ? 'Saving...' : editingBook ? 'Update Book' : 'Upload Book'}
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
