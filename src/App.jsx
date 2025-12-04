import React, { useState, useEffect } from 'react';
// Import Core Components
import Login from './components/Login';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';

// Import NEW Functional Components
import SalePage from './components/SalePOS'; 
import ProductCategory from './components/ProductCategory';
import InventorySupplier from './components/InventorySupplier';
import ReportsPage from './components/Reports'; 
import EmployeeUser from './components/EmployeeUser';
import SettingsPage from './components/Settings'; 

// Import Firebase Auth
import { auth } from './firebase/config'; // ត្រូវប្រាកដថាបានបង្កើតឯកសារនេះ
import { onAuthStateChanged, signOut } from "firebase/auth";


function App() {
  const [userRole, setUserRole] = useState(null); 
  const [loading, setLoading] = useState(true); // ស្ថានភាពផ្ទុកដំបូង
  const [currentPage, setCurrentPage] = useState('dashboard');


  // ✅ ប្រើ useEffect ដើម្បីស្តាប់ការផ្លាស់ប្តូរស្ថានភាព Login របស់ Firebase
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // អ្នកប្រើប្រាស់បាន Login ដោយជោគជ័យ
        // ពិនិត្យ Role ផ្អែកលើ Email (សម្រាប់ Mocking role)
        let role = user.email.startsWith('admin') ? 'admin' : 'employee';
        setUserRole(role);
      } else {
        // អ្នកប្រើប្រាស់បាន Logout
        setUserRole(null);
      }
      setLoading(false); 
    });

    return () => unsubscribe(); // Cleanup function 
  }, []);

  // ✅ មុខងារ Logout ថ្មី៖ ប្រើ Firebase signOut
  const handleLogout = async () => {
    try {
        await signOut(auth); // ប្រើ Firebase signOut()
        setUserRole(null);
        setCurrentPage('dashboard');
    } catch (error) {
        console.error("Error signing out:", error);
    }
  };
  
  // មុខងារនេះត្រូវបានហៅនៅពេល Login ជោគជ័យពី Login Component
  const handleLoginSuccess = (role) => {
    setUserRole(role);
    setCurrentPage('dashboard');
  };

  const renderContent = () => {
    // PUBLIC PAGES (Admin & Employee)
    if (currentPage === 'dashboard') {
        // បញ្ជូន onNavigate ចុះទៅ Dashboard ដើម្បីឱ្យប៊ូតុងខាងក្នុងអាចដំណើរការ
        return <Dashboard userRole={userRole} onNavigate={setCurrentPage} />;
    } else if (currentPage === 'sale') {
        return <SalePage />;
    } 
    // ADMIN ONLY PAGES (ពិនិត្យថា Role ជា Admin)
    else if (userRole === 'admin') {
      if (currentPage === 'product') {
        return <ProductCategory />;
      } else if (currentPage === 'inventory') {
        return <InventorySupplier />;
      } else if (currentPage === 'reports') {
        return <ReportsPage />;
      } else if (currentPage === 'employee') {
        return <EmployeeUser />;
      } else if (currentPage === 'settings') {
        return <SettingsPage />;
      }
    }
    
    // Default Access Denied
    return <div className="p-6 bg-red-100 rounded-xl shadow-lg text-red-700"><h1>🚫 Access Denied</h1><p>អ្នកគ្មានសិទ្ធិចូលប្រើទំព័រនេះទេ។</p></div>;
  };

  // ✅ បង្ហាញ Loading Screen ពេលប្រព័ន្ធកំពុងពិនិត្យ Auth State
  if (loading) {
    return (
        <div className="flex justify-center items-center min-h-screen bg-gray-100">
            <p className="text-lg font-semibold text-amber-700">កំពុងផ្ទុកប្រព័ន្ធ (Checking Authentication)...</p>
        </div>
    );
  }

  // ✅ បង្ហាញ Login Component ប្រសិនបើមិនទាន់មាន User Role
  if (!userRole) {
    // ប្រើ onLoginSuccess (ដែលត្រូវបានកែប្រែក្នុង Login.jsx)
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <Layout 
      userRole={userRole} 
      currentPage={currentPage} 
      onNavigate={setCurrentPage} 
      onLogout={handleLogout} // ប្រើមុខងារ Logout របស់ Firebase
    >
      {renderContent()}
    </Layout>
  );
}

export default App;