import React, { useState, useEffect, useCallback } from 'react';
import { Package, Plus, Edit, Trash2, Search, List, X, Loader2 } from 'lucide-react';
import { collection, doc, deleteDoc, addDoc, onSnapshot, updateDoc } from "firebase/firestore";

// 💡 ជំហានទី 1: នាំចូល db និង auth ពី config - ផ្លូវត្រូវបានកែតម្រូវទៅជា './firebase/config'
import { db, auth } from '../firebase/config'; 

const ProductCategory = () => {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isAuthReady, setIsAuthReady] = useState(false);
    
    // 💡 State ថ្មីសម្រាប់តម្រង/ស្វែងរក
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All'); // 'All' for no filter
    const [filteredProducts, setFilteredProducts] = useState([]); // បញ្ជីផលិតផលដែលបានតម្រង

    // 💡 State សម្រាប់គ្រប់គ្រង Modal (Add/Edit)
    const [isProductModalOpen, setIsProductModalOpen] = useState(false);
    const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null); 
    const [editingCategory, setEditingCategory] = useState(null); 
    
    // 💡 Global variables សម្រាប់កំណត់ Public Path
    const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
    
    // Helper function សម្រាប់ផ្លូវ Collection សាធារណៈ
    const getPublicCollectionPath = (collectionName) => 
        `artifacts/${appId}/public/data/${collectionName}`;

    // 1. Auth Listener: ធានាថា Auth បានបញ្ចប់មុនពេលទាញយកទិន្នន័យ
    useEffect(() => {
        if (!auth || typeof auth.onAuthStateChanged !== 'function') {
            setError("Firebase Auth service មិនមានទេ។ (ពិនិត្យ config.js)");
            setIsAuthReady(true);
            setLoading(false);
            return;
        }

        const unsubscribe = auth.onAuthStateChanged(() => {
            setIsAuthReady(true);
        });

        return () => unsubscribe();
    }, []);

    // Helper សម្រាប់ដំណើរការប្រតិបត្តិការ Firestore ដោយសុវត្ថិភាព
    const runDbOperation = useCallback(async (operation) => {
        if (!db) {
            setError("Database មិនមានទេ មិនអាចដំណើរការបានទេ។");
            return;
        }
        try {
            await operation();
            setError(null);
        } catch (error) {
            console.error("Firestore Operation Error:", error);
            // ជំនួស alert() ជាមួយនឹង Console Error
            console.error("មិនអាចដំណើរការបានទេ៖ " + error.message); 
            setError("មានកំហុសក្នុងការសរសេរទៅ Firestore។ ពិនិត្យ Console សម្រាប់លម្អិត។");
        }
    }, [db]);

    // 2. Data Fetching (ប្រើ onSnapshot សម្រាប់ Real-time)
    useEffect(() => {
        // 🚨 Guard Clause: មិនដំណើរការ Firestore ទេ ប្រសិនបើ Auth មិនទាន់រួចរាល់ ឬ DB មិនមាន
        if (!isAuthReady || !db) {
            if (isAuthReady && !db) setError("Firebase Database service មិនមានទេ។");
            return;
        }
        
        setLoading(true);

        // --- Product Listener ---
        const productsRef = collection(db, getPublicCollectionPath("products"));
        const unsubscribeProducts = onSnapshot(productsRef, (snapshot) => {
            const productsList = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                price: parseFloat(doc.data().price) || 0,
                cost: parseFloat(doc.data().cost) || 0,
            }));
            setProducts(productsList);
            setLoading(false);
            setError(null);
        }, (err) => {
            console.error("Product Snapshot Error:", err);
            setError("Error: មិនអាចភ្ជាប់ទិន្នន័យផលិតផលបានទេ។ (ពិនិត្យ Security Rules)");
            setLoading(false);
        });

        // --- Category Listener ---
        const categoriesRef = collection(db, getPublicCollectionPath("categories"));
        const unsubscribeCategories = onSnapshot(categoriesRef, (snapshot) => {
            const categoriesList = snapshot.docs.map(doc => ({
                id: doc.id,
                name: doc.data().name,
            }));
            setCategories(categoriesList);
            // 💡 កំណត់ Category ទៅ 'All' វិញ នៅពេលទិន្នន័យត្រូវបានផ្ទុក
            setSelectedCategory('All'); 
        }, (err) => {
            console.error("Category Snapshot Error:", err);
        });

        // Clean up listeners
        return () => {
            unsubscribeProducts();
            unsubscribeCategories();
        };

    }, [appId, isAuthReady, db]);

    // 3. 💡 Logic សម្រាប់ស្វែងរក និងតម្រង (Filter Logic)
    useEffect(() => {
        let currentProducts = [...products];
        
        // 1. Filter by Category
        if (selectedCategory !== 'All' && selectedCategory !== 'Uncategorized') {
            currentProducts = currentProducts.filter(product => product.category === selectedCategory);
        } else if (selectedCategory === 'Uncategorized') {
             currentProducts = currentProducts.filter(product => !product.category || product.category === 'Uncategorized');
        }

        // 2. Filter by Search Term (Name)
        if (searchTerm.trim() !== '') {
            const lowerCaseSearchTerm = searchTerm.toLowerCase();
            currentProducts = currentProducts.filter(product => 
                product.name.toLowerCase().includes(lowerCaseSearchTerm)
            );
        }

        setFilteredProducts(currentProducts);
        
    }, [products, searchTerm, selectedCategory]); 


    // --- មុខងារគ្រប់គ្រងសកម្មភាព ---

    // 💡 មុខងារលុបផលិតផល (Delete Product)
    const handleDeleteProduct = (id, name) => {
        if (prompt(`តើអ្នកពិតជាចង់លុបផលិតផល "${name}" មែនទេ? បញ្ចូល 'YES' ដើម្បីបន្ត។`) !== 'YES') {
            return;
        }
        runDbOperation(async () => {
            const productDocRef = doc(db, getPublicCollectionPath("products"), id);
            await deleteDoc(productDocRef);
        });
    };
    
    // 💡 មុខងារលុបប្រភេទ (Delete Category)
    const handleDeleteCategory = (id, name) => {
        // 💡 ការពារកុំឱ្យលុបប្រភេទដែលនៅតែមានផលិតផល
        const productsInCategory = products.filter(p => p.category === name);
        if (productsInCategory.length > 0) {
            console.error(`មិនអាចលុបប្រភេទ "${name}" បានទេ ព្រោះនៅមានផលិតផល ${productsInCategory.length} នៅក្នុងនោះ។`);
            setError(`មិនអាចលុបប្រភេទ "${name}" បានទេ ព្រោះនៅមានផលិតផល ${productsInCategory.length} នៅក្នុងនោះ។`);
            return;
        }
        
        if (prompt(`តើអ្នកពិតជាចង់លុបប្រភេទ "${name}" មែនទេ? បញ្ចូល 'YES' ដើម្បីបន្ត។`) !== 'YES') {
            return;
        }
        
        runDbOperation(async () => {
            const categoryDocRef = doc(db, getPublicCollectionPath("categories"), id);
            await deleteDoc(categoryDocRef);
        });
    };

    // 💡 មុខងារបើក Modal សម្រាប់បន្ថែម/កែប្រែ
    const handleOpenProductModal = (product = null) => {
        setEditingProduct(product);
        setIsProductModalOpen(true);
    };

    const handleOpenCategoryModal = (category = null) => {
        setEditingCategory(category);
        setIsCategoryModalOpen(true);
    };

    // --- Components Modal --- (មិនបាច់កែប្រែទេ លើកលែងតែ CategoryFormModal)

    const CategoryFormModal = () => {
        const [catName, setCatName] = useState(editingCategory?.name || '');
        const title = editingCategory ? 'កែប្រែប្រភេទផលិតផល' : 'បន្ថែមប្រភេទផលិតផលថ្មី';

        const handleSave = () => {
            if (!catName.trim()) {
                console.error("សូមបញ្ចូលឈ្មោះប្រភេទ។");
                return;
            }

            runDbOperation(async () => {
                const data = { name: catName.trim() };

                if (editingCategory) {
                    // Update existing category
                    const catDocRef = doc(db, getPublicCollectionPath("categories"), editingCategory.id);
                    await updateDoc(catDocRef, data);
                } else {
                    // Add new category
                    const categoriesRef = collection(db, getPublicCollectionPath("categories"));
                    await addDoc(categoriesRef, data);
                }
                setIsCategoryModalOpen(false);
                setEditingCategory(null);
            });
        };

        return (
            <Modal title={title} isOpen={isCategoryModalOpen} onClose={() => setIsCategoryModalOpen(false)} onSave={handleSave} saveLabel={editingCategory ? 'កែប្រែ' : 'បន្ថែម'}>
                <div className="space-y-4">
                    <label htmlFor="categoryName" className="block text-sm font-medium text-gray-700">ឈ្មោះប្រភេទ:</label>
                    <input
                        id="categoryName"
                        type="text"
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                        placeholder="ឧ. ភេសជ្ជៈត្រជាក់"
                    />
                </div>
            </Modal>
        );
    };

    const ProductFormModal = () => {
        const [formData, setFormData] = useState({
            name: editingProduct?.name || '',
            category: editingProduct?.category || categories[0]?.name || 'Uncategorized',
            price: editingProduct?.price.toString() || '0.00',
            cost: editingProduct?.cost.toString() || '0.00',
            status: editingProduct?.status || 'Active',
        });
        const title = editingProduct ? 'កែប្រែព័ត៌មានផលិតផល' : 'បន្ថែមផលិតផលថ្មី';
        
        const handleChange = (e) => {
            const { name, value } = e.target;
            setFormData(prev => ({ ...prev, [name]: value }));
        };

        const handleSave = () => {
            if (!formData.name.trim() || !formData.category) {
                console.error("សូមបញ្ចូលឈ្មោះ និងប្រភេទផលិតផល។");
                return;
            }

            const numericalPrice = parseFloat(formData.price) || 0;
            const numericalCost = parseFloat(formData.cost) || 0;
            
            runDbOperation(async () => {
                const dataToSave = {
                    name: formData.name.trim(),
                    category: formData.category,
                    price: numericalPrice,
                    cost: numericalCost,
                    status: formData.status,
                };

                if (editingProduct) {
                    // Update existing product
                    const productDocRef = doc(db, getPublicCollectionPath("products"), editingProduct.id);
                    await updateDoc(productDocRef, dataToSave);
                } else {
                    // Add new product
                    const productsRef = collection(db, getPublicCollectionPath("products"));
                    await addDoc(productsRef, dataToSave);
                }
                setIsProductModalOpen(false);
                setEditingProduct(null);
            });
        };
        
        const statusOptions = ['Active', 'Discontinued', 'Low Stock'];

        return (
            <Modal title={title} isOpen={isProductModalOpen} onClose={() => setIsProductModalOpen(false)} onSave={handleSave} saveLabel={editingProduct ? 'កែប្រែ' : 'បន្ថែម'}>
                <div className="grid grid-cols-2 gap-4">
                    {/* ឈ្មោះផលិតផល */}
                    <div className="col-span-2">
                        <label htmlFor="productName" className="block text-sm font-medium text-gray-700">ឈ្មោះផលិតផល:</label>
                        <input name="name" id="productName" type="text" value={formData.name} onChange={handleChange} placeholder="ឧ. កាហ្វេទឹកកក" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-amber-500 focus:border-amber-500"/>
                    </div>
                    
                    {/* ប្រភេទ */}
                    <div className="col-span-1">
                        <label htmlFor="productCategory" className="block text-sm font-medium text-gray-700">ប្រភេទ:</label>
                        <select name="category" id="productCategory" value={formData.category} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-amber-500 focus:border-amber-500">
                            {categories.map((cat) => (
                                <option key={cat.id} value={cat.name}>{cat.name}</option>
                            ))}
                            {categories.length === 0 && <option value="Uncategorized">គ្មានប្រភេទ</option>}
                        </select>
                    </div>

                    {/* ស្ថានភាព */}
                    <div className="col-span-1">
                        <label htmlFor="productStatus" className="block text-sm font-medium text-gray-700">ស្ថានភាព:</label>
                        <select name="status" id="productStatus" value={formData.status} onChange={handleChange} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-amber-500 focus:border-amber-500">
                            {statusOptions.map(status => (
                                <option key={status} value={status}>{status}</option>
                            ))}
                        </select>
                    </div>

                    {/* តម្លៃលក់ */}
                    <div className="col-span-1">
                        <label htmlFor="productPrice" className="block text-sm font-medium text-gray-700">តម្លៃលក់ ($):</label>
                        <input name="price" id="productPrice" type="number" step="0.01" value={formData.price} onChange={handleChange} placeholder="0.00" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-amber-500 focus:border-amber-500"/>
                    </div>

                    {/* ថ្លៃដើម */}
                    <div className="col-span-1">
                        <label htmlFor="productCost" className="block text-sm font-medium text-gray-700">ថ្លៃដើម (COGS) ($):</label>
                        <input name="cost" id="productCost" type="number" step="0.01" value={formData.cost} onChange={handleChange} placeholder="0.00" className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-amber-500 focus:border-amber-500"/>
                    </div>
                </div>
            </Modal>
        );
    };

    // 💡 Generic Modal Component (for structure)
    const Modal = ({ isOpen, onClose, onSave, title, children, saveLabel }) => {
        if (!isOpen) return null;

        return (
            <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
                {/* Overlay */}
                <div className="fixed inset-0 bg-gray-900 bg-opacity-75 transition-opacity" onClick={onClose}></div>

                {/* Modal Container */}
                <div className="flex items-center justify-center min-h-screen p-4">
                    <div className="relative bg-white rounded-xl shadow-2xl transform transition-all w-full max-w-lg p-6">
                        {/* Header */}
                        <div className="flex justify-between items-center pb-4 border-b">
                            <h3 className="text-xl font-bold text-gray-900" id="modal-title">{title}</h3>
                            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>
                        
                        {/* Body */}
                        <div className="py-6">
                            {children}
                        </div>

                        {/* Footer */}
                        <div className="flex justify-end pt-4 border-t space-x-3">
                            <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">
                                បោះបង់
                            </button>
                            <button onClick={onSave} className="px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700">
                                {saveLabel}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center"><Package className="mr-3 text-amber-600" />គ្រប់គ្រងផលិតផល & ប្រភេទ</h2>
            <p className="text-sm text-gray-500">User ID: {auth?.currentUser?.uid || "Not Authenticated"}</p>

            {/* Error Display */}
            {error && (
                <div className="p-4 bg-red-100 text-red-700 rounded-lg border border-red-300">
                    <p>{error}</p>
                </div>
            )}
            
            {/* Category Management */}
            <div className="bg-white p-6 rounded-xl shadow-lg">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold flex items-center"><List size={20} className="mr-2 text-blue-500" /> ប្រភេទផលិតផល</h3>
                    <button 
                        onClick={() => handleOpenCategoryModal(null)} // Open for Add
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-blue-700 disabled:opacity-50"
                        disabled={loading || !db}
                    >
                        <Plus size={18} className="mr-1" /> បន្ថែមប្រភេទ
                    </button>
                </div>
                <div className="flex flex-wrap gap-3">
                    {categories.length === 0 && !loading && <span className="text-gray-500">មិនមានប្រភេទទេ។</span>}
                    {categories.map((cat) => (
                        <span key={cat.id} className="px-4 py-2 bg-blue-100 text-blue-800 rounded-full text-sm font-medium flex items-center">
                            {cat.name} 
                            <button 
                                onClick={() => handleOpenCategoryModal(cat)} // Open for Edit
                                className="ml-2 p-1 text-blue-600 hover:text-blue-800 rounded-full hover:bg-blue-200 transition"
                                title="កែប្រែប្រភេទ"
                            >
                                <Edit size={12} />
                            </button>
                            <button 
                                onClick={() => handleDeleteCategory(cat.id, cat.name)}
                                className="ml-1 p-1 text-red-600 hover:text-red-800 rounded-full hover:bg-red-200 transition"
                                title="លុបប្រភេទ"
                            >
                                <X size={14} />
                            </button>
                        </span>
                    ))}
                </div>
            </div>

            {/* Product List */}
            <div className="bg-white p-6 rounded-xl shadow-lg">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold">បញ្ជីផលិតផល</h3>
                    <button 
                        onClick={() => handleOpenProductModal(null)} // Open for Add
                        className="bg-amber-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-amber-700 disabled:opacity-50"
                        disabled={loading || !db}
                    >
                        <Plus size={18} className="mr-1" /> បន្ថែមផលិតផលថ្មី
                    </button>
                </div>

                {/* 💡 Controls: Search & Category Filter */}
                <div className="flex flex-col md:flex-row gap-4 mb-4">
                    {/* Search Bar */}
                    <div className="relative flex-1">
                        <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text" 
                            placeholder="ស្វែងរកតាមឈ្មោះ..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-amber-500 focus:border-amber-500"
                        />
                    </div>
                    
                    {/* Category Filter Dropdown */}
                    <div className="md:w-1/3">
                        <select 
                            value={selectedCategory} 
                            onChange={(e) => setSelectedCategory(e.target.value)}
                            className="w-full px-4 py-2 border rounded-lg focus:ring-amber-500 focus:border-amber-500 bg-white"
                        >
                            <option value="All">--- តម្រងតាមប្រភេទទាំងអស់ ---</option>
                            <option value="Uncategorized">គ្មានប្រភេទ</option>
                            {categories.map(cat => (
                                <option key={cat.id} value={cat.name}>{cat.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
                {/* 💡 បញ្ចប់ Controls */}


                {/* Product Table */}
                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="text-center py-10 text-amber-600 flex items-center justify-center">
                            <Loader2 size={24} className="animate-spin mr-2" /> កំពុងផ្ទុកទិន្នន័យ...
                        </div>
                    ) : (
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ឈ្មោះផលិតផល</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ប្រភេទ</th>
                                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">តម្លៃលក់</th>
                                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase">ថ្លៃដើម (COGS)</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ស្ថានភាព</th>
                                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">សកម្មភាព</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {/* 💡 ប្រើ filteredProducts ជំនួសឱ្យ products */}
                                {filteredProducts.length === 0 ? (
                                    <tr><td colSpan="6" className="text-center py-4 text-gray-500">
                                        {searchTerm || selectedCategory !== 'All' ? 'មិនឃើញផលិតផលដែលត្រូវនឹងលក្ខខណ្ឌតម្រងទេ។' : 'មិនមានទិន្នន័យផលិតផលទេ។'}
                                    </td></tr>
                                ) : (
                                    filteredProducts.map(product => (
                                        <tr key={product.id}>
                                            <td className="px-3 py-2 whitespace-nowrap text-sm font-medium">{product.name}</td>
                                            <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-600">{product.category}</td>
                                            <td className="px-3 py-2 whitespace-nowrap text-sm text-right font-semibold text-green-600">${product.price.toFixed(2)}</td>
                                            <td className="px-3 py-2 whitespace-nowrap text-sm text-right text-red-500">${product.cost.toFixed(2)}</td>
                                            <td className="px-3 py-2 whitespace-nowrap">
                                                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${product.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                                                    {product.status || 'N/A'}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 whitespace-nowrap text-center text-sm font-medium space-x-2">
                                                <button onClick={() => handleOpenProductModal(product)} className="text-indigo-600 hover:text-indigo-900" title="កែប្រែផលិតផល"><Edit size={16} /></button>
                                                <button onClick={() => handleDeleteProduct(product.id, product.name)} className="text-red-600 hover:text-red-900" title="លុបផលិតផល"><Trash2 size={16} /></button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Modals */}
            <CategoryFormModal />
            <ProductFormModal />
        </div>
    );
};

export default ProductCategory;