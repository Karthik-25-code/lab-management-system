import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { ShoppingBag, Award, Package, Clock, CheckCircle2, XCircle, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useAppContext } from '../context/AppContext';

export default function Store() {
  const { user, refreshUser } = useAppContext();
  const [items, setItems] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [requestingId, setRequestingId] = useState(null);

  useEffect(() => {
    fetchData();
    refreshUser();
  }, []);

  const fetchData = async () => {
    try {
      const [itemsRes, requestsRes] = await Promise.all([
        axios.get('/store/items'),
        axios.get('/store/requests/my'),
      ]);
      setItems(itemsRes.data);
      setMyRequests(requestsRes.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to load store data');
    } finally {
      setIsLoading(false);
    }
  };

  const getQty = (itemId) => quantities[itemId] || 1;

  const handleQtyChange = (itemId, val, maxQty) => {
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setQuantities(prev => ({ ...prev, [itemId]: 1 }));
    } else {
      setQuantities(prev => ({ ...prev, [itemId]: Math.min(parsed, Math.max(1, maxQty)) }));
    }
  };

  const handleRequestItem = async (item) => {
    const qty = getQty(item._id);
    setRequestingId(item._id);
    try {
      await axios.post('/store/requests', { itemId: item._id, quantity: qty });
      toast.success(`Requested ${qty}x ${item.name}! Waiting for admin approval.`);
      await fetchData();
      await refreshUser();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to request item');
    } finally {
      setRequestingId(null);
    }
  };

  const userPoints = user?.points ?? 0;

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
    return (
      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
        <Clock className="h-3.5 w-3.5 mr-1" /> Pending
      </Badge>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <ShoppingBag className="h-8 w-8 text-primary" />
            Points Store
          </h1>
          <p className="text-muted-foreground mt-1">
            Redeem your earned points to request items from the store.
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 shadow-sm">
          <Award className="h-5 w-5 text-amber-500" />
          <div className="text-sm">
            <span className="text-muted-foreground">Available Points: </span>
            <span className="font-bold text-amber-600 dark:text-amber-400">
              {userPoints} pts
            </span>
          </div>
        </div>
      </div>

      {/* Store Items Grid */}
      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Card key={i} className="bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-white/20 animate-pulse h-72" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="bg-white/60 dark:bg-slate-950/60 backdrop-blur-xl border-white/20">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <ShoppingBag className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold">No items in the store yet</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Check back later once the admin adds items to the store.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const qty = getQty(item._id);
            const totalCost = item.pointsCost * qty;
            const outOfStock = item.quantity <= 0;
            const notEnoughPoints = userPoints < totalCost;
            const disabled = outOfStock || notEnoughPoints || requestingId === item._id;

            return (
              <Card
                key={item._id}
                className="flex flex-col justify-between bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden"
              >
                <div>
                  <div className="h-44 w-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center overflow-hidden border-b border-white/10">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-14 w-14 text-muted-foreground/40" />
                    )}
                  </div>

                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-lg">{item.name}</CardTitle>
                      <Badge
                        variant="outline"
                        className="shrink-0 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold"
                      >
                        <Sparkles className="h-3 w-3 mr-1" />
                        {item.pointsCost} pts
                      </Badge>
                    </div>
                    {item.description && (
                      <CardDescription className="line-clamp-2 mt-1">
                        {item.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                </div>

                <CardContent className="space-y-4 pt-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Availability:</span>
                    {outOfStock ? (
                      <Badge variant="destructive">Out of Stock</Badge>
                    ) : (
                      <Badge variant="secondary">{item.quantity} available</Badge>
                    )}
                  </div>

                  {!outOfStock && (
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-medium text-muted-foreground">Qty:</label>
                      <input
                        type="number"
                        min={1}
                        max={item.quantity}
                        value={qty}
                        onChange={(e) => handleQtyChange(item._id, e.target.value, item.quantity)}
                        className="h-9 w-20 rounded-md border border-input bg-background/50 px-2.5 text-sm"
                      />
                      <span className="text-xs text-muted-foreground ml-auto">
                        Total: <strong className="text-foreground">{totalCost} pts</strong>
                      </span>
                    </div>
                  )}

                  <Button
                    className="w-full"
                    disabled={disabled}
                    onClick={() => handleRequestItem(item)}
                  >
                    {requestingId === item._id
                      ? 'Requesting...'
                      : outOfStock
                      ? 'Out of Stock'
                      : notEnoughPoints
                      ? `Need ${totalCost - userPoints} more pts`
                      : 'Request Item'}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* My Store Requests */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20 shadow-lg">
        <CardHeader>
          <CardTitle>My Store Requests</CardTitle>
          <CardDescription>Track the status of your requested store items.</CardDescription>
        </CardHeader>
        <CardContent>
          {myRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              You have not requested any store items yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>Requested On</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myRequests.map((req) => (
                    <TableRow key={req._id}>
                      <TableCell className="font-medium">
                        {req.itemId?.name || 'Deleted Item'}
                      </TableCell>
                      <TableCell>{req.quantity}</TableCell>
                      <TableCell>{req.pointsCost} pts</TableCell>
                      <TableCell className="text-muted-foreground text-xs">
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
