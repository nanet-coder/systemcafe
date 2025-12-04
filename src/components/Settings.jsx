import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, DollarSign, Printer, Globe, Loader2, Save } from 'lucide-react';

// 💡 នាំចូលមុខងារ Firebase SDK ដែលត្រូវការទាំងអស់
import { initializeApp, getApps, getApp } from 'firebase/app'; 
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { 
    getFirestore, 
    doc, 
    setDoc, // ប្រើ setDoc ដើម្បីរក្សាទុក ឬ update document
    onSnapshot,
    collection 
} from "firebase/firestore";

// ឈ្មោះឯកសារកំណត់រចនាសម្ព័ន្ធតែមួយគត់នៅក្នុង Firestore
const CONFIG_DOC_ID = 'system-config';

const Settings = () => {
    // 💡 State សម្រាប់ Firebase Instances និង Auth
    const [firebaseDb, setFirebaseDb] = useState(null); 
    const [isAuthReady, setIsAuthReady] = useState(false);
    
    // 💡 State សម្រាប់ទិន្នន័យកំណត់ និង UI
    const [systemSettings, setSystemSettings] = useState({
        cafeName: '',
        currency: 'USD ($)',
        taxRate: 0,
        language: 'Khmer',
        printer: '',
    });
    
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState('');

    const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
    
    // Helper function សម្រាប់ផ្លូវ Collection សាធារណៈ
    const getSettingsDocRef = (db) => 
        doc(db, `artifacts/${appId}/public/data/settings`, CONFIG_DOC_ID);


    // 1. Auth & DB Initialization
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

    // 2. Data Fetching (onSnapshot) - Read Settings
    useEffect(() => {
        if (!firebaseDb || !isAuthReady) return;

        setLoading(true);
        const settingsDocRef = getSettingsDocRef(firebaseDb);

        // ប្រើ onSnapshot ដើម្បីតាមដានការកំណត់តាមពេលវេលាជាក់ស្តែង
        const unsubscribe = onSnapshot(settingsDocRef, (docSnapshot) => {
            if (docSnapshot.exists()) {
                // ប្រសិនបើឯកសារមានស្រាប់ ប្រើទិន្នន័យរបស់វា
                setSystemSettings(docSnapshot.data());
            } else {
                // ប្រសិនបើឯកសារមិនមានទេ (ដំបូង) ប្រើការកំណត់លំនាំដើម
                setSystemSettings({
                    cafeName: 'My Awesome Cafe',
                    currency: 'USD ($)',
                    taxRate: 10,
                    language: 'Khmer',
                    printer: 'Thermal Printer 1',
                });
            }
            setError(null);
            setLoading(false);
        }, (dbError) => {
            console.error("Error fetching settings:", dbError);
            setError("មិនអាចទាញយកការកំណត់បានទេ។");
            setLoading(false);
        });

        // Cleanup function
        return () => unsubscribe();

    }, [firebaseDb, isAuthReady, appId]);


    // 3. Save Handler
    const handleSave = async () => {
        if (!firebaseDb) return;
        
        setIsSaving(true);
        setError(null);
        setSuccessMessage('');

        // 💡 ផ្ទៀងផ្ទាត់ទិន្នន័យ
        if (!systemSettings.cafeName || systemSettings.taxRate < 0) {
            setError("សូមបញ្ចូលឈ្មោះហាងកាហ្វេ និងអត្រាពន្ធត្រឹមត្រូវ។");
            setIsSaving(false);
            return;
        }

        try {
            const settingsDocRef = getSettingsDocRef(firebaseDb);
            
            // ប្រើ setDoc ដើម្បីរក្សាទុកទិន្នន័យ។ ប្រសិនបើឯកសារមានស្រាប់ វានឹង update.
            await setDoc(settingsDocRef, systemSettings);
            
            setSuccessMessage('ការកំណត់ត្រូវបានរក្សាទុកដោយជោគជ័យ!');
        } catch (e) {
            console.error("Error saving settings:", e);
            setError("មានកំហុសក្នុងការរក្សាទុកការកំណត់។");
        } finally {
            setIsSaving(false);
        }
    };
    
    // 4. Temporary Message Display
    useEffect(() => {
        if (successMessage) {
            const timer = setTimeout(() => setSuccessMessage(''), 5000);
            return () => clearTimeout(timer);
        }
    }, [successMessage]);


    return (
        <div className="space-y-6 p-4">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center"><SettingsIcon className="mr-3 text-gray-600" /> ការកំណត់ប្រព័ន្ធ (System Settings)</h2>
            
            {/* Success/Error Messages */}
            {successMessage && (
                <div className="p-3 text-sm text-center text-green-700 bg-green-100 border border-green-300 rounded-lg max-w-2xl mx-auto">{successMessage}</div>
            )}
            {error && (
                <div className="p-3 text-sm text-center text-red-700 bg-red-100 border border-red-300 rounded-lg max-w-2xl mx-auto">{error}</div>
            )}

            <div className="bg-white p-6 rounded-xl shadow-lg border-t-4 border-gray-500 max-w-2xl mx-auto">
                <h3 className="text-xl font-semibold mb-4 text-gray-700">ព័ត៌មានទូទៅ</h3>

                {loading ? (
                    <div className="text-center py-10 text-gray-600">
                        <Loader2 size={24} className="animate-spin inline-block mr-2" /> កំពុងទាញយកការកំណត់...
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 flex items-center"><Globe size={16} className="mr-2"/> ឈ្មោះហាងកាហ្វេ</label>
                            <input 
                                type="text" 
                                value={systemSettings.cafeName} 
                                onChange={(e) => setSystemSettings({...systemSettings, cafeName: e.target.value})} 
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500" 
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 flex items-center"><DollarSign size={16} className="mr-2"/> រូបិយប័ណ្ណ</label>
                            <select 
                                value={systemSettings.currency} 
                                onChange={(e) => setSystemSettings({...systemSettings, currency: e.target.value})} 
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500"
                            >
                                <option>USD ($)</option>
                                <option>KHR (៛)</option>
                                <option>THB (฿)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 flex items-center">អត្រាពន្ធ (%)</label>
                            <input 
                                type="number" 
                                value={systemSettings.taxRate} 
                                onChange={(e) => setSystemSettings({...systemSettings, taxRate: parseFloat(e.target.value)})} 
                                min="0" 
                                max="100"
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500" 
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 flex items-center"><Printer size={16} className="mr-2"/> ម៉ាស៊ីនបោះពុម្ពវិក្កយបត្រ</label>
                            <input 
                                type="text" 
                                value={systemSettings.printer} 
                                onChange={(e) => setSystemSettings({...systemSettings, printer: e.target.value})} 
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500" 
                            />
                        </div>
                    </div>
                )}

                <button 
                    onClick={handleSave} 
                    disabled={loading || isSaving}
                    className="mt-6 w-full py-2 bg-amber-600 text-white font-bold rounded-lg flex items-center justify-center hover:bg-amber-700 transition duration-150 disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                >
                    {isSaving ? (
                        <><Loader2 size={20} className="animate-spin mr-2" /> កំពុងរក្សាទុក...</>
                    ) : (
                        <><Save size={20} className="mr-2" /> រក្សាទុកការកំណត់</>
                    )}
                </button>
            </div>
        </div>
    );
};

export default Settings;