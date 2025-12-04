import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithCustomToken } from 'firebase/auth';
import { addDoc, collection, getDocs, getFirestore } from "firebase/firestore";
import { Check, Coffee, Loader2, Minus, Plus, Search, ShoppingCart, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

const SalePOS = () => {
  const [firebaseDb, setFirebaseDb] = useState(null);
  const [firebaseAuth, setFirebaseAuth] = useState(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const [order, setOrder] = useState([]);
  const [total, setTotal] = useState(0);
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [error, setError] = useState(null);

  const [categories, setCategories] = useState(['All']);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [orderVisible, setOrderVisible] = useState(false); // Mobile toggle

  const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
  const getPublicCollectionPath = (name) => `artifacts/${appId}/public/data/${name}`;

  const runDbOperation = useCallback(async (operation) => {
    if (!firebaseDb) return;
    try {
      await operation();
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Firestore error.");
    }
  }, [firebaseDb]);

  // Firebase initialization
  useEffect(() => {
    try {
      const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
      const token = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

      let app;
      if (getApps().length > 0) app = getApp();
      else app = initializeApp(firebaseConfig);

      const authInstance = getAuth(app);
      const dbInstance = getFirestore(app);

      setFirebaseDb(dbInstance);
      setFirebaseAuth(authInstance);

      const unsub = onAuthStateChanged(authInstance, async (user) => {
        if (!user) {
          if (token) await signInWithCustomToken(authInstance, token);
          else await signInAnonymously(authInstance);
        }
        setIsAuthReady(true);
      });

      return () => unsub();
    } catch (e) {
      console.error(e);
      setError("Firebase init failed.");
      setIsAuthReady(true);
      setLoadingProducts(false);
    }
  }, []);

  // Fetch products
  useEffect(() => {
    const load = async () => {
      if (!firebaseDb || !isAuthReady) return;

      setLoadingProducts(true);
      try {
        const snapshot = await getDocs(collection(firebaseDb, getPublicCollectionPath("products")));
        const list = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          price: parseFloat(doc.data().price) || 0,
          category: doc.data().category || 'Uncategorized',
        }));

        setProducts(list);
        setCategories(['All', ...new Set(list.map(p => p.category))]);
      } catch (err) {
        console.error(err);
        setError("Cannot fetch products.");
      }
      setLoadingProducts(false);
    };

    load();
  }, [firebaseDb, isAuthReady]);

  // Filter products
  useEffect(() => {
    let f = products;
    if (selectedCategory !== 'All') f = f.filter(p => p.category === selectedCategory);
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      f = f.filter(p =>
        p.name.toLowerCase().includes(s) || p.category.toLowerCase().includes(s)
      );
    }
    setFilteredProducts(f);
  }, [products, selectedCategory, searchTerm]);

  const handleAddItem = (product) => {
    const i = order.findIndex(x => x.id === product.id);
    let newOrder;
    if (i > -1) newOrder = order.map((x, idx) => idx === i ? { ...x, quantity: x.quantity + 1 } : x);
    else newOrder = [...order, { ...product, quantity: 1 }];
    setOrder(newOrder);
    calculateTotal(newOrder);
  };

  const calculateTotal = (ord) => {
    const subtotal = ord.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const tax = subtotal * 0.10;
    setTotal(subtotal + tax);
  };

  const handleQuantityChange = (id, change) => {
    const newOrder = order.map(item => {
      if (item.id === id) {
        const q = item.quantity + change;
        if (q <= 0) return null;
        return { ...item, quantity: q };
      }
      return item;
    }).filter(Boolean);

    setOrder(newOrder);
    calculateTotal(newOrder);
  };

  const handleCheckout = () => {
    if (order.length === 0) return;

    runDbOperation(async () => {
      await addDoc(
        collection(firebaseDb, getPublicCollectionPath("sales")),
        {
          order,
          total,
          timestamp: new Date().toISOString(),
          userId: firebaseAuth?.currentUser?.uid || 'anonymous',
        }
      );

      setOrder([]);
      setTotal(0);
      setOrderVisible(false);
    });
  };

  return (
    <div className="h-screen flex flex-col lg:grid lg:grid-cols-3 gap-2 p-2">

      {/* MOBILE "VIEW ORDER" BUTTON */}
      {order.length > 0 && !orderVisible && (
        <button
          onClick={() => setOrderVisible(true)}
          className="fixed bottom-4 right-4 flex items-center bg-amber-600 text-white px-4 py-2 rounded-full shadow-lg z-50"
        >
          <ShoppingCart size={18} className="mr-2" />
          <span>{order.length} Item{order.length > 1 ? 's' : ''} - View Order</span>
        </button>
      )}

      {/* LEFT SIDE - PRODUCT GRID */}
      <div className={`lg:col-span-2 bg-white rounded-xl shadow-lg flex flex-col min-h-0 ${orderVisible ? 'hidden lg:flex' : 'flex'}`} id='view'>
        <h2 className="text-xl font-bold mb-2 text-amber-700 p-4">ជ្រើសរើសផលិតផល</h2>

        {/* Search + categories */}
        <div className="flex flex-wrap gap-2 p-4">
          <div className="relative flex-grow min-w-[120px]">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="ស្វែងរក..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border rounded-lg text-sm sm:text-base"
            />
          </div>

          {categories.map(c => (
            <button
              key={c}
              onClick={() => setSelectedCategory(c)}
              className={`px-3 py-1 rounded-lg text-xs sm:text-sm ${selectedCategory === c ? 'bg-amber-600 text-white' : 'bg-gray-200'}`}
            >
              {c === 'All' ? 'ទាំងអស់' : c}
            </button>
          ))}
        </div>

        {/* Product grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 flex-grow overflow-y-auto p-4 min-h-0">
          {loadingProducts ? (
            <div className="col-span-full text-center flex justify-center items-center text-amber-600">
              <Loader2 size={24} className="animate-spin mr-2" /> កំពុងទាញយក...
            </div>
          ) : (
            filteredProducts.length === 0 ? (
              <div className="col-span-full text-center text-gray-500">គ្មានទិន្នន័យផលិតផល។</div>
            ) : (
              filteredProducts.map(product => (
                <div
                  key={product.id}
                  className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-center cursor-pointer hover:shadow-xl transition transform hover:scale-[1.02] active:scale-[0.98]"
                  onClick={() => handleAddItem(product)}
                >
                  <Coffee size={32} className="mx-auto text-amber-600 mb-2" />
                  <p className="font-semibold text-gray-800 line-clamp-2 text-sm">{product.name}</p>
                  <p className="text-xs text-gray-500 line-clamp-1">{product.category || 'N/A'}</p>
                  <p className="text-lg text-green-700 font-bold mt-1">${product.price.toFixed(2)}</p>
                </div>
              ))
            )
          )}
        </div>
      </div>

      {/* RIGHT SIDE - ORDER LIST */}
      <div className={`${orderVisible ? 'flex' : 'hidden lg:flex'} lg:col-span-1 bg-amber-50 rounded-xl shadow-xl flex flex-col min-h-0`}>
        <div className="p-4 border-b border-amber-200 flex justify-between items-center">
          <h2 className="text-xl font-bold text-amber-800">📋 បញ្ជីកុម្ម៉ង់</h2>
         <button
            onClick={() => setOrderVisible(false)}
            className="px-2 py-1 bg-gray-200 rounded-lg text-sm hover:bg-gray-300 lg:hidden"
            >
            View Items
            </button>
          <button
            onClick={() => { setOrder([]); setTotal(0); setOrderVisible(false); }}
            className="p-1 text-red-600 hover:bg-red-200 rounded-full"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-grow overflow-y-auto p-4 space-y-3 min-h-0">
          {order.length === 0 ? (
            <p className="text-center text-gray-600 py-10">ចុចលើផលិតផលដើម្បីចាប់ផ្ដើម។</p>
          ) : order.map(item => (
            <div key={item.id} className="flex items-center justify-between p-3 bg-white rounded-lg shadow-md">
              <div className="flex-grow">
                <p className="font-medium text-sm sm:text-base">{item.name}</p>
                <p className="text-xs text-gray-500">${item.price.toFixed(2)}</p>
              </div>
              <div className="flex items-center space-x-2 mx-2">
                <button onClick={() => handleQuantityChange(item.id, -1)} className="p-1 bg-amber-200 rounded-full"><Minus size={14} /></button>
                <span className="font-bold w-4 text-center">{item.quantity}</span>
                <button onClick={() => handleQuantityChange(item.id, 1)} className="p-1 bg-amber-200 rounded-full"><Plus size={14} /></button>
              </div>
              <span className="font-bold text-green-700">${(item.price * item.quantity).toFixed(2)}</span>
            </div>
          ))}
        </div>

        <div className="p-4 bg-amber-100 space-y-2">
          <div className="flex justify-between text-sm sm:text-base font-medium">
            <span>Subtotal:</span>
            <span>${(total / 1.1).toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm sm:text-base font-medium">
            <span>Tax (10%):</span>
            <span>${(total - total / 1.1).toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-2xl sm:text-3xl font-extrabold text-amber-800 border-t pt-2">
            <span>TOTAL:</span>
            <span>${total.toFixed(2)}</span>
          </div>
          <button
            onClick={handleCheckout}
            disabled={!order.length}
            className="w-full py-3 sm:py-4 bg-green-600 text-white font-bold rounded-xl flex items-center justify-center space-x-2"
          >
            <Check size={20} />
            <span>បង់ប្រាក់</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default SalePOS;
