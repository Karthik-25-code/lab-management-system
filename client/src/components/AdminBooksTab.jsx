import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { BookOpen, Plus, Pencil, Trash2, Check, XCircle, X, Clock, CheckCircle2, RotateCcw, Building2, BookText } from 'lucide-react';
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
  const [bookDetailsList, setBookDetailsList] = useState([]);
  const [libraries, setLibraries] = useState([]);
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modals
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [bookForm, setBookForm] = useState({ bookCode: '', bookDetailsId: '', libraryId: '' });

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [editingDetails, setEditingDetails] = useState(null);
  const [detailsForm, setDetailsForm] = useState({
    name: '',
    author: '',
    details: '',
    category: 'Telugu',
    imageUrl: '',
  });

  const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);
  const [editingLibrary, setEditingLibrary] = useState(null);
  const [libraryForm, setLibraryForm] = useState({ name: '', school: '' });

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [booksRes, detailsRes, libRes, reqRes] = await Promise.all([
        axios.get('/books'),
        axios.get('/book-details'),
        axios.get('/libraries'),
        axios.get('/books/requests'),
      ]);
      setBooks(booksRes.data);
      setBookDetailsList(detailsRes.data);
      setLibraries(libRes.data);
      setRequests(reqRes.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to load books data');
    } finally {
      setIsLoading(false);
    }
  };

  // --- Library CRUD ---
  const openAddLibrary = () => {
    setEditingLibrary(null);
    setLibraryForm({ name: '', school: '' });
    setIsLibraryModalOpen(true);
  };

  const openEditLibrary = (lib) => {
    setEditingLibrary(lib);
    setLibraryForm({ name: lib.name || '', school: lib.school || '' });
    setIsLibraryModalOpen(true);
  };

  const handleSaveLibrary = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingLibrary) {
        await axios.put(`/libraries/${editingLibrary._id}`, libraryForm);
        toast.success('Library updated!');
      } else {
        await axios.post('/libraries', libraryForm);
        toast.success('Library added!');
      }
      setIsLibraryModalOpen(false);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save library');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteLibrary = async (id) => {
    if (!window.confirm('Delete this library?')) return;
    try {
      await axios.delete(`/libraries/${id}`);
      toast.success('Library deleted');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete library');
    }
  };

  // --- Book Details CRUD ---
  const openAddDetails = () => {
    setEditingDetails(null);
    setDetailsForm({ name: '', author: '', details: '', category: 'Telugu', imageUrl: '' });
    setIsDetailsModalOpen(true);
  };

  const openEditDetails = (bd) => {
    setEditingDetails(bd);
    setDetailsForm({
      name: bd.name || '',
      author: bd.author || '',
      details: bd.details || '',
      category: bd.category || 'Other',
      imageUrl: bd.imageUrl || '',
    });
    setIsDetailsModalOpen(true);
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingDetails) {
        await axios.put(`/book-details/${editingDetails._id}`, detailsForm);
        toast.success('Book details updated!');
      } else {
        await axios.post('/book-details', detailsForm);
        toast.success('Book details added!');
      }
      setIsDetailsModalOpen(false);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save book details');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteDetails = async (id) => {
    if (!window.confirm('Delete these book details?')) return;
    try {
      await axios.delete(`/book-details/${id}`);
      toast.success('Book details deleted');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete book details');
    }
  };

  // --- Particular Physical Book CRUD ---
  const openAddBook = () => {
    setEditingBook(null);
    setBookForm({
      bookCode: '',
      bookDetailsId: bookDetailsList[0]?._id || '',
      libraryId: libraries[0]?._id || '',
    });
    setIsBookModalOpen(true);
  };

  const openEditBook = (book) => {
    setEditingBook(book);
    setBookForm({
      bookCode: book.bookCode || '',
      bookDetailsId: book.bookDetailsId?._id || book.bookDetailsId || '',
      libraryId: book.libraryId?._id || book.libraryId || '',
    });
    setIsBookModalOpen(true);
  };

  const handleSaveBook = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingBook) {
        await axios.put(`/books/${editingBook._id}`, bookForm);
        toast.success('Physical book updated!');
      } else {
        await axios.post('/books', bookForm);
        toast.success('Physical book added!');
      }
      setIsBookModalOpen(false);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save physical book');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBook = async (id) => {
    if (!window.confirm('Delete this physical book copy?')) return;
    try {
      await axios.delete(`/books/${id}`);
      toast.success('Physical book deleted');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete physical book');
    }
  };

  // --- Requests ---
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
            Libraries, Book Details &amp; Physical Books
          </h2>
          <p className="text-muted-foreground text-sm">
            {isAdmin
              ? 'Manage Libraries, Original Book Details, Physical Book Copies, and Student Requests.'
              : 'Accept, reject, or mark student book requests as returned.'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={openAddLibrary}>
              <Building2 className="mr-2 h-4 w-4" /> Add Library
            </Button>
            <Button variant="outline" onClick={openAddDetails}>
              <BookText className="mr-2 h-4 w-4" /> Add Book Details
            </Button>
            <Button onClick={openAddBook} className="shadow-lg" disabled={bookDetailsList.length === 0 || libraries.length === 0}>
              <Plus className="mr-2 h-4 w-4" /> Add Physical Book
            </Button>
          </div>
        )}
      </div>

      {/* Book Requests */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
        <CardHeader>
          <CardTitle>Book Requests</CardTitle>
          <CardDescription>Review and accept or reject student requests for physical books.</CardDescription>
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
                    <TableHead>Book ID</TableHead>
                    <TableHead>Book Name</TableHead>
                    <TableHead>Library</TableHead>
                    <TableHead>Currently With</TableHead>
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
                        <div className="text-xs text-muted-foreground">{req.userId?.email}</div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{req.bookId?.bookCode || '-'}</TableCell>
                      <TableCell className="font-medium">{req.bookId?.bookDetailsId?.name || 'Deleted Book'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{req.bookId?.libraryId?.name || '-'}</TableCell>
                      <TableCell className="text-xs">
                        {req.bookId?.currentlyWith ? (
                          <Badge variant="destructive">{req.bookId.currentlyWith.name}</Badge>
                        ) : (
                          <Badge variant="secondary">Available</Badge>
                        )}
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
                              disabled={Boolean(req.bookId?.currentlyWith)}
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

      {/* Particular Physical Books */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
        <CardHeader>
          <CardTitle>Particular Physical Books</CardTitle>
          <CardDescription>Physical copies with unique ID, Library, and current holder.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Loading...</p>
          ) : books.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No physical books added yet. Add a Library and Book Details first, then add a Physical Book.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Book ID</TableHead>
                    <TableHead>Book Name</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>Library</TableHead>
                    <TableHead>Currently With</TableHead>
                    {isAdmin && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {books.map((book) => (
                    <TableRow key={book._id}>
                      <TableCell className="font-mono font-semibold">{book.bookCode}</TableCell>
                      <TableCell className="font-medium">{book.bookDetailsId?.name || '-'}</TableCell>
                      <TableCell className="text-muted-foreground">{book.bookDetailsId?.author || '-'}</TableCell>
                      <TableCell className="text-xs">
                        {book.libraryId?.name || '-'}
                        {book.libraryId?.school ? ` (${book.libraryId.school})` : ''}
                      </TableCell>
                      <TableCell>
                        {book.currentlyWith ? (
                          <Badge variant="destructive">{book.currentlyWith.name}</Badge>
                        ) : (
                          <Badge variant="secondary">In Library</Badge>
                        )}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openEditBook(book)} aria-label="Edit Physical Book">
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDeleteBook(book._id)}
                              aria-label="Delete Physical Book"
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

      {/* Book Details & Libraries Management (Admin) */}
      {isAdmin && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
            <CardHeader>
              <CardTitle>Original Book Details</CardTitle>
              <CardDescription>Conceptual books (Name, Author, Details) linked to padhyalu &amp; physical copies.</CardDescription>
            </CardHeader>
            <CardContent>
              {bookDetailsList.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No book details yet.</p>
              ) : (
                <div className="space-y-3">
                  {bookDetailsList.map((bd) => (
                    <div key={bd._id} className="flex items-start justify-between gap-2 p-3 rounded-lg border border-white/10 bg-slate-100/50 dark:bg-slate-900/50">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-sm">{bd.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {bd.author ? `Author: ${bd.author} • ` : ''}{bd.category}
                        </div>
                        {bd.details && <div className="text-xs text-muted-foreground line-clamp-2">{bd.details}</div>}
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button variant="ghost" size="icon" onClick={() => openEditDetails(bd)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDeleteDetails(bd._id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
            <CardHeader>
              <CardTitle>Libraries</CardTitle>
              <CardDescription>School libraries where physical books are stored.</CardDescription>
            </CardHeader>
            <CardContent>
              {libraries.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No libraries yet.</p>
              ) : (
                <div className="space-y-3">
                  {libraries.map((lib) => (
                    <div key={lib._id} className="flex items-center justify-between gap-2 p-3 rounded-lg border border-white/10 bg-slate-100/50 dark:bg-slate-900/50">
                      <div>
                        <div className="font-semibold text-sm">{lib.name}</div>
                        <div className="text-xs text-muted-foreground">School: {lib.school}</div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button variant="ghost" size="icon" onClick={() => openEditLibrary(lib)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDeleteLibrary(lib._id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Library Modal */}
      {isLibraryModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in">
          <div className="fixed inset-0" onClick={() => setIsLibraryModalOpen(false)} />
          <Card className="relative w-full max-w-md shadow-2xl border-white/20 z-10 mx-4 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl">
            <button onClick={() => setIsLibraryModalOpen(false)} className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100"><X className="h-4 w-4" /></button>
            <CardHeader><CardTitle>{editingLibrary ? 'Edit Library' : 'Add Library'}</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleSaveLibrary} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Library Name</label>
                  <input required className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" placeholder="e.g., abc School library" value={libraryForm.name} onChange={(e) => setLibraryForm({ ...libraryForm, name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">School</label>
                  <input required className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" placeholder="e.g., Abc school" value={libraryForm.school} onChange={(e) => setLibraryForm({ ...libraryForm, school: e.target.value })} />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" type="button" onClick={() => setIsLibraryModalOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Library'}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Book Details Modal */}
      {isDetailsModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in">
          <div className="fixed inset-0" onClick={() => setIsDetailsModalOpen(false)} />
          <Card className="relative w-full max-w-lg shadow-2xl border-white/20 z-10 mx-4 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl">
            <button onClick={() => setIsDetailsModalOpen(false)} className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100"><X className="h-4 w-4" /></button>
            <CardHeader><CardTitle>{editingDetails ? 'Edit Book Details' : 'Add Book Details'}</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleSaveDetails} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-sm font-medium">Name</label>
                    <input required className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" placeholder="ఉదా: వేమన శతకం" value={detailsForm.name} onChange={(e) => setDetailsForm({ ...detailsForm, name: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Author</label>
                    <input className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" placeholder="ఉదా: వేమన" value={detailsForm.author} onChange={(e) => setDetailsForm({ ...detailsForm, author: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Category</label>
                    <select className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" value={detailsForm.category} onChange={(e) => setDetailsForm({ ...detailsForm, category: e.target.value })}>
                      {BOOK_CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
                    </select>
                  </div>
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-sm font-medium">Details</label>
                    <textarea rows={3} className="flex w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" placeholder="Book details / content..." value={detailsForm.details} onChange={(e) => setDetailsForm({ ...detailsForm, details: e.target.value })} />
                  </div>
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-sm font-medium">Image URL (optional)</label>
                    <input className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" placeholder="https://..." value={detailsForm.imageUrl} onChange={(e) => setDetailsForm({ ...detailsForm, imageUrl: e.target.value })} />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" type="button" onClick={() => setIsDetailsModalOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Book Details'}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Physical Book Modal */}
      {isBookModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in">
          <div className="fixed inset-0" onClick={() => setIsBookModalOpen(false)} />
          <Card className="relative w-full max-w-md shadow-2xl border-white/20 z-10 mx-4 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl">
            <button onClick={() => setIsBookModalOpen(false)} className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100"><X className="h-4 w-4" /></button>
            <CardHeader><CardTitle>{editingBook ? 'Edit Physical Book' : 'Add Physical Book'}</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleSaveBook} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Particular Book ID</label>
                  <input required className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" placeholder="e.g., 41" value={bookForm.bookCode} onChange={(e) => setBookForm({ ...bookForm, bookCode: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Book Details</label>
                  <select required className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" value={bookForm.bookDetailsId} onChange={(e) => setBookForm({ ...bookForm, bookDetailsId: e.target.value })}>
                    <option value="">-- Select Book Details --</option>
                    {bookDetailsList.map((bd) => (
                      <option key={bd._id} value={bd._id}>{bd.name}{bd.author ? ` (${bd.author})` : ''}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Library</label>
                  <select required className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm" value={bookForm.libraryId} onChange={(e) => setBookForm({ ...bookForm, libraryId: e.target.value })}>
                    <option value="">-- Select Library --</option>
                    {libraries.map((lib) => (
                      <option key={lib._id} value={lib._id}>{lib.name} ({lib.school})</option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" type="button" onClick={() => setIsBookModalOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Physical Book'}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
