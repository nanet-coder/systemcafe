import React, { useState, useEffect } from 'react';
import { Users, Plus, Edit, Trash2, XCircle, Search, Loader2, DollarSign } from 'lucide-react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { 
    getFirestore, 
    collection, 
    query, 
    onSnapshot, 
    addDoc, 
    deleteDoc, 
    doc, 
    updateDoc,
    getDocs
} from "firebase/firestore";

const EmployeeUser = () => {
    const [firebaseDb, setFirebaseDb] = useState(null); 
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [staff, setStaff] = useState([]);
    const [filteredStaff, setFilteredStaff] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingStaff, setEditingStaff] = useState(null); 
    const [confirmingDeleteId, setConfirmingDeleteId] = useState(null);
    const [successMessage, setSuccessMessage] = useState('');

    const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
    const getPublicCollectionPath = (collectionName) => `artifacts/${appId}/public/data/${collectionName}`;

    // -------------------- 1. Firebase Init & Auth --------------------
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

    // -------------------- 2. Data Fetching & Default Staff Init --------------------
    useEffect(() => {
        if (!firebaseDb || !isAuthReady) return;

        const staffCollectionPath = getPublicCollectionPath("staff");
        const staffCollectionRef = collection(firebaseDb, staffCollectionPath);

        const initDefaultStaff = async () => {
            try {
                const snapshot = await getDocs(staffCollectionRef);
                if (snapshot.empty) {
                    await addDoc(staffCollectionRef, {
                        name: 'Default Employee',
                        role: 'Barista',
                        phone: '012345678',
                        status: 'Active',
                        monthlySalary: 250,
                        createdAt: new Date().toISOString()
                    });
                    console.log("Default staff created");
                }
            } catch (err) {
                console.error("Error initializing staff:", err);
                setError("មានកំហុសក្នុងការបង្កើត default staff");
            }
        };

        initDefaultStaff();

        setLoading(true);
        const staffQuery = query(staffCollectionRef);
        const unsubscribe = onSnapshot(staffQuery, (snapshot) => {
            const fetchedStaff = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                name: doc.data().name || 'Unknown',
                role: doc.data().role || 'Staff',
                phone: doc.data().phone || 'N/A',
                status: doc.data().status || 'Inactive',
                monthlySalary: parseFloat(doc.data().monthlySalary) || 0,
            }));
            setStaff(fetchedStaff);
            setFilteredStaff(fetchedStaff);
            setLoading(false);
        }, (dbError) => {
            console.error("Error fetching staff data:", dbError);
            setError("មិនអាចទាញយកទិន្នន័យបុគ្គលិកបានទេ។ សូមពិនិត្យមើល Security Rules។");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [firebaseDb, isAuthReady, appId]);

    // -------------------- 3. Search Filter --------------------
    useEffect(() => {
        if (searchTerm.trim() === '') {
            setFilteredStaff(staff);
            return;
        }
        const lowerCaseSearchTerm = searchTerm.toLowerCase();
        const results = staff.filter(person =>
            person.name.toLowerCase().includes(lowerCaseSearchTerm) ||
            person.role.toLowerCase().includes(lowerCaseSearchTerm)
        );
        setFilteredStaff(results);
    }, [staff, searchTerm]);

    // -------------------- 4. CRUD Handlers --------------------
    const handleSaveStaff = async (e) => {
        e.preventDefault();
        setSuccessMessage('');
        setError(null);

        const form = e.target;
        const name = form.name.value.trim();
        const role = form.role.value.trim();
        const phone = form.phone.value.trim();
        const status = form.status.value;
        const monthlySalaryInput = form.monthlySalary.value.trim();
        if (!name || !role || !phone || !monthlySalaryInput) {
            setError('សូមបំពេញព័ត៌មានចាំបាច់ទាំងអស់។');
            return;
        }

        const monthlySalary = parseFloat(monthlySalaryInput);
        if (isNaN(monthlySalary) || monthlySalary < 0) {
            setError('ប្រាក់ខែប្រចាំខែមិនត្រឹមត្រូវទេ។');
            return;
        }

        const staffData = { name, role, phone, status, monthlySalary }; 

        try {
            if (editingStaff?.id) {
                const staffDocRef = doc(firebaseDb, getPublicCollectionPath("staff"), editingStaff.id);
                await updateDoc(staffDocRef, staffData);
                setSuccessMessage(`ព័ត៌មានបុគ្គលិក **${name}** ត្រូវបានកែប្រែដោយជោគជ័យ!`);
            } else {
                await addDoc(collection(firebaseDb, getPublicCollectionPath("staff")), {
                    ...staffData,
                    status: 'Active', 
                    createdAt: new Date().toISOString(),
                });
                setSuccessMessage(`បុគ្គលិក **${name}** ត្រូវបានបន្ថែមដោយជោគជ័យ!`);
            }
            setIsModalOpen(false);
            setEditingStaff(null);
        } catch (e) {
            console.error("Error saving staff:", e);
            setError("មានកំហុសក្នុងការរក្សាទុកទិន្នន័យ។");
        }
    };

    const handleDelete = async (id, name) => {
        setSuccessMessage('');
        setError(null);
        try {
            const staffDocRef = doc(firebaseDb, getPublicCollectionPath("staff"), id);
            await deleteDoc(staffDocRef);
            setSuccessMessage(`បុគ្គលិក **${name}** ត្រូវបានលុបដោយជោគជ័យ!`);
            setConfirmingDeleteId(null);
        } catch (e) {
            console.error("Error deleting staff:", e);
            setError("មានកំហុសក្នុងការលុបទិន្នន័យ។");
        }
    };

    const openAddModal = () => { setEditingStaff(null); setIsModalOpen(true); setError(null); };
    const openEditModal = (person) => { setEditingStaff(person); setIsModalOpen(true); setError(null); };
    const closeModal = () => { setIsModalOpen(false); setEditingStaff(null); setError(null); };

    useEffect(() => {
        if (successMessage) { const timer = setTimeout(() => setSuccessMessage(''), 5000); return () => clearTimeout(timer); }
        if (error && !isModalOpen) { const timer = setTimeout(() => setError(null), 5000); return () => clearTimeout(timer); }
    }, [successMessage, error, isModalOpen]);

    // -------------------- 5. Staff Modal --------------------
    const StaffModal = () => (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-70 z-50 flex items-center justify-center">
            <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-md transform transition-all duration-300">
                <div className="flex justify-between items-center border-b pb-3 mb-4">
                    <h3 className="text-xl font-bold text-purple-700">{editingStaff ? 'កែប្រែព័ត៌មានបុគ្គលិក' : 'បន្ថែមបុគ្គលិកថ្មី'}</h3>
                    <button onClick={closeModal} className="text-gray-500 hover:text-red-500"><XCircle size={24} /></button>
                </div>
                {error && <div className="p-3 mb-3 text-sm text-red-700 bg-red-100 rounded-lg">{error}</div>}
                <form onSubmit={handleSaveStaff} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">ឈ្មោះបុគ្គលិក</label>
                        <input name="name" type="text" defaultValue={editingStaff?.name || ''} required className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-purple-500 focus:border-purple-500"/>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">តួនាទី (Role)</label>
                        <select name="role" defaultValue={editingStaff?.role || 'Barista'} required className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-purple-500 focus:border-purple-500">
                            <option>Manager/Admin</option>
                            <option>Cashier</option>
                            <option>Barista</option>
                            <option>Kitchen Staff</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 flex items-center">
                            <DollarSign size={14} className="mr-1 text-green-600"/> ប្រាក់ខែប្រចាំខែ (USD)
                        </label>
                        <input name="monthlySalary" type="number" step="0.01" min="0"
                            defaultValue={editingStaff?.monthlySalary ? editingStaff.monthlySalary.toFixed(2) : '250.00'} 
                            required className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-purple-500 focus:border-purple-500"/>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">លេខទូរស័ព្ទ</label>
                        <input name="phone" type="text" defaultValue={editingStaff?.phone || ''} required className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-purple-500 focus:border-purple-500"/>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">ស្ថានភាព</label>
                        <select name="status" defaultValue={editingStaff?.status || 'Active'} required className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-purple-500 focus:border-purple-500">
                            <option>Active</option>
                            <option>Inactive</option>
                        </select>
                    </div>
                    <button type="submit" className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 mt-6">{editingStaff ? 'រក្សាទុកការកែប្រែ' : 'បន្ថែមបុគ្គលិក'}</button>
                </form>
            </div>
        </div>
    );

    // -------------------- 6. Main Render --------------------
    return (
        <div className="space-y-6 p-4">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center"><Users className="mr-3 text-purple-600" /> ការគ្រប់គ្រងបុគ្គលិក</h2>
            {successMessage && <div className="p-3 my-2 text-sm text-green-700 bg-green-100 border border-green-300 rounded-lg font-medium">{successMessage}</div>}
            {error && !isModalOpen && <div className="p-3 my-2 text-sm text-red-700 bg-red-100 border border-red-300 rounded-lg font-medium">{error}</div>}

            <div className="flex flex-wrap gap-3 items-center justify-between bg-white p-4 rounded-xl shadow-lg border-t-4 border-purple-500">
                <div className="relative flex-grow max-w-sm">
                    <input type="text" placeholder="ស្វែងរកតាមឈ្មោះ ឬតួនាទី..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full px-4 py-2 pl-10 border rounded-lg shadow-sm focus:ring-purple-500 focus:border-purple-500"/>
                    <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"/>
                </div>
                <button onClick={openAddModal} className="flex items-center px-4 py-2 bg-purple-600 text-white font-semibold rounded-lg shadow-md hover:bg-purple-700 transition duration-150"><Plus size={20} className="mr-2" /> បន្ថែមបុគ្គលិក</button>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-xl">
                {loading ? (
                    <div className="text-center py-10 text-amber-600"><Loader2 size={24} className="animate-spin inline-block mr-2" /> កំពុងទាញយកទិន្នន័យ...</div>
                ) : filteredStaff.length === 0 ? (
                    <p className="text-center py-10 text-gray-500">{searchTerm ? 'មិនឃើញបុគ្គលិកដែលត្រូវនឹងលក្ខខណ្ឌស្វែងរកទេ។' : 'មិនទាន់មានបុគ្គលិកណាមួយត្រូវបានបន្ថែមនៅឡើយទេ។'}</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">ឈ្មោះ</th>
                                    <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">តួនាទី</th>
                                    <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">លេខទូរស័ព្ទ</th>
                                    <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase flex items-center justify-end"><DollarSign size={14} className="mr-1"/> ប្រាក់ខែ/ខែ</th>
                                    <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">ស្ថានភាព</th>
                                    <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">សកម្មភាព</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {filteredStaff.map(person => (
                                    <tr key={person.id} className="hover:bg-gray-50">
                                        <td className="px-3 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{person.name}</td>
                                        <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-600">{person.role}</td>
                                        <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-500">{person.phone}</td>
                                        <td className="px-3 py-3 whitespace-nowrap text-sm text-right font-semibold text-green-600">${person.monthlySalary.toFixed(2)}</td>
                                        <td className="px-3 py-3 whitespace-nowrap"><span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${person.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{person.status}</span></td>
                                        <td className="px-3 py-3 whitespace-nowrap text-right text-sm font-medium">
                                            <div className="flex justify-end space-x-2">
                                                <button onClick={() => openEditModal(person)} className="text-indigo-600 hover:text-indigo-900 p-1 rounded-full hover:bg-indigo-50 transition duration-150" title="កែប្រែ"><Edit size={18} /></button>
                                                <button onClick={() => setConfirmingDeleteId(person.id)} className="text-red-600 hover:text-red-900 p-1 rounded-full hover:bg-red-50 transition duration-150" title="លុប"><Trash2 size={18} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {isModalOpen && <StaffModal />}
            {confirmingDeleteId && (
                <div className="fixed inset-0 bg-gray-900 bg-opacity-70 z-50 flex items-center justify-center">
                    <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-xs transform transition-all duration-300 text-center">
                        <Trash2 size={32} className="text-red-500 mx-auto mb-4" />
                        <h3 className="text-lg font-bold text-gray-800 mb-2">បញ្ជាក់ការលុប</h3>
                        <p className="text-sm text-gray-600 mb-4">តើអ្នកពិតជាចង់លុបបុគ្គលិក **{staff.find(s => s.id === confirmingDeleteId)?.name}** មែនទេ?</p>
                        <div className="flex justify-center space-x-3">
                            <button onClick={() => setConfirmingDeleteId(null)} className="px-4 py-2 text-sm font-medium rounded-lg border border-gray-300 bg-white hover:bg-gray-50">បោះបង់</button>
                            <button onClick={() => handleDelete(confirmingDeleteId, staff.find(s => s.id === confirmingDeleteId)?.name)} className="px-4 py-2 text-sm font-medium rounded-lg text-white bg-red-600 hover:bg-red-700">លុប</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default EmployeeUser;
