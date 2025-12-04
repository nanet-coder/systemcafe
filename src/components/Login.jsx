import React, { useState } from 'react';
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from '../firebase/config'; // នាំចូល auth

const Login = ({ onLoginSuccess }) => { // ផ្លាស់ប្តូរ prop ឈ្មោះ onLogin ទៅ onLoginSuccess
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // ព្យាយាមចូលប្រើប្រាស់ជាមួយ Firebase
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      
      // នៅពេលជោគជ័យ, Firebase នឹងផ្តល់ User Object
      // យើងអាចទាញយក Role ពី Custom Claims ឬ Firestore ប្រសិនបើមាន។
      // សម្រាប់ពេលនេះ យើងសន្មត់ថា Admin ប្រើ email 'admin@cafe.com'
      
      let role = 'employee';
      if (email.startsWith('admin')) {
          role = 'admin'; // Mocking role based on email prefix for simplicity
      }

      onLoginSuccess(role);

    } catch (firebaseError) {
      console.error(firebaseError);
      // ចាប់យកកំហុស Login (ឧ. Wrong password)
      if (firebaseError.code === 'auth/wrong-password' || firebaseError.code === 'auth/user-not-found') {
          setError('ឈ្មោះ Email ឬលេខសម្ងាត់មិនត្រឹមត្រូវ។');
      } else {
          setError('មានបញ្ហាក្នុងការចូលប្រើប្រាស់។ សូមព្យាយាមម្តងទៀត។');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-xl shadow-2xl">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-amber-700">☕ Cafe POS Login</h1>
          <p className="mt-2 text-gray-500">ប្រើ Admin: admin@cafe.com / employee@cafe.com</p>
        </div>
        
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-amber-500 focus:border-amber-500"
              placeholder="admin@cafe.com"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700">លេខសម្ងាត់ (Password)</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-amber-500 focus:border-amber-500"
              placeholder="••••••••"
            />
          </div>
          
          {error && (
            <p className="text-sm font-medium text-red-600 bg-red-50 p-2 rounded-md border border-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transition duration-150 disabled:opacity-50"
            disabled={loading}
          >
            {loading ? 'កំពុងភ្ជាប់...' : 'ចូលប្រើប្រាស់'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;