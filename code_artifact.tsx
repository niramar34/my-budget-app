import React, { useState, useEffect, useMemo } from 'react';
import { 
  Wallet, TrendingUp, TrendingDown, Plus, Search, Trash2, Filter, 
  Calendar, PieChart, ArrowUpRight, ArrowDownLeft, LogOut, User, 
  Lock, Mail, CheckCircle2, AlertCircle, Target, ChevronRight, 
  ChevronLeft, SlidersHorizontal, RefreshCw, X, CreditCard, Tag
} from 'lucide-react';

// Firebase imports
import { initializeApp } from 'firebase/app';
import { 
  getAuth, signInAnonymously, signInWithCustomToken, 
  onAuthStateChanged, createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, signOut 
} from 'firebase/auth';
import { 
  getFirestore, doc, setDoc, deleteDoc, onSnapshot, 
  collection, addDoc 
} from 'firebase/firestore';

// ==========================================
// Firebase Setup & Initialization
// ==========================================
let auth = null;
let db = null;
let isFirebaseAvailable = false;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'budget-tracker-app';

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const firebaseConfig = JSON.parse(__firebase_config);
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    isFirebaseAvailable = true;
  }
} catch (e) {
  console.warn("Firebase config not available or invalid, operating in local in-memory mode", e);
}

// Categories definitions
const CATEGORIES = [
  { id: 'food', name: 'מזון ומסעדות', icon: '🍔', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  { id: 'groceries', name: 'סופרמרקט וקניות', icon: '🛒', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { id: 'housing', name: 'דיור וחשבונות', icon: '🏠', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  { id: 'transport', name: 'רכב ותחבורה', icon: '🚗', color: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  { id: 'shopping', name: 'ביגוד וקניות', icon: '🛍️', color: 'bg-pink-100 text-pink-800 border-pink-200' },
  { id: 'entertainment', name: 'פנאי ובילויים', icon: '🎬', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  { id: 'health', name: 'בריאות וספורט', icon: '💊', color: 'bg-rose-100 text-rose-800 border-rose-200' },
  { id: 'salary', name: 'משכורת', icon: '💼', color: 'bg-green-100 text-green-800 border-green-200' },
  { id: 'income_other', name: 'הכנסה נוספת', icon: '💰', color: 'bg-teal-100 text-teal-800 border-teal-200' },
  { id: 'other', name: 'אחר / שונות', icon: '🏷️', color: 'bg-slate-100 text-slate-800 border-slate-200' },
];

const HEBREW_MONTHS = [
  'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
  'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'
];

export default function App() {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());

  // User Auth State
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'signup'
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  // Fallback demo state (for local testing without Firebase)
  const [simulatedUserId, setSimulatedUserId] = useState('user-1');
  const [localDatabase, setLocalDatabase] = useState({
    'user-1': {
      budgetGoal: 8500,
      transactions: [
        { id: '1', type: 'income', amount: 14000, category: 'salary', date: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-01`, note: 'משכורת חודשית', paymentMethod: 'העברה בנקאית' },
        { id: '2', type: 'expense', amount: 3800, category: 'housing', date: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-02`, note: 'שכירות דירה', paymentMethod: 'העברה בנקאית' },
        { id: '3', type: 'expense', amount: 1250, category: 'groceries', date: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-05`, note: 'קניות שבועיות שופרסל', paymentMethod: 'כרטיס אשראי' },
        { id: '4', type: 'expense', amount: 320, category: 'food', date: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-08`, note: 'ארוחת ערב במסעדה', paymentMethod: 'ביט' }
      ]
    },
    'user-2': {
      budgetGoal: 6000,
      transactions: [
        { id: '10', type: 'income', amount: 9500, category: 'salary', date: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-01`, note: 'משכורת משתמש ב', paymentMethod: 'העברה בנקאית' },
        { id: '11', type: 'expense', amount: 2400, category: 'housing', date: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-03`, note: 'חלק בשכירות', paymentMethod: 'העברה' },
        { id: '12', type: 'expense', amount: 450, category: 'transport', date: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-06`, note: 'תדלוק ורחיצה', paymentMethod: 'אשראי' }
      ]
    }
  });

  // Data states
  const [transactions, setTransactions] = useState([]);
  const [budgetGoal, setBudgetGoal] = useState(8000);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [tempBudgetInput, setTempBudgetInput] = useState('8000');

  // Filter & Search states
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // all, expense, income
  const [filterCategory, setFilterCategory] = useState('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    type: 'expense',
    amount: '',
    category: 'groceries',
    date: new Date().toISOString().split('T')[0],
    note: '',
    paymentMethod: 'כרטיס אשראי'
  });

  // 1. Firebase Auth Lifecycle Setup (RULE 3)
  useEffect(() => {
    if (!isFirebaseAvailable || !auth) {
      // In-memory mode
      setUser({ uid: simulatedUserId, email: simulatedUserId === 'user-1' ? 'user1@demo.co.il' : 'user2@demo.co.il', isAnonymous: false });
      setAuthLoading(false);
      return;
    }

    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth auto-login error:", err);
      }
    };

    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, [simulatedUserId]);

  // 2. Real-time Data Sync (RULE 1 & RULE 2)
  useEffect(() => {
    if (!user) {
      setTransactions([]);
      return;
    }

    if (!isFirebaseAvailable || !db) {
      // Local fallback sync
      const userData = localDatabase[user.uid] || { budgetGoal: 8000, transactions: [] };
      setTransactions(userData.transactions || []);
      setBudgetGoal(userData.budgetGoal || 8000);
      setTempBudgetInput(String(userData.budgetGoal || 8000));
      return;
    }

    // Strict path scoped by authenticated user's uid
    const txCollectionRef = collection(db, 'artifacts', appId, 'users', user.uid, 'transactions');
    const settingsDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'budget');

    // Subscribe to transactions
    const unsubscribeTx = onSnapshot(txCollectionRef, 
      (snapshot) => {
        const items = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() });
        });
        setTransactions(items);
      },
      (error) => {
        console.error("Error fetching private transactions:", error);
      }
    );

    // Subscribe to user budget settings
    const unsubscribeSettings = onSnapshot(settingsDocRef,
      (docSnap) => {
        if (docSnap.exists() && docSnap.data().budgetGoal) {
          setBudgetGoal(Number(docSnap.data().budgetGoal));
          setTempBudgetInput(String(docSnap.data().budgetGoal));
        }
      },
      (error) => {
        console.error("Error fetching user settings:", error);
      }
    );

    return () => {
      unsubscribeTx();
      unsubscribeSettings();
    };
  }, [user]);

  // Handle Auth submission
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!emailInput || !passwordInput) {
      setAuthError('נא למלא אימייל וסיסמה');
      return;
    }

    if (!isFirebaseAvailable || !auth) {
      // Mock account switch
      const newUid = `user-${emailInput.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'test'}`;
      setSimulatedUserId(newUid);
      if (!localDatabase[newUid]) {
        setLocalDatabase(prev => ({
          ...prev,
          [newUid]: { budgetGoal: 8000, transactions: [] }
        }));
      }
      setEmailInput('');
      setPasswordInput('');
      return;
    }

    try {
      if (authMode === 'signup') {
        await createUserWithEmailAndPassword(auth, emailInput, passwordInput);
      } else {
        await signInWithEmailAndPassword(auth, emailInput, passwordInput);
      }
      setEmailInput('');
      setPasswordInput('');
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        setAuthError('אימייל או סיסמה שגויים');
      } else if (err.code === 'auth/email-already-in-use') {
        setAuthError('אימייל זה כבר קיים במערכת');
      } else if (err.code === 'auth/weak-password') {
        setAuthError('הסיסמה חייבת להכיל 6 תווים לפחות');
      } else {
        setAuthError('אירעה שגיאה. נסה שוב.');
      }
    }
  };

  const handleSignOut = async () => {
    if (isFirebaseAvailable && auth) {
      try {
        await signOut(auth);
      } catch (err) {
        console.error(err);
      }
    } else {
      setSimulatedUserId(simulatedUserId === 'user-1' ? 'user-2' : 'user-1');
    }
  };

  // Add Transaction
  const handleSaveTransaction = async (e) => {
    e.preventDefault();
    if (!formData.amount || Number(formData.amount) <= 0) return;

    const newTx = {
      type: formData.type,
      amount: parseFloat(formData.amount),
      category: formData.category,
      date: formData.date,
      note: formData.note.trim(),
      paymentMethod: formData.paymentMethod,
      createdAt: new Date().toISOString()
    };

    if (isFirebaseAvailable && db && user) {
      try {
        await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'transactions'), newTx);
      } catch (err) {
        console.error("Error creating transaction:", err);
      }
    } else if (user) {
      const itemWithId = { ...newTx, id: 'tx-' + Date.now() };
      setLocalDatabase(prev => ({
        ...prev,
        [user.uid]: {
          ...prev[user.uid],
          transactions: [itemWithId, ...(prev[user.uid]?.transactions || [])]
        }
      }));
      setTransactions(prev => [itemWithId, ...prev]);
    }

    // Reset Form
    setFormData({
      type: 'expense',
      amount: '',
      category: 'groceries',
      date: new Date().toISOString().split('T')[0],
      note: '',
      paymentMethod: 'כרטיס אשראי'
    });
    setIsModalOpen(false);
  };

  // Delete Transaction
  const handleDeleteTransaction = async (txId) => {
    if (!user) return;
    if (isFirebaseAvailable && db) {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', txId));
      } catch (err) {
        console.error("Error deleting transaction:", err);
      }
    } else {
      setLocalDatabase(prev => ({
        ...prev,
        [user.uid]: {
          ...prev[user.uid],
          transactions: (prev[user.uid]?.transactions || []).filter(item => item.id !== txId)
        }
      }));
      setTransactions(prev => prev.filter(item => item.id !== txId));
    }
  };

  // Save Budget Goal
  const handleSaveBudget = async () => {
    const val = Number(tempBudgetInput);
    if (isNaN(val) || val <= 0) return;
    setBudgetGoal(val);
    setIsEditingBudget(false);

    if (isFirebaseAvailable && db && user) {
      try {
        await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'budget'), {
          budgetGoal: val,
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.error("Error updating budget:", err);
      }
    } else if (user) {
      setLocalDatabase(prev => ({
        ...prev,
        [user.uid]: {
          ...prev[user.uid],
          budgetGoal: val
        }
      }));
    }
  };

  // Filtering by Month & Year
  const monthlyTransactions = useMemo(() => {
    return transactions.filter(t => {
      if (!t.date) return false;
      const tDate = new Date(t.date);
      return tDate.getMonth() === selectedMonth && tDate.getFullYear() === selectedYear;
    });
  }, [transactions, selectedMonth, selectedYear]);

  // Filtered for table display
  const displayedTransactions = useMemo(() => {
    return monthlyTransactions
      .filter(t => {
        if (filterType !== 'all' && t.type !== filterType) return false;
        if (filterCategory !== 'all' && t.category !== filterCategory) return false;
        if (searchTerm) {
          const search = searchTerm.toLowerCase();
          const matchNote = t.note?.toLowerCase().includes(search);
          const matchCat = CATEGORIES.find(c => c.id === t.category)?.name.toLowerCase().includes(search);
          return matchNote || matchCat;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [monthlyTransactions, filterType, filterCategory, searchTerm]);

  // Aggregate Metrics
  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    const catBreakdown = {};

    monthlyTransactions.forEach(t => {
      const amt = Number(t.amount) || 0;
      if (t.type === 'income') {
        income += amt;
      } else {
        expense += amt;
        catBreakdown[t.category] = (catBreakdown[t.category] || 0) + amt;
      }
    });

    const net = income - expense;
    const budgetPercent = budgetGoal > 0 ? Math.min(Math.round((expense / budgetGoal) * 100), 100) : 0;
    const isOverBudget = expense > budgetGoal;

    return { income, expense, net, budgetPercent, isOverBudget, catBreakdown };
  }, [monthlyTransactions, budgetGoal]);

  // Navigate months
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  if (authLoading) {
    return (
      <div dir="rtl" className="min-h-screen bg-slate-50 flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
          <p className="text-slate-600 font-medium">טוען נתונים מאובטחים...</p>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16">
      
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-400 text-white flex items-center justify-center shadow-md shadow-indigo-100">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-800 leading-tight">תקציב אישי</h1>
              <span className="text-xs text-slate-500 font-normal">ניהול הוצאות חכם ומבודד</span>
            </div>
          </div>

          {/* User profile & actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {user ? (
              <div className="flex items-center gap-2 bg-slate-100 rounded-full px-3 py-1.5 border border-slate-200">
                <div className="w-7 h-7 rounded-full bg-indigo-500 text-white flex items-center justify-center text-xs font-semibold">
                  {user.email ? user.email.charAt(0).toUpperCase() : <User className="w-3.5 h-3.5" />}
                </div>
                <div className="hidden sm:block text-right">
                  <p className="text-xs font-medium text-slate-700 max-w-[130px] truncate">
                    {user.email || (user.uid === 'user-1' ? 'משתמש א׳ (הדגמה)' : user.uid === 'user-2' ? 'משתמש ב׳ (הדגמה)' : 'אורח')}
                  </p>
                  <p className="text-[10px] text-emerald-600 font-medium">נתונים מבודדים ופרטיים</p>
                </div>

                {/* Account Switcher for 2-user demo */}
                <button
                  onClick={handleSignOut}
                  title="החלף משתמש / התנתק"
                  className="mr-1 text-slate-400 hover:text-rose-600 p-1 rounded-full hover:bg-white transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : null}

            {/* Quick Demo Switcher banner if running in simulated mode */}
            {(!isFirebaseAvailable || !auth) && (
              <button
                onClick={() => setSimulatedUserId(prev => prev === 'user-1' ? 'user-2' : 'user-1')}
                className="hidden md:flex items-center gap-1.5 text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-3 py-1.5 rounded-lg border border-indigo-200 font-medium transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>החלף ל{simulatedUserId === 'user-1' ? 'משתמש ב׳' : 'משתמש א׳'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">

        {/* Notice of Data Isolation */}
        <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-3.5 flex items-center justify-between text-xs sm:text-sm text-indigo-900">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-indigo-600 text-white flex-shrink-0">
              <Lock className="w-3.5 h-3.5" />
            </span>
            <span>
              <strong>הפרדת נתונים פעילה:</strong> אתה מחובר כ-<strong>{user?.email || (user?.uid === 'user-1' ? 'משתמש 1' : 'משתמש 2')}</strong>. משתמש אחר אינו יכול לראות את התנועות או התקציב שלך.
            </span>
          </div>
          {(!isFirebaseAvailable || !auth) && (
            <button
              onClick={() => setSimulatedUserId(prev => prev === 'user-1' ? 'user-2' : 'user-1')}
              className="text-xs font-semibold text-indigo-700 underline flex-shrink-0 mr-2"
            >
              בדוק מעבר למשתמש {simulatedUserId === 'user-1' ? '2' : '1'}
            </button>
          )}
        </div>

        {/* Month Selector & Add Button Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          {/* Month Navigator */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevMonth}
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition active:scale-95"
              aria-label="חודש קודם"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-bold min-w-[170px] justify-center">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span>{HEBREW_MONTHS[selectedMonth]} {selectedYear}</span>
            </div>

            <button
              onClick={handleNextMonth}
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition active:scale-95"
              aria-label="חודש הבא"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Action Button */}
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm shadow-indigo-200 transition-all active:scale-98"
          >
            <Plus className="w-5 h-5" />
            <span>הוספת תנועה חדשה</span>
          </button>
        </div>

        {/* Summary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Income */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-medium">סה״כ הכנסות</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-black text-emerald-600">
                ₪ {summary.income.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">חודש {HEBREW_MONTHS[selectedMonth]}</p>
            </div>
          </div>

          {/* Total Expenses */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-medium">סה״כ הוצאות</span>
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl font-black text-rose-600">
                ₪ {summary.expense.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">חודש {HEBREW_MONTHS[selectedMonth]}</p>
            </div>
          </div>

          {/* Net Balance */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-medium">מאזן נטו</span>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${summary.net >= 0 ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'}`}>
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className={`text-2xl font-black ${summary.net >= 0 ? 'text-indigo-600' : 'text-amber-600'}`}>
                ₪ {summary.net.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {summary.net >= 0 ? 'חיסכון חודשי חיובי' : 'חריגה מההכנסות'}
              </p>
            </div>
          </div>

          {/* Monthly Budget Target */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-500 mb-1">
              <div className="flex items-center gap-1.5">
                <Target className="w-4 h-4 text-indigo-500" />
                <span className="text-xs font-medium">יעד תקציב חודשי</span>
              </div>
              <button 
                onClick={() => setIsEditingBudget(!isEditingBudget)}
                className="text-[11px] text-indigo-600 hover:underline font-semibold"
              >
                {isEditingBudget ? 'ביטול' : 'ערוך'}
              </button>
            </div>

            {isEditingBudget ? (
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="number"
                  value={tempBudgetInput}
                  onChange={(e) => setTempBudgetInput(e.target.value)}
                  className="w-full text-sm border border-indigo-300 rounded-lg px-2 py-1 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  placeholder="הגדר יעד"
                />
                <button
                  onClick={handleSaveBudget}
                  className="bg-indigo-600 text-white text-xs px-2.5 py-1.5 rounded-lg hover:bg-indigo-700"
                >
                  שמור
                </button>
              </div>
            ) : (
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl font-black text-slate-800">
                    ₪ {budgetGoal.toLocaleString()}
                  </p>
                  <span className={`text-xs font-bold ${summary.isOverBudget ? 'text-rose-600' : 'text-slate-600'}`}>
                    {summary.budgetPercent}%
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${
                      summary.isOverBudget 
                        ? 'bg-rose-500' 
                        : summary.budgetPercent > 80 
                          ? 'bg-amber-500' 
                          : 'bg-indigo-500'
                    }`}
                    style={{ width: `${Math.min(summary.budgetPercent, 100)}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {summary.isOverBudget 
                    ? `חריגה של ₪ ${(summary.expense - budgetGoal).toLocaleString()}` 
                    : `נותרו ₪ ${(budgetGoal - summary.expense).toLocaleString()} לתקציב`}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Analytics & Breakdown Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Category Breakdown Meter (Left/Side on desktop) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between lg:col-span-1">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-indigo-600" />
                  <h3 className="font-bold text-slate-800 text-sm">התפלגות הוצאות לפי קטגוריה</h3>
                </div>
                <span className="text-xs text-slate-400">{Object.keys(summary.catBreakdown).length} קטגוריות</span>
              </div>

              {summary.expense === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  אין הוצאות להצגה בחודש זה
                </div>
              ) : (
                <div className="space-y-3.5">
                  {Object.entries(summary.catBreakdown)
                    .sort(([, a], [, b]) => b - a)
                    .map(([catId, amount]) => {
                      const category = CATEGORIES.find(c => c.id === catId) || { name: catId, icon: '🏷️' };
                      const pct = Math.round((amount / summary.expense) * 100);
                      return (
                        <div key={catId} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 flex items-center gap-1.5">
                              <span>{category.icon}</span>
                              <span>{category.name}</span>
                            </span>
                            <span className="font-bold text-slate-800">
                              ₪ {amount.toLocaleString()} <span className="font-normal text-slate-400 text-[10px]">({pct}%)</span>
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div 
                              className="bg-indigo-500 h-1.5 rounded-full" 
                              style={{ width: `${pct}%` }} 
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>הוצאה ממוצעת לפעולה</span>
              <span className="font-bold text-slate-800">
                ₪ {monthlyTransactions.filter(t => t.type === 'expense').length > 0 
                  ? Math.round(summary.expense / monthlyTransactions.filter(t => t.type === 'expense').length).toLocaleString() 
                  : 0}
              </span>
            </div>
          </div>

          {/* Transactions List & Table (2 cols on desktop) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs lg:col-span-2 flex flex-col justify-between">
            <div>
              {/* Header & Filter Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <span>תנועות בחודש זה</span>
                  <span className="bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded-full font-semibold">
                    {displayedTransactions.length}
                  </span>
                </h3>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Search Bar */}
                  <div className="relative flex-1 sm:w-44">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="חיפוש לפי תיאור..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pr-8 pl-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Type Filter */}
                  <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-medium">
                    <button
                      onClick={() => setFilterType('all')}
                      className={`px-2.5 py-1 rounded-lg transition ${filterType === 'all' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600'}`}
                    >
                      הכל
                    </button>
                    <button
                      onClick={() => setFilterType('expense')}
                      className={`px-2.5 py-1 rounded-lg transition ${filterType === 'expense' ? 'bg-white text-rose-600 shadow-xs font-bold' : 'text-slate-600'}`}
                    >
                      הוצאות
                    </button>
                    <button
                      onClick={() => setFilterType('income')}
                      className={`px-2.5 py-1 rounded-lg transition ${filterType === 'income' ? 'bg-white text-emerald-600 shadow-xs font-bold' : 'text-slate-600'}`}
                    >
                      הכנסות
                    </button>
                  </div>
                </div>
              </div>

              {/* Transactions List */}
              {displayedTransactions.length === 0 ? (
                <div className="py-16 text-center">
                  <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <SlidersHorizontal className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">לא נמצאו תנועות</p>
                  <p className="text-xs text-slate-400 mt-1">נסה לשנות את החודש או להוסיף תנועה ראשונה</p>
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="mt-4 text-xs font-bold text-indigo-600 hover:text-indigo-800 underline"
                  >
                    + הוסף תנועה עכשיו
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto pr-1">
                  {displayedTransactions.map((tx) => {
                    const category = CATEGORIES.find(c => c.id === tx.category) || { name: tx.category, icon: '🏷️' };
                    const isExpense = tx.type === 'expense';

                    return (
                      <div
                        key={tx.id}
                        className="py-3 px-2 flex items-center justify-between hover:bg-slate-50/80 rounded-xl transition group"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 ${
                            isExpense ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                          }`}>
                            {category.icon}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-800">{tx.note || category.name}</span>
                              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">
                                {category.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                              <span>{tx.date}</span>
                              <span>•</span>
                              <span>{tx.paymentMethod}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className={`text-sm sm:text-base font-black ${isExpense ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {isExpense ? '-' : '+'} ₪ {Number(tx.amount).toLocaleString()}
                          </span>
                          
                          <button
                            onClick={() => handleDeleteTransaction(tx.id)}
                            className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-rose-600 p-1 rounded-lg transition"
                            title="מחק תנועה"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick aggregate at the footer of transactions */}
            {displayedTransactions.length > 0 && (
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>סה״כ פריטים מוצגים: {displayedTransactions.length}</span>
                <span>
                  סך תנועות מסוננות: <strong className="text-slate-800">
                    ₪ {displayedTransactions.reduce((acc, curr) => acc + (curr.type === 'expense' ? -curr.amount : curr.amount), 0).toLocaleString()}
                  </strong>
                </span>
              </div>
            )}
          </div>
        </div>

      </main>

      {/* Quick Add Transaction Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div 
            dir="rtl"
            className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-black text-slate-800 text-base">הוספת תנועה חדשה</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveTransaction} className="p-5 space-y-4">
              
              {/* Type Switcher */}
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, type: 'expense' }))}
                  className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    formData.type === 'expense' 
                      ? 'bg-rose-600 text-white shadow-sm' 
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>הוצאה</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, type: 'income', category: 'salary' }))}
                  className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    formData.type === 'income' 
                      ? 'bg-emerald-600 text-white shadow-sm' 
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>הכנסה</span>
                </button>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">סכום (₪)</label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    required
                    min="1"
                    placeholder="0.00"
                    value={formData.amount}
                    onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                    className="w-full text-lg font-black pr-4 pl-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₪</span>
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">קטגוריה</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto p-1 bg-slate-50 border border-slate-200 rounded-xl">
                  {CATEGORIES
                    .filter(c => formData.type === 'income' ? ['salary', 'income_other', 'other'].includes(c.id) : !['salary', 'income_other'].includes(c.id))
                    .map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, category: cat.id }))}
                        className={`p-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition text-right ${
                          formData.category === cat.id 
                            ? 'bg-indigo-600 text-white shadow-xs' 
                            : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-100'
                        }`}
                      >
                        <span>{cat.icon}</span>
                        <span className="truncate">{cat.name}</span>
                      </button>
                    ))}
                </div>
              </div>

              {/* Description / Note */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">תיאור / הערה</label>
                <input
                  type="text"
                  placeholder="לדוגמה: קניות לשבת, תדלוק, שכר דירה..."
                  value={formData.note}
                  onChange={(e) => setFormData(prev => ({ ...prev, note: e.target.value }))}
                  className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              {/* Date & Payment Method */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">תאריך</label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                    className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">אמצעי תשלום</label>
                  <select
                    value={formData.paymentMethod}
                    onChange={(e) => setFormData(prev => ({ ...prev, paymentMethod: e.target.value }))}
                    className="w-full text-xs px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="כרטיס אשראי">כרטיס אשראי</option>
                    <option value="מזומן">מזומן</option>
                    <option value="העברה בנקאית">העברה בנקאית</option>
                    <option value="ביט / פייבוקס">ביט / PayBox</option>
                    <option value="אחר">אחר</option>
                  </select>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-sm transition active:scale-98"
                >
                  שמירת תנועה
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}