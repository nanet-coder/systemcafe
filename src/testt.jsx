import React, { useState, useEffect } from 'react';
import { db } from '../firebase/config'; // Import the Firestore instance
import { collection, query, getDocs, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { TrendingUp, ShoppingBag, Users, Package, BarChart3, Clock, DollarSign, Coffee, Loader2 } from 'lucide-react';

// ==========================================================
// UTILITY COMPONENTS (The StatCard, SalesTrendMockup, etc., remain the same)
// ==========================================================

const StatCard = ({ title, value, icon: Icon, color, details }) => (
  <div className={`p-5 bg-white rounded-xl shadow-lg border-l-4 border-${color}-500 transition hover:shadow-xl`}>
    <div className="flex items-center justify-between">
      <p className="text-sm font-medium text-gray-500 uppercase">{title}</p>
      <Icon size={24} className={`text-${color}-500`} />
    </div>
    <p className="mt-1 text-3xl font-extrabold text-gray-900">{value}</p>
    {details && <p className={`text-sm mt-1 text-gray-600`}>{details}</p>}
  </div>
);

// --- Sales Trend Mockup (Now uses state data) ---
const SalesTrendMockup = ({ salesSummary, totalOrders }) => {
    const maxSales = Math.max(...salesSummary.map(item => item.sales));
    
    return (
        <div className="bg-white p-6 rounded-xl shadow-md">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><BarChart3 size={18} className="mr-2 text-blue-500"/> ការលក់តាមម៉ោង (Today's Sales Trend)</h3>
            <div className="h-40 flex items-end justify-between px-2">
                {salesSummary.length > 0 ? (
                    salesSummary.map((item, index) => (
                        <div key={index} className="flex flex-col items-center h-full justify-end w-1/6">
                            <div 
                                className="w-4 bg-blue-400 rounded-t-lg transition-all duration-500 hover:bg-blue-600" 
                                style={{ height: `${(item.sales / maxSales) * 100}%` }}
                                title={`${item.sales} orders at ${item.hour}`}
                            ></div>
                            <span className="text-xs text-gray-500 mt-1">{item.hour}</span>
                        </div>
                    ))
                ) : (
                    <p className="text-gray-500">No sales data available.</p>
                )}
            </div>
            <p className="mt-4 text-sm text-gray-500 text-center">សរុប **{totalOrders}** Orders ថ្ងៃនេះ។</p>
        </div>
    );
};


// --- Top Selling Products Table (Now uses state data) ---
const TopProductsTable = ({ topProducts }) => (
    <div className="bg-white p-6 rounded-xl shadow-md overflow-x-auto">
        <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><Coffee size={18} className="mr-2 text-amber-600"/> ផលិតផលលក់ដាច់បំផុត (Revenue)</h3>
        <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
                <tr>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">#</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ផលិតផល</th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">ចំនួនលក់</th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">ចំណូល</th>
                </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
                {topProducts.length > 0 ? (
                    topProducts.map((product, index) => (
                        <tr key={index}>
                            <td className="px-3 py-2 whitespace-nowrap text-sm font-medium text-gray-900">{index + 1}</td>
                            <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-600">{product.name}</td>
                            <td className="px-3 py-2 whitespace-nowrap text-sm text-right">{product.sales}</td>
                            <td className="px-3 py-2 whitespace-nowrap text-sm font-semibold text-right text-green-600">${product.revenue.toFixed(2)}</td>
                        </tr>
                    ))
                ) : (
                    <tr>
                        <td colSpan="4" className="px-3 py-2 text-center text-gray-500">No top products data.</td>
                    </tr>
                )}
            </tbody>
        </table>
    </div>
);

// --- Inventory Alert Table (Now uses state data) ---
const InventoryAlertTable = ({ lowStock }) => (
    <div className="bg-white p-6 rounded-xl shadow-md border-t-4 border-red-500">
        <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><Package size={18} className="mr-2 text-red-500"/> ការជូនដំណឹងស្តុកជិតអស់ (Low Stock Alert)</h3>
        <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
                <tr>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">គ្រឿងផ្សំ</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">នៅសល់</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ស្ថានភាព</th>
                </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
                {lowStock.length > 0 ? (
                    lowStock.map((stock, index) => (
                        <tr key={index}>
                            <td className="px-3 py-2 whitespace-nowrap text-sm font-medium text-gray-900">{stock.item}</td>
                            <td className="px-3 py-2 whitespace-nowrap text-sm text-red-500 font-semibold">{stock.remaining} {stock.unit}</td>
                            <td className="px-3 py-2 whitespace-nowrap">
                                <span 
                                    className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                                        ${stock.alert === 'CRITICAL' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}
                                    `}
                                >
                                    {stock.alert}
                                </span>
                            </td>
                        </tr>
                    ))
                ) : (
                    <tr>
                        <td colSpan="3" className="px-3 py-2 text-center text-gray-500">No low stock alerts.</td>
                    </tr>
                )}
            </tbody>
        </table>
        <button className="mt-4 text-sm font-medium text-red-600 hover:text-red-800">
            ទៅកាន់ផ្ទាំង Inventory &rarr;
        </button>
    </div>
);


// ==========================================================
// MAIN DASHBOARD COMPONENT (With Firestore Logic)
// ==========================================================

const Dashboard = ({ userRole = 'admin' }) => {
  // 1. Data State
  const [loading, setLoading] = useState(true);
  const [kpiData, setKpiData] = useState({ revenue: 0, orders: 0, cogs: 0, staff: 0 });
  const [salesSummary, setSalesSummary] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);

  // 2. Fetch Data from Firestore
  useEffect(() => {
    // --- KPI Data Fetch (Using onSnapshot for real-time updates) ---
    // Assume a single 'summary' document in a 'metrics' collection
    const kpiRef = collection(db, 'metrics');
    const unsubscribeKpi = onSnapshot(kpiRef, (snapshot) => {
        if (!snapshot.empty) {
            // This is a simplified example, you might aggregate data differently
            const data = snapshot.docs[0].data(); 
            setKpiData({
                revenue: data.todayRevenue || 0,
                orders: data.todayOrders || 0,
                cogs: data.todayCOGS || 0,
                staff: data.staffOnDuty || 0
            });
            setLoading(false);
        }
    }, (error) => {
        console.error("Error fetching KPI data:", error);
        setLoading(false);
    });

    // --- Sales Trend Fetch ---
    // This could be another collection of hourly sales records
    const salesTrendRef = collection(db, 'hourlySales');
    const unsubscribeSalesTrend = onSnapshot(query(salesTrendRef, orderBy('hour')), (snapshot) => {
        const trendData = snapshot.docs.map(doc => ({
            ...doc.data(),
            id: doc.id
        }));
        setSalesSummary(trendData);
    });

    // --- Top Products Fetch ---
    const topProductsRef = collection(db, 'products');
    const unsubscribeTopProducts = onSnapshot(query(topProductsRef, orderBy('revenue', 'desc'), limit(4)), (snapshot) => {
        const productsData = snapshot.docs.map(doc => ({
            ...doc.data(),
            id: doc.id,
            // Ensure revenue is a number for .toFixed
            revenue: parseFloat(doc.data().revenue) 
        }));
        setTopProducts(productsData);
    });

    // --- Low Stock Alert Fetch ---
    if (userRole === 'admin') {
        const inventoryRef = collection(db, 'inventory');
        const unsubscribeLowStock = onSnapshot(query(inventoryRef, orderBy('remaining'), limit(3)), (snapshot) => {
            const stockData = snapshot.docs.map(doc => ({
                ...doc.data(),
                id: doc.id
            })).filter(item => item.remaining <= 15); // Simple client-side filtering
            setLowStock(stockData);
        });

        // Cleanup for low stock subscription
        return () => {
            unsubscribeKpi();
            unsubscribeSalesTrend();
            unsubscribeTopProducts();
            unsubscribeLowStock(); // Add this cleanup
        };
    }


    // Cleanup function for all subscriptions (runs when component unmounts)
    return () => {
        unsubscribeKpi();
        unsubscribeSalesTrend();
        unsubscribeTopProducts();
    };
  }, [userRole]); // Re-run if userRole changes

  if (loading) {
    return (
        <div className="flex justify-center items-center h-64 text-blue-500">
            <Loader2 className="animate-spin mr-2" size={24} /> កំពុងទាញយកទិន្នន័យ...
        </div>
    );
  }

  // Calculate total orders for the trend chart footer
  const totalOrdersToday = salesSummary.reduce((acc, item) => acc + item.sales, 0);


  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-6">📊 ផ្ទាំងគ្រប់គ្រង (Dashboard)</h2>
      
      {/* 1. Key Performance Indicators (KPIs) */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <StatCard 
            title="ចំណូលថ្ងៃនេះ" 
            value={`$ ${kpiData.revenue.toFixed(2)}`} 
            icon={DollarSign} 
            color="green" 
            details="ទល់នឹងម្សិលមិញ: +5.2%" // Static for now, requires more data
        />
        <StatCard 
            title="ចំនួនកុម្ម៉ង់សរុប" 
            value={`${kpiData.orders} Orders`} 
            icon={ShoppingBag} 
            color="blue" 
            details={`ជាមធ្យម $${(kpiData.orders > 0 ? kpiData.revenue / kpiData.orders : 0).toFixed(2)}/Order`}
        />
        <StatCard 
            title="ថ្លៃដើម (COGS)" 
            value={`$ ${kpiData.cogs.toFixed(2)}`} 
            icon={TrendingUp} 
            color="red" 
            details={`Profit Margin: ${kpiData.revenue > 0 ? ((kpiData.revenue - kpiData.cogs) / kpiData.revenue * 100).toFixed(1) : 0}%`}
        />
        <StatCard 
            title="បុគ្គលិកកំពុងបំពេញ" 
            value={`${kpiData.staff} នាក់`} 
            icon={Users} 
            color="purple" 
            details="ម៉ោងមមាញឹក (12pm-2pm)"
        />
      </div>

      {/* 2. Main Graphs and Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2">
            <SalesTrendMockup salesSummary={salesSummary} totalOrders={totalOrdersToday} />
        </div>
        
        {userRole === 'admin' && (
             <div className="lg:col-span-1">
                <InventoryAlertTable lowStock={lowStock} />
            </div>
        )}
      </div>
      
      {/* 3. Detailed Summary Tables */}
       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
           <TopProductsTable topProducts={topProducts} />
           
           {/* Employee Activity Mockup - Can be updated with real-time check-in/out data */}
            <div className="bg-white p-6 rounded-xl shadow-md border-t-4 border-purple-500">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><Clock size={18} className="mr-2 text-purple-500"/> សកម្មភាពបុគ្គលិក</h3>
                <p className="text-sm text-gray-600">
                    បុគ្គលិកឈ្មោះ **សុខ** បានបើក POS Cash Register។ បុគ្គលិកឈ្មោះ **តារា** គឺជា Top Salesperson ថ្ងៃនេះ (25 orders)។
                </p>
                <button className="mt-4 text-sm font-medium text-purple-600 hover:text-purple-800">
                    មើលតារាងពេលវេលា &rarr;
                </button>
            </div>
       </div>

      {userRole === 'employee' && (
        <div className="p-6 bg-yellow-50 rounded-xl border border-yellow-200">
          <p className="text-gray-700 font-medium">
            💡 ក្នុងនាមជាបុគ្គលិក អ្នកមិនមានសិទ្ធិចូលមើលរបាយការណ៍ហិរញ្ញវត្ថុទេ។ សូមប្រើ <span className="font-bold">Sale (POS)</span> ដើម្បីបន្តការងារ។
          </p>
        </div>
      )}
    </div>
  );
};

export default Dashboard;



