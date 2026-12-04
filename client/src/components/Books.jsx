import { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { BookOpen, Search, Heart, Clock, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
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
  const [quantities, setQuantities] = useState({});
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

  const getQty = (bookId) => quantities[bookId] || 1;

  const handleQtyChange = (bookId, val, maxQty) => {
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setQuantities((prev) => ({ ...prev, [bookId]: 1 }));
    } else {
      setQuantities((prev) => ({ ...prev, [bookId]: Math.min(parsed, Math.max(1, maxQty)) }));
    }
  };

  const handleRequestBook = async (book) => {
    const qty = getQty(book._id);
    setRequestingId(book._id);
    try {
      await axios.post('/books/requests', { bookId: book._id, quantity: qty });
      toast.success(`Requested ${qty}x "${book.title}"! Waiting for teacher/admin approval.`);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to request book');
    } finally {
      setRequestingId(null);
    }
  };

  const categories = [
    'All',
    ...Array.from(new Set([...DEFAULT_BOOK_CATEGORIES, ...books.map((b) => b.category).filter(Boolean)])),
  ];

  const filteredBooks = books
    .filter((b) => {
      const matchesSearch =
        b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.author || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.category || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || b.category === selectedCategory;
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
    const outOfStock = book.availableQuantity <= 0;
    const qty = getQty(book._id);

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
          {outOfStock && (
            <div className="absolute inset-0 bg-background/80 flex items-center justify-center z-10 backdrop-blur-sm">
              <Badge variant="destructive" className="text-sm shadow-lg">Out of Stock</Badge>
            </div>
          )}
          {book.imageUrl ? (
            <img src={book.imageUrl} alt={book.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
          ) : (
            <BookOpen className="h-14 w-14 text-muted-foreground/30" />
          )}
        </div>

        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-lg line-clamp-1">{book.title}</CardTitle>
          {book.author && (
            <p className="text-xs text-muted-foreground">by {book.author}</p>
          )}
          <Badge variant="secondary" className="w-fit mt-1">{book.category}</Badge>
        </CardHeader>

        <CardContent className="p-4 pt-2 flex-1">
          <p className="text-sm text-muted-foreground line-clamp-2">{book.description || 'No description provided.'}</p>
        </CardContent>

        <CardFooter className="p-4 pt-0 flex flex-col gap-3 border-t border-white/10 mt-2">
          <div className="w-full flex items-center justify-between text-sm pt-3">
            <div>
              <span className="text-muted-foreground">Avail: </span>
              <span className={book.availableQuantity > 0 ? 'font-bold text-green-600 dark:text-green-400' : 'font-bold text-destructive'}>
                {book.availableQuantity}
              </span>
              <span className="text-muted-foreground text-xs ml-1">/ {book.totalQuantity}</span>
            </div>
            {!outOfStock && (
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-muted-foreground">Qty:</label>
                <input
                  type="number"
                  min={1}
                  max={book.availableQuantity}
                  value={qty}
                  onChange={(e) => handleQtyChange(book._id, e.target.value, book.availableQuantity)}
                  className="h-8 w-16 rounded-md border border-input bg-background/50 px-2 text-xs"
                />
              </div>
            )}
          </div>

          <Button
            size="sm"
            className="w-full rounded-full shadow-md"
            disabled={outOfStock || requestingId === book._id}
            onClick={() => handleRequestBook(book)}
          >
            {requestingId === book._id ? 'Requesting...' : outOfStock ? 'Out of Stock' : 'Request Book'}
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
          <p className="text-muted-foreground">Browse books, mark your favourites, and submit book requests.</p>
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
              placeholder="Search books..."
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
                    <TableHead>Book Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Requested On</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myRequests.map((req) => (
                    <TableRow key={req._id}>
                      <TableCell className="font-medium">{req.bookId?.title || 'Deleted Book'}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{req.bookId?.category || '-'}</Badge>
                      </TableCell>
                      <TableCell>{req.quantity}</TableCell>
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
