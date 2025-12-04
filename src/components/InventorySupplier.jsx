import React, { useState, useEffect } from 'react';
import { Package, Plus, TrendingUp, Truck, Trash2, Loader2, Edit, X, FileText } from 'lucide-react';
import { collection, doc, deleteDoc, addDoc, onSnapshot, updateDoc } from "firebase/firestore";
import { db, auth } from '../firebase/config'; 

const InventorySupplier = () => {
    const [inventory, setInventory] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isAuthReady, setIsAuthReady] = useState(false);

    const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

    // Modal state
    const [showInventoryModal, setShowInventoryModal] = useState(false);
    const [newInventoryItem, setNewInventoryItem] = useState({ item: '', unit: 'Unit', stock: 0, minLevel: 10, cost: 0 });

    const [showSupplierModal, setShowSupplierModal] = useState(false);
    const [newSupplier, setNewSupplier] = useState({ name: '', contact: '', leadTime: '7 Days' });

    // Auth Listener
    useEffect(() => {
        if (!auth || typeof auth.onAuthStateChanged !== 'function') {
            setError("Firebase Auth service មិនមានទេ។");
            setIsAuthReady(true); 
            setLoading(false);
            return;
        }

        const unsubscribe = auth.onAuthStateChanged(() => setIsAuthReady(true));
        return () => unsubscribe();
    }, []);

    const runDbOperation = async (operation) => {
        if (!db) {
            setError("Database មិនមានទេ មិនអាចដំណើរការបានទេ។");
            return;
        }
        try {
            await operation();
            setError(null);
        } catch (err) {
            console.error("Firestore Operation Error:", err);
            setError("មានកំហុសក្នុងការសរសេរទៅ Firestore។ ពិនិត្យ Console សម្រាប់លម្អិត។");
        }
    };

    // Real-time Firestore listeners
    useEffect(() => {
        if (!isAuthReady || !db) {
            if (isAuthReady && !db) setError("Firebase Database service មិនមានទេ។");
            return;
        }
        
        setLoading(true);
        const getPublicCollectionPath = (collectionName) => 
            `artifacts/${appId}/public/data/${collectionName}`;

        const inventoryRef = collection(db, getPublicCollectionPath("inventory"));
        const unsubscribeInventory = onSnapshot(inventoryRef, (snapshot) => {
            const inventoryList = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    ...data,
                    stock: parseFloat(data.stock) || 0, 
                    minLevel: parseFloat(data.minLevel) || 0,
                    cost: parseFloat(data.cost) || 0,
                };
            });
            setInventory(inventoryList);
            setLoading(false);
        }, (err) => {
            console.error("Inventory Snapshot Error:", err);
            setError("Error: មិនអាចផ្ទុកទិន្នន័យឃ្លាំងបានទេ។");
            setLoading(false);
        });

        const suppliersRef = collection(db, getPublicCollectionPath("suppliers"));
        const unsubscribeSuppliers = onSnapshot(suppliersRef, (snapshot) => {
            const suppliersList = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
            }));
            setSuppliers(suppliersList);
        }, (err) => console.error("Supplier Snapshot Error:", err));

        return () => {
            unsubscribeInventory();
            unsubscribeSuppliers();
        };
    }, [appId, isAuthReady, db]);

    // Inventory CRUD
    const handleUpdateStock = (id, currentStock) => {
        const newStockStr = prompt(`បញ្ចូលចំនួនស្តុកថ្មីសម្រាប់ ID ${id}: (បច្ចុប្បន្ន: ${currentStock})`);
        const newStock = parseFloat(newStockStr);
        if (isNaN(newStock) || newStock < 0 || newStock === currentStock) return;

        runDbOperation(async () => {
            const itemDocRef = doc(db, `artifacts/${appId}/public/data/inventory`, id);
            await updateDoc(itemDocRef, { stock: newStock });
        });
    };

    const handleAddInventoryModal = () => {
        if (!newInventoryItem.item) return;

        runDbOperation(async () => {
            const invCollectionRef = collection(db, `artifacts/${appId}/public/data/inventory`);
            await addDoc(invCollectionRef, newInventoryItem);
        });

        setNewInventoryItem({ item: '', unit: 'Unit', stock: 0, minLevel: 10, cost: 0 });
    };

    // Supplier CRUD
    const handleAddSupplierModal = () => {
        if (!newSupplier.name) return;

        runDbOperation(async () => {
            const supplierCollectionRef = collection(db, `artifacts/${appId}/public/data/suppliers`);
            await addDoc(supplierCollectionRef, newSupplier);
        });

        setNewSupplier({ name: '', contact: '', leadTime: '7 Days' });
    };

    const handleDeleteSupplier = (id, name) => {
        if (prompt(`តើអ្នកពិតជាចង់លុបអ្នកផ្គត់ផ្គង់ "${name}" មែនទេ? បញ្ចូល 'YES' ដើម្បីបន្ត។`) !== 'YES') return;
        
        runDbOperation(async () => {
            const supplierDocRef = doc(db, `artifacts/${appId}/public/data/suppliers`, id);
            await deleteDoc(supplierDocRef);
        });
    };

    return (
        <div className="max-w-4xl mx-auto p-4 space-y-6 bg-gray-50 min-h-screen">
            <h2 className="text-3xl font-extrabold text-gray-800 flex items-center p-2 rounded-lg bg-red-100/50">
                <Package className="mr-3 text-red-600 w-8 h-8" />គ្រប់គ្រងឃ្លាំង & អ្នកផ្គត់ផ្គង់
            </h2>
            <p className="text-sm text-gray-500">User ID: {auth?.currentUser?.uid || "Not Authenticated"}</p>

            {error && (
                <div className="p-4 bg-red-100 text-red-700 rounded-lg border border-red-300">
                    <p className="font-semibold">កំហុសសំខាន់៖</p>
                    <p className="text-sm">{error}</p>
                </div>
            )}

            {(loading || !isAuthReady) && !error && (
                <div className="text-center py-10 text-red-600 flex items-center justify-center bg-white rounded-xl shadow-lg">
                    <Loader2 size={24} className="animate-spin mr-2" /> កំពុងផ្ទុកទិន្នន័យ...
                </div>
            )}

            {/* Inventory Management */}
            <div className="bg-white p-6 rounded-xl shadow-xl border-t-4 border-red-500">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold flex items-center"><TrendingUp size={20} className="mr-2 text-red-500" /> បញ្ជីស្តុកគ្រឿងផ្សំ</h3>
                    <button 
                        onClick={() => setShowInventoryModal(true)}
                        className="bg-red-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-red-700 transition duration-150 disabled:opacity-50"
                        disabled={!db || !isAuthReady}
                    >
                        <Plus size={18} className="mr-1" /> បន្ថែមគ្រឿងផ្សំ
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ឈ្មោះគ្រឿងផ្សំ</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ឯកតា</th>
                                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">ស្តុកសល់</th>
                                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">កម្រិតទាប (Min Level)</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ស្ថានភាព</th>
                                <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">សកម្មភាព</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {inventory.length === 0 && !loading ? (
                                <tr><td colSpan="6" className="text-center py-4 text-gray-500">មិនមានទិន្នន័យឃ្លាំងទេ។</td></tr>
                            ) : (
                                inventory.map(item => (
                                    <tr key={item.id} className={item.stock < item.minLevel ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-gray-50'}>
                                        <td className="px-3 py-2 whitespace-nowrap text-sm font-medium">{item.item}</td>
                                        <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-600">{item.unit}</td>
                                        <td className={`px-3 py-2 whitespace-nowrap text-sm text-right font-bold ${item.stock < item.minLevel ? 'text-red-700' : 'text-gray-900'}`}>{item.stock}</td>
                                        <td className="px-3 py-2 whitespace-nowrap text-sm text-right text-gray-500">{item.minLevel}</td>
                                        <td className="px-3 py-2 whitespace-nowrap">
                                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${item.stock < item.minLevel ? 'bg-red-200 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                                {item.stock < item.minLevel ? 'Low Stock' : 'OK'}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 whitespace-nowrap text-center">
                                            <button 
                                                onClick={() => handleUpdateStock(item.id, item.stock)}
                                                className="text-blue-600 hover:text-blue-900 text-sm transition duration-150"
                                            >
                                                <Edit size={16} className="inline mr-1" /> Update Stock
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Supplier Management */}
            <div className="bg-white p-6 rounded-xl shadow-xl border-t-4 border-blue-500">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold flex items-center"><Truck size={20} className="mr-2 text-blue-500" /> បញ្ជីអ្នកផ្គត់ផ្គង់</h3>
                    <button 
                        onClick={() => setShowSupplierModal(true)}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-blue-700 transition duration-150 disabled:opacity-50"
                        disabled={!db || !isAuthReady}
                    >
                        <Plus size={18} className="mr-1" /> បន្ថែមអ្នកផ្គត់ផ្គង់
                    </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {suppliers.length === 0 && !loading ? (
                        <p className="text-gray-500 col-span-full">មិនមានទិន្នន័យអ្នកផ្គត់ផ្គង់ទេ។</p>
                    ) : (
                        suppliers.map(supplier => (
                            <div key={supplier.id} className="p-4 border border-gray-200 rounded-lg shadow-sm bg-gray-50 hover:shadow-md transition duration-150 relative">
                                <button 
                                    onClick={() => handleDeleteSupplier(supplier.id, supplier.name)}
                                    className="absolute top-2 right-2 text-gray-400 hover:text-red-600"
                                >
                                    <X size={16} />
                                </button>
                                <p className="font-bold text-lg text-gray-800">{supplier.name}</p>
                                <p className="text-sm text-gray-600">Contact: {supplier.contact}</p>
                                <p className="text-sm text-gray-600">Lead Time: <span className="font-medium text-blue-600">{supplier.leadTime}</span></p>
                                <button className="mt-3 text-xs text-amber-600 hover:text-amber-700 font-semibold transition duration-150">
                                    <FileText size={14} className="inline mr-1" /> Create Purchase Order
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Inventory Modal */}
            {showInventoryModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
                    <div className="bg-white p-6 rounded-xl shadow-xl w-96">
                        <h3 className="text-xl font-bold mb-4">បន្ថែមគ្រឿងផ្សំថ្មី</h3>
                        <input
                            type="text"
                            placeholder="ឈ្មោះគ្រឿងផ្សំ"
                            className="border p-2 rounded w-full mb-3"
                            value={newInventoryItem.item}
                            onChange={(e) => setNewInventoryItem({ ...newInventoryItem, item: e.target.value })}
                        />
                        <input
                            type="text"
                            placeholder="ឯកតា"
                            className="border p-2 rounded w-full mb-3"
                            value={newInventoryItem.unit}
                            onChange={(e) => setNewInventoryItem({ ...newInventoryItem, unit: e.target.value })}
                        />
                        <input
                            type="number"
                            placeholder="ស្តុកចាប់ផ្ដើម"
                            className="border p-2 rounded w-full mb-3"
                            value={newInventoryItem.stock}
                            onChange={(e) => setNewInventoryItem({ ...newInventoryItem, stock: parseFloat(e.target.value) })}
                        />
                        <div className="flex justify-end space-x-2">
                            <button 
                                className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300"
                                onClick={() => setShowInventoryModal(false)}
                            >
                                បោះបង់
                            </button>
                            <button 
                                className="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700"
                                onClick={() => {
                                    handleAddInventoryModal();
                                    setShowInventoryModal(false);
                                }}
                            >
                                បន្ថែម
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Supplier Modal */}
            {showSupplierModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
                    <div className="bg-white p-6 rounded-xl shadow-xl w-96">
                        <h3 className="text-xl font-bold mb-4">បន្ថែមអ្នកផ្គត់ផ្គង់ថ្មី</h3>
                        <input
                            type="text"
                            placeholder="ឈ្មោះអ្នកផ្គត់ផ្គង់"
                            className="border p-2 rounded w-full mb-3"
                            value={newSupplier.name}
                            onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })}
                        />
                        <input
                            type="text"
                            placeholder="Contact"
                            className="border p-2 rounded w-full mb-3"
                            value={newSupplier.contact}
                            onChange={(e) => setNewSupplier({ ...newSupplier, contact: e.target.value })}
                        />
                        <input
                            type="text"
                            placeholder="Lead Time"
                            className="border p-2 rounded w-full mb-3"
                            value={newSupplier.leadTime}
                            onChange={(e) => setNewSupplier({ ...newSupplier, leadTime: e.target.value })}
                        />
                        <div className="flex justify-end space-x-2">
                            <button 
                                className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300"
                                onClick={() => setShowSupplierModal(false)}
                            >
                                បោះបង់
                            </button>
                            <button 
                                className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
                                onClick={() => {
                                    handleAddSupplierModal();
                                    setShowSupplierModal(false);
                                }}
                            >
                                បន្ថែម
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default InventorySupplier;
