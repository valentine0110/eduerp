import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
import {
  PageHeader,
  StatCard,
  Badge,
  Button,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  EmptyState,
} from '@/components/ui';
import {
  Library,
  Book,
  BookOpen,
  BookmarkCheck,
  AlertOctagon,
  Plus,
  Search,
  RotateCcw,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import type { BookRecord, LibraryTransaction, StudentRecord } from '@/types';

export default function LibraryPage() {
  const [books, setBooks] = useState<BookRecord[]>(() => dataService.getBooks());
  const [transactions, setTransactions] = useState(() => dataService.getLibraryTransactions());
  const students = useMemo(() => dataService.getStudents(), []);

  // Search and filters
  const [catalogSearch, setCatalogSearch] = useState('');
  const [issuedSearch, setIssuedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Add Book Modal state
  const [isAddBookOpen, setIsAddBookOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newIsbn, setNewIsbn] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newPublisher, setNewPublisher] = useState('');
  const [newCategory, setNewCategory] = useState('Science');
  const [newCopies, setNewCopies] = useState('5');

  // Issue Book Modal state
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [selectedBookId, setSelectedBookId] = useState(books[0]?.id || '');

  // Stats
  const totalTitles = useMemo(() => books.length, [books]);
  const totalVolumes = useMemo(() => books.reduce((acc, b) => acc + b.total_copies, 0), [books]);
  const activeIssuedCount = useMemo(() => transactions.filter((t) => t.status === 'issued').length, [transactions]);
  const overdueCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return transactions.filter((t) => t.status === 'issued' && t.due_date < today).length;
  }, [transactions]);

  // Filtered Books Catalog
  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      const q = catalogSearch.toLowerCase();
      return (
        !q ||
        b.title.toLowerCase().includes(q) ||
        (b.author && b.author.toLowerCase().includes(q)) ||
        (b.isbn && b.isbn.toLowerCase().includes(q)) ||
        (b.category && b.category.toLowerCase().includes(q))
      );
    });
  }, [books, catalogSearch]);

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return transactions.filter((t) => {
      const q = issuedSearch.toLowerCase();
      const studentName = t.student?.full_name?.toLowerCase() || '';
      const bookTitle = t.book?.title?.toLowerCase() || '';
      const matchesSearch = !q || studentName.includes(q) || bookTitle.includes(q);

      const isOverdue = t.status === 'issued' && t.due_date < today;
      let effectiveStatus = t.status;
      if (isOverdue) effectiveStatus = 'overdue';

      const matchesStatus =
        statusFilter === 'all' ||
        effectiveStatus === statusFilter ||
        (statusFilter === 'overdue' && isOverdue);

      return matchesSearch && matchesStatus;
    });
  }, [transactions, issuedSearch, statusFilter]);

  // Add Book
  const handleAddBook = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!newTitle.trim()) {
      alert('Please enter book title');
      return;
    }

    const count = parseInt(newCopies, 10) || 1;
    const created = await dataService.createBook({
      title: newTitle.trim(),
      isbn: newIsbn.trim() || null,
      author: newAuthor.trim() || 'Unknown',
      publisher: newPublisher.trim() || null,
      category: newCategory,
      total_copies: count,
      available_copies: count,
    });

    setBooks([...books, created]);
    setIsAddBookOpen(false);

    // Reset
    setNewTitle('');
    setNewIsbn('');
    setNewAuthor('');
    setNewPublisher('');
    setNewCopies('5');

    } catch (error) { reportSchoolError(error); }
  };

  // Issue Book
  const handleIssueBook = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!selectedStudentId || !selectedBookId) {
      alert('Please select both a student and a book.');
      return;
    }

    const res = await dataService.issueBook(selectedStudentId, selectedBookId, 'usr-admin');
    if (res.success) {
      setBooks(dataService.getBooks());
      setTransactions(dataService.getLibraryTransactions());
      setIsIssueModalOpen(false);
    } else {
      alert(res.error || 'Failed to issue book.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Return Book
  const handleReturnBook = async (txnId: string) => {
    try {
    await dataService.returnBook(txnId);
    setBooks(dataService.getBooks());
    setTransactions(dataService.getLibraryTransactions());

    } catch (error) { reportSchoolError(error); }
  };

  const getStatusBadge = (t: LibraryTransaction) => {
    const today = new Date().toISOString().slice(0, 10);
    const isOverdue = t.status === 'issued' && t.due_date < today;

    if (t.status === 'returned') {
      return <Badge variant="success">Returned</Badge>;
    }
    if (isOverdue) {
      return <Badge variant="destructive">Overdue</Badge>;
    }
    return <Badge variant="info">Issued (Active)</Badge>;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Management"
        description="Catalog books, track student borrowing transactions, and monitor copy availability in real-time."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsAddBookOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Add Book
            </Button>
            <Button size="sm" onClick={() => setIsIssueModalOpen(true)}>
              <BookmarkCheck className="mr-2 h-4 w-4" /> Issue Book
            </Button>
          </div>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Catalog Titles"
          value={totalTitles}
          description="Unique titles in library"
          icon={Book}
        />
        <StatCard
          title="Total Volumes"
          value={totalVolumes}
          description="Physical inventory count"
          icon={Library}
        />
        <StatCard
          title="Active Borrowers"
          value={activeIssuedCount}
          description="Books currently issued"
          icon={BookOpen}
        />
        <StatCard
          title="Overdue Returns"
          value={overdueCount}
          description="Past 14-day loan period"
          icon={AlertOctagon}
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="catalog" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="catalog">Books Catalog</TabsTrigger>
          <TabsTrigger value="issued">Issued Books & Circulation</TabsTrigger>
        </TabsList>

        {/* Tab 1: Catalog */}
        <TabsContent value="catalog" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search title, author, ISBN..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Badge variant="outline" className="h-8 px-3">
              Total Books: {filteredBooks.length}
            </Badge>
          </div>

          <Card>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-left text-sm min-w-[640px] sm:min-w-[700px]">
                <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                  <tr>
                    <th className="px-4 py-3">Book Title</th>
                    <th className="px-4 py-3">ISBN</th>
                    <th className="px-4 py-3">Author</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Total Copies</th>
                    <th className="px-4 py-3">Available</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredBooks.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8">
                        <EmptyState
                          icon={Book}
                          title="No Books Found"
                          description="No titles match your search criteria."
                          actionLabel="Add New Book"
                          onAction={() => setIsAddBookOpen(true)}
                        />
                      </td>
                    </tr>
                  ) : (
                    filteredBooks.map((book) => (
                      <tr key={book.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-foreground">{book.title}</div>
                          {book.publisher && (
                            <div className="text-xs text-muted-foreground">{book.publisher}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{book.isbn || 'N/A'}</td>
                        <td className="px-4 py-3 text-muted-foreground">{book.author}</td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary">{book.category || 'General'}</Badge>
                        </td>
                        <td className="px-4 py-3 font-medium">{book.total_copies}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold ${
                              book.available_copies > 0 ? 'text-emerald-600' : 'text-red-500'
                            }`}
                          >
                            {book.available_copies} left
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs font-medium"
                            disabled={book.available_copies <= 0}
                            onClick={() => {
                              setSelectedBookId(book.id);
                              setIsIssueModalOpen(true);
                            }}
                          >
                            <BookmarkCheck className="mr-1.5 h-3.5 w-3.5 text-primary" /> Issue
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 2: Issued Books */}
        <TabsContent value="issued" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search student or book..."
                value={issuedSearch}
                onChange={(e) => setIssuedSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Status:</span>
              {[
                { id: 'all', label: 'All Transactions' },
                { id: 'issued', label: 'Active Issued' },
                { id: 'overdue', label: 'Overdue' },
                { id: 'returned', label: 'Returned' },
              ].map((item) => (
                <Button
                  key={item.id}
                  variant={statusFilter === item.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatusFilter(item.id)}
                  className="text-xs h-8"
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

          <Card>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-left text-sm min-w-[640px] sm:min-w-[700px]">
                <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                  <tr>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Book Title</th>
                    <th className="px-4 py-3">Issue Date</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Fine (INR)</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8">
                        <EmptyState
                          icon={Library}
                          title="No Circulation Records"
                          description="No active or past book loans match your search."
                          actionLabel="Issue a Book"
                          onAction={() => setIsIssueModalOpen(true)}
                        />
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((txn) => {
                      const today = new Date().toISOString().slice(0, 10);
                      const isOverdue = txn.status === 'issued' && txn.due_date < today;

                      return (
                        <tr key={txn.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-foreground">{txn.student?.full_name || 'Student'}</div>
                            <div className="text-xs text-muted-foreground">
                              Adm: {txn.student?.admission_number || 'N/A'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-foreground">{txn.book?.title || 'Book Title'}</div>
                            <div className="text-xs text-muted-foreground">{txn.book?.author}</div>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {new Date(txn.issue_date).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className={isOverdue ? 'text-red-600 font-bold' : 'text-muted-foreground'}>
                              {new Date(txn.due_date).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </td>
                          <td className="px-4 py-3">{getStatusBadge(txn)}</td>
                          <td className="px-4 py-3 font-semibold text-xs">
                            {isOverdue ? (
                              <span className="text-red-600">₹50 (Overdue)</span>
                            ) : (
                              <span className="text-muted-foreground">₹0</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {txn.status === 'issued' ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                                onClick={() => handleReturnBook(txn.id)}
                              >
                                <RotateCcw className="mr-1 h-3.5 w-3.5" /> Return Book
                              </Button>
                            ) : (
                              <span className="inline-flex items-center text-xs text-muted-foreground">
                                <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-600" /> Closed
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Book Modal */}
      <Dialog open={isAddBookOpen} onOpenChange={setIsAddBookOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Book to Catalog</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddBook} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Book Title *</label>
              <Input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Higher Engineering Mathematics"
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">ISBN</label>
                <Input
                  value={newIsbn}
                  onChange={(e) => setNewIsbn(e.target.value)}
                  placeholder="978-..."
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Author *</label>
                <Input
                  required
                  value={newAuthor}
                  onChange={(e) => setNewAuthor(e.target.value)}
                  placeholder="Author Name"
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Publisher</label>
                <Input
                  value={newPublisher}
                  onChange={(e) => setNewPublisher(e.target.value)}
                  placeholder="Publisher"
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Category *</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="Science">Science</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Literature">Literature</option>
                  <option value="History">History & Social Studies</option>
                  <option value="Biography">Biography</option>
                  <option value="Reference">Reference</option>
                  <option value="Fiction">Fiction</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Number of Physical Copies *</label>
              <Input
                type="number"
                required
                min="1"
                value={newCopies}
                onChange={(e) => setNewCopies(e.target.value)}
                className="mt-1"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddBookOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add to Catalog</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Issue Book Modal */}
      <Dialog open={isIssueModalOpen} onOpenChange={setIsIssueModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Issue Book to Student</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleIssueBook} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Select Student *</label>
              <select
                required
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.admission_number})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Select Book *</label>
              <select
                required
                value={selectedBookId}
                onChange={(e) => setSelectedBookId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id} disabled={b.available_copies <= 0}>
                    {b.title} ({b.available_copies} available)
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 bg-muted/40 rounded-lg text-xs space-y-1">
              <div className="flex items-center gap-1 font-semibold text-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" /> Loan Policy
              </div>
              <p className="text-muted-foreground">
                Books are issued for a standard duration of 14 calendar days. Late returns accrue ₹5/day fine.
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsIssueModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Confirm & Issue</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
