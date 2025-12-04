import { useState, useEffect } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db, auth } from "../firebase/config";

export const useSuppliers = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!auth?.currentUser || !db) return;

    const appId = typeof __app_id !== "undefined" ? __app_id : "default-app-id";
    const suppliersRef = collection(db, `artifacts/${appId}/public/data/suppliers`);

    const unsubscribe = onSnapshot(
      suppliersRef,
      (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setSuppliers(list);
        setLoading(false);
      },
      (err) => {
        console.error("Suppliers Snapshot Error:", err);
        setError("មិនអាចផ្ទុកទិន្នន័យអ្នកផ្គត់ផ្គង់បានទេ។");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  return { suppliers, loading, error };
};
