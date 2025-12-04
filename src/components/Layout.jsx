import React, { useState, useEffect } from 'react';
import { Menu, X, Home, ShoppingCart, Users, Package, Settings, BarChart3, LogOut } from 'lucide-react';

// មុខងារ Menu សម្រាប់ Sidebar (រួមបញ្ចូលសិទ្ធិអនុញ្ញាត - កែតម្រូវសម្រាប់ Admin)
const getMenuItems = (userRole) => [
  { id: 'dashboard', icon: Home, text: "Dashboard", role: ['admin', 'employee'] },
  { id: 'sale', icon: ShoppingCart, text: "Sale (POS)", role: ['admin', 'employee'] },
  { id: 'product', icon: Package, text: "Product & Category", role: ['admin'] },
  { id: 'inventory', icon: Package, text: "Inventory & Supplier", role: ['admin'] },
  { id: 'reports', icon: BarChart3, text: "Reports", role: ['admin'] },
  { id: 'employee', icon: Users, text: "Employee & User", role: ['admin'] },
  { id: 'settings', icon: Settings, text: "Settings", role: ['admin'] },
];

// --- Sidebar Item Component ---
const SidebarItem = ({ icon: Icon, text, active, onClick }) => (
  <a 
    href="#" 
    onClick={onClick}
    className={`
      relative flex items-center py-2 px-3 my-1 font-medium rounded-md cursor-pointer 
      transition-colors duration-200
      ${active 
        ? "bg-amber-100 text-amber-800 font-bold" 
        : "hover:bg-gray-100 text-gray-600"
      }
    `}
  >
    <Icon size={20} className="min-w-6" />
    <span className="ml-3 leading-6">{text}</span>
  </a>
);

// --- Sidebar Component ---
const Sidebar = ({ isOpen, toggleSidebar, userRole, currentPage, onNavigate, onLogout }) => {
  const menuItems = getMenuItems(userRole).filter(item => item.role.includes(userRole));

  const handleNavigation = (id) => {
    onNavigate(id);
    if (window.innerWidth < 768) { // បិទ menu ក្រោយចុចលើ mobile
      toggleSidebar();
    }
  };

  return (
    <>
      {/* Overlay សម្រាប់ Mobile ពេល Menu បើក */}
      <div 
        className={`fixed inset-0 bg-black bg-opacity-50 z-20 md:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100 visible' : 'opacity-0 invisible'}`}
        onClick={toggleSidebar}
      ></div>

      <aside 
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-white shadow-xl transform transition-transform duration-300 ease-in-out md:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        md:w-64 md:flex md:flex-col
        `}
      >
        <div className="flex justify-between items-center p-4 border-b border-gray-200">
          <h1 className="text-2xl font-bold text-amber-700">☕ Cafe POS</h1>
          <button className="md:hidden text-gray-500 hover:text-gray-700" onClick={toggleSidebar}>
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          {menuItems.map((item) => (
            <SidebarItem 
              key={item.id} 
              icon={item.icon} 
              text={item.text} 
              active={currentPage === item.id} 
              onClick={() => handleNavigation(item.id)}
            />
          ))}
        </nav>

        <div className="p-3 border-t border-gray-200">
          <SidebarItem icon={LogOut} text="Log Out" onClick={onLogout} />
        </div>
      </aside>
    </>
  );
};

// --- Main Layout Component ---
const Layout = ({ userRole, children, currentPage, onNavigate, onLogout }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  // បិទ sidebar ដោយស្វ័យប្រវត្តិប្រសិនបើទំហំអេក្រង់ធំជាង mobile
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) { 
        setIsSidebarOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar 
        isOpen={isSidebarOpen} 
        toggleSidebar={toggleSidebar} 
        userRole={userRole}
        currentPage={currentPage}
        onNavigate={onNavigate}
        onLogout={onLogout}
      />

      {/* Main Content Area */}
      <div className="md:ml-64 flex flex-col min-h-screen">
        
        {/* Navbar សម្រាប់ Mobile (បង្ហាញប៊ូតុង Menu) */}
        <header className="sticky top-0 z-10 bg-white shadow-sm md:hidden">
          <div className="flex items-center justify-between p-3">
            <h2 className="text-xl font-semibold text-gray-800">
                {/* បង្ហាញចំណងជើងទំព័របច្ចុប្បន្ន */}
                {getMenuItems(userRole).find(item => item.id === currentPage)?.text || 'Dashboard'}
            </h2>
            <button 
              className="text-gray-600 hover:text-gray-800 p-2 rounded-full hover:bg-gray-100" 
              onClick={toggleSidebar}
            >
              <Menu size={24} />
            </button>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 p-4 md:p-6">
          {children}
        </main>

        {/* Optional Footer */}
        <footer className="p-4 text-center text-sm text-gray-500 border-t md:ml-0">
            &copy; {new Date().getFullYear()} Cafe Management System.
        </footer>
      </div>
    </div>
  );
};

export default Layout;