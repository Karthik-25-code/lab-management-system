import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { ShoppingBag, Plus, Pencil, Trash2, Check, XCircle, X, Clock, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

export default function AdminStoreTab() {
  const [items, setItems] = useState([]);
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    pointsCost: 10,
    quantity: 1,
    imageUrl: '',
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [itemsRes, reqRes] = await Promise.all([
        axios.get('/store/items'),
        axios.get('/store/requests'),
      ]);
      setItems(itemsRes.data);
      setRequests(reqRes.data);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to load store data');
    } finally {
      setIsLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({ name: '', description: '', pointsCost: 10, quantity: 1, imageUrl: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name || '',
      description: item.description || '',
      pointsCost: item.pointsCost || 10,
      quantity: item.quantity ?? 0,
      imageUrl: item.imageUrl || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await axios.put(`/store/items/${editingItem._id}`, formData);
        toast.success('Store item updated!');
      } else {
        await axios.post('/store/items', formData);
        toast.success('Store item added!');
      }
      setIsModalOpen(false);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save store item');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteItem = async (id) => {
    if (!window.confirm('Delete this store item?')) return;
    try {
      await axios.delete(`/store/items/${id}`);
      toast.success('Store item deleted');
      setItems(prev => prev.filter(i => i._id !== id));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete item');
    }
  };

  const handleAcceptRequest = async (reqId) => {
    try {
      await axios.post(`/store/requests/${reqId}/accept`);
      toast.success('Store request accepted!');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to accept request');
    }
  };

  const handleRejectRequest = async (reqId) => {
    try {
      await axios.post(`/store/requests/${reqId}/reject`, {});
      toast.success('Store request rejected');
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to reject request');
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
            <ShoppingBag className="h-6 w-6 text-primary" />
            Store Management
          </h2>
          <p className="text-muted-foreground text-sm">
            Insert store items with points and quantity, update item details, and accept student requests.
          </p>
        </div>
        <Button onClick={openAddModal} className="shadow-lg">
          <Plus className="mr-2 h-4 w-4" /> Add Store Item
        </Button>
      </div>

      {/* Store Items Inventory */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
        <CardHeader>
          <CardTitle>Store Inventory</CardTitle>
          <CardDescription>Manage items, points cost, and available stock.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Loading...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No store items yet. Click &quot;Add Store Item&quot; to create one.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Points Cost</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item._id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell className="text-muted-foreground max-w-xs truncate">
                        {item.description || '-'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{item.pointsCost} pts</Badge>
                      </TableCell>
                      <TableCell>
                        {item.quantity > 0 ? (
                          <Badge variant="secondary">{item.quantity}</Badge>
                        ) : (
                          <Badge variant="destructive">Out of Stock (0)</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEditModal(item)} aria-label="Edit Item">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDeleteItem(item._id)}
                            aria-label="Delete Item"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Student Store Requests */}
      <Card className="bg-white/70 dark:bg-slate-950/70 backdrop-blur-xl border-white/20">
        <CardHeader>
          <CardTitle>Student Store Requests</CardTitle>
          <CardDescription>Accept requests if the item is available in stock.</CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No store requests yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>In Stock</TableHead>
                    <TableHead>Requested On</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req) => {
                    const availableStock = req.itemId?.quantity ?? 0;
                    const studentPoints = req.studentId?.points ?? 0;
                    const canAccept =
                      req.status === 'pending' &&
                      req.itemId &&
                      availableStock >= req.quantity &&
                      studentPoints >= req.pointsCost;

                    return (
                      <TableRow key={req._id}>
                        <TableCell>
                          <div className="font-medium">{req.studentId?.name || 'Unknown'}</div>
                          <div className="text-xs text-muted-foreground">
                            {req.studentId?.email} ({studentPoints} pts)
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{req.itemId?.name || 'Deleted Item'}</TableCell>
                        <TableCell>{req.quantity}</TableCell>
                        <TableCell>{req.pointsCost} pts</TableCell>
                        <TableCell>
                          <Badge variant={availableStock >= req.quantity ? 'secondary' : 'destructive'}>
                            {availableStock}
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
                                disabled={!canAccept}
                                onClick={() => handleAcceptRequest(req._id)}
                                title={
                                  availableStock < req.quantity
                                    ? 'Item not available in sufficient quantity'
                                    : studentPoints < req.pointsCost
                                    ? 'Student does not have enough points'
                                    : 'Accept request'
                                }
                              >
                                <Check className="h-3.5 w-3.5 mr-1" /> Accept
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-destructive border-destructive/30 hover:bg-destructive/10"
                                onClick={() => handleRejectRequest(req._id)}
                              >
                                <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Store Item Modal */}
      {isModalOpen && (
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
              <CardTitle>{editingItem ? 'Update Store Item' : 'Add Store Item'}</CardTitle>
              <CardDescription>Set item details, points required, and available quantity.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Item Name</label>
                  <input
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                    placeholder="e.g., Arduino Nano, Notebook, Pen"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Points Cost</label>
                    <input
                      required
                      type="number"
                      min="1"
                      className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                      value={formData.pointsCost}
                      onChange={e => setFormData({ ...formData, pointsCost: parseInt(e.target.value, 10) || 1 })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Quantity</label>
                    <input
                      required
                      type="number"
                      min="0"
                      className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                      value={formData.quantity}
                      onChange={e => setFormData({ ...formData, quantity: parseInt(e.target.value, 10) || 0 })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Image URL (optional)</label>
                  <input
                    className="flex h-10 w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                    placeholder="https://..."
                    value={formData.imageUrl}
                    onChange={e => setFormData({ ...formData, imageUrl: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Description (optional)</label>
                  <textarea
                    rows={2}
                    className="flex w-full rounded-md border border-input bg-background/50 px-3 py-2 text-sm"
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSaving}>
                    {isSaving ? 'Saving...' : editingItem ? 'Update Item' : 'Add Item'}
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
