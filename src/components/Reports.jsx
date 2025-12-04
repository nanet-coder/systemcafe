import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3, TrendingUp, DollarSign, Clock, Loader2, Users } from 'lucide-react'; 

// 💡 នាំចូលមុខងារ Firebase SDK ដែលត្រូវការទាំងអស់
import { initializeApp, getApps, getApp } from 'firebase/app'; 
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, query, onSnapshot, getDocs, where } from "firebase/firestore";

const Reports = () => {
    // ... (Code 1: State & Initialization - មិនបាច់កែប្រែ) ...
    const [firebaseDb, setFirebaseDb] = useState(null); 
    const [firebaseAuth, setFirebaseAuth] = useState(null); 
    const [isAuthReady, setIsAuthReady] = useState(false);
    
    // 💡 State សម្រាប់របាយការណ៍
    const [reportType, setReportType] = useState('sales');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [salesData, setSalesData] = useState([]); 
    // 💡 State សម្រាប់ទិន្នន័យបុគ្គលិក និង ម៉ោងការងារ
    const [staffData, setStaffData] = useState([]);
    const [timesheetData, setTimesheetData] = useState([]); // ទិន្នន័យម៉ោងការងារដែលបានគណនា
    
    const [reportData, setReportData] = useState({ 
        totalRevenue: 0,
        totalOrders: 0,
        netProfit: 0,
        topProducts: [],
    });
    
    // 💡 State សម្រាប់តម្រងកាលបរិច្ឆេទ (បានអនុវត្តការតម្រងជាក់លាក់)
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

    const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
    
    // Helper function សម្រាប់ផ្លូវ Collection សាធារណៈ
    const getPublicCollectionPath = (collectionName) => 
        `artifacts/${appId}/public/data/${collectionName}`;

    // 1. Auth & DB Initialization: (មិនបាច់កែប្រែ)
    useEffect(() => {
        try {
            const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
            const token = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;
            
            let app;
            if (getApps().length > 0) {
                app = getApp(); 
            } else {
                app = initializeApp(firebaseConfig); 
            }
            
            const authInstance = getAuth(app);
            const dbInstance = getFirestore(app);

            setFirebaseDb(dbInstance);
            setFirebaseAuth(authInstance);

            const unsubscribe = onAuthStateChanged(authInstance, async (user) => {
                if (!user) {
                    if (token) {
                        await signInWithCustomToken(authInstance, token);
                    } else {
                        await signInAnonymously(authInstance);
                    }
                }
                setIsAuthReady(true);
            }, (authError) => {
                console.error("Auth Listener Error:", authError);
                setError("មានកំហុសក្នុងការផ្ទៀងផ្ទាត់សិទ្ធិ។");
                setIsAuthReady(true);
            });

            return () => unsubscribe();
        } catch (e) {
            console.error("Firebase Initialization Error:", e);
            setError("មិនអាចចាប់ផ្តើម Firebase បានទេ។");
            setIsAuthReady(true);
            setLoading(false);
        }
    }, []); 


    // 2. Data Fetching & Real-time Listener (onSnapshot) - Sales Data (មិនបាច់កែប្រែ)
    useEffect(() => {
        if (!firebaseDb || !isAuthReady) return;

        // កំណត់ Loading ត្រឹមតែ Sales តែប៉ុណ្ណោះ
        if (reportType === 'sales' || reportType === 'financial') {
             setLoading(true);
        }
       
        const salesCollectionPath = getPublicCollectionPath("sales"); 
        
        const startDate = new Date(selectedDate);
        const endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 1);

        const startDateString = selectedDate; 
        const endDateString = endDate.toISOString().split('T')[0];
        
        let salesQuery = query(
            collection(firebaseDb, salesCollectionPath),
            where("timestamp", ">=", startDateString),
            where("timestamp", "<", endDateString)
        );

        const unsubscribe = onSnapshot(salesQuery, (snapshot) => {
            const fetchedSales = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                total: parseFloat(doc.data().total) || 0,
                subtotal: parseFloat(doc.data().subtotal) || 0,
                tax: parseFloat(doc.data().tax) || 0,
                timestamp: doc.data().timestamp || new Date().toISOString(),
                order: Array.isArray(doc.data().order) ? doc.data().order : [],
            }));
            
            setSalesData(fetchedSales);
            setError(null);
            if (reportType === 'sales' || reportType === 'financial') {
                setLoading(false);
            }
        }, (dbError) => {
            console.error("Error fetching sales data:", dbError);
            setError("មិនអាចទាញយកទិន្នន័យការលក់បានទេ។ សូមពិនិត្យមើល Security Rules។");
            if (reportType === 'sales' || reportType === 'financial') {
                setLoading(false);
            }
        });

        return () => unsubscribe();

    }, [firebaseDb, isAuthReady, appId, selectedDate, reportType]); 
    
    // 2.1. Data Fetching & Real-time Listener (onSnapshot) - Staff Data 💡 កែសម្រួលដើម្បីធានា monthlySalary
    useEffect(() => {
        if (!firebaseDb || !isAuthReady) return;

        const staffCollectionPath = getPublicCollectionPath("staff"); 
        const staffQuery = query(collection(firebaseDb, staffCollectionPath));

        // កំណត់ Loading ត្រឹមតែ Employee តែប៉ុណ្ណោះ
        if (reportType === 'employee') {
             setLoading(true);
        }

        const unsubscribe = onSnapshot(staffQuery, (snapshot) => {
            const fetchedStaff = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                // 💡 ធានាថា monthlySalary គឺជា float
                monthlySalary: parseFloat(doc.data().monthlySalary) || 0, 
            }));
            
            setStaffData(fetchedStaff);
            setError(null);
            if (reportType === 'employee') {
                 setLoading(false);
            }
        }, (dbError) => {
            console.error("Error fetching staff data:", dbError);
            setError("មិនអាចទាញយកទិន្នន័យបុគ្គលិកបានទេ។");
             if (reportType === 'employee') {
                 setLoading(false);
            }
        });

        return () => unsubscribe();

    }, [firebaseDb, isAuthReady, appId, reportType]);

    // 3. Data Processing Logic (Sales/Financial) - (មិនបាច់កែប្រែ)
    useEffect(() => {
        if (salesData.length === 0) {
            setReportData({ totalRevenue: 0, totalOrders: 0, netProfit: 0, topProducts: [], cogs: 0, opEx: 0 });
            return;
        }

        let totalRevenue = 0;
        let totalOrders = salesData.length;
        const productSales = {};

        salesData.forEach(sale => {
            totalRevenue += sale.subtotal; 
            
            sale.order.forEach(item => {
                const name = item.name || 'Unknown Product';
                const itemTotal = (parseFloat(item.price) || 0) * (parseInt(item.quantity) || 0);

                if (productSales[name]) {
                    productSales[name] += itemTotal;
                } else {
                    productSales[name] = itemTotal;
                }
            });
        });

        const sortedProducts = Object.entries(productSales)
            .map(([name, total]) => ({ name, total }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 5);
        
        const cogs = totalRevenue * 0.30; 
        const opEx = totalRevenue * 0.20; 
        const netProfit = totalRevenue - cogs - opEx;


        setReportData({
            totalRevenue,
            totalOrders,
            netProfit,
            topProducts: sortedProducts,
            cogs,
            opEx,
        });

    }, [salesData]);
    
    // 3.1. Data Processing Logic (Timesheet/Employee) 💡 កែសម្រួលដើម្បីគិតប្រាក់ជាខែ
    useEffect(() => {
        if (staffData.length === 0) {
            setTimesheetData([]);
            return;
        }
        
        // 💡 កំណត់ថា: សម្រាប់របាយការណ៍ប្រចាំថ្ងៃ គ្រាន់តែបង្ហាញប្រាក់ខែប្រចាំខែពេញ
        // (ក្នុងផលិតកម្មពិត ប្រសិនបើមានការកាត់ទុក អ្នកនឹងកាត់តាមថ្ងៃដែលអវត្តមាន)
        
        // យកខែពី selectedDate
        const reportMonth = new Date(selectedDate).getMonth(); 
        const reportYear = new Date(selectedDate).getFullYear();
        
        const MOCKED_SALARY_DATA = staffData.map(staff => {
            
            // 💡 ប្រើប្រាស់ Field "monthlySalary" ពិតប្រាកដពី staffData
            const monthlySalary = parseFloat(staff.monthlySalary) || 250.00; // ប្រើ 250.00 ជា Default
            
            // 💡 សម្រាប់របាយការណ៍ប្រចាំថ្ងៃ ខ្ញុំនឹងគណនាប្រាក់ខែប្រចាំថ្ងៃ (សន្មត 30 ថ្ងៃ/ខែ)
            const daysInMonth = 30; // Hardcoded សម្រាប់គោលបំណងគណនា
            
            // ប្រាក់ឈ្នួលប្រចាំថ្ងៃដែលត្រូវបង់ (សម្រាប់ថ្ងៃនេះ)
            const dailyPay = monthlySalary / daysInMonth; 

            return {
                id: staff.id,
                name: staff.name,
                role: staff.role,
                // 💡 លេបចោលម៉ោងធ្វើការ (hours)
                daysWorked: 1, // សន្មតធ្វើការ 1 ថ្ងៃ សម្រាប់របាយការណ៍ប្រចាំថ្ងៃ
                monthlySalary: monthlySalary.toFixed(2), // សម្រាប់ជាឯកសារយោង
                // 💡 ប្រើប្រាក់ឈ្នួលប្រចាំថ្ងៃដែលបានគណនាជា Total Pay
                totalPay: dailyPay.toFixed(2), 
            };
        });

        setTimesheetData(MOCKED_SALARY_DATA);
        
    }, [staffData, selectedDate]); 

    // 4. Rendering Functions (ប្រើទិន្នន័យពិត)

    // ... renderSalesDetail (មិនបាច់កែប្រែ) ...
    const renderSalesDetail = () => (
        // ... (Sales Render Logic) ...
        <div className="space-y-4">
            <h4 className="text-lg font-semibold flex items-center"><TrendingUp size={20} className="mr-2 text-green-500" /> របាយការណ៍លក់ប្រចាំថ្ងៃ</h4> 
            {loading ? (
                <div className="text-center py-10 text-amber-600">
                    <Loader2 size={24} className="animate-spin inline-block mr-2" /> កំពុងគណនាទិន្នន័យ...
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 bg-green-50 rounded-lg shadow-sm border border-green-200">
                            <p className="text-sm text-gray-600">សរុបចំណូល (មុនពន្ធ):</p>
                            <span className="text-2xl font-bold text-green-700">${reportData.totalRevenue.toFixed(2)}</span>
                        </div>
                        <div className="p-4 bg-green-50 rounded-lg shadow-sm border border-green-200">
                            <p className="text-sm text-gray-600">ចំនួនកុម្ម៉ង់សរុប:</p>
                            <span className="text-2xl font-bold text-green-700">{reportData.totalOrders.toLocaleString()}</span>
                        </div>
                        <div className="p-4 bg-green-50 rounded-lg shadow-sm border border-green-200">
                            <p className="text-sm text-gray-600">ផលិតផលលក់ដាច់បំផុត:</p>
                            <span className="text-xl font-bold text-green-700 line-clamp-1">{reportData.topProducts[0]?.name || 'N/A'}</span>
                        </div>
                    </div>
                    
                    <div className="bg-gray-100 p-4 rounded-lg shadow-inner">
                        <h5 className="font-semibold mb-2 text-gray-700">Top 5 Products ដោយចំណូល:</h5>
                        {reportData.topProducts.length === 0 ? (
                            <p className="text-sm text-gray-500">គ្មានទិន្នន័យលក់ទេ។</p>
                        ) : (
                            <ul className="list-none space-y-1 text-sm">
                                {reportData.topProducts.map((p, index) => (
                                    <li key={index} className="flex justify-between border-b border-gray-200 pb-1 last:border-b-0">
                                        <span>{index + 1}. {p.name}</span>
                                        <span className="font-medium">${p.total.toFixed(2)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </>
            )}
        </div>
    );

    // ... renderFinancialDetail (មិនបាច់កែប្រែ) ...
    const renderFinancialDetail = () => (
        // ... (Financial Render Logic) ...
        <div className="space-y-4">
            <h4 className="text-lg font-semibold flex items-center"><DollarSign size={20} className="mr-2 text-blue-500" /> របាយការណ៍ចំណេញ-ខាត (P&L)</h4>
            
            {loading ? (
                <div className="text-center py-10 text-amber-600">
                    <Loader2 size={24} className="animate-spin inline-block mr-2" /> កំពុងគណនា P&L...
                </div>
            ) : (
                <div className="bg-white p-6 rounded-lg shadow-lg border border-blue-200">
                    <div className="text-lg font-medium space-y-2">
                        <p className="flex justify-between"><span>ចំណូលសរុប (Revenue):</span> <span className="font-bold text-green-700">${reportData.totalRevenue.toFixed(2)}</span></p>
                        
                        <p className="flex justify-between text-red-700 border-t pt-2 mt-2"><span>ថ្លៃដើម (COGS - 30%):</span> <span className="font-bold">-${reportData.cogs.toFixed(2)}</span></p>
                        <p className="flex justify-between text-red-700"><span>ចំណាយប្រតិបត្តិការ (OpEx - 20%):</span> <span className="font-bold">-${reportData.opEx.toFixed(2)}</span></p>
                        
                        <p className="flex justify-between text-2xl border-t-2 pt-3 mt-3 border-blue-300"><span>ប្រាក់ចំណេញសុទ្ធ (Net Profit):</span> <span className="font-extrabold text-blue-700">${reportData.netProfit.toFixed(2)}</span></p>
                    </div>
                </div>
            )}
        </div>
    );
    
    // 💡 renderEmployeeDetail (កែសម្រួលតារាងដើម្បីបង្ហាញប្រាក់ខែ)
    const renderEmployeeDetail = () => {
        // 💡 គណនាប្រាក់ឈ្នួលសរុបប្រចាំថ្ងៃ (សរុបសម្រាប់ថ្ងៃដែលបានជ្រើសរើស)
        const totalDailyWages = timesheetData.reduce((sum, item) => sum + parseFloat(item.totalPay), 0); 
        
        return (
            <div className="space-y-4">
                <h4 className="text-lg font-semibold flex items-center"><DollarSign size={20} className="mr-2 text-purple-500" /> របាយការណ៍ប្រាក់ខែប្រចាំខែ & ប្រចាំថ្ងៃ</h4>
                <p className="text-sm text-gray-600 p-2 bg-purple-50 rounded-lg flex items-center">
                    <Users size={18} className="mr-2"/>
                    របាយការណ៍នេះបង្ហាញពីប្រាក់ខែប្រចាំថ្ងៃដែលត្រូវបង់ដោយផ្អែកលើ **ប្រាក់ខែប្រចាំខែ** របស់បុគ្គលិកសរុប **{timesheetData.length}** នាក់។
                </p>
                
                {loading && reportType === 'employee' ? (
                     <div className="text-center py-10 text-amber-600">
                        <Loader2 size={24} className="animate-spin inline-block mr-2" /> កំពុងទាញយកទិន្នន័យបុគ្គលិក...
                    </div>
                ) : (
                    <div className="bg-white p-6 rounded-lg shadow-lg border border-purple-200">
                        <div className="mb-4 flex justify-between items-center pb-2 border-b">
                            {/* 💡 កែចំណងជើង */}
                            <h5 className="font-bold text-xl text-purple-700">សរុបប្រាក់ឈ្នួលប្រចាំថ្ងៃប៉ាន់ស្មាន:</h5>
                            <span className="font-extrabold text-2xl text-purple-700">${totalDailyWages.toFixed(2)}</span>
                        </div>
                        
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ឈ្មោះ</th>
                                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">តួនាទី</th>
                                        {/* 💡 កែ Field ទី 3 */}
                                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">ប្រាក់ខែ/ខែ</th>
                                        {/* 💡 លុប Field ទី 4 */}
                                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">ប្រាក់ឈ្នួល/ថ្ងៃ</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {timesheetData.length === 0 ? (
                                        <tr>
                                            <td colSpan="4" className="px-3 py-4 text-center text-gray-500">គ្មានទិន្នន័យបុគ្គលិកដែលត្រូវគណនាទេ។</td>
                                        </tr>
                                    ) : (
                                        timesheetData.map(item => (
                                            <tr key={item.id}>
                                                <td className="px-3 py-2 whitespace-nowrap text-sm font-medium">{item.name}</td>
                                                <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-600">{item.role}</td>
                                                {/* 💡 បង្ហាញប្រាក់ខែប្រចាំខែ */}
                                                <td className="px-3 py-2 whitespace-nowrap text-sm text-right font-semibold text-purple-600">${item.monthlySalary}</td>
                                                {/* 💡 បង្ហាញប្រាក់ឈ្នួលប្រចាំថ្ងៃ */}
                                                <td className="px-3 py-2 whitespace-nowrap text-sm text-right font-bold text-green-600">${item.totalPay}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6 p-4">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center"><BarChart3 className="mr-3 text-amber-600" /> របាយការណ៍ហិរញ្ញវត្ថុ & ប្រតិបត្តិការ</h2>
            
            {error && <div className="p-3 my-2 text-center text-red-600 bg-red-100 border border-red-300 rounded-lg">{error}</div>}

            {/* Filter and Period Selection */}
            <div className="flex flex-wrap gap-3 bg-white p-4 rounded-xl shadow-lg border-t-4 border-amber-500">
                <button 
                    onClick={() => setReportType('sales')} 
                    className={`px-4 py-2 rounded-lg font-semibold transition duration-150 ${reportType === 'sales' ? 'bg-amber-600 text-white shadow-md' : 'bg-gray-200 hover:bg-gray-300 text-gray-700'}`}
                >
                    របាយការណ៍លក់
                </button>
                <button 
                    onClick={() => setReportType('financial')} 
                    className={`px-4 py-2 rounded-lg font-semibold transition duration-150 ${reportType === 'financial' ? 'bg-amber-600 text-white shadow-md' : 'bg-gray-200 hover:bg-gray-300 text-gray-700'}`}
                >
                    ចំណេញ-ខាត (P&L)
                </button>
                <button 
                    onClick={() => setReportType('employee')} 
                    className={`px-4 py-2 rounded-lg font-semibold transition duration-150 ${reportType === 'employee' ? 'bg-amber-600 text-white shadow-md' : 'bg-gray-200 hover:bg-gray-300 text-gray-700'}`}
                >
                    បុគ្គលិក & ប្រាក់ខែ
                </button>
                <input 
                    type="date" 
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-3 py-2 border rounded-lg shadow-sm" 
                />
            </div>

            {/* Report Display */}
            <div className="bg-white p-6 rounded-xl shadow-xl min-h-[400px]">
                {reportType === 'sales' && renderSalesDetail()}
                {reportType === 'financial' && renderFinancialDetail()}
                {reportType === 'employee' && renderEmployeeDetail()}
            </div>
        </div>
    );
};

export default Reports;