import { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { BookOpen, Search, Heart, Clock, CheckCircle2, XCircle, RotateCcw, Building2, Hash, User } from 'lucide-react';
import { format } from 'date-fns';
import { useAppContext } from '../context/AppContext';

const DEFAULT_BOOK_CATEGORIES = [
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

export default function Books() {
  const { user, refreshUser } = useAppContext();
  const [books, setBooks] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showFavouritesOnly, setShowFavouritesOnly] = useState(false);
  const [requestingId, setRequestingId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchData();
    refreshUser();
  }, []);

  const fetchData = async () => {
    try {
      const [booksRes, reqRes] = await Promise.all([
        axios.get('/books'),
        axios.get('/books/requests/my'),
      ]);
      setBooks(booksRes.data);
      setMyRequests(reqRes.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to load books');
    } finally {
      setIsLoading(false);
    }
  };

  const favouriteIds = (user?.favouriteBooks || []).map((id) =>
    typeof id === 'object' ? id._id : id
  );

  const handleToggleFavourite = async (e, bookId) => {
    e.stopPropagation();
    try {
      const res = await axios.post(`/books/${bookId}/favourite`);
      toast.success(res.data.isFavourite ? 'Added to favourites!' : 'Removed from favourites');
      await refreshUser();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update favourite');
    }
  };

  const handleRequestBook = async (book) => {
    setRequestingId(book._id);
    try {
      await axios.post('/books/requests', { bookId: book._id });
      toast.success(`Requested "${book.bookDetailsId?.name}" (ID: ${book.bookCode})! Waiting for teacher/admin approval.`);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to request book');
    } finally {
      setRequestingId(null);
    }
  };

  const categories = [
    'All',
    ...Array.from(
      new Set([
        ...DEFAULT_BOOK_CATEGORIES,
        ...books.map((b) => b.bookDetailsId?.category).filter(Boolean),
      ])
    ),
  ];

  const filteredBooks = books
    .filter((b) => {
      const name = b.bookDetailsId?.name || '';
      const author = b.bookDetailsId?.author || '';
      const category = b.bookDetailsId?.category || '';
      const library = b.libraryId?.name || '';
      const code = b.bookCode || '';
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        name.toLowerCase().includes(q) ||
        author.toLowerCase().includes(q) ||
        category.toLowerCase().includes(q) ||
        library.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'All' || category === selectedCategory;
      const matchesFav = !showFavouritesOnly || favouriteIds.includes(b._id);
      return matchesSearch && matchesCategory && matchesFav;
    })
    .sort((a, b) => {
      const aFav = favouriteIds.includes(a._id) ? 1 : 0;
      const bFav = favouriteIds.includes(b._id) ? 1 : 0;
      return bFav - aFav;
    });

  const favouriteBooks = filteredBooks.filter((b) => favouriteIds.includes(b._id));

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

  const renderBookCard = (book, keyPrefix = '') => {
    const isFav = favouriteIds.includes(book._id);
    const details = book.bookDetailsId || {};
    const library = book.libraryId || {};
    const isIssued = Boolean(book.currentlyWith);
    const hasPending = myRequests.some(
      (r) => (r.bookId?._id || r.bookId) === book._id && r.status === 'pending'
    );

    return (
      <Card
        key={`${keyPrefix}${book._id}`}
        className={`flex flex-col bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border ${
          isFav ? 'border-rose-500/30' : 'border-white/20 dark:border-slate-800/40'
        } shadow-lg hover:-translate-y-1 transition-all duration-300 group overflow-hidden`}
      >
        <div className="aspect-video w-full bg-slate-100/50 dark:bg-slate-900/50 flex items-center justify-center relative overflow-hidden border-b border-slate-100 dark:border-slate-800/40">
          <button
            type="button"
            onClick={(e) => handleToggleFavourite(e, book._id)}
            className="absolute top-2 right-2 z-20 p-2 rounded-full bg-background/80 backdrop-blur-md shadow hover:scale-110 transition-transform"
            aria-label="Toggle favourite"
          >
            <Heart className={`h-4 w-4 ${isFav ? 'text-rose-500 fill-rose-500' : 'text-muted-foreground'}`} />
          </button>
          <Badge variant="outline" className="absolute top-2 left-2 z-20 bg-background/80 backdrop-blur-md text-xs font-semibold">
            <Hash className="h-3 w-3 mr-0.5" />{book.bookCode}
          </Badge>
          {isIssued && (
            <div className="absolute inset-0 bg-background/80 flex items-center justify-center z-10 backdrop-blur-sm">
              <Badge variant="destructive" className="text-xs shadow-lg">
                With {book.currentlyWith?.name || 'User'}
              </Badge>
            </div>
          )}
          {details.imageUrl ? (
            <img src={details.imageUrl} alt={details.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
          ) : (
            <BookOpen className="h-14 w-14 text-muted-foreground/30" />
          )}
        </div>

        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-lg line-clamp-1">{details.name || 'Untitled Book'}</CardTitle>
          {details.author && <p className="text-xs text-muted-foreground">Author: {details.author}</p>}
          <Badge variant="secondary" className="w-fit mt-1">{details.category || 'Other'}</Badge>
        </CardHeader>

        <CardContent className="p-4 pt-2 flex-1 space-y-2">
          {details.details && (
            <p className="text-xs text-muted-foreground line-clamp-2">{details.details}</p>
          )}
          <div className="rounded-lg bg-slate-100/70 dark:bg-slate-900/60 p-2.5 text-xs space-y-1">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                <strong className="text-foreground">{library.name || 'Unknown Library'}</strong>
                {library.school ? ` (${library.school})` : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <User className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isIssued ? `Currently with: ${book.currentlyWith?.name || 'User'}` : 'Available in Library'}
              </span>
            </div>
          </div>
        </CardContent>

        <CardFooter className="p-4 pt-0 border-t border-white/10 mt-2">
          <Button
            size="sm"
            className="w-full rounded-full shadow-md mt-3"
            disabled={isIssued || hasPending || requestingId === book._id}
            onClick={() => handleRequestBook(book)}
          >
            {requestingId === book._id
              ? 'Requesting...'
              : hasPending
              ? 'Request Pending'
              : isIssued
              ? 'Currently Unavailable'
              : 'Request Book'}
          </Button>
        </CardFooter>
      </Card>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <BookOpen className="h-8 w-8 text-primary" />
            Books Library
          </h1>
          <p className="text-muted-foreground">Browse physical book copies by library, mark favourites, and request books.</p>
        </div>

        <div className="flex gap-2 items-center w-full md:w-auto flex-col sm:flex-row">
          <Button
            variant={showFavouritesOnly ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowFavouritesOnly((prev) => !prev)}
            className="h-10 rounded-full px-4 gap-1.5"
          >
            <Heart className={`h-4 w-4 ${showFavouritesOnly ? 'fill-current' : 'text-rose-500'}`} />
            Favourites ({favouriteIds.length})
          </Button>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-10 w-full sm:w-auto rounded-full border border-white/20 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all cursor-pointer"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat} className="text-foreground bg-background">
                {cat}
              </option>
            ))}
          </select>

          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search books, ID, library..."
              className="h-10 w-full rounded-full border border-white/20 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md pl-9 pr-4 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20 text-muted-foreground">Loading books...</div>
      ) : filteredBooks.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No books found matching your filter.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {!showFavouritesOnly && favouriteBooks.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Heart className="h-5 w-5 text-rose-500 fill-rose-500" />
                <h2 className="text-xl font-semibold">Favourite Books</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {favouriteBooks.map((book) => renderBookCard(book, 'fav-'))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            {!showFavouritesOnly && favouriteBooks.length > 0 && (
              <h2 className="text-xl font-semibold">All Books</h2>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {filteredBooks.map((book) => renderBookCard(book))}
            </div>
          </div>
        </div>
      )}

      {/* My Book Requests */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20 shadow-lg">
        <CardHeader>
          <CardTitle>My Book Requests</CardTitle>
          <CardDescription>Track approval status of your requested books.</CardDescription>
        </CardHeader>
        <CardContent>
          {myRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              You have not requested any books yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Book ID</TableHead>
                    <TableHead>Book Name</TableHead>
                    <TableHead>Library</TableHead>
                    <TableHead>Requested On</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myRequests.map((req) => (
                    <TableRow key={req._id}>
                      <TableCell className="font-mono text-xs">{req.bookId?.bookCode || '-'}</TableCell>
                      <TableCell className="font-medium">{req.bookId?.bookDetailsId?.name || 'Deleted Book'}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">
                        {req.bookId?.libraryId?.name || '-'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {req.createdAt ? format(new Date(req.createdAt), 'MMM d, yyyy h:mm a') : '-'}
                      </TableCell>
                      <TableCell>{getStatusBadge(req.status)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
