

import React, { useState, useEffect } from 'react';
import { TrendingUp, ShoppingBag, Users, Package, BarChart3, Clock, DollarSign, Coffee, Loader2 } from 'lucide-react';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithCustomToken } from 'firebase/auth';
import { getFirestore, collection, query, onSnapshot, getDocs } from "firebase/firestore";

// ==========================================================
// FIREBASE SETUP
// ==========================================================
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const getPublicCollectionPath = (name) => `artifacts/${appId}/public/data/${name}`;

// ==========================================================
// HELPER COMPONENT
// ==========================================================
const StatCard = ({ title, value, icon: Icon, color, details }) => (
  <div className={`p-5 bg-white rounded-xl shadow-lg border-l-4 border-${color}-500 transition hover:shadow-xl`}>
    <div className="flex items-center justify-between">
      <p className="text-sm font-medium text-gray-500 uppercase">{title}</p>
      <Icon size={24} className={`text-${color}-500`} />
    </div>
    <p className="mt-1 text-3xl font-extrabold text-gray-900">{value}</p>
    {details && <p className="text-sm mt-1 text-gray-600">{details}</p>}
  </div>
);

// ==========================================================
// MAIN DASHBOARD COMPONENT
// ==========================================================
const Dashboard = ({ userRole = 'admin' }) => {
    const [firebaseDb, setFirebaseDb] = useState(null);
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    const [salesData, setSalesData] = useState([]);
    const [productData, setProductData] = useState([]);
    const [staffData, setStaffData] = useState([]);
    const [inventoryData, setInventoryData] = useState([]);
    const [suppliersData, setSuppliersData] = useState([]);
    const [dashboardStats, setDashboardStats] = useState(null);

    // 1️⃣ Init Firebase & Auth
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

            const unsub = onAuthStateChanged(authInstance, async (user) => {
                if (!user) {
                    if (token) await signInWithCustomToken(authInstance, token);
                    else await signInAnonymously(authInstance);
                }
                setIsAuthReady(true);
            });

            return () => unsub();
        } catch (e) {
            console.error("Firebase init failed:", e);
            setError("Firebase init failed.");
            setIsAuthReady(true);
            setLoading(false);
        }
    }, []);

    // 2️⃣ Fetch Sales Data (Realtime)
    useEffect(() => {
        if (!firebaseDb || !isAuthReady) return;

        const q = query(collection(firebaseDb, getPublicCollectionPath("sales")));
        const unsub = onSnapshot(q, (snapshot) => {
            const sales = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                total: parseFloat(doc.data().total) || 0,
                timestamp: doc.data().timestamp || new Date().toISOString(),
                order: Array.isArray(doc.data().order) ? doc.data().order : [],
            }));
            setSalesData(sales);
            setError(null);
        }, (dbError) => {
            console.error("Error fetching sales data:", dbError);
            setError("មិនអាចទាញយកទិន្នន័យលក់បានទេ។");
        });

        return () => unsub();
    }, [firebaseDb, isAuthReady]);

    // 3️⃣ Fetch Products
    useEffect(() => {
        const loadProducts = async () => {
            if (!firebaseDb || !isAuthReady) return;
            try {
                const snapshot = await getDocs(collection(firebaseDb, getPublicCollectionPath("products")));
                const list = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data(),
                    price: parseFloat(doc.data().price) || 0,
                    stock: parseInt(doc.data().stock) || 0,
                }));
                setProductData(list);
            } catch (e) {
                console.error("Error fetching products:", e);
            }
        };
        loadProducts();
    }, [firebaseDb, isAuthReady]);

    // 4️⃣ Fetch Staff Data (Realtime)
    useEffect(() => {
        if (!firebaseDb || !isAuthReady) return;

        const staffRef = collection(firebaseDb, getPublicCollectionPath("staff"));
        const unsub = onSnapshot(staffRef, snapshot => {
            const list = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                isActive: doc.data().status === 'Active',
                monthlySalary: parseFloat(doc.data().monthlySalary) || 0
            }));
            setStaffData(list);
        }, err => {
            console.error("Error fetching staff:", err);
            setError("មិនអាចទាញយកទិន្នន័យបុគ្គលិកបានទេ។");
        });

        return () => unsub();
    }, [firebaseDb, isAuthReady]);

    // 5️⃣ Fetch Inventory & Suppliers
    useEffect(() => {
        if (!firebaseDb || !isAuthReady) return;

        const inventoryRef = collection(firebaseDb, getPublicCollectionPath("inventory"));
        const unsubInventory = onSnapshot(inventoryRef, snapshot => {
            const list = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                stock: parseInt(doc.data().stock) || 0,
                minLevel: parseInt(doc.data().minLevel) || 0,
            }));
            setInventoryData(list);
        }, err => console.error("Inventory snapshot error:", err));

        const suppliersRef = collection(firebaseDb, getPublicCollectionPath("suppliers"));
        const unsubSuppliers = onSnapshot(suppliersRef, snapshot => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSuppliersData(list);
        }, err => console.error("Suppliers snapshot error:", err));

        return () => {
            unsubInventory();
            unsubSuppliers();
        };
    }, [firebaseDb, isAuthReady]);

    // 6️⃣ Compute Dashboard Stats
    useEffect(() => {
        if (!isAuthReady) return;
        setLoading(true);

        // Sales Today
        const today = new Date().toISOString().split('T')[0];
        const todaySales = salesData.filter(s => s.timestamp.startsWith(today));

        let totalRevenue = 0;
        let totalOrders = todaySales.length;
        const salesByHour = new Array(12).fill(0);
        const productSales = {};

        todaySales.forEach(sale => {
            const subtotal = sale.total / 1.1;
            totalRevenue += subtotal;

            const hour = new Date(sale.timestamp).getHours();
            if (hour >= 8 && hour <= 19) salesByHour[hour - 8]++;

            sale.order.forEach(item => {
                const name = item.name || 'Unknown';
                const qty = parseInt(item.quantity) || 0;
                const rev = (parseFloat(item.price) || 0) * qty;
                if (!productSales[name]) productSales[name] = { sales: 0, revenue: 0 };
                productSales[name].sales += qty;
                productSales[name].revenue += rev;
            });
        });

        const totalCogs = totalRevenue * 0.3;
        const profitMargin = totalRevenue > 0 ? ((totalRevenue - totalCogs) / totalRevenue) * 100 : 0;
        const topProductsList = Object.entries(productSales)
            .map(([name, data]) => ({ name, ...data }))
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 5);

        const lowStockAlerts = inventoryData
            .filter(p => p.stock <= p.minLevel)
            .map(p => ({
                item: p.item,
                remaining: p.stock,
                unit: p.unit || 'units',
                alert: p.stock <= (p.minLevel / 2) ? 'CRITICAL' : 'Low'
            }))
            .slice(0, 5);

        const totalStaff = staffData.length;
        const activeStaffCount = staffData.filter(s => s.isActive).length;

        setDashboardStats({
            totalRevenue, totalOrders, totalCogs, profitMargin,
            salesByHour, topProductsList, lowStockAlerts, activeStaffCount, totalStaff
        });

        setLoading(false);
    }, [salesData, productData, staffData, inventoryData, isAuthReady]);

    // --- Render ---
    if (loading && !dashboardStats) {
        return (
            <div className="text-center p-10 bg-white rounded-xl shadow-lg">
                <Loader2 size={36} className="animate-spin inline-block text-amber-600" />
                <p className="mt-3 text-lg text-amber-700">កំពុងទាញយកទិន្នន័យពី Firebase...</p>
            </div>
        );
    }

    const stats = dashboardStats || {
        totalRevenue: 0, totalOrders: 0, totalCogs: 0, profitMargin: 0,
        salesByHour: [], topProductsList: [], lowStockAlerts: [],
        activeStaffCount: 0, totalStaff: 0
    };

    return (
        <div>
            <h2 className="text-2xl font-bold text-gray-800 mb-6">📊 ផ្ទាំងគ្រប់គ្រង (Dashboard)</h2>

            {error && (
                <div className="p-4 my-4 text-center text-red-700 bg-red-100 border border-red-400 rounded-lg shadow-md">
                    កំហុសប្រព័ន្ធ៖ {error}
                </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
                <StatCard title="ចំណូលថ្ងៃនេះ" value={`$ ${stats.totalRevenue.toFixed(2)}`} icon={DollarSign} color="green" details={`សរុប ${stats.totalOrders} Orders`} />
                <StatCard title="ចំនួនកុម្ម៉ង់សរុប" value={`${stats.totalOrders} Orders`} icon={ShoppingBag} color="blue" details={`ជាមធ្យម $ ${(stats.totalRevenue / (stats.totalOrders || 1)).toFixed(2)}/Order`} />
                <StatCard title="បុគ្គលិកសរុប" value={`${stats.totalStaff} នាក់`} icon={Users} color="purple" details={`${stats.activeStaffCount} នាក់សកម្ម`} />
                <StatCard title="ថ្លៃដើម (COGS)" value={`$ ${stats.totalCogs.toFixed(2)}`} icon={TrendingUp} color="red" details={`Profit Margin: ${stats.profitMargin.toFixed(1)}%`} />
            </div>

            {/* Sales Trend & Inventory Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                <div className="lg:col-span-2">
                    <div className="bg-white p-6 rounded-xl shadow-md">
                        <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><BarChart3 size={18} className="mr-2 text-blue-500"/> ការលក់តាមម៉ោង</h3>
                        <div className="h-40 flex items-end justify-between px-2">
                            {stats.salesByHour.map((sales, i) => (
                                <div key={i} className="flex flex-col items-center h-full justify-end w-1/12">
                                    <div className="w-4 bg-blue-400 rounded-t-lg transition-all duration-500" style={{ height: `${(sales / (Math.max(...stats.salesByHour) || 1)) * 100}%` }} title={`${sales} orders`} />
                                    <span className="text-xs text-gray-500 mt-1">{i+8}h</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {userRole === 'admin' && (
                    <div className="lg:col-span-1">
                        <div className="bg-white p-6 rounded-xl shadow-md border-t-4 border-red-500">
                            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><Package size={18} className="mr-2 text-red-500"/> ការជូនដំណឹងស្តុកជិតអស់</h3>
                            {stats.lowStockAlerts.length === 0 ? (
                                <p className="text-center text-gray-500">✅ គ្មានការជូនដំណឹងស្តុកទំនិញនៅពេលនេះទេ។</p>
                            ) : (
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">គ្រឿងផ្សំ</th>
                                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">នៅសល់</th>
                                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ស្ថានភាព</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {stats.lowStockAlerts.map((item, idx) => (
                                            <tr key={idx}>
                                                <td className="px-3 py-2 whitespace-nowrap text-sm font-medium text-gray-900">{item.item}</td>
                                                <td className="px-3 py-2 whitespace-nowrap text-sm text-red-500 font-semibold">{item.remaining} {item.unit}</td>
                                                <td className="px-3 py-2 whitespace-nowrap">
                                                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${item.alert === 'CRITICAL' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                                        {item.alert}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Top Products */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                <div className="bg-white p-6 rounded-xl shadow-md overflow-x-auto">
                    <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><Coffee size={18} className="mr-2 text-amber-600"/> ផលិតផលលក់ដាច់បំផុត</h3>
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ផលិតផល</th>
                                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">ចំនួនលក់</th>
                                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">ចំណូល</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {stats.topProductsList.map((p, i) => (
                                <tr key={i}>
                                    <td className="px-3 py-2 whitespace-nowrap text-sm font-medium text-gray-900">{i+1}</td>
                                    <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-600">{p.name}</td>
                                    <td className="px-3 py-2 whitespace-nowrap text-sm text-right">{p.sales}</td>
                                    <td className="px-3 py-2 whitespace-nowrap text-sm font-semibold text-right text-green-600">${p.revenue.toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
